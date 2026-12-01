'use client';

import { useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { STUDIO_IMAGE_PRESETS, SiteSettings } from '@/src/types/store.ts';
import {
  DEFAULT_SITE_SETTINGS,
  SiteSettingsValues,
} from '@/src/lib/site-settings-defaults.ts';

interface AdminSiteSettingsEditorProps {
  authToken: string;
  initialSettings: SiteSettings;
  initialSectionTab?: 'storefront' | 'email';
  onSaved: (updated: SiteSettings) => void;
  onSuccessMessage: (message: string) => void;
  onErrorMessage: (message: string) => void;
}

const TEMPLATE_TOKENS = [
  { token: '{{trackingCode}}', label: 'الرمز الفريد' },
  { token: '{{customerName}}', label: 'اسم العميل' },
  { token: '{{customerEmail}}', label: 'بريد العميل' },
  { token: '{{itemsList}}', label: 'تفاصيل المنتجات' },
  { token: '{{totalAmount}}', label: 'الإجمالي' },
  { token: '{{notes}}', label: 'الملاحظات' },
  { token: '{{brandName}}', label: 'اسم المتجر' },
  { token: '{{date}}', label: 'التاريخ' },
];

export function AdminSiteSettingsEditor({
  authToken,
  initialSettings,
  initialSectionTab = 'storefront',
  onSaved,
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
  });

  const [sectionTab, setSectionTab] = useState<'storefront' | 'email'>(
    initialSectionTab
  );
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const updateField = (key: keyof SiteSettingsValues, value: string) => {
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

  const previewVars: Record<string, string> = {
    trackingCode: 'NW-84F2-91C0',
    customerName: 'خالد السبيعي',
    customerEmail: 'khalid@example.com',
    itemsList:
      '1. سماعات استوديو لاسلكية أوبسيديان (AUD-OBS-01) | الكمية: 1 | السعر: 1290 ر.س | المجموع: 1290 ر.س',
    totalAmount: '1,290',
    notes: 'التوصيل مساءً',
    brandName: form.brandName,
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
            تخصيص الموقع والنصوص ورسائل البريد الإلكتروني
          </h3>
          <p className="text-xs text-[#57534e] mt-1">
            عدّل جميع عناوين المتجر والواجهة والخطوات وبريد استقبال الإشعارات
            ومحتوى رسائل Resend الفورية.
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
              onClick={() => setSectionTab('email')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                sectionTab === 'email'
                  ? 'bg-white text-[#141413] shadow-sm'
                  : 'text-[#57534e] hover:text-[#141413]'
              }`}
            >
              البريد الإلكتروني والرسائل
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
    </form>
  );
}
