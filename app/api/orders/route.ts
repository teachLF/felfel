import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { and, eq, gte, inArray, sql } from 'drizzle-orm';
import { ensureDatabaseTables } from '@/src/db/bootstrap.ts';
import { db } from '@/src/db/index.ts';
import { orderItems, orders, products } from '@/src/db/schema.ts';
import { dispatchAdminOrderNotification } from '@/src/lib/mailer.ts';
import { dispatchWhatsappOrderNotifications } from '@/src/lib/whatsapp.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function generateUniqueTrackingCode(): string {
  const partA = crypto.randomBytes(2).toString('hex').toUpperCase();
  const partB = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `NW-${partA}-${partB}`;
}

interface IncomingItem {
  productId: number;
  quantity: number;
}

class OrderValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseTables();
    const body = (await request.json()) as {
      customerName?: unknown;
      customerEmail?: unknown;
      customerPhone?: unknown;
      notes?: unknown;
      items?: unknown;
    };

    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const customerEmail =
      typeof body.customerEmail === 'string'
        ? body.customerEmail.trim().toLowerCase()
        : '';
    const customerPhone =
      typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
    const notes =
      typeof body.notes === 'string' && body.notes.trim().length > 0
        ? body.notes.trim().slice(0, 500)
        : null;

    if (!customerName || customerName.length > 100) {
      return NextResponse.json(
        { error: 'يرجى إدخال الاسم الكامل للمشتري.' },
        { status: 400 }
      );
    }

    if (
      !customerEmail ||
      customerEmail.length > 160 ||
      !EMAIL_REGEX.test(customerEmail)
    ) {
      return NextResponse.json(
        { error: 'يرجى إدخال بريد إلكتروني صحيح.' },
        { status: 400 }
      );
    }

    if (!customerPhone || customerPhone.length < 6 || customerPhone.length > 30) {
      return NextResponse.json(
        { error: 'يرجى إدخال رقم جوال صحيح.' },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: 'سلة المشتريات فارغة. أضف منتجاً واحداً على الأقل.' },
        { status: 400 }
      );
    }

    if (body.items.length > 50) {
      return NextResponse.json(
        { error: 'تم تجاوز الحد الأقصى لعدد المنتجات في الطلب الواحد.' },
        { status: 400 }
      );
    }

    const mergedMap = new Map<number, number>();
    for (const raw of body.items) {
      if (!raw || typeof raw !== 'object') {
        return NextResponse.json(
          { error: 'تنسيق عناصر السلة غير صالح.' },
          { status: 400 }
        );
      }
      const itemObj = raw as { productId?: unknown; quantity?: unknown };
      const productId = Number(itemObj.productId);
      const quantity = Number(itemObj.quantity);
      if (
        !Number.isInteger(productId) ||
        productId <= 0 ||
        !Number.isInteger(quantity) ||
        quantity <= 0 ||
        quantity > 99
      ) {
        return NextResponse.json(
          { error: 'الكمية أو معرف المنتج غير صالح.' },
          { status: 400 }
        );
      }
      mergedMap.set(productId, (mergedMap.get(productId) ?? 0) + quantity);
    }

    const normalizedItems: IncomingItem[] = Array.from(mergedMap.entries()).map(
      ([productId, quantity]) => ({ productId, quantity })
    );

    const txResult = await db.transaction(async (tx) => {
      const ids = normalizedItems.map((i) => i.productId);
      const dbProducts = await tx
        .select()
        .from(products)
        .where(inArray(products.id, ids));

      const productById = new Map(dbProducts.map((p) => [p.id, p]));

      let totalAmount = 0;
      let itemsCount = 0;
      const lineItemsToInsert: {
        productId: number;
        productName: string;
        productSku: string;
        unitPrice: number;
        quantity: number;
        lineTotal: number;
      }[] = [];

      for (const reqItem of normalizedItems) {
        const product = productById.get(reqItem.productId);
        if (!product || !product.active) {
          throw new OrderValidationError(
            'أحد المنتجات المحددة غير متاح حالياً.',
            404
          );
        }

        const updatedStockRows = await tx
          .update(products)
          .set({
            stock: sql`${products.stock} - ${reqItem.quantity}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(products.id, product.id),
              gte(products.stock, reqItem.quantity)
            )
          )
          .returning({ id: products.id, stock: products.stock });

        if (updatedStockRows.length === 0) {
          throw new OrderValidationError(
            `الكمية المطلوبة غير متوفرة في المخزون للمنتج: ${product.name}`,
            409
          );
        }

        const lineTotal = product.price * reqItem.quantity;
        totalAmount += lineTotal;
        itemsCount += reqItem.quantity;

        lineItemsToInsert.push({
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          unitPrice: product.price,
          quantity: reqItem.quantity,
          lineTotal,
        });
      }

      const trackingCode = generateUniqueTrackingCode();

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          trackingCode,
          customerName,
          customerEmail,
          phone: customerPhone,
          status: 'pending',
          totalAmount,
          itemsCount,
          notes,
        })
        .returning();

      const insertedItems = await tx
        .insert(orderItems)
        .values(
          lineItemsToInsert.map((item) => ({
            orderId: createdOrder.id,
            ...item,
          }))
        )
        .returning();

      return { order: createdOrder, items: insertedItems };
    });

    let notification = null;
    try {
      notification = await dispatchAdminOrderNotification({
        orderId: txResult.order.id,
        trackingCode: txResult.order.trackingCode,
        customerName: txResult.order.customerName,
        customerEmail: txResult.order.customerEmail,
        phone: txResult.order.phone,
        totalAmount: txResult.order.totalAmount,
        items: txResult.items,
        notes: txResult.order.notes,
        createdAt: txResult.order.createdAt,
      });
    } catch (notifyErr) {
      console.error('Failed to record admin email notification:', notifyErr);
    }

    let whatsappNotificationsResult: Awaited<
      ReturnType<typeof dispatchWhatsappOrderNotifications>
    > = [];
    try {
      whatsappNotificationsResult = await dispatchWhatsappOrderNotifications({
        orderId: txResult.order.id,
        trackingCode: txResult.order.trackingCode,
        customerName: txResult.order.customerName,
        customerEmail: txResult.order.customerEmail,
        phone: txResult.order.phone,
        totalAmount: txResult.order.totalAmount,
        items: txResult.items,
        notes: txResult.order.notes,
        createdAt: txResult.order.createdAt,
      });
    } catch (waErr) {
      console.error('Failed to dispatch WhatsApp notifications:', waErr);
    }

    return NextResponse.json(
      {
        order: txResult.order,
        items: txResult.items,
        trackingCode: txResult.order.trackingCode,
        notificationStatus: notification?.deliveryStatus || 'logged',
        notificationRecipient:
          notification?.recipientEmail || 's3904844@mkhb.moe.gov.sa',
        whatsappStatus:
          whatsappNotificationsResult[0]?.deliveryStatus || 'skipped',
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    console.error('Order creation failed:', error);
    return NextResponse.json(
      { error: 'حدث خطأ أثناء تسجيل الطلب. يرجى المحاولة مرة أخرى.' },
      { status: 500 }
    );
  }
}
