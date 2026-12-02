import { NextResponse } from 'next/server';
import { asc, desc } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import {
  emailNotifications,
  orderItems,
  orders,
  products,
  whatsappNotifications,
} from '@/src/db/schema.ts';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import { ensureCatalogSeeded } from '@/src/lib/seed.ts';
import { getOrCreateSiteSettings } from '@/src/lib/site-settings.ts';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بالوصول إلى لوحة التحكم.' },
      { status: 401 }
    );
  }

  try {
    await ensureCatalogSeeded();

    const [
      allProducts,
      allOrders,
      allItems,
      allNotifications,
      allWhatsappNotifications,
      settings,
    ] = await Promise.all([
      db.select().from(products).orderBy(asc(products.id)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db
        .select()
        .from(emailNotifications)
        .orderBy(desc(emailNotifications.createdAt)),
      db
        .select()
        .from(whatsappNotifications)
        .orderBy(desc(whatsappNotifications.createdAt)),
      getOrCreateSiteSettings(),
    ]);

    const itemsByOrderId = new Map<number, typeof allItems>();
    for (const item of allItems) {
      const existing = itemsByOrderId.get(item.orderId) ?? [];
      existing.push(item);
      itemsByOrderId.set(item.orderId, existing);
    }

    const enrichedOrders = allOrders.map((order) => ({
      ...order,
      items: itemsByOrderId.get(order.id) ?? [],
    }));

    const nonCancelledOrders = allOrders.filter(
      (o) => o.status !== 'cancelled'
    );
    const totalRevenue = nonCancelledOrders.reduce(
      (sum, o) => sum + o.totalAmount,
      0
    );
    const totalOrders = allOrders.length;
    const pendingOrders = allOrders.filter(
      (o) => o.status === 'pending' || o.status === 'confirmed'
    ).length;
    const lowStockProducts = allProducts.filter((p) => p.stock <= 5).length;

    // Last 7 days daily sales & orders series
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dailyMap = new Map<
      string,
      { dateKey: string; label: string; revenue: number; ordersCount: number }
    >();
    const weekdayFmt = new Intl.DateTimeFormat('ar-SA', {
      month: 'short',
      day: 'numeric',
    });

    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, {
        dateKey: key,
        label: weekdayFmt.format(d),
        revenue: 0,
        ordersCount: 0,
      });
    }

    for (const order of nonCancelledOrders) {
      const key = new Date(order.createdAt).toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        bucket.revenue += order.totalAmount;
        bucket.ordersCount += 1;
      }
    }

    // Category revenue breakdown
    const productCategoryById = new Map<number, string>(
      allProducts.map((p) => [p.id, p.category])
    );
    const categoryTotals = new Map<
      string,
      { category: string; revenue: number; units: number }
    >();
    const cancelledOrderIds = new Set(
      allOrders.filter((o) => o.status === 'cancelled').map((o) => o.id)
    );

    for (const item of allItems) {
      if (cancelledOrderIds.has(item.orderId)) continue;
      const category =
        (item.productId && productCategoryById.get(item.productId)) || 'أخرى';
      const entry = categoryTotals.get(category) ?? {
        category,
        revenue: 0,
        units: 0,
      };
      entry.revenue += item.lineTotal;
      entry.units += item.quantity;
      categoryTotals.set(category, entry);
    }

    const statusCounts = {
      pending: allOrders.filter((o) => o.status === 'pending').length,
      confirmed: allOrders.filter((o) => o.status === 'confirmed').length,
      preparing: allOrders.filter((o) => o.status === 'preparing').length,
      shipped: allOrders.filter((o) => o.status === 'shipped').length,
      completed: allOrders.filter((o) => o.status === 'completed').length,
      cancelled: allOrders.filter((o) => o.status === 'cancelled').length,
    };

    const unreadNotifications = allNotifications.filter(
      (n) =>
        n.deliveryStatus === 'unread' ||
        n.deliveryStatus === 'logged_awaiting_resend' ||
        n.deliveryStatus === 'logged_awaiting_smtp' ||
        n.deliveryStatus === 'failed'
    ).length;

    return NextResponse.json({
      admin,
      settings,
      products: allProducts,
      orders: enrichedOrders,
      notifications: allNotifications,
      whatsappNotifications: allWhatsappNotifications,
      whapiConfigured: Boolean(process.env.WHAPI_API_TOKEN?.trim()),
      analytics: {
        totalRevenue,
        totalOrders,
        pendingOrders,
        lowStockProducts,
        unreadNotifications,
        averageOrderValue:
          nonCancelledOrders.length > 0
            ? Math.round(totalRevenue / nonCancelledOrders.length)
            : 0,
        dailySeries: Array.from(dailyMap.values()),
        categoryBreakdown: Array.from(categoryTotals.values()).sort(
          (a, b) => b.revenue - a.revenue
        ),
        statusCounts,
      },
    });
  } catch (error) {
    console.error('Failed to load admin overview:', error);
    return NextResponse.json(
      { error: 'تعذر تحميل بيانات لوحة التحكم.' },
      { status: 500 }
    );
  }
}
