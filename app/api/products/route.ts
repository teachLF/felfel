import { NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { products } from '@/src/db/schema.ts';
import { ensureCatalogSeeded } from '@/src/lib/seed.ts';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import { getOrCreateSiteSettings } from '@/src/lib/site-settings.ts';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await ensureCatalogSeeded();
    const admin = await verifyAdminRequest(request);

    const [rows, settings] = await Promise.all([
      admin
        ? db.select().from(products).orderBy(asc(products.id))
        : db
            .select()
            .from(products)
            .where(eq(products.active, true))
            .orderBy(asc(products.id)),
      getOrCreateSiteSettings(),
    ]);

    return NextResponse.json({ products: rows, settings });
  } catch (error) {
    console.error('Failed to fetch products:', error);
    return NextResponse.json(
      { error: 'تعذر تحميل المنتجات حالياً. يرجى المحاولة مرة أخرى.' },
      { status: 500 }
    );
  }
}
