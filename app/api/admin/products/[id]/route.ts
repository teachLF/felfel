import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بتعديل المنتجات.' },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ error: 'معرف المنتج غير صالح.' }, { status: 400 });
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

    const updates: Partial<typeof products.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.name !== undefined) {
      if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 140) {
        return NextResponse.json({ error: 'اسم المنتج غير صالح.' }, { status: 400 });
      }
      updates.name = body.name.trim();
    }
    if (body.category !== undefined) {
      if (typeof body.category !== 'string' || !body.category.trim() || body.category.trim().length > 60) {
        return NextResponse.json({ error: 'التصنيف غير صالح.' }, { status: 400 });
      }
      updates.category = body.category.trim();
    }
    if (body.description !== undefined) {
      if (typeof body.description !== 'string' || !body.description.trim() || body.description.trim().length > 1000) {
        return NextResponse.json({ error: 'الوصف غير صالح.' }, { status: 400 });
      }
      updates.description = body.description.trim();
    }
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isInteger(price) || price <= 0 || price > 1_000_000) {
        return NextResponse.json({ error: 'السعر غير صالح.' }, { status: 400 });
      }
      updates.price = price;
    }
    if (body.stock !== undefined) {
      const stock = Number(body.stock);
      if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) {
        return NextResponse.json({ error: 'كمية المخزون غير صالحة.' }, { status: 400 });
      }
      updates.stock = stock;
    }
    if (body.sku !== undefined) {
      if (typeof body.sku !== 'string' || !body.sku.trim() || body.sku.trim().length > 40) {
        return NextResponse.json({ error: 'رمز SKU غير صالح.' }, { status: 400 });
      }
      updates.sku = body.sku.trim().toUpperCase();
    }
    if (body.imageUrl !== undefined) {
      if (typeof body.imageUrl !== 'string' || !isSafeImageUrl(body.imageUrl.trim())) {
        return NextResponse.json({ error: 'رابط الصورة غير صالح.' }, { status: 400 });
      }
      updates.imageUrl = body.imageUrl.trim();
    }
    if (body.featured !== undefined) {
      updates.featured = Boolean(body.featured);
    }
    if (body.active !== undefined) {
      updates.active = Boolean(body.active);
    }

    const [updated] = await db
      .update(products)
      .set(updates)
      .where(eq(products.id, productId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: 'المنتج غير موجود.' }, { status: 404 });
    }

    return NextResponse.json({ product: updated });
  } catch (error) {
    console.error('Failed to update product:', error);
    return NextResponse.json(
      { error: 'تعذر تحديث بيانات المنتج.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بحذف المنتجات.' },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const productId = Number(id);
  if (!Number.isInteger(productId) || productId <= 0) {
    return NextResponse.json({ error: 'معرف المنتج غير صالح.' }, { status: 400 });
  }

  try {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, productId))
      .returning({ id: products.id });

    if (!deleted) {
      return NextResponse.json({ error: 'المنتج غير موجود.' }, { status: 404 });
    }

    return NextResponse.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('Failed to delete product:', error);
    return NextResponse.json(
      { error: 'تعذر حذف المنتج.' },
      { status: 500 }
    );
  }
}
