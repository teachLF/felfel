import { NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { orderItems, orders, products } from '@/src/db/schema.ts';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import { dispatchWhatsappStatusUpdate } from '@/src/lib/whatsapp.ts';

const ALLOWED_STATUSES = new Set([
  'pending',
  'confirmed',
  'preparing',
  'shipped',
  'completed',
  'cancelled',
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بتحديث حالة الطلب.' },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const orderId = Number(id);
  if (!Number.isInteger(orderId) || orderId <= 0) {
    return NextResponse.json({ error: 'معرف الطلب غير صالح.' }, { status: 400 });
  }

  try {
    const body = (await request.json()) as { status?: unknown };
    const nextStatus =
      typeof body.status === 'string' ? body.status.trim() : '';

    if (!ALLOWED_STATUSES.has(nextStatus)) {
      return NextResponse.json(
        { error: 'حالة الطلب غير صالحة.' },
        { status: 400 }
      );
    }

    const txResult = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, orderId));

      if (!existing) {
        return null;
      }

      // Restore stock if cancelling a non-cancelled order
      if (existing.status !== 'cancelled' && nextStatus === 'cancelled') {
        const items = await tx
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, orderId));

        for (const item of items) {
          if (item.productId) {
            await tx
              .update(products)
              .set({
                stock: sql`${products.stock} + ${item.quantity}`,
                updatedAt: new Date(),
              })
              .where(eq(products.id, item.productId));
          }
        }
      }

      const [updated] = await tx
        .update(orders)
        .set({
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();

      return { updated, previousStatus: existing.status };
    });

    if (!txResult) {
      return NextResponse.json({ error: 'الطلب غير موجود.' }, { status: 404 });
    }

    if (txResult.previousStatus !== txResult.updated.status) {
      try {
        await dispatchWhatsappStatusUpdate(txResult.updated);
      } catch (waErr) {
        console.error('Failed to send WhatsApp status update:', waErr);
      }
    }

    return NextResponse.json({ order: txResult.updated });
  } catch (error) {
    console.error('Failed to update order status:', error);
    return NextResponse.json(
      { error: 'تعذر تحديث حالة الطلب.' },
      { status: 500 }
    );
  }
}
