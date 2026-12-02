import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull(),
  price: integer('price').notNull(),
  stock: integer('stock').notNull().default(0),
  sku: text('sku').notNull().unique(),
  imageUrl: text('image_url').notNull(),
  featured: boolean('featured').notNull().default(false),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  trackingCode: text('tracking_code').notNull().unique(),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  phone: text('phone').notNull().default(''),
  status: text('status').notNull().default('pending'),
  totalAmount: integer('total_amount').notNull(),
  itemsCount: integer('items_count').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, {
    onDelete: 'set null',
  }),
  productName: text('product_name').notNull(),
  productSku: text('product_sku').notNull(),
  unitPrice: integer('unit_price').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotal: integer('line_total').notNull(),
});

export const emailNotifications = pgTable('email_notifications', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => orders.id, {
    onDelete: 'cascade',
  }),
  trackingCode: text('tracking_code').notNull(),
  recipientEmail: text('recipient_email').notNull(),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  subject: text('subject').notNull(),
  bodyText: text('body_text').notNull(),
  bodyHtml: text('body_html').notNull(),
  deliveryStatus: text('delivery_status').notNull().default('logged'),
  deliveryProvider: text('delivery_provider').notNull().default('internal'),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  brandName: text('brand_name').notNull(),
  heroEyebrow: text('hero_eyebrow').notNull(),
  heroTitle: text('hero_title').notNull(),
  heroSubtitle: text('hero_subtitle').notNull(),
  heroImageUrl: text('hero_image_url').notNull(),
  heroPrimaryCta: text('hero_primary_cta').notNull(),
  heroSecondaryCta: text('hero_secondary_cta').notNull(),
  catalogTitle: text('catalog_title').notNull(),
  catalogSubtitle: text('catalog_subtitle').notNull(),
  trackTitle: text('track_title').notNull(),
  trackSubtitle: text('track_subtitle').notNull(),
  craftTitle: text('craft_title').notNull(),
  craftSubtitle: text('craft_subtitle').notNull(),
  step1Title: text('step1_title').notNull(),
  step1Desc: text('step1_desc').notNull(),
  step2Title: text('step2_title').notNull(),
  step2Desc: text('step2_desc').notNull(),
  step3Title: text('step3_title').notNull(),
  step3Desc: text('step3_desc').notNull(),
  checkoutTitle: text('checkout_title').notNull(),
  checkoutSubtitle: text('checkout_subtitle').notNull(),
  checkoutSuccessBadge: text('checkout_success_badge').notNull(),
  checkoutSuccessHint: text('checkout_success_hint').notNull(),
  footerCopyright: text('footer_copyright').notNull(),
  footerContactEmail: text('footer_contact_email').notNull(),
  adminNotificationEmail: text('admin_notification_email').notNull(),
  emailSenderName: text('email_sender_name').notNull(),
  emailSubjectTemplate: text('email_subject_template').notNull(),
  emailHeaderTitle: text('email_header_title').notNull(),
  emailIntroText: text('email_intro_text').notNull(),
  emailBodyTemplate: text('email_body_template')
    .notNull()
    .default(
      'الرمز الفريد للطلب: {{trackingCode}}\nاسم العميل: {{customerName}}\nالبريد الإلكتروني: {{customerEmail}}\nملاحظات العميل: {{notes}}\n\nتفاصيل المنتجات:\n{{itemsList}}\n\nالإجمالي الكلي: {{totalAmount}} ر.س\nالتاريخ: {{date}}'
    ),
  emailFooterText: text('email_footer_text').notNull(),
  adminWhatsappNumber: text('admin_whatsapp_number')
    .notNull()
    .default('966551892755'),
  whatsappAdminEnabled: boolean('whatsapp_admin_enabled')
    .notNull()
    .default(true),
  whatsappCustomerEnabled: boolean('whatsapp_customer_enabled')
    .notNull()
    .default(true),
  whatsappAdminTemplate: text('whatsapp_admin_template')
    .notNull()
    .default(
      '🔔 *طلب جديد في {{brandName}}*\n\nرقم التتبع: *{{trackingCode}}*\nالعميل: {{customerName}}\nالجوال: {{phone}}\nالبريد: {{customerEmail}}\n\n*المنتجات:*\n{{itemsList}}\n\nالإجمالي: *{{totalAmount}} ر.س*\nملاحظات: {{notes}}'
    ),
  whatsappCustomerTemplate: text('whatsapp_customer_template')
    .notNull()
    .default(
      'مرحباً {{customerName}} 👋\nتم استلام طلبك في *{{brandName}}* بنجاح!\n\nرمز التتبع الخاص بك: *{{trackingCode}}*\nالإجمالي: {{totalAmount}} ر.س\n\nيمكنك متابعة حالة طلبك في أي وقت عبر المتجر باستخدام رمز التتبع.'
    ),
  whatsappStatusTemplate: text('whatsapp_status_template')
    .notNull()
    .default(
      'مرحباً {{customerName}}،\nتم تحديث حالة طلبك رقم *{{trackingCode}}* في *{{brandName}}* إلى: *{{statusLabel}}*\n\nشكراً لتسوقك معنا!'
    ),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const whatsappNotifications = pgTable('whatsapp_notifications', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => orders.id, {
    onDelete: 'cascade',
  }),
  trackingCode: text('tracking_code').notNull(),
  recipientType: text('recipient_type').notNull().default('admin'),
  recipientPhone: text('recipient_phone').notNull(),
  customerName: text('customer_name').notNull(),
  messageBody: text('message_body').notNull(),
  deliveryStatus: text('delivery_status').notNull().default('logged'),
  whapiMessageId: text('whapi_message_id'),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  notifications: many(emailNotifications),
  whatsappNotifications: many(whatsappNotifications),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const emailNotificationsRelations = relations(
  emailNotifications,
  ({ one }) => ({
    order: one(orders, {
      fields: [emailNotifications.orderId],
      references: [orders.id],
    }),
  })
);

export const whatsappNotificationsRelations = relations(
  whatsappNotifications,
  ({ one }) => ({
    order: one(orders, {
      fields: [whatsappNotifications.orderId],
      references: [orders.id],
    }),
  })
);

