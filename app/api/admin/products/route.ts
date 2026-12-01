import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { db } from '@/src/db/index.ts';
import { products } from '@/src/db/schema.ts';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';

function isSafeImageUrl(url: string): boolean {
  if (url.startsWith('/images/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بإضافة المنتجات.' },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      name?: unknown;
      category?: unknown;
      description?: unknown;
      price?: unknown;
      stock?: unknown;
      sku?: unknown;
      imageUrl?: unknown;
      featured?: unknown;
      active?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category =
      typeof body.category === 'string' ? body.category.trim() : '';
    const description =
      typeof body.description === 'string' ? body.description.trim() : '';
    const price = Number(body.price);
    const stock = Number(body.stock);
    const sku =
      typeof body.sku === 'string' && body.sku.trim()
        ? body.sku.trim().toUpperCase().slice(0, 40)
        : `NW-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const imageUrl =
      typeof body.imageUrl === 'string' && body.imageUrl.trim()
        ? body.imageUrl.trim()
        : '/images/product_studio_headphones_1796106538295.jpg';

    if (!name || name.length > 140) {
      return NextResponse.json(
        { error: 'يرجى إدخال اسم المنتج (بحد أقصى 140 حرفاً).' },
        { status: 400 }
      );
    }
    if (!category || category.length > 60) {
      return NextResponse.json(
        { error: 'يرجى تحديد تصنيف المنتج.' },
        { status: 400 }
      );
    }
    if (!description || description.length > 1000) {
      return NextResponse.json(
        { error: 'يرجى إدخال وصف واضح للمنتج.' },
        { status: 400 }
      );
    }
    if (!Number.isInteger(price) || price <= 0 || price > 1_000_000) {
      return NextResponse.json(
        { error: 'يجب أن يكون السعر رقماً صحيحاً أكبر من صفر.' },
        { status: 400 }
      );
    }
    if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) {
      return NextResponse.json(
        { error: 'يجب أن يكون المخزون رقماً صحيحاً غير سالب.' },
        { status: 400 }
      );
    }
    if (!isSafeImageUrl(imageUrl)) {
      return NextResponse.json(
        { error: 'رابط الصورة غير صالح.' },
        { status: 400 }
      );
    }

    const slug = `prod-${crypto.randomBytes(4).toString('hex')}`;

    const [created] = await db
      .insert(products)
      .values({
        slug,
        name,
        category,
        description,
        price,
        stock,
        sku,
        imageUrl,
        featured: Boolean(body.featured),
        active: body.active === undefined ? true : Boolean(body.active),
      })
      .returning();

    return NextResponse.json({ product: created }, { status: 201 });
  } catch (error) {
    console.error('Failed to create product:', error);
    return NextResponse.json(
      { error: 'تعذر إضافة المنتج. تأكد من عدم تكرار رمز SKU.' },
      { status: 500 }
    );
  }
}
