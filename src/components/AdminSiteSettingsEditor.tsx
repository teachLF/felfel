'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  RotateCcw,
  Save,
  Send,
  AlertTriangle,
} from 'lucide-react';
import { STUDIO_IMAGE_PRESETS, SiteSettings } from '@/src/types/store.ts';
import {
  DEFAULT_SITE_SETTINGS,
  SiteSettingsValues,
} from '@/src/lib/site-settings-defaults.ts';

interface AdminSiteSettingsEditorProps {
  authToken: string;
  initialSettings: SiteSettings;
  initialSectionTab?: 'storefront' | 'email' | 'whatsapp';
  whapiConfigured?: boolean;
  onSaved: (updated: SiteSettings) => void;
  onTestWhatsappSent?: () => void;
  onSuccessMessage: (message: string) => void;
  onErrorMessage: (message: string) => void;
}

const TEMPLATE_TOKENS = [
  { token: '{{trackingCode}}', label: 'الرمز الفريد' },
  { token: '{{customerName}}', label: 'اسم العميل' },
  { token: '{{phone}}', label: 'رقم الجوال' },
  { token: '{{customerEmail}}', label: 'بريد العميل' },
  { token: '{{itemsList}}', label: 'تفاصيل المنتجات' },
  { token: '{{totalAmount}}', label: 'الإجمالي' },
  { token: '{{notes}}', label: 'الملاحظات' },
  { token: '{{brandName}}', label: 'اسم المتجر' },
  { token: '{{statusLabel}}', label: 'حالة الطلب' },
  { token: '{{date}}', label: 'التاريخ' },
];

