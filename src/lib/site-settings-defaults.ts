export interface SiteSettingsValues {
  brandName: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  catalogTitle: string;
  catalogSubtitle: string;
  trackTitle: string;
  trackSubtitle: string;
  craftTitle: string;
  craftSubtitle: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  checkoutTitle: string;
  checkoutSubtitle: string;
  checkoutSuccessBadge: string;
  checkoutSuccessHint: string;
  footerCopyright: string;
  footerContactEmail: string;
  adminNotificationEmail: string;
  emailSenderName: string;
  emailSubjectTemplate: string;
  emailHeaderTitle: string;
  emailIntroText: string;
  emailBodyTemplate: string;
  emailFooterText: string;
  adminWhatsappNumber: string;
  whatsappAdminEnabled: boolean;
  whatsappCustomerEnabled: boolean;
  whatsappAdminTemplate: string;
  whatsappCustomerTemplate: string;
  whatsappStatusTemplate: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsValues = {
  brandName: 'نواف سلكت',
  heroEyebrow: 'مختارات التصميم والتقنية · حجز فوري بدون دفع إلكتروني',
  heroTitle: 'منتجات منتقاة بعناية مع رمز تتبع فوري لكل طلب',
  heroSubtitle:
    'تصفح التشكيلة المتوفرة وأضف اختياراتك إلى السلة، ثم أدخل اسمك وبريدك الإلكتروني لإصدار رمز تتبع فريد لطلبك ومتابعة تنفيذه مباشرة مع إدارة المخزون الدقيقة.',
  heroImageUrl: '/images/hero_curated_boutique_1796106537403.jpg',
  heroPrimaryCta: 'تصفح المنتجات',
  heroSecondaryCta: 'تتبع طلبك برمزك الفريد',
  catalogTitle: 'المنتجات المتوفرة',
  catalogSubtitle: 'بيانات المخزون محدثة لحظياً من قاعدة البيانات',
  trackTitle: 'تتبع الطلب بالرمز الفريد',
  trackSubtitle:
    'أدخل رمز التتبع الذي حصلت عليه عند تأكيد الطلب (مثال: NW-72A4-19E1)',
  craftTitle: 'نظام حجز وتتبع آمن بدون دفع إلكتروني',
  craftSubtitle:
    'تم تصميم هذا المتجر لتبسيط تجربة الطلب والمتابعة الفورية دون الحاجة لإدخال أي بيانات بنكية أو بطاقات دفع.',
  step1Title: '01. اختيار المنتجات وحجز المخزون',
  step1Desc:
    'بمجرد تأكيد السلة بالاسم والبريد الإلكتروني، يتم خصم الكميات تلقائياً من قاعدة البيانات لضمان عدم تضارب المخزون.',
  step2Title: '02. إصدار الرمز الفريد للمشتري',
  step2Desc:
    'يحصل كل مشتري على رمز تتبع خاص وفريد لمتابعة حالة تجهيز وشحن طلبه في أي وقت.',
  step3Title: '03. إشعار بريدي فوري للإدارة',
  step3Desc:
    'تصل تفاصيل العميل والمنتجات والرمز الفريد مباشرة إلى بريد الإدارة للمتابعة السريعة وتحديث حالة التنفيذ.',
  checkoutTitle: 'بيانات المشتري والمتابعة',
  checkoutSubtitle:
    'أدخل الاسم والبريد الإلكتروني لإتمام الطلب وإصدار الرمز الفريد',
  checkoutSuccessBadge: 'تم تسجيل طلبك بنجاح (بدون دفع إلكتروني)',
  checkoutSuccessHint:
    'احتفظ بالرمز الفريد التالي لمتابعة حالة طلبك في أي وقت:',
  footerCopyright: '© 2026 نواف سلكت. جميع الحقوق محفوظة.',
  footerContactEmail: 's3904844@mkhb.moe.gov.sa',
  adminNotificationEmail: 's3904844@mkhb.moe.gov.sa',
  emailSenderName: 'Nawaf Select',
  emailSubjectTemplate: 'طلب جديد رقم {{trackingCode}} — {{customerName}}',
  emailHeaderTitle: 'إشعار طلب جديد — {{brandName}}',
  emailIntroText:
    'تنبيه فوري: تم تسجيل طلب جديد في المتجر (بدون دفع إلكتروني). تجد أدناه بيانات العميل وتفاصيل المنتجات والرمز الفريد للمتابعة:',
  emailBodyTemplate:
    'الرمز الفريد للطلب: {{trackingCode}}\nاسم العميل: {{customerName}}\nالبريد الإلكتروني: {{customerEmail}}\nملاحظات العميل: {{notes}}\n\nتفاصيل المنتجات:\n{{itemsList}}\n\nالإجمالي الكلي: {{totalAmount}} ر.س\nالتاريخ: {{date}}',
  emailFooterText:
    'تم إرسال هذا التنبيه تلقائياً من نظام إدارة المتجر لمتابعة الطلب وتجهيزه.',
  adminWhatsappNumber: '966551892755',
  whatsappAdminEnabled: true,
  whatsappCustomerEnabled: true,
  whatsappAdminTemplate:
    '🔔 *طلب جديد في {{brandName}}*\n\nرقم التتبع: *{{trackingCode}}*\nالعميل: {{customerName}}\nالجوال: {{phone}}\nالبريد: {{customerEmail}}\n\n*المنتجات:*\n{{itemsList}}\n\nالإجمالي: *{{totalAmount}} ر.س*\nملاحظات: {{notes}}',
  whatsappCustomerTemplate:
    'مرحباً {{customerName}} 👋\nتم استلام طلبك في *{{brandName}}* بنجاح!\n\nرمز التتبع الخاص بك: *{{trackingCode}}*\nالإجمالي: {{totalAmount}} ر.س\n\nيمكنك متابعة حالة طلبك في أي وقت عبر المتجر باستخدام رمز التتبع.',
  whatsappStatusTemplate:
    'مرحباً {{customerName}}،\nتم تحديث حالة طلبك رقم *{{trackingCode}}* في *{{brandName}}* إلى: *{{statusLabel}}*\n\nشكراً لتسوقك معنا!',
};

export function renderEmailTemplate(
  template: string,
  variables: Record<string, string | number>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(variables, key)) {
      return String(variables[key]);
    }
    return match;
  });
}
