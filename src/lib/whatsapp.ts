import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { whatsappNotifications } from '../db/schema.ts';
import type { OrderNotificationPayload } from './mailer.ts';
import { getOrCreateSiteSettings, renderEmailTemplate } from './site-settings.ts';
import { ORDER_STATUS_LABELS, type OrderStatus } from '../types/store.ts';

const WHAPI_ENDPOINT = 'https://gate.whapi.cloud/messages/text';

export function normalizeWhatsappNumber(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Normalize Saudi local mobile numbers (05XXXXXXXX -> 9665XXXXXXXX, 5XXXXXXXX -> 9665XXXXXXXX)
  if (digits.length === 10 && digits.startsWith('05')) {
    digits = `966${digits.slice(1)}`;
  } else if (digits.length === 9 && digits.startsWith('5')) {
    digits = `966${digits}`;
  }

  if (!/^[1-9]\d{7,14}$/.test(digits)) {
    return null;
  }

  return digits;
}

export interface WhapiSendResult {
  status: 'sent' | 'logged_awaiting_whapi' | 'failed';
  provider: 'whapi.cloud';
  messageId?: string | null;
  error?: string | null;
}

export async function sendViaWhapi(params: {
  to: string;
  body: string;
}): Promise<WhapiSendResult> {
  const token = process.env.WHAPI_API_TOKEN?.trim();
  if (!token) {
    return {
      status: 'logged_awaiting_whapi',
      provider: 'whapi.cloud',
      messageId: null,
      error: null,
    };
  }

  const normalizedTo = normalizeWhatsappNumber(params.to);
  if (!normalizedTo) {
    return {
      status: 'failed',
      provider: 'whapi.cloud',
      messageId: null,
      error: 'رقم الجوال غير صالح لإرسال رسالة واتساب (تأكد من رمز الدولة).',
    };
  }

  try {
    const res = await fetch(WHAPI_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        to: normalizedTo,
        body: params.body,
        typing_time: 0,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const rawText = await res.text();
    interface WhapiResponse {
      sent?: boolean;
      message?: { id?: string };
      error?: { message?: string } | string;
    }
    let parsed: WhapiResponse | null = null;

    try {
      parsed = rawText ? (JSON.parse(rawText) as WhapiResponse) : null;
    } catch {
      parsed = null;
    }

    if (!res.ok) {
      const apiErr =
        typeof parsed?.error === 'string'
          ? parsed.error
          : parsed?.error?.message || rawText.slice(0, 220);
      return {
        status: 'failed',
        provider: 'whapi.cloud',
        messageId: null,
        error: `Whapi HTTP ${res.status}: ${apiErr || 'تعذر الإرسال'}`,
      };
    }

    if (parsed?.sent === false || parsed?.error) {
      const apiErr =
        typeof parsed?.error === 'string'
          ? parsed.error
          : parsed?.error?.message || 'رفض Whapi إرسال الرسالة.';
      return {
        status: 'failed',
        provider: 'whapi.cloud',
        messageId: null,
        error: apiErr,
      };
    }

    return {
      status: 'sent',
      provider: 'whapi.cloud',
      messageId: parsed?.message?.id ? String(parsed.message.id) : null,
      error: null,
    };
  } catch (error) {
    return {
      status: 'failed',
      provider: 'whapi.cloud',
      messageId: null,
      error:
        error instanceof Error
          ? error.message
          : 'فشل الاتصال بخدمة Whapi.cloud.',
    };
  }
}

export async function dispatchWhatsappOrderNotifications(
  payload: OrderNotificationPayload
) {
  const settings = await getOrCreateSiteSettings();
  const itemLinesText = payload.items
    .map(
      (item, index) =>
        `${index + 1}. ${item.productName} × ${item.quantity} — ${item.lineTotal.toLocaleString('en-US')} ر.س`
    )
    .join('\n');

  const templateVars: Record<string, string | number> = {
    trackingCode: payload.trackingCode,
    customerName: payload.customerName,
    customerEmail: payload.customerEmail,
    phone: payload.phone,
    totalAmount: payload.totalAmount.toLocaleString('en-US'),
    itemsCount: payload.items.reduce((sum, item) => sum + item.quantity, 0),
    itemsList: itemLinesText,
    notes: payload.notes || 'لا توجد ملاحظات',
    brandName: settings.brandName,
    date: payload.createdAt.toLocaleString('ar-SA'),
    statusLabel: ORDER_STATUS_LABELS.pending,
  };

  const savedRows = [];

  if (settings.whatsappAdminEnabled) {
    const adminPhone =
      normalizeWhatsappNumber(settings.adminWhatsappNumber) ||
      settings.adminWhatsappNumber.trim();
    const messageBody = renderEmailTemplate(
      settings.whatsappAdminTemplate,
      templateVars
    );
    const delivery = await sendViaWhapi({
      to: adminPhone,
      body: messageBody,
    });

    const [savedAdmin] = await db
      .insert(whatsappNotifications)
      .values({
        orderId: payload.orderId,
        trackingCode: payload.trackingCode,
        recipientType: 'admin',
        recipientPhone: adminPhone,
        customerName: payload.customerName,
        messageBody,
        deliveryStatus: delivery.status,
        whapiMessageId: delivery.messageId ?? null,
        errorMessage: delivery.error ?? null,
      })
      .returning();

    if (savedAdmin) {
      savedRows.push(savedAdmin);
    }
  }

  if (settings.whatsappCustomerEnabled && payload.phone?.trim()) {
    const customerPhone =
      normalizeWhatsappNumber(payload.phone) || payload.phone.trim();
    const messageBody = renderEmailTemplate(
      settings.whatsappCustomerTemplate,
      templateVars
    );
    const delivery = await sendViaWhapi({
      to: customerPhone,
      body: messageBody,
    });

    const [savedCustomer] = await db
      .insert(whatsappNotifications)
      .values({
        orderId: payload.orderId,
        trackingCode: payload.trackingCode,
        recipientType: 'customer',
        recipientPhone: customerPhone,
        customerName: payload.customerName,
        messageBody,
        deliveryStatus: delivery.status,
        whapiMessageId: delivery.messageId ?? null,
        errorMessage: delivery.error ?? null,
      })
      .returning();

    if (savedCustomer) {
      savedRows.push(savedCustomer);
    }
  }

  return savedRows;
}

export async function dispatchWhatsappStatusUpdate(order: {
  id: number;
  trackingCode: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  totalAmount: number;
  status: string;
  notes: string | null;
}) {
  const settings = await getOrCreateSiteSettings();
  if (!settings.whatsappCustomerEnabled || !order.phone?.trim()) {
    return null;
  }

  const customerPhone =
    normalizeWhatsappNumber(order.phone) || order.phone.trim();
  const statusLabel =
    ORDER_STATUS_LABELS[order.status as OrderStatus] || order.status;

  const messageBody = renderEmailTemplate(settings.whatsappStatusTemplate, {
    trackingCode: order.trackingCode,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    phone: customerPhone,
    totalAmount: order.totalAmount.toLocaleString('en-US'),
    notes: order.notes || 'لا توجد ملاحظات',
    brandName: settings.brandName,
    date: new Date().toLocaleString('ar-SA'),
    statusLabel,
  });

  const delivery = await sendViaWhapi({
    to: customerPhone,
    body: messageBody,
  });

  const [saved] = await db
    .insert(whatsappNotifications)
    .values({
      orderId: order.id,
      trackingCode: order.trackingCode,
      recipientType: 'customer',
      recipientPhone: customerPhone,
      customerName: order.customerName,
      messageBody,
      deliveryStatus: delivery.status,
      whapiMessageId: delivery.messageId ?? null,
      errorMessage: delivery.error ?? null,
    })
    .returning();

  return saved ?? null;
}

export async function resendWhatsappNotification(notificationId: number) {
  const [existing] = await db
    .select()
    .from(whatsappNotifications)
    .where(eq(whatsappNotifications.id, notificationId));

  if (!existing) return null;

  const delivery = await sendViaWhapi({
    to: existing.recipientPhone,
    body: existing.messageBody,
  });

  const [updated] = await db
    .update(whatsappNotifications)
    .set({
      deliveryStatus: delivery.status,
      whapiMessageId: delivery.messageId ?? existing.whapiMessageId,
      errorMessage: delivery.error ?? null,
    })
    .where(eq(whatsappNotifications.id, notificationId))
    .returning();

  return updated ?? null;
}

export async function sendWhatsappTestMessage(targetPhone?: string) {
  const settings = await getOrCreateSiteSettings();
  const rawPhone = targetPhone?.trim() || settings.adminWhatsappNumber;
  const normalizedPhone = normalizeWhatsappNumber(rawPhone);

  if (!normalizedPhone) {
    throw new Error(
      'رقم الواتساب غير صالح. أدخل الرقم بصيغة دولية مثل 966551892755 أو 0551892755.'
    );
  }

  const messageBody = `✅ رسالة تجريبية من متجر *${settings.brandName}*\nتم اختبار ربط إشعارات واتساب عبر Whapi.cloud بنجاح.\nالتاريخ: ${new Date().toLocaleString('ar-SA')}`;

  const delivery = await sendViaWhapi({
    to: normalizedPhone,
    body: messageBody,
  });

  const [saved] = await db
    .insert(whatsappNotifications)
    .values({
      orderId: null,
      trackingCode: 'TEST-WHAPI',
      recipientType: 'test',
      recipientPhone: normalizedPhone,
      customerName: 'اختبار الإدارة',
      messageBody,
      deliveryStatus: delivery.status,
      whapiMessageId: delivery.messageId ?? null,
      errorMessage: delivery.error ?? null,
    })
    .returning();

  return { notification: saved, delivery };
}
