import { count } from 'drizzle-orm';
import { ensureDatabaseTables } from '../db/bootstrap.ts';
import { db } from '../db/index.ts';
import {
  emailNotifications,
  orderItems,
  orders,
  products,
} from '../db/schema.ts';
import { buildOrderNotificationContent } from './mailer.ts';

let seedPromise: Promise<void> | null = null;

const INITIAL_PRODUCTS = [
  {
    slug: 'studio-obsidian-headphones',
    name: 'سماعات استوديو لاسلكية أوبسيديان',
    category: 'صوتيات',
    description:
      'سماعات رأس احترافية بعزل صوتي نشط ووسائد ميموري فوم فائقة النعومة مع بطارية تدوم 42 ساعة وجودة صوت عالية الدقة.',
    price: 1290,
    stock: 18,
    sku: 'AUD-OBS-01',
    imageUrl: '/images/product_studio_headphones_1796106538295.jpg',
    featured: true,
    active: true,
  },
  {
    slug: 'atelier-automatic-watch',
    name: 'ساعة أتيليه الميكانيكية الكلاسيكية',
    category: 'ساعات',
    description:
      'هيكل من الفولاذ المصقول المقاوم للصدأ بقطر 40 ملم، ميناء فحمي داكن وحزام جلد طبيعي أسود مع زجاج ياقوتي مقاوم للخدش.',
    price: 2450,
    stock: 9,
    sku: 'WTC-ATL-02',
    imageUrl: '/images/product_minimal_watch_1796106537891.jpg',
    featured: true,
    active: true,
  },
  {
    slug: 'nordic-brass-desk-lamp',
    name: 'مصباح مكتب معماري بالنحاس المصقول',
    category: 'إضاءة',
    description:
      'تصميم هندسي من الألمنيوم المؤكسد الأسود مع مفاصل نحاسية دافئة وإضاءة LED قابلة للتعتيم لحماية العين أثناء العمل.',
    price: 890,
    stock: 14,
    sku: 'LGT-ARC-03',
    imageUrl: '/images/product_ambient_lamp_1796106540343.jpg',
    featured: false,
    active: true,
  },
  {
    slug: 'stoneware-coffee-dripper-set',
    name: 'طقم تقطير القهوة الخزفي اليدوي',
    category: 'قهوة مختصة',
    description:
      'أداة تقطير وإبريق تقديم مصنوعان يدوياً من الخزف الحجري غير اللامع لحفظ الحرارة وإبراز نكهات القهوة المختصة.',
    price: 420,
    stock: 24,
    sku: 'COF-STN-04',
    imageUrl: '/images/product_ceramic_dripper_1796106539475.jpg',
    featured: true,
    active: true,
  },
  {
    slug: 'espresso-leather-tech-folio',
    name: 'حافظة جلدية فاخرة لتنظيم الأجهزة',
    category: 'إكسسوارات',
    description:
      'مصنوعة من الجلد الطبيعي المحبب بلون الإسبريسو مع سحاب نحاسي وجيوب مخصصة للأجهزة اللوحية والأقلام والمفكرات.',
    price: 680,
    stock: 11,
    sku: 'ACC-FOL-05',
    imageUrl: '/images/product_leather_folio_1796106539889.jpg',
    featured: false,
    active: true,
  },
];

export async function ensureCatalogSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      await ensureDatabaseTables();
      const [{ value: productCount }] = await db
        .select({ value: count() })
        .from(products);

      if (Number(productCount) > 0) {
        return;
      }

      const insertedProducts = await db
        .insert(products)
        .values(INITIAL_PRODUCTS)
        .onConflictDoNothing()
        .returning();

      if (insertedProducts.length === 0) {
        return;
      }

      const [{ value: ordersCount }] = await db
        .select({ value: count() })
        .from(orders);

      if (Number(ordersCount) > 0) {
        return;
      }

      const now = Date.now();
      const dayMs = 24 * 60 * 60 * 1000;
      const sampleOrdersSpec = [
        {
          trackingCode: 'NW-72A4-19E1',
          customerName: 'سارة العتيبي',
          customerEmail: 'sara.alotaibi@example.com',
          phone: '0501112233',
          status: 'completed',
          daysAgo: 6,
          items: [
            { product: insertedProducts[0], qty: 1 },
            { product: insertedProducts[3], qty: 1 },
          ],
          notes: 'التغليف كهدية مع بطاقة تهنئة',
        },
        {
          trackingCode: 'NW-51C8-44B2',
          customerName: 'فيصل القحطاني',
          customerEmail: 'faisal.q@example.com',
          phone: '0552223344',
          status: 'completed',
          daysAgo: 5,
          items: [{ product: insertedProducts[1], qty: 1 }],
          notes: null,
        },
        {
          trackingCode: 'NW-93D1-77F5',
          customerName: 'ريم الدوسري',
          customerEmail: 'reem.d@example.com',
          phone: '0563334455',
          status: 'shipped',
          daysAgo: 3,
          items: [
            { product: insertedProducts[2], qty: 2 },
            { product: insertedProducts[4], qty: 1 },
          ],
          notes: 'يرجى التواصل قبل التوصيل',
        },
        {
          trackingCode: 'NW-38E6-20C9',
          customerName: 'عبدالله الشهري',
          customerEmail: 'abdullah.sh@example.com',
          phone: '0544445566',
          status: 'confirmed',
          daysAgo: 2,
          items: [
            { product: insertedProducts[0], qty: 1 },
            { product: insertedProducts[4], qty: 1 },
          ],
          notes: null,
        },
        {
          trackingCode: 'NW-64F9-85A3',
          customerName: 'نورة الحربي',
          customerEmail: 'noura.h@example.com',
          phone: '0535556677',
          status: 'pending',
          daysAgo: 1,
          items: [{ product: insertedProducts[3], qty: 2 }],
          notes: 'الاستلام المسائي مفضل',
        },
      ];

      for (const spec of sampleOrdersSpec) {
        const createdAt = new Date(now - spec.daysAgo * dayMs);
        const totalAmount = spec.items.reduce(
          (sum, item) => sum + item.product.price * item.qty,
          0
        );
        const itemsCount = spec.items.reduce((sum, item) => sum + item.qty, 0);

        const [order] = await db
          .insert(orders)
          .values({
            trackingCode: spec.trackingCode,
            customerName: spec.customerName,
            customerEmail: spec.customerEmail,
            phone: spec.phone,
            status: spec.status,
            totalAmount,
            itemsCount,
            notes: spec.notes,
            createdAt,
            updatedAt: createdAt,
          })
          .returning();

        const orderItemsData = spec.items.map((item) => ({
          orderId: order.id,
          productId: item.product.id,
          productName: item.product.name,
          productSku: item.product.sku,
          unitPrice: item.product.price,
          quantity: item.qty,
          lineTotal: item.product.price * item.qty,
        }));

        await db.insert(orderItems).values(orderItemsData);

        const emailContent = buildOrderNotificationContent({
          orderId: order.id,
          trackingCode: order.trackingCode,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          phone: order.phone,
          totalAmount: order.totalAmount,
          items: orderItemsData,
          notes: order.notes,
          createdAt,
        });

        await db.insert(emailNotifications).values({
          orderId: order.id,
          trackingCode: order.trackingCode,
          recipientEmail: emailContent.recipientEmail,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          subject: emailContent.subject,
          bodyText: emailContent.bodyText,
          bodyHtml: emailContent.bodyHtml,
          deliveryStatus: spec.daysAgo <= 1 ? 'unread' : 'read',
          deliveryProvider: 'instant_portal_alert',
          createdAt,
        });
      }
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}
