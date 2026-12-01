import { db } from '../db/index.ts';
import { emailNotifications } from '../db/schema.ts';
import { eq } from 'drizzle-orm';
import {
  DEFAULT_SITE_SETTINGS,
  SiteSettingsValues,
  getOrCreateSiteSettings,
  renderEmailTemplate,
} from './site-settings.ts';

export interface OrderEmailItem {
  productName: string;
  productSku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface OrderNotificationPayload {
  orderId: number;
  trackingCode: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  totalAmount: number;
  items: OrderEmailItem[];
  notes?: string | null;
  createdAt: Date;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeSenderDisplayName(name: string): string {
  return name.replace(/[\r\n<>"]/g, '').trim().slice(0, 80) || 'Nawaf Select';
}

export function buildCustomNotificationHtml(params: {
  headerTitle: string;
  trackingCode?: string;
  introText?: string;
  customerName?: string;
  customerEmail?: string;
  phone?: string;
  notes?: string;
  items?: Array<{ productName: string; productSku: string; quantity: number; unitPrice: number; lineTotal: number }>;
  totalAmount?: number;
  footerText?: string;
}) {
  const safeHeader = escapeHtml(params.headerTitle);
  const safeIntro = params.introText ? escapeHtml(params.introText) : '';
  const safeFooter = params.footerText ? escapeHtml(params.footerText) : '';
  const safeCode = params.trackingCode ? escapeHtml(params.trackingCode) : '';
  const safeName = params.customerName ? escapeHtml(params.customerName) : '';
  const safeEmail = params.customerEmail ? escapeHtml(params.customerEmail) : '';
  const safePhone = params.phone ? escapeHtml(params.phone) : '';
  const safeNotes = params.notes ? escapeHtml(params.notes) : 'لا توجد ملاحظات';

  const itemRowsHtml =
    params.items && params.items.length > 0
      ? params.items
          .map(
            (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e5e0;text-align:right;color:#141413;font-weight:600;">${escapeHtml(item.productName)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e5e0;font-family:monospace;text-align:center;color:#57534e;font-size:12px;">${escapeHtml(item.productSku)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e5e0;text-align:center;color:#141413;">${item.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e5e5e0;text-align:left;color:#9a3412;font-weight:bold;direction:ltr;">${item.lineTotal.toLocaleString('en-US')} ر.س</td>
      </tr>`
          )
          .join('')
      : '';

  return `
  <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#fafaf9;padding:28px;color:#141413;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e0;border-radius:12px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.05);">
      <div style="background:#141413;color:#ffffff;padding:24px;">
        <p style="margin:0;font-size:13px;color:#d6d3d1;">${safeHeader}</p>
        ${safeCode ? `<h1 style="margin:8px 0 0;font-size:22px;letter-spacing:-0.5px;">الرمز الفريد: <span style="font-family:monospace;color:#fdba74;">${safeCode}</span></h1>` : ''}
      </div>
      <div style="padding:24px;">
        ${safeIntro ? `<p style="margin:0 0 20px;font-size:14px;color:#57534e;line-height:1.7;">${safeIntro}</p>` : ''}
        
        <div style="background:#fafaf9;border:1px solid #e5e5e0;border-radius:10px;padding:16px;margin-bottom:20px;">
          <h2 style="margin:0 0 10px;font-size:15px;color:#141413;border-bottom:1px solid #e5e5e0;padding-bottom:8px;">بيانات العميل</h2>
          <p style="margin:6px 0;font-size:14px;"><strong>اسم العميل:</strong> ${safeName}</p>
          <p style="margin:6px 0;font-size:14px;"><strong>البريد الإلكتروني:</strong> <span style="font-family:monospace;">${safeEmail}</span></p>
          <p style="margin:6px 0;font-size:14px;"><strong>رقم الجوال:</strong> <span style="font-family:monospace;direction:ltr;unicode-bidi:embed;">${safePhone}</span></p>
          <p style="margin:6px 0;font-size:14px;"><strong>ملاحظات الطلب:</strong> ${safeNotes}</p>
        </div>

        ${
          itemRowsHtml
            ? `
        <h2 style="margin:0 0 10px;font-size:15px;color:#141413;">المنتجات المطلوبة</h2>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
          <thead>
            <tr style="background:#f4f4f1;color:#57534e;">
              <th style="padding:10px 12px;text-align:right;font-weight:600;">المنتج</th>
              <th style="padding:10px 12px;text-align:center;font-weight:600;">الرمز SKU</th>
              <th style="padding:10px 12px;text-align:center;font-weight:600;">الكمية</th>
              <th style="padding:10px 12px;text-align:left;font-weight:600;">الإجمالي</th>
            </tr>
          </thead>
          <tbody>${itemRowsHtml}</tbody>
        </table>`
            : ''
        }

        ${
          params.totalAmount !== undefined
            ? `
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;font-size:16px;font-weight:bold;">
          <span style="color:#92400e;">الإجمالي الكلي (طلب بدون دفع):</span>
          <span style="color:#9a3412;direction:ltr;">${params.totalAmount.toLocaleString('en-US')} ر.س</span>
        </div>`
            : ''
        }

        ${safeFooter ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e5e5e0;font-size:12px;color:#57534e;line-height:1.6;">${safeFooter}</p>` : ''}
      </div>
    </div>
  </div>`;
}

export function buildOrderNotificationContent(
  payload: OrderNotificationPayload,
  settings: SiteSettingsValues = DEFAULT_SITE_SETTINGS
) {
  const recipientEmail =
    settings.adminNotificationEmail?.trim() ||
    DEFAULT_SITE_SETTINGS.adminNotificationEmail;

  const itemLinesText = payload.items
    .map(
      (item, index) =>
        `${index + 1}. ${item.productName} (${item.productSku}) | الكمية: ${item.quantity} | السعر: ${item.unitPrice} ر.س | المجموع: ${item.lineTotal} ر.س`
    )
    .join('\n');

  const templateVars: Record<string, string | number> = {
    trackingCode: payload.trackingCode,
    customerName: payload.customerName,
    customerEmail: payload.customerEmail,
    phone: payload.phone,
    totalAmount: payload.totalAmount,
    itemsCount: payload.items.reduce((sum, item) => sum + item.quantity, 0),
    itemsList: itemLinesText,
    notes: payload.notes || 'لا توجد ملاحظات',
    brandName: settings.brandName,
    date: payload.createdAt.toLocaleString('ar-SA'),
  };

  const subject = renderEmailTemplate(
    settings.emailSubjectTemplate || DEFAULT_SITE_SETTINGS.emailSubjectTemplate,
    templateVars
  );
  const headerTitle = renderEmailTemplate(
    settings.emailHeaderTitle || DEFAULT_SITE_SETTINGS.emailHeaderTitle,
    templateVars
  );
  const introText = renderEmailTemplate(
    settings.emailIntroText || DEFAULT_SITE_SETTINGS.emailIntroText,
    templateVars
  );
  const bodyTemplateRendered = renderEmailTemplate(
    settings.emailBodyTemplate || DEFAULT_SITE_SETTINGS.emailBodyTemplate,
    templateVars
  );
  const footerText = renderEmailTemplate(
    settings.emailFooterText || DEFAULT_SITE_SETTINGS.emailFooterText,
    templateVars
  );

  const bodyText = [headerTitle, introText, '', bodyTemplateRendered, '', footerText]
    .filter((line) => line !== null)
    .join('\n');

  const bodyHtml = buildCustomNotificationHtml({
    headerTitle,
    trackingCode: payload.trackingCode,
    introText,
    customerName: payload.customerName,
    customerEmail: payload.customerEmail,
    phone: payload.phone,
    notes: payload.notes || undefined,
    items: payload.items,
    totalAmount: payload.totalAmount,
    footerText,
  });

  return { recipientEmail, subject, bodyText, bodyHtml };
}

async function sendViaResend(params: {
  senderName: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{
  status: 'sent' | 'logged_awaiting_resend' | 'failed';
  provider: string;
  error?: string;
}> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (!resendKey) {
    return { status: 'logged_awaiting_resend', provider: 'resend' };
  }

  const safeSender = sanitizeSenderDisplayName(params.senderName);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${safeSender} <onboarding@resend.dev>`,
        to: [params.to],
        subject: params.subject,
        text: params.text,
        html: params.html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      return {
        status: 'failed',
        provider: 'resend',
        error: `Resend HTTP ${res.status}: ${errBody.slice(0, 240)}`,
      };
    }

    return { status: 'sent', provider: 'resend' };
  } catch (error) {
    return {
      status: 'failed',
      provider: 'resend',
      error: error instanceof Error ? error.message : 'Resend request failed',
    };
  }
}

export async function dispatchAdminOrderNotification(
  payload: OrderNotificationPayload
) {
  const settings = await getOrCreateSiteSettings();
  const { recipientEmail, subject, bodyText, bodyHtml } =
    buildOrderNotificationContent(payload, settings);

  const delivery = await sendViaResend({
    senderName: settings.emailSenderName,
    to: recipientEmail,
    subject,
    text: bodyText,
    html: bodyHtml,
  });

  const [saved] = await db
    .insert(emailNotifications)
    .values({
      orderId: payload.orderId,
      trackingCode: payload.trackingCode,
      recipientEmail,
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      subject,
      bodyText,
      bodyHtml,
      deliveryStatus: delivery.status,
      deliveryProvider: delivery.provider,
      errorMessage: delivery.error || null,
    })
    .returning();

  return saved;
}

export async function updateNotificationMessage(
  notificationId: number,
  updates: {
    recipientEmail?: string;
    subject?: string;
    bodyText?: string;
  }
) {
  const [existing] = await db
    .select()
    .from(emailNotifications)
    .where(eq(emailNotifications.id, notificationId));

  if (!existing) return null;

  const settings = await getOrCreateSiteSettings();
  const nextRecipient =
    updates.recipientEmail?.trim() || existing.recipientEmail;
  const nextSubject = updates.subject?.trim() || existing.subject;
  const nextBodyText = updates.bodyText?.trim() || existing.bodyText;

  const nextBodyHtml = buildCustomNotificationHtml({
    headerTitle: `${settings.brandName} — ${nextSubject}`,
    trackingCode: existing.trackingCode,
    introText: 'تعديل يدوي لتنبيه الطلب',
    customerName: existing.customerName,
    customerEmail: existing.customerEmail,
    footerText: settings.emailFooterText,
  });

  const [updated] = await db
    .update(emailNotifications)
    .set({
      recipientEmail: nextRecipient,
      subject: nextSubject,
      bodyText: nextBodyText,
      bodyHtml: nextBodyHtml,
    })
    .where(eq(emailNotifications.id, notificationId))
    .returning();

  return updated ?? null;
}

export async function resendNotificationViaResend(notificationId: number) {
  const [existing] = await db
    .select()
    .from(emailNotifications)
    .where(eq(emailNotifications.id, notificationId));

  if (!existing) return null;

  const settings = await getOrCreateSiteSettings();
  const recipientEmail =
    existing.recipientEmail?.trim() || settings.adminNotificationEmail;

  const delivery = await sendViaResend({
    senderName: settings.emailSenderName,
    to: recipientEmail,
    subject: existing.subject,
    text: existing.bodyText,
    html: existing.bodyHtml,
  });

  const [updated] = await db
    .update(emailNotifications)
    .set({
      recipientEmail,
      deliveryStatus: delivery.status,
      deliveryProvider: delivery.provider,
      errorMessage: delivery.error || null,
    })
    .where(eq(emailNotifications.id, notificationId))
    .returning();

  return updated;
}

export async function markNotificationAsRead(notificationId: number) {
  const [updated] = await db
    .update(emailNotifications)
    .set({
      deliveryStatus: 'read',
    })
    .where(eq(emailNotifications.id, notificationId))
    .returning();

  return updated ?? null;
}
