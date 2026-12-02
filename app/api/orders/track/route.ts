import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { ensureDatabaseTables } from '@/src/db/bootstrap.ts';
import { db } from '@/src/db/index.ts';
import { orderItems, orders } from '@/src/db/schema.ts';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await ensureDatabaseTables();
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get('code') || '').trim().toUpperCase();

    if (!code || !/^NW-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
      return NextResponse.json(
        { error: 'صيغة رمز التتبع غير صحيحة (مثال: NW-72A4-19E1).' },
        { status: 400 }
      );
    }

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.trackingCode, code));

    if (!order) {
      return NextResponse.json(
        { error: 'لم يتم العثور على طلب بهذا الرمز الفريد.' },
        { status: 404 }
      );
    }

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.id));

    return NextResponse.json({
      order: {
        id: order.id,
        trackingCode: order.trackingCode,
        customerName: order.customerName,
        status: order.status,
        totalAmount: order.totalAmount,
        itemsCount: order.itemsCount,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
      items,
    });
  } catch (error) {
    console.error('Failed to track order:', error);
    return NextResponse.json(
      { error: 'تعذر البحث عن الطلب حالياً.' },
      { status: 500 }
    );
  }
}
