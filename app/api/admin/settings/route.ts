import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '@/src/db/index.ts';
import { siteSettings } from '@/src/db/schema.ts';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import {
  DEFAULT_SITE_SETTINGS,
  SiteSettingsValues,
  getOrCreateSiteSettings,
} from '@/src/lib/site-settings.ts';
import { normalizeWhatsappNumber } from '@/src/lib/whatsapp.ts';

export const dynamic = 'force-dynamic';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSafeImageUrl(url: string): boolean {
  if (url.startsWith('/images/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

type StringSettingKey = Exclude<
  keyof SiteSettingsValues,
  'whatsappAdminEnabled' | 'whatsappCustomerEnabled'
>;

type BooleanSettingKey = 'whatsappAdminEnabled' | 'whatsappCustomerEnabled';

const STRING_KEYS: StringSettingKey[] = [
  'brandName',
  'heroEyebrow',
  'heroTitle',
  'heroSubtitle',
  'heroImageUrl',
  'heroPrimaryCta',
  'heroSecondaryCta',
  'catalogTitle',
  'catalogSubtitle',
  'trackTitle',
  'trackSubtitle',
  'craftTitle',
  'craftSubtitle',
  'step1Title',
  'step1Desc',
  'step2Title',
  'step2Desc',
  'step3Title',
  'step3Desc',
  'checkoutTitle',
  'checkoutSubtitle',
  'checkoutSuccessBadge',
  'checkoutSuccessHint',
  'footerCopyright',
  'footerContactEmail',
  'adminNotificationEmail',
  'emailSenderName',
  'emailSubjectTemplate',
  'emailHeaderTitle',
  'emailIntroText',
  'emailBodyTemplate',
  'emailFooterText',
  'adminWhatsappNumber',
  'whatsappAdminTemplate',
  'whatsappCustomerTemplate',
  'whatsappStatusTemplate',
];

const BOOLEAN_KEYS: BooleanSettingKey[] = [
  'whatsappAdminEnabled',
  'whatsappCustomerEnabled',
];

export async function GET(request: Request) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بالوصول إلى الإعدادات.' },
      { status: 401 }
    );
  }

  try {
    const settings = await getOrCreateSiteSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Failed to fetch site settings:', error);
    return NextResponse.json(
      { error: 'تعذر تحميل إعدادات الموقع.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بتعديل إعدادات الموقع.' },
      { status: 401 }
    );
  }

  try {
    const current = await getOrCreateSiteSettings();
    const body = (await request.json()) as Record<string, unknown>;

    if (body.resetToDefaults === true) {
      const [resetRow] = await db
        .update(siteSettings)
        .set({
          ...DEFAULT_SITE_SETTINGS,
          updatedAt: new Date(),
        })
        .where(eq(siteSettings.id, current.id))
        .returning();

      return NextResponse.json({ settings: resetRow });
    }

    const updates: Partial<SiteSettingsValues> = {};
    for (const key of STRING_KEYS) {
      const raw = body[key];
      if (raw === undefined) continue;
      if (typeof raw !== 'string') {
        return NextResponse.json(
          { error: `القيمة المدخلة للحقل ${key} غير صالحة.` },
          { status: 400 }
        );
      }
      const trimmed = raw.trim();
      const maxLen =
        key === 'emailBodyTemplate' ||
        key === 'whatsappAdminTemplate' ||
        key === 'whatsappCustomerTemplate' ||
        key === 'whatsappStatusTemplate'
          ? 4000
          : 1500;
      if (!trimmed || trimmed.length > maxLen) {
        return NextResponse.json(
          { error: `الحقل (${key}) يجب أن يكون بين 1 و${maxLen} حرف.` },
          { status: 400 }
        );
      }
      updates[key] = trimmed;
    }

    for (const key of BOOLEAN_KEYS) {
      const raw = body[key];
      if (raw === undefined) continue;
      if (typeof raw !== 'boolean') {
        return NextResponse.json(
          { error: `القيمة المدخلة للحقل ${key} يجب أن تكون true أو false.` },
          { status: 400 }
        );
      }
      updates[key] = raw;
    }

    if (updates.adminWhatsappNumber !== undefined) {
      const normalizedWa = normalizeWhatsappNumber(updates.adminWhatsappNumber);
      if (!normalizedWa) {
        return NextResponse.json(
          {
            error:
              'رقم واتساب الإدارة غير صالح. استخدم الصيغة الدولية مثل 966551892755 أو 0551892755.',
          },
          { status: 400 }
        );
      }
      updates.adminWhatsappNumber = normalizedWa;
    }

    if (
      updates.adminNotificationEmail &&
      !EMAIL_REGEX.test(updates.adminNotificationEmail)
    ) {
      return NextResponse.json(
        { error: 'صيغة البريد الإلكتروني المستقبل للإشعارات غير صحيحة.' },
        { status: 400 }
      );
    }

    if (
      updates.footerContactEmail &&
      !EMAIL_REGEX.test(updates.footerContactEmail)
    ) {
      return NextResponse.json(
        { error: 'صيغة البريد الإلكتروني للتواصل غير صحيحة.' },
        { status: 400 }
      );
    }

    if (updates.heroImageUrl && !isSafeImageUrl(updates.heroImageUrl)) {
      return NextResponse.json(
        { error: 'رابط صورة الواجهة غير صالح.' },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(siteSettings)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(siteSettings.id, current.id))
      .returning();

    return NextResponse.json({ settings: updated });
  } catch (error) {
    console.error('Failed to update site settings:', error);
    return NextResponse.json(
      { error: 'تعذر حفظ إعدادات الموقع.' },
      { status: 500 }
    );
  }
}
