import { pool } from './index.ts';

declare global {
  var _nawafDbBootstrapped: boolean | undefined;
  var _nawafDbBootstrapPromise: Promise<void> | undefined;
}

const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS "users" (
  "id" serial PRIMARY KEY NOT NULL,
  "uid" text NOT NULL UNIQUE,
  "email" text NOT NULL,
  "name" text,
  "role" text DEFAULT 'customer' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "products" (
  "id" serial PRIMARY KEY NOT NULL,
  "slug" text NOT NULL UNIQUE,
  "name" text NOT NULL,
  "category" text NOT NULL,
  "description" text NOT NULL,
  "price" integer NOT NULL,
  "stock" integer DEFAULT 0 NOT NULL,
  "sku" text NOT NULL UNIQUE,
  "image_url" text NOT NULL,
  "featured" boolean DEFAULT false NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "orders" (
  "id" serial PRIMARY KEY NOT NULL,
  "tracking_code" text NOT NULL UNIQUE,
  "customer_name" text NOT NULL,
  "customer_email" text NOT NULL,
  "phone" text DEFAULT '' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "total_amount" integer NOT NULL,
  "items_count" integer NOT NULL,
  "notes" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "order_items" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_id" integer NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "product_id" integer REFERENCES "products"("id") ON DELETE SET NULL,
  "product_name" text NOT NULL,
  "product_sku" text NOT NULL,
  "unit_price" integer NOT NULL,
  "quantity" integer NOT NULL,
  "line_total" integer NOT NULL
);

CREATE TABLE IF NOT EXISTS "email_notifications" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_id" integer REFERENCES "orders"("id") ON DELETE CASCADE,
  "tracking_code" text NOT NULL,
  "recipient_email" text NOT NULL,
  "customer_name" text NOT NULL,
  "customer_email" text NOT NULL,
  "subject" text NOT NULL,
  "body_text" text NOT NULL,
  "body_html" text NOT NULL,
  "delivery_status" text DEFAULT 'logged' NOT NULL,
  "delivery_provider" text DEFAULT 'internal' NOT NULL,
  "error_message" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "site_settings" (
  "id" serial PRIMARY KEY NOT NULL,
  "key" text NOT NULL UNIQUE,
  "brand_name" text NOT NULL,
  "hero_eyebrow" text NOT NULL,
  "hero_title" text NOT NULL,
  "hero_subtitle" text NOT NULL,
  "hero_image_url" text NOT NULL,
  "hero_primary_cta" text NOT NULL,
  "hero_secondary_cta" text NOT NULL,
  "catalog_title" text NOT NULL,
  "catalog_subtitle" text NOT NULL,
  "track_title" text NOT NULL,
  "track_subtitle" text NOT NULL,
  "craft_title" text NOT NULL,
  "craft_subtitle" text NOT NULL,
  "step1_title" text NOT NULL,
  "step1_desc" text NOT NULL,
  "step2_title" text NOT NULL,
  "step2_desc" text NOT NULL,
  "step3_title" text NOT NULL,
  "step3_desc" text NOT NULL,
  "checkout_title" text NOT NULL,
  "checkout_subtitle" text NOT NULL,
  "checkout_success_badge" text NOT NULL,
  "checkout_success_hint" text NOT NULL,
  "footer_copyright" text NOT NULL,
  "footer_contact_email" text NOT NULL,
  "admin_notification_email" text NOT NULL,
  "email_sender_name" text NOT NULL,
  "email_subject_template" text NOT NULL,
  "email_header_title" text NOT NULL,
  "email_intro_text" text NOT NULL,
  "email_body_template" text DEFAULT 'الرمز الفريد للطلب: {{trackingCode}}' NOT NULL,
  "email_footer_text" text NOT NULL,
  "admin_whatsapp_number" text DEFAULT '966551892755' NOT NULL,
  "whatsapp_admin_enabled" boolean DEFAULT true NOT NULL,
  "whatsapp_customer_enabled" boolean DEFAULT true NOT NULL,
  "whatsapp_admin_template" text DEFAULT '' NOT NULL,
  "whatsapp_customer_template" text DEFAULT '' NOT NULL,
  "whatsapp_status_template" text DEFAULT '' NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "whatsapp_notifications" (
  "id" serial PRIMARY KEY NOT NULL,
  "order_id" integer REFERENCES "orders"("id") ON DELETE CASCADE,
  "tracking_code" text NOT NULL,
  "recipient_type" text DEFAULT 'admin' NOT NULL,
  "recipient_phone" text NOT NULL,
  "customer_name" text NOT NULL,
  "message_body" text NOT NULL,
  "delivery_status" text DEFAULT 'logged' NOT NULL,
  "whapi_message_id" text,
  "error_message" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);
`;

const REQUIRED_TABLES = [
  'users',
  'products',
  'orders',
  'order_items',
  'email_notifications',
  'site_settings',
  'whatsapp_notifications',
];

export async function ensureDatabaseTables(): Promise<void> {
  if (global._nawafDbBootstrapped) {
    return;
  }

  if (!global._nawafDbBootstrapPromise) {
    global._nawafDbBootstrapPromise = (async () => {
      try {
        const existingCheck = await pool.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count
           FROM information_schema.tables
           WHERE table_schema = 'public'
             AND table_name = ANY($1::text[])`,
          [REQUIRED_TABLES]
        );
        const existingCount = Number(existingCheck.rows[0]?.count ?? 0);
        if (existingCount >= REQUIRED_TABLES.length) {
          global._nawafDbBootstrapped = true;
          return;
        }

        await pool.query(BOOTSTRAP_SQL);
        global._nawafDbBootstrapped = true;
      } finally {
        global._nawafDbBootstrapPromise = undefined;
      }
    })();
  }

  return global._nawafDbBootstrapPromise;
}