export function AdminSiteSettingsEditor({
  authToken,
  initialSettings,
  initialSectionTab = 'storefront',
  whapiConfigured = false,
  onSaved,
  onTestWhatsappSent,
  onSuccessMessage,
  onErrorMessage,
}: AdminSiteSettingsEditorProps) {
  const [form, setForm] = useState<SiteSettingsValues>({
    brandName: initialSettings.brandName,
    heroEyebrow: initialSettings.heroEyebrow,
    heroTitle: initialSettings.heroTitle,
    heroSubtitle: initialSettings.heroSubtitle,
    heroImageUrl: initialSettings.heroImageUrl,
    heroPrimaryCta: initialSettings.heroPrimaryCta,
    heroSecondaryCta: initialSettings.heroSecondaryCta,
    catalogTitle: initialSettings.catalogTitle,
    catalogSubtitle: initialSettings.catalogSubtitle,
    trackTitle: initialSettings.trackTitle,
    trackSubtitle: initialSettings.trackSubtitle,
    craftTitle: initialSettings.craftTitle,
    craftSubtitle: initialSettings.craftSubtitle,
    step1Title: initialSettings.step1Title,
    step1Desc: initialSettings.step1Desc,
    step2Title: initialSettings.step2Title,
    step2Desc: initialSettings.step2Desc,
    step3Title: initialSettings.step3Title,
    step3Desc: initialSettings.step3Desc,
    checkoutTitle: initialSettings.checkoutTitle,
    checkoutSubtitle: initialSettings.checkoutSubtitle,
    checkoutSuccessBadge: initialSettings.checkoutSuccessBadge,
    checkoutSuccessHint: initialSettings.checkoutSuccessHint,
    footerCopyright: initialSettings.footerCopyright,
    footerContactEmail: initialSettings.footerContactEmail,
    adminNotificationEmail: initialSettings.adminNotificationEmail,
    emailSenderName: initialSettings.emailSenderName,
    emailSubjectTemplate: initialSettings.emailSubjectTemplate,
    emailHeaderTitle: initialSettings.emailHeaderTitle,
    emailIntroText: initialSettings.emailIntroText,
    emailBodyTemplate:
      initialSettings.emailBodyTemplate ||
      DEFAULT_SITE_SETTINGS.emailBodyTemplate,
    emailFooterText: initialSettings.emailFooterText,
    adminWhatsappNumber:
      initialSettings.adminWhatsappNumber ||
      DEFAULT_SITE_SETTINGS.adminWhatsappNumber,
    whatsappAdminEnabled:
      initialSettings.whatsappAdminEnabled ??
      DEFAULT_SITE_SETTINGS.whatsappAdminEnabled,
    whatsappCustomerEnabled:
      initialSettings.whatsappCustomerEnabled ??
      DEFAULT_SITE_SETTINGS.whatsappCustomerEnabled,
    whatsappAdminTemplate:
      initialSettings.whatsappAdminTemplate ||
      DEFAULT_SITE_SETTINGS.whatsappAdminTemplate,
    whatsappCustomerTemplate:
      initialSettings.whatsappCustomerTemplate ||
      DEFAULT_SITE_SETTINGS.whatsappCustomerTemplate,
    whatsappStatusTemplate:
      initialSettings.whatsappStatusTemplate ||
      DEFAULT_SITE_SETTINGS.whatsappStatusTemplate,
  });

  const [sectionTab, setSectionTab] = useState<
    'storefront' | 'email' | 'whatsapp'
  >(initialSectionTab);
  const [saving, setSaving] = useState(false);
  const [testingWhatsapp, setTestingWhatsapp] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const updateField = <K extends keyof SiteSettingsValues>(
    key: K,
    value: SiteSettingsValues[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as {
        settings?: SiteSettings;
        error?: string;
      };
      if (!res.ok || !json.settings) {
        throw new Error(json.error || 'تعذر حفظ إعدادات الموقع والبريد.');
      }
      onSaved(json.settings);
      onSuccessMessage(
        'تم حفظ جميع التعديلات وتطبيقها على الموقع ورسائل البريد فوراً.'
      );
    } catch (err) {
      onErrorMessage(
        err instanceof Error ? err.message : 'تعذر حفظ التعديلات.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ resetToDefaults: true }),
      });
      const json = (await res.json()) as {
        settings?: SiteSettings;
        error?: string;
      };
      if (!res.ok || !json.settings) {
        throw new Error(json.error || 'تعذر استعادة الإعدادات الافتراضية.');
      }
      setForm(DEFAULT_SITE_SETTINGS);
      setConfirmReset(false);
      onSaved(json.settings);
      onSuccessMessage('تمت استعادة النصوص والإعدادات الافتراضية بنجاح.');
    } catch (err) {
      onErrorMessage(
        err instanceof Error ? err.message : 'تعذر استعادة الإعدادات.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTestWhatsapp = async () => {
    setTestingWhatsapp(true);
    try {
      const res = await fetch('/api/admin/whatsapp/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ phone: form.adminWhatsappNumber }),
      });
      const json = (await res.json()) as {
        delivery?: { status?: string; error?: string | null };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر إرسال رسالة الاختبار عبر واتساب.');
      }
      onTestWhatsappSent?.();
      if (json.delivery?.status === 'sent') {
        onSuccessMessage(
          `تم إرسال رسالة واتساب تجريبية بنجاح إلى ${form.adminWhatsappNumber} عبر Whapi.cloud.`
        );
      } else if (json.delivery?.status === 'logged_awaiting_whapi') {
        onErrorMessage(
          'تم تسجيل الرسالة، لكن لم يتم العثور على WHAPI_API_TOKEN في Secrets لإرسالها فعلياً.'
        );
      } else {
        onErrorMessage(
          json.delivery?.error || 'تعذر إرسال رسالة الاختبار عبر Whapi.cloud.'
        );
      }
    } catch (err) {
      onErrorMessage(
        err instanceof Error ? err.message : 'تعذر اختبار واتساب.'
      );
    } finally {
      setTestingWhatsapp(false);
    }
  };

  const previewVars: Record<string, string> = {
    trackingCode: 'NW-84F2-91C0',
    customerName: 'خالد السبيعي',
    phone: '966501234567',
    customerEmail: 'khalid@example.com',
    itemsList: '1. سماعات استوديو أوبسيديان × 1 — 1,290 ر.س',
    totalAmount: '1,290',
    notes: 'التوصيل مساءً',
    brandName: form.brandName,
    statusLabel: 'جاري التجهيز',
    date: '٢٠٢٦/١٢/٠١',
  };

  const applyPreviewVars = (str: string) =>
    str.replace(/\{\{(\w+)\}\}/g, (m, k: string) => previewVars[k] ?? m);

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Top Action Header */}
      <div className="bg-white border border-[#e5e5e0] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#141413]">
            تخصيص الموقع ورسائل البريد وواتساب
          </h3>
          <p className="text-xs text-[#57534e] mt-1">
            عدّل نصوص المتجر وإشعارات البريد وقوالب رسائل واتساب المرتبطة بـ
            Whapi.cloud.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-[#f4f4f1] rounded-lg">
            <button
              type="button"
              onClick={() => setSectionTab('storefront')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                sectionTab === 'storefront'
                  ? 'bg-white text-[#141413] shadow-sm'
                  : 'text-[#57534e] hover:text-[#141413]'
              }`}
            >
              نصوص المتجر والواجهة
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('whatsapp')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                sectionTab === 'whatsapp'
                  ? 'bg-white text-[#141413] shadow-sm'
                  : 'text-[#57534e] hover:text-[#141413]'
              }`}
            >
              إشعارات واتساب
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('email')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                sectionTab === 'email'
                  ? 'bg-white text-[#141413] shadow-sm'
                  : 'text-[#57534e] hover:text-[#141413]'
              }`}
            >
              البريد الإلكتروني
            </button>
          </div>

          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={saving}
                onClick={handleResetDefaults}
                className="px-3 py-2 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              >
                تأكيد الاستعادة
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-xs rounded-lg border border-[#e5e5e0] text-[#57534e] cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#57534e] hover:text-[#141413] hover:bg-[#f4f4f1] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الافتراضي</span>
            </button>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#9a3412] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
          </button>
        </div>
      </div>

      {sectionTab === 'storefront' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Brand & Hero */}
          <div className="bg-white border border-[#e5e5e0] rounded-xl p-6 space-y-4">
            <h4 className="text-sm font-bold text-[#141413] pb-3 border-b border-[#e5e5e0]">
              الهوية والواجهة الرئيسية
            </h4>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                اسم المتجر (الشعار النصي)
              </label>
              <input
                type="text"
                required
                value={form.brandName}
                onChange={(e) => updateField('brandName', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                السطر التعريفي العلوي
              </label>
              <input
                type="text"
                required
                value={form.heroEyebrow}
                onChange={(e) => updateField('heroEyebrow', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                العنوان الرئيسي للواجهة
              </label>
              <input
                type="text"
                required
                value={form.heroTitle}
                onChange={(e) => updateField('heroTitle', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                النص التوضيحي للواجهة
              </label>
              <textarea
                rows={3}
                required
                value={form.heroSubtitle}
                onChange={(e) => updateField('heroSubtitle', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  نص الزر الرئيسي
                </label>
                <input
                  type="text"
                  required
                  value={form.heroPrimaryCta}
                  onChange={(e) =>
                    updateField('heroPrimaryCta', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  نص الزر الثانوي
                </label>
                <input
                  type="text"
                  required
                  value={form.heroSecondaryCta}
                  onChange={(e) =>
                    updateField('heroSecondaryCta', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                صورة الواجهة الرئيسية
              </label>
              <select
                value={
                  STUDIO_IMAGE_PRESETS.some((p) => p.url === form.heroImageUrl)
                    ? form.heroImageUrl
                    : 'custom'
                }
                onChange={(e) => {
                  if (e.target.value !== 'custom') {
                    updateField('heroImageUrl', e.target.value);
                  }
                }}
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg mb-2 bg-white focus:outline-none focus:border-[#141413]"
              >
                {STUDIO_IMAGE_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
                <option value="custom">رابط صورة مخصص</option>
              </select>
              <input
                type="text"
                required
                value={form.heroImageUrl}
                onChange={(e) => updateField('heroImageUrl', e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-mono border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          {/* Catalog, Tracker, Checkout & Footer */}
          <div className="bg-white border border-[#e5e5e0] rounded-xl p-6 space-y-4">
            <h4 className="text-sm font-bold text-[#141413] pb-3 border-b border-[#e5e5e0]">
              عناوين الأقسام والسلة والتذييل
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  عنوان قسم المنتجات
                </label>
                <input
                  type="text"
                  required
                  value={form.catalogTitle}
                  onChange={(e) => updateField('catalogTitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  وصف قسم المنتجات
                </label>
                <input
                  type="text"
                  required
                  value={form.catalogSubtitle}
                  onChange={(e) =>
                    updateField('catalogSubtitle', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  عنوان قسم تتبع الطلب
                </label>
                <input
                  type="text"
                  required
                  value={form.trackTitle}
                  onChange={(e) => updateField('trackTitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  وصف قسم تتبع الطلب
                </label>
                <input
                  type="text"
                  required
                  value={form.trackSubtitle}
                  onChange={(e) => updateField('trackSubtitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  عنوان نموذج السلة
                </label>
                <input
                  type="text"
                  required
                  value={form.checkoutTitle}
                  onChange={(e) => updateField('checkoutTitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  وصف نموذج السلة
                </label>
                <input
                  type="text"
                  required
                  value={form.checkoutSubtitle}
                  onChange={(e) =>
                    updateField('checkoutSubtitle', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  رسالة نجاح الطلب
                </label>
                <input
                  type="text"
                  required
                  value={form.checkoutSuccessBadge}
                  onChange={(e) =>
                    updateField('checkoutSuccessBadge', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  توجيه الرمز الفريد للمشتري
                </label>
                <input
                  type="text"
                  required
                  value={form.checkoutSuccessHint}
                  onChange={(e) =>
                    updateField('checkoutSuccessHint', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  نص حقوق التذييل
                </label>
                <input
                  type="text"
                  required
                  value={form.footerCopyright}
                  onChange={(e) =>
                    updateField('footerCopyright', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  بريد التواصل الظاهر بالتذييل
                </label>
                <input
                  type="email"
                  required
                  value={form.footerContactEmail}
                  onChange={(e) =>
                    updateField('footerContactEmail', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>
          </div>

          {/* Process Steps Section */}
          <div className="lg:col-span-2 bg-white border border-[#e5e5e0] rounded-xl p-6 space-y-4">
            <h4 className="text-sm font-bold text-[#141413] pb-3 border-b border-[#e5e5e0]">
              قسم آلية الطلب والخطوات الثلاث
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  عنوان قسم آلية الطلب
                </label>
                <input
                  type="text"
                  required
                  value={form.craftTitle}
                  onChange={(e) => updateField('craftTitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  وصف قسم آلية الطلب
                </label>
                <input
                  type="text"
                  required
                  value={form.craftSubtitle}
                  onChange={(e) => updateField('craftSubtitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#141413]">
                  الخطوة 1 — العنوان
                </label>
                <input
                  type="text"
                  required
                  value={form.step1Title}
                  onChange={(e) => updateField('step1Title', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
                <textarea
                  rows={3}
                  required
                  value={form.step1Desc}
                  onChange={(e) => updateField('step1Desc', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#141413]">
                  الخطوة 2 — العنوان
                </label>
                <input
                  type="text"
                  required
                  value={form.step2Title}
                  onChange={(e) => updateField('step2Title', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
                <textarea
                  rows={3}
                  required
                  value={form.step2Desc}
                  onChange={(e) => updateField('step2Desc', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#141413]">
                  الخطوة 3 — العنوان
                </label>
                <input
                  type="text"
                  required
                  value={form.step3Title}
                  onChange={(e) => updateField('step3Title', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
                <textarea
                  rows={3}
                  required
                  value={form.step3Desc}
                  onChange={(e) => updateField('step3Desc', e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {sectionTab === 'email' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Email Settings Form */}
          <div className="bg-white border border-[#e5e5e0] rounded-xl p-6 space-y-4">
            <h4 className="text-sm font-bold text-[#141413] pb-3 border-b border-[#e5e5e0]">
              تخصيص مستقبل البريد ونصوص الرسالة
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  البريد الإلكتروني المستقبل للإشعارات
                </label>
                <input
                  type="email"
                  required
                  value={form.adminNotificationEmail}
                  onChange={(e) =>
                    updateField('adminNotificationEmail', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  اسم المرسل في Resend
                </label>
                <input
                  type="text"
                  required
                  value={form.emailSenderName}
                  onChange={(e) =>
                    updateField('emailSenderName', e.target.value)
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                قالب عنوان الرسالة (Subject)
              </label>
              <input
                type="text"
                required
                value={form.emailSubjectTemplate}
                onChange={(e) =>
                  updateField('emailSubjectTemplate', e.target.value)
                }
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {TEMPLATE_TOKENS.map((item) => (
                  <button
                    key={item.token}
                    type="button"
                    onClick={() =>
                      updateField(
                        'emailSubjectTemplate',
                        `${form.emailSubjectTemplate} ${item.token}`.trim()
                      )
                    }
                    className="px-2 py-1 text-[11px] font-mono bg-[#fafaf9] border border-[#e5e5e0] rounded text-[#57534e] hover:text-[#141413] cursor-pointer"
                  >
                    + {item.label} ({item.token})
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                عنوان الترويسة داخل الرسالة
              </label>
              <input
                type="text"
                required
                value={form.emailHeaderTitle}
                onChange={(e) =>
                  updateField('emailHeaderTitle', e.target.value)
                }
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                النص التمهيدي داخل الرسالة
              </label>
              <textarea
                rows={2}
                required
                value={form.emailIntroText}
                onChange={(e) => updateField('emailIntroText', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                محتوى الرسالة الكامل (النص الرئيسي)
              </label>
              <textarea
                rows={7}
                required
                value={form.emailBodyTemplate}
                onChange={(e) =>
                  updateField('emailBodyTemplate', e.target.value)
                }
                className="w-full px-3.5 py-2 text-xs leading-relaxed border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {TEMPLATE_TOKENS.map((item) => (
                  <button
                    key={`body-${item.token}`}
                    type="button"
                    onClick={() =>
                      updateField(
                        'emailBodyTemplate',
                        `${form.emailBodyTemplate}\n${item.label}: ${item.token}`.trim()
                      )
                    }
                    className="px-2 py-1 text-[11px] font-mono bg-[#fafaf9] border border-[#e5e5e0] rounded text-[#57534e] hover:text-[#141413] cursor-pointer"
                  >
                    + {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                النص الختامي في أسفل الرسالة
              </label>
              <textarea
                rows={2}
                required
                value={form.emailFooterText}
                onChange={(e) => updateField('emailFooterText', e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          {/* Live Email Preview */}
          <div className="bg-white border border-[#e5e5e0] rounded-xl p-6 space-y-4">
            <h4 className="text-sm font-bold text-[#141413] pb-3 border-b border-[#e5e5e0]">
              معاينة حية للرسالة البريدية الصادرة
            </h4>

            <div className="text-xs text-[#57534e] space-y-1 bg-[#fafaf9] border border-[#e5e5e0] rounded-lg p-3.5">
              <p>
                <span className="font-semibold text-[#141413]">من:</span>{' '}
                {form.emailSenderName} &lt;onboarding@resend.dev&gt;
              </p>
              <p>
                <span className="font-semibold text-[#141413]">إلى:</span>{' '}
                <span className="font-mono">{form.adminNotificationEmail}</span>
              </p>
              <p>
                <span className="font-semibold text-[#141413]">العنوان:</span>{' '}
                {applyPreviewVars(form.emailSubjectTemplate)}
              </p>
            </div>

            <div className="border border-[#e5e5e0] rounded-lg overflow-hidden">
              <div className="bg-[#141413] text-white p-4">
                <p className="text-xs text-stone-300">
                  {applyPreviewVars(form.emailHeaderTitle)}
                </p>
                <p className="text-base font-bold mt-1">
                  الرمز الفريد:{' '}
                  <span className="font-mono text-[#fdba74]">NW-84F2-91C0</span>
                </p>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <p className="text-[#57534e] leading-relaxed">
                  {applyPreviewVars(form.emailIntroText)}
                </p>
                <div className="bg-[#fafaf9] border border-[#e5e5e0] rounded-lg p-3.5 text-[#141413] whitespace-pre-line leading-relaxed">
                  {applyPreviewVars(form.emailBodyTemplate)}
                </div>
                <p className="pt-2 border-t border-[#e5e5e0] text-[#57534e]">
                  {applyPreviewVars(form.emailFooterText)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      {sectionTab === 'whatsapp' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#e5e5e0] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#e5e5e0]">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-700" />
                <h4 className="text-sm font-bold text-[#141413]">
                  إعدادات الربط مع Whapi.cloud
                </h4>
              </div>
              {whapiConfigured ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>WHAPI_API_TOKEN متصل</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>بانتظار إضافة WHAPI_API_TOKEN في Secrets</span>
                </span>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                رقم واتساب الإدارة (مع رمز الدولة)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="966551892755"
                  value={form.adminWhatsappNumber}
                  onChange={(e) =>
                    updateField('adminWhatsappNumber', e.target.value)
                  }
                  className="flex-1 min-w-[200px] px-3.5 py-2 text-sm font-mono border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
                <button
                  type="button"
                  disabled={testingWhatsapp}
                  onClick={handleTestWhatsapp}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {testingWhatsapp ? 'جاري الإرسال...' : 'إرسال رسالة تجريبية'}
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-[#57534e] mt-1">
                يدعم الصيغة الدولية مثل 966551892755 أو الصيغة المحلية
                0551892755.
              </p>
            </div>

            <div className="space-y-2.5 bg-[#fafaf9] border border-[#e5e5e0] rounded-lg p-3.5">
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#141413] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.whatsappAdminEnabled}
                  onChange={(e) =>
                    updateField('whatsappAdminEnabled', e.target.checked)
                  }
                  className="rounded border-[#e5e5e0]"
                />
                <span>
                  إرسال تنبيه واتساب فوري لرقم الإدارة عند وصول طلب جديد
                </span>
              </label>
              <label className="flex items-center gap-2.5 text-xs font-medium text-[#141413] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.whatsappCustomerEnabled}
                  onChange={(e) =>
                    updateField('whatsappCustomerEnabled', e.target.checked)
                  }
                  className="rounded border-[#e5e5e0]"
                />
                <span>
                  إرسال تأكيد الطلب وتحديثات الحالة عبر واتساب لجوال العميل
                </span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                قالب رسالة تنبيه الإدارة (طلب جديد)
              </label>
              <textarea
                rows={6}
                required
                value={form.whatsappAdminTemplate}
                onChange={(e) =>
                  updateField('whatsappAdminTemplate', e.target.value)
                }
                className="w-full px-3.5 py-2 text-xs leading-relaxed border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {TEMPLATE_TOKENS.map((item) => (
                  <button
                    key={`wa-admin-${item.token}`}
                    type="button"
                    onClick={() =>
                      updateField(
                        'whatsappAdminTemplate',
                        `${form.whatsappAdminTemplate}\n${item.label}: ${item.token}`.trim()
                      )
                    }
                    className="px-2 py-1 text-[11px] font-mono bg-[#fafaf9] border border-[#e5e5e0] rounded text-[#57534e] hover:text-[#141413] cursor-pointer"
                  >
                    + {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                قالب رسالة تأكيد الطلب للعميل
              </label>
              <textarea
                rows={5}
                required
                value={form.whatsappCustomerTemplate}
                onChange={(e) =>
                  updateField('whatsappCustomerTemplate', e.target.value)
                }
                className="w-full px-3.5 py-2 text-xs leading-relaxed border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#141413] mb-1">
                قالب رسالة تحديث حالة الطلب للعميل
              </label>
              <textarea
                rows={4}
                required
                value={form.whatsappStatusTemplate}
                onChange={(e) =>
                  updateField('whatsappStatusTemplate', e.target.value)
                }
                className="w-full px-3.5 py-2 text-xs leading-relaxed border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
              />
            </div>
          </div>

          <div className="bg-white border border-[#e5e5e0] rounded-xl p-6 space-y-5">
            <h4 className="text-sm font-bold text-[#141413] pb-3 border-b border-[#e5e5e0]">
              معاينة حية لرسائل واتساب الصادرة
            </h4>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#141413]">
                1. إشعار الإدارة ({form.adminWhatsappNumber})
              </p>
              <div className="bg-[#f0fdf4] border border-emerald-200 rounded-xl p-4 text-xs text-[#141413] whitespace-pre-line leading-relaxed">
                {applyPreviewVars(form.whatsappAdminTemplate)}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#141413]">
                2. تأكيد الطلب لرقم العميل
              </p>
              <div className="bg-[#fafaf9] border border-[#e5e5e0] rounded-xl p-4 text-xs text-[#141413] whitespace-pre-line leading-relaxed">
                {applyPreviewVars(form.whatsappCustomerTemplate)}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#141413]">
                3. تنبيه تحديث حالة الطلب للعميل
              </p>
              <div className="bg-[#fafaf9] border border-[#e5e5e0] rounded-xl p-4 text-xs text-[#141413] whitespace-pre-line leading-relaxed">
                {applyPreviewVars(form.whatsappStatusTemplate)}
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
