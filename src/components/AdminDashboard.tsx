'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Check,
  ClipboardList,
  Copy,
  Edit3,
  LogOut,
  Mail,
  MessageCircle,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import {
  AdminOverviewData,
  EmailNotification,
  ORDER_STATUS_LABELS,
  OrderStatus,
  Product,
  STUDIO_IMAGE_PRESETS,
  WhatsappNotification,
} from '@/src/types/store.ts';
import { ProductImage } from './ProductImage.tsx';
import { AnalyticsCharts } from './AnalyticsCharts.tsx';
import { AdminSiteSettingsEditor } from './AdminSiteSettingsEditor.tsx';

type AdminTab =
  | 'analytics'
  | 'products'
  | 'orders'
  | 'notifications'
  | 'settings';

interface AdminDashboardProps {
  authToken: string;
  adminIdentity: { name: string; email: string };
  onExitToStore: () => void;
  onLogout: () => void;
  onCatalogMutated: () => void;
}

interface ProductFormState {
  id?: number;
  name: string;
  category: string;
  description: string;
  price: string;
  stock: string;
  sku: string;
  imageUrl: string;
  featured: boolean;
  active: boolean;
}

const EMPTY_PRODUCT_FORM: ProductFormState = {
  name: '',
  category: 'صوتيات',
  description: '',
  price: '',
  stock: '10',
  sku: '',
  imageUrl: STUDIO_IMAGE_PRESETS[1].url,
  featured: false,
  active: true,
};

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending: 'bg-stone-100 text-stone-800 border-stone-200',
  confirmed: 'bg-amber-50 text-amber-800 border-amber-200',
  preparing: 'bg-orange-50 text-orange-900 border-orange-200',
  shipped: 'bg-sky-50 text-sky-800 border-sky-200',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelled: 'bg-red-50 text-red-800 border-red-200',
};

export function AdminDashboard({
  authToken,
  adminIdentity,
  onExitToStore,
  onLogout,
  onCatalogMutated,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [productQuery, setProductQuery] = useState('');
  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    OrderStatus | 'all'
  >('all');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] =
    useState<ProductFormState>(EMPTY_PRODUCT_FORM);
  const [savingProduct, setSavingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [markingReadId, setMarkingReadId] = useState<number | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [resendingWaId, setResendingWaId] = useState<number | null>(null);
  const [testingWa, setTestingWa] = useState(false);
  const [notifChannelTab, setNotifChannelTab] = useState<'whatsapp' | 'email'>(
    'whatsapp'
  );
  const [expandedNotificationId, setExpandedNotificationId] = useState<
    number | null
  >(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState<
    'storefront' | 'email' | 'whatsapp'
  >('storefront');
  const [editingNotification, setEditingNotification] =
    useState<EmailNotification | null>(null);
  const [notifForm, setNotifForm] = useState({
    recipientEmail: '',
    subject: '',
    bodyText: '',
  });
  const [savingNotifEdit, setSavingNotifEdit] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);
  const lastKnownOrderCountRef = useRef<number | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const json = (await res.json()) as AdminOverviewData & { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر تحميل بيانات لوحة التحكم.');
      }
      lastKnownOrderCountRef.current = json.orders.length;
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تحميل البيانات.'
      );
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    let cancelled = false;

    const pollOverview = async (isInitial: boolean) => {
      try {
        const res = await fetch('/api/admin/overview', {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
        const json = (await res.json()) as AdminOverviewData & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || 'تعذر تحميل بيانات لوحة التحكم.');
        }
        if (cancelled) return;

        if (
          !isInitial &&
          lastKnownOrderCountRef.current !== null &&
          json.orders.length > lastKnownOrderCountRef.current
        ) {
          const newest = json.orders[0];
          const msg = newest
            ? `وصل طلب جديد برمز ${newest.trackingCode} من ${newest.customerName}`
            : 'وصل طلب جديد إلى المتجر';
          setFeedback(msg);
          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            new Notification('تنبيه طلب جديد — نواف سلكت', {
              body: msg,
            });
          }
        }

        lastKnownOrderCountRef.current = json.orders.length;
        setData(json);
        setError(null);
      } catch (err) {
        if (!cancelled && isInitial) {
          setError(
            err instanceof Error ? err.message : 'حدث خطأ أثناء تحميل البيانات.'
          );
        }
      } finally {
        if (!cancelled && isInitial) {
          setLoading(false);
        }
      }
    };

    pollOverview(true);
    const intervalId = setInterval(() => {
      pollOverview(false);
    }, 10000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [authToken]);

  const showTempFeedback = (message: string) => {
    setFeedback(message);
    setTimeout(() => {
      setFeedback((curr) => (curr === message ? null : curr));
    }, 4000);
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const openCreateProduct = () => {
    setProductForm(EMPTY_PRODUCT_FORM);
    setProductModalOpen(true);
  };

  const openEditProduct = (product: Product) => {
    setProductForm({
      id: product.id,
      name: product.name,
      category: product.category,
      description: product.description,
      price: String(product.price),
      stock: String(product.stock),
      sku: product.sku,
      imageUrl: product.imageUrl,
      featured: product.featured,
      active: product.active,
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    setError(null);

    try {
      const payload = {
        name: productForm.name.trim(),
        category: productForm.category.trim(),
        description: productForm.description.trim(),
        price: Number(productForm.price),
        stock: Number(productForm.stock),
        sku: productForm.sku.trim() || undefined,
        imageUrl: productForm.imageUrl.trim(),
        featured: productForm.featured,
        active: productForm.active,
      };

      const isEdit = typeof productForm.id === 'number';
      const url = isEdit
        ? `/api/admin/products/${productForm.id}`
        : '/api/admin/products';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر حفظ بيانات المنتج.');
      }

      setProductModalOpen(false);
      await fetchOverview();
      onCatalogMutated();
      showTempFeedback(
        isEdit ? 'تم تحديث بيانات المنتج بنجاح.' : 'تمت إضافة المنتج الجديد بنجاح.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المنتج.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر حذف المنتج.');
      }
      setConfirmDeleteId(null);
      await fetchOverview();
      onCatalogMutated();
      showTempFeedback('تم حذف المنتج من قاعدة البيانات.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المنتج.');
    }
  };

  const handleOrderStatusChange = async (
    orderId: number,
    nextStatus: OrderStatus
  ) => {
    setUpdatingOrderId(orderId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر تحديث حالة الطلب.');
      }
      await fetchOverview();
      onCatalogMutated();
      showTempFeedback('تم تحديث حالة الطلب بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث حالة الطلب.');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setError('المتصفح الحالي لا يدعم إشعارات سطح المكتب.');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setBrowserAlertsEnabled(true);
      showTempFeedback('تم تفعيل تنبيهات المتصفح الفورية للطلبات الجديدة.');
    } else {
      setError('يرجى السماح بالإشعارات من إعدادات المتصفح لتلقي التنبيهات.');
    }
  };

  const handleResendViaResend = async (notification: EmailNotification) => {
    setResendingId(notification.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/notifications/${notification.id}/resend`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
      const json = (await res.json()) as {
        notification?: EmailNotification;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر الإرسال عبر Resend.');
      }
      await fetchOverview();
      if (json.notification?.deliveryStatus === 'sent') {
        showTempFeedback('تم إرسال الإشعار البريدي عبر Resend بنجاح.');
      } else {
        setError(
          json.notification?.errorMessage ||
            'تأكد من إضافة مفتاح RESEND_API_KEY في الإعدادات لإتمام الإرسال.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر الإرسال عبر Resend.'
      );
    } finally {
      setResendingId(null);
    }
  };

  const handleResendWhatsapp = async (notification: WhatsappNotification) => {
    setResendingWaId(notification.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/whatsapp/${notification.id}/resend`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
      const json = (await res.json()) as {
        notification?: WhatsappNotification;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر إعادة إرسال رسالة واتساب.');
      }
      await fetchOverview();
      if (json.notification?.deliveryStatus === 'sent') {
        showTempFeedback('تم إرسال رسالة واتساب عبر Whapi.cloud بنجاح.');
      } else if (
        json.notification?.deliveryStatus === 'logged_awaiting_whapi'
      ) {
        setError(
          'تم حفظ الرسالة، لكن لم يتم العثور على WHAPI_API_TOKEN في Secrets لإرسالها فعلياً.'
        );
      } else {
        setError(
          json.notification?.errorMessage ||
            'تعذر إرسال رسالة واتساب عبر Whapi.cloud.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر إعادة إرسال رسالة واتساب.'
      );
    } finally {
      setResendingWaId(null);
    }
  };

  const handleSendTestWhatsapp = async () => {
    setTestingWa(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/whatsapp/test', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const json = (await res.json()) as {
        delivery?: { status?: string; error?: string | null };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر إرسال الرسالة التجريبية.');
      }
      await fetchOverview();
      if (json.delivery?.status === 'sent') {
        showTempFeedback(
          'تم إرسال رسالة واتساب التجريبية لرقم الإدارة بنجاح.'
        );
      } else if (json.delivery?.status === 'logged_awaiting_whapi') {
        setError(
          'يرجى إضافة WHAPI_API_TOKEN في Secrets لإتمام الإرسال عبر Whapi.cloud.'
        );
      } else {
        setError(
          json.delivery?.error || 'تعذر إرسال الرسالة التجريبية عبر Whapi.cloud.'
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر إرسال الرسالة التجريبية.'
      );
    } finally {
      setTestingWa(false);
    }
  };

  const handleMarkNotificationRead = async (notification: EmailNotification) => {
    setMarkingReadId(notification.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/notifications/${notification.id}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        }
      );
      const json = (await res.json()) as {
        notification?: EmailNotification;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر تحديث حالة التنبيه.');
      }
      await fetchOverview();
      showTempFeedback('تم تحديد التنبيه كمقروء.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث التنبيه.');
    } finally {
      setMarkingReadId(null);
    }
  };

  const openEditNotification = (notification: EmailNotification) => {
    setEditingNotification(notification);
    setNotifForm({
      recipientEmail: notification.recipientEmail,
      subject: notification.subject,
      bodyText: notification.bodyText,
    });
  };

  const handleSaveNotificationEdit = async (andResend: boolean) => {
    if (!editingNotification) return;
    setSavingNotifEdit(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/notifications/${editingNotification.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            recipientEmail: notifForm.recipientEmail.trim(),
            subject: notifForm.subject.trim(),
            bodyText: notifForm.bodyText.trim(),
          }),
        }
      );
      const json = (await res.json()) as {
        notification?: EmailNotification;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر حفظ تعديل الرسالة.');
      }

      if (andResend) {
        const resendRes = await fetch(
          `/api/admin/notifications/${editingNotification.id}/resend`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${authToken}`,
            },
          }
        );
        const resendJson = (await resendRes.json()) as {
          notification?: EmailNotification;
          error?: string;
        };
        if (!resendRes.ok) {
          throw new Error(resendJson.error || 'تم الحفظ لكن تعذر الإرسال عبر Resend.');
        }
        setEditingNotification(null);
        await fetchOverview();
        if (resendJson.notification?.deliveryStatus === 'sent') {
          showTempFeedback('تم حفظ تعديل الرسالة وإرسالها عبر Resend بنجاح.');
        } else {
          showTempFeedback(
            'تم حفظ تعديل الرسالة (تأكد من RESEND_API_KEY للإرسال الفعلي).'
          );
        }
      } else {
        setEditingNotification(null);
        await fetchOverview();
        showTempFeedback('تم حفظ تعديل نص وعنوان الرسالة بنجاح.');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'تعذر تعديل الرسالة البريدية.'
      );
    } finally {
      setSavingNotifEdit(false);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!data) return [];
    const q = productQuery.trim().toLowerCase();
    if (!q) return data.products;
    return data.products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [data, productQuery]);

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    const q = orderQuery.trim().toLowerCase();
    return data.orders.filter((order) => {
      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        order.trackingCode.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerEmail.toLowerCase().includes(q) ||
        (order.phone || '').toLowerCase().includes(q)
      );
    });
  }, [data, orderQuery, orderStatusFilter]);

  const tabLabels: Record<AdminTab, string> = {
    analytics: 'الإحصائيات والأداء',
    products: 'إدارة المنتجات والمخزون',
    orders: 'إدارة الطلبات',
    notifications: 'مركز التنبيهات (واتساب والبريد)',
    settings: 'تخصيص الموقع والرسائل',
  };

  return (
    <div className="min-h-screen bg-[#fafaf9] text-[#141413] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-l border-[#e5e5e0] flex flex-col justify-between">
        <div className="p-5">
          <div className="pb-5 border-b border-[#e5e5e0]">
            <p className="text-lg font-bold tracking-tight text-[#141413]">
              {data?.settings?.brandName || 'نواف سلكت'}
            </p>
            <p className="text-xs text-[#57534e] mt-1 truncate">
              {adminIdentity.name} · {adminIdentity.email}
            </p>
          </div>

          <nav className="mt-5 flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#57534e] hover:bg-[#f4f4f1] hover:text-[#141413]'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>الإحصائيات والأداء</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'products'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#57534e] hover:bg-[#f4f4f1] hover:text-[#141413]'
              }`}
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>المنتجات والمخزون</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#57534e] hover:bg-[#f4f4f1] hover:text-[#141413]'
              }`}
            >
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span>إدارة الطلبات</span>
              {data && data.analytics.pendingOrders > 0 && (
                <span className="mr-auto text-xs font-mono tabular-nums opacity-80">
                  {data.analytics.pendingOrders}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'notifications'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#57534e] hover:bg-[#f4f4f1] hover:text-[#141413]'
              }`}
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>تنبيهات الطلبات</span>
              {data && data.analytics.unreadNotifications > 0 && (
                <span className="mr-auto text-xs font-mono tabular-nums text-[#fdba74]">
                  {data.analytics.unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#141413] text-white'
                  : 'text-[#57534e] hover:bg-[#f4f4f1] hover:text-[#141413]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>تخصيص الموقع والبريد</span>
            </button>
          </nav>
        </div>

        <div className="hidden lg:flex flex-col gap-2 p-5 border-t border-[#e5e5e0]">
          <button
            type="button"
            onClick={onExitToStore}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#e5e5e0] text-sm font-medium text-[#141413] hover:bg-[#f4f4f1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>معاينة المتجر</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-[#57534e] hover:text-[#dc2626] hover:bg-red-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#e5e5e0] px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm text-[#57534e] min-w-0">
            <span>لوحة التحكم</span>
            <span>/</span>
            <span className="font-semibold text-[#141413] truncate">
              {tabLabels[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              <span>تحديث البيانات</span>
            </button>
            <button
              type="button"
              onClick={onExitToStore}
              className="lg:hidden flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#141413] text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>المتجر</span>
            </button>
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {feedback && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-4 py-3 text-sm flex items-center justify-between">
              <span>{feedback}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="p-1 hover:opacity-70 cursor-pointer"
                aria-label="إغلاق الإشعار"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-3 text-sm flex items-center justify-between">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="p-1 hover:opacity-70 cursor-pointer"
                aria-label="إغلاق الخطأ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {loading && !data ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 bg-white border border-[#e5e5e0] rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : data ? (
            <>
              {/* ANALYTICS TAB */}
              {activeTab === 'analytics' && (
                <div className="space-y-6">
                  {/* KPI Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#e5e5e0] rounded-xl p-5">
                      <p className="text-xs text-[#57534e]">إجمالي المبيعات</p>
                      <p className="text-2xl font-bold text-[#141413] mt-2 tabular-nums">
                        {data.analytics.totalRevenue.toLocaleString('en-US')} ر.س
                      </p>
                      <p className="text-xs text-[#57534e] mt-1 tabular-nums">
                        متوسط الطلب:{' '}
                        {data.analytics.averageOrderValue.toLocaleString(
                          'en-US'
                        )}{' '}
                        ر.س
                      </p>
                    </div>

                    <div className="bg-white border border-[#e5e5e0] rounded-xl p-5">
                      <p className="text-xs text-[#57534e]">إجمالي الطلبات</p>
                      <p className="text-2xl font-bold text-[#141413] mt-2 tabular-nums">
                        {data.analytics.totalOrders}
                      </p>
                      <p className="text-xs text-[#57534e] mt-1">
                        جميع الطلبات المسجلة بالنظام
                      </p>
                    </div>

                    <div className="bg-white border border-[#e5e5e0] rounded-xl p-5">
                      <p className="text-xs text-[#57534e]">
                        طلبات بانتظار المتابعة
                      </p>
                      <p className="text-2xl font-bold text-[#9a3412] mt-2 tabular-nums">
                        {data.analytics.pendingOrders}
                      </p>
                      <p className="text-xs text-[#57534e] mt-1">
                        تشمل قيد المراجعة والمؤكدة
                      </p>
                    </div>

                    <div className="bg-white border border-[#e5e5e0] rounded-xl p-5">
                      <p className="text-xs text-[#57534e]">
                        تنبيهات المخزون المنخفض
                      </p>
                      <p className="text-2xl font-bold text-[#141413] mt-2 tabular-nums">
                        {data.analytics.lowStockProducts}
                      </p>
                      <p className="text-xs text-[#57534e] mt-1">
                        منتجات كميتها 5 قطع أو أقل
                      </p>
                    </div>
                  </div>

                  {/* Charts */}
                  <AnalyticsCharts
                    dailySeries={data.analytics.dailySeries}
                    categoryBreakdown={data.analytics.categoryBreakdown}
                    statusCounts={data.analytics.statusCounts}
                  />

                  {/* Recent Orders Summary */}
                  <div className="bg-white border border-[#e5e5e0] rounded-xl overflow-hidden">
                    <div className="px-6 py-4 border-b border-[#e5e5e0] flex items-center justify-between">
                      <h3 className="text-base font-semibold text-[#141413]">
                        أحدث الطلبات الواردة
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-medium text-[#9a3412] hover:underline cursor-pointer"
                      >
                        عرض جميع الطلبات
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-[#fafaf9] text-xs text-[#57534e] border-b border-[#e5e5e0]">
                          <tr>
                            <th className="py-3 px-4 text-right font-medium">
                              الرمز الفريد
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              العميل
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              القطع
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              الإجمالي
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              الحالة
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e5e5e0]">
                          {data.orders.slice(0, 5).map((order) => (
                            <tr
                              key={order.id}
                              className="hover:bg-[#fafaf9] transition-colors"
                            >
                              <td className="py-3 px-4 font-mono text-xs font-semibold text-[#141413]">
                                {order.trackingCode}
                              </td>
                              <td className="py-3 px-4">
                                <p className="font-medium text-[#141413]">
                                  {order.customerName}
                                </p>
                                <p className="text-xs text-[#57534e]">
                                  {order.customerEmail}
                                  {order.phone ? (
                                    <span className="font-mono mr-2" dir="ltr">
                                      · {order.phone}
                                    </span>
                                  ) : null}
                                </p>
                              </td>
                              <td className="py-3 px-4 tabular-nums">
                                {order.itemsCount}
                              </td>
                              <td className="py-3 px-4 font-semibold tabular-nums">
                                {order.totalAmount.toLocaleString('en-US')} ر.س
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-block text-xs px-2.5 py-1 rounded-md border ${
                                    ORDER_STATUS_STYLES[order.status]
                                  }`}
                                >
                                  {ORDER_STATUS_LABELS[order.status]}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* PRODUCTS TAB */}
              {activeTab === 'products' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="relative flex-1 min-w-[240px] max-w-md">
                      <Search className="w-4 h-4 text-[#57534e] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={productQuery}
                        onChange={(e) => setProductQuery(e.target.value)}
                        placeholder="ابحث بالاسم، التصنيف، أو SKU..."
                        className="w-full pr-9 pl-4 py-2 text-sm bg-white border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={openCreateProduct}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#141413] text-white hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة منتج جديد</span>
                    </button>
                  </div>

                  <div className="bg-white border border-[#e5e5e0] rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-[#fafaf9] text-xs text-[#57534e] border-b border-[#e5e5e0]">
                          <tr>
                            <th className="py-3 px-4 text-right font-medium">
                              المنتج
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              SKU
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              التصنيف
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              السعر
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              المخزون
                            </th>
                            <th className="py-3 px-4 text-right font-medium">
                              الحالة
                            </th>
                            <th className="py-3 px-4 text-left font-medium">
                              إجراءات
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#e5e5e0]">
                          {filteredProducts.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="py-10 text-center text-sm text-[#57534e]"
                              >
                                لا توجد منتجات مطابقة لبحثك.
                              </td>
                            </tr>
                          ) : (
                            filteredProducts.map((product) => (
                              <tr
                                key={product.id}
                                className="hover:bg-[#fafaf9] transition-colors"
                              >
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-3">
                                    <ProductImage
                                      src={product.imageUrl}
                                      alt={product.name}
                                      className="w-12 h-10 rounded-md object-cover border border-[#e5e5e0] shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <p className="font-semibold text-[#141413] truncate max-w-[240px]">
                                        {product.name}
                                      </p>
                                      {product.featured && (
                                        <span className="text-xs text-[#9a3412]">
                                          منتج مميز
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-mono text-xs text-[#57534e]">
                                  {product.sku}
                                </td>
                                <td className="py-3 px-4 text-[#57534e]">
                                  {product.category}
                                </td>
                                <td className="py-3 px-4 font-semibold tabular-nums">
                                  {product.price.toLocaleString('en-US')} ر.س
                                </td>
                                <td className="py-3 px-4 tabular-nums">
                                  <span
                                    className={
                                      product.stock <= 5
                                        ? 'text-[#dc2626] font-semibold'
                                        : 'text-[#141413]'
                                    }
                                  >
                                    {product.stock} قطعة
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <span
                                    className={`text-xs font-medium ${
                                      product.active
                                        ? 'text-emerald-700'
                                        : 'text-stone-500'
                                    }`}
                                  >
                                    {product.active ? 'معروض بالمتجر' : 'مخفي'}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => openEditProduct(product)}
                                      className="p-2 rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1] transition-colors cursor-pointer"
                                      title="تعديل المنتج"
                                      aria-label={`تعديل ${product.name}`}
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    {confirmDeleteId === product.id ? (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDeleteProduct(product.id)
                                          }
                                          className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                                        >
                                          تأكيد الحذف
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteId(null)
                                          }
                                          className="px-2 py-1.5 text-xs rounded-md border border-[#e5e5e0] text-[#57534e] cursor-pointer"
                                        >
                                          إلغاء
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteId(product.id)
                                        }
                                        className="p-2 rounded-lg border border-[#e5e5e0] text-[#57534e] hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
                                        title="حذف المنتج"
                                        aria-label={`حذف ${product.name}`}
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ORDERS TAB */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-1 p-1 bg-[#f4f4f1] rounded-lg overflow-x-auto max-w-full">
                      {(
                        [
                          ['all', 'الكل'],
                          ['pending', 'قيد المراجعة'],
                          ['confirmed', 'مؤكد'],
                          ['preparing', 'جاري التجهيز'],
                          ['shipped', 'تم الشحن'],
                          ['completed', 'مكتمل'],
                          ['cancelled', 'ملغي'],
                        ] as const
                      ).map(([statusKey, label]) => (
                        <button
                          key={statusKey}
                          type="button"
                          onClick={() => setOrderStatusFilter(statusKey)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            orderStatusFilter === statusKey
                              ? 'bg-white text-[#141413] shadow-sm'
                              : 'text-[#57534e] hover:text-[#141413]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="relative min-w-[240px] flex-1 max-w-sm">
                      <Search className="w-4 h-4 text-[#57534e] absolute right-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={orderQuery}
                        onChange={(e) => setOrderQuery(e.target.value)}
                        placeholder="ابحث بالرمز الفريد، الاسم، أو البريد..."
                        className="w-full pr-9 pl-4 py-2 text-sm bg-white border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {filteredOrders.length === 0 ? (
                      <div className="bg-white border border-[#e5e5e0] rounded-xl p-10 text-center text-sm text-[#57534e]">
                        لا توجد طلبات مطابقة للتصفية المحددة.
                      </div>
                    ) : (
                      filteredOrders.map((order) => (
                        <div
                          key={order.id}
                          className="bg-white border border-[#e5e5e0] rounded-xl p-5 space-y-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="flex flex-wrap items-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyCode(order.trackingCode)
                                }
                                className="flex items-center gap-1.5 font-mono text-sm font-bold text-[#141413] bg-[#fafaf9] border border-[#e5e5e0] px-3 py-1.5 rounded-lg hover:bg-[#f4f4f1] cursor-pointer"
                                title="نسخ الرمز الفريد"
                              >
                                <span>{order.trackingCode}</span>
                                {copiedCode === order.trackingCode ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-[#57534e]" />
                                )}
                              </button>

                              <div>
                                <p className="text-sm font-semibold text-[#141413]">
                                  {order.customerName}
                                </p>
                                <p className="text-xs text-[#57534e] flex flex-wrap items-center gap-1.5">
                                  <span>{order.customerEmail}</span>
                                  {order.phone && (
                                    <>
                                      <span>·</span>
                                      <span
                                        className="inline-flex items-center gap-1 font-mono text-[#141413]"
                                        dir="ltr"
                                      >
                                        <Phone className="w-3 h-3 text-emerald-700" />
                                        {order.phone}
                                      </span>
                                    </>
                                  )}
                                  <span>·</span>
                                  <span>
                                    {new Date(order.createdAt).toLocaleString(
                                      'ar-SA'
                                    )}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="text-left">
                                <p className="text-sm font-bold text-[#141413] tabular-nums">
                                  {order.totalAmount.toLocaleString('en-US')}{' '}
                                  ر.س
                                </p>
                                <p className="text-xs text-[#57534e] tabular-nums">
                                  {order.itemsCount} قطع · بدون دفع
                                </p>
                              </div>

                              <select
                                value={order.status}
                                disabled={updatingOrderId === order.id}
                                onChange={(e) =>
                                  handleOrderStatusChange(
                                    order.id,
                                    e.target.value as OrderStatus
                                  )
                                }
                                aria-label={`تغيير حالة الطلب ${order.trackingCode}`}
                                className={`text-xs font-medium px-3 py-2 rounded-lg border cursor-pointer focus:outline-none ${
                                  ORDER_STATUS_STYLES[order.status]
                                }`}
                              >
                                {(
                                  Object.keys(
                                    ORDER_STATUS_LABELS
                                  ) as OrderStatus[]
                                ).map((statusKey) => (
                                  <option key={statusKey} value={statusKey}>
                                    {ORDER_STATUS_LABELS[statusKey]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-[#e5e5e0] flex flex-wrap items-center justify-between gap-4 text-xs text-[#57534e]">
                            <div className="flex flex-wrap gap-x-6 gap-y-1.5">
                              {order.items.map((item) => (
                                <span
                                  key={item.id}
                                  className="text-[#141413] tabular-nums"
                                >
                                  {item.productName} ({item.quantity} ×{' '}
                                  {item.unitPrice.toLocaleString('en-US')} ر.س)
                                </span>
                              ))}
                            </div>
                            {order.notes && (
                              <span className="text-[#9a3412]">
                                ملاحظة: {order.notes}
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* NOTIFICATIONS TAB */}
              {activeTab === 'notifications' && (
                <div className="space-y-4">
                  {/* Channel Switcher */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1 p-1 bg-[#f4f4f1] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setNotifChannelTab('whatsapp')}
                        className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          notifChannelTab === 'whatsapp'
                            ? 'bg-white text-[#141413] shadow-sm'
                            : 'text-[#57534e] hover:text-[#141413]'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        <span>
                          إشعارات واتساب (Whapi.cloud) ·{' '}
                          {data.whatsappNotifications?.length ?? 0}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifChannelTab('email')}
                        className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          notifChannelTab === 'email'
                            ? 'bg-white text-[#141413] shadow-sm'
                            : 'text-[#57534e] hover:text-[#141413]'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5 text-[#9a3412]" />
                        <span>
                          إشعارات البريد (Resend) · {data.notifications.length}
                        </span>
                      </button>
                    </div>
                  </div>

                  {notifChannelTab === 'whatsapp' && (
                    <div className="space-y-4">
                      <div className="bg-white border border-[#e5e5e0] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-[#141413]">
                              مركز إشعارات واتساب الفورية (Whapi.cloud)
                            </h3>
                            <span
                              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-md border ${
                                data.whapiConfigured
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-900 border-amber-200'
                              }`}
                            >
                              {data.whapiConfigured
                                ? 'WHAPI_API_TOKEN متصل'
                                : 'بانتظار إضافة WHAPI_API_TOKEN في Secrets'}
                            </span>
                          </div>
                          <p className="text-xs text-[#57534e] mt-1">
                            رقم واتساب الإدارة المعتمد:{' '}
                            <span
                              className="font-mono font-semibold text-[#141413]"
                              dir="ltr"
                            >
                              {data.settings.adminWhatsappNumber}
                            </span>{' '}
                            · يتم إرسال تنبيه فوري للإدارة وتأكيد للعميل عند كل
                            طلب أو تحديث حالة.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            disabled={testingWa}
                            onClick={handleSendTestWhatsapp}
                            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {testingWa
                                ? 'جاري الإرسال...'
                                : 'إرسال رسالة تجريبية'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSettingsInitialTab('whatsapp');
                              setActiveTab('settings');
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#9a3412] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>إعدادات وقوالب واتساب</span>
                          </button>
                        </div>
                      </div>

                      {!data.whapiConfigured && (
                        <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-xl px-4 py-3 text-xs leading-relaxed">
                          لتفعيل الإرسال الفعلي عبر Whapi.cloud، أضف المتغير{' '}
                          <span className="font-mono font-semibold">
                            WHAPI_API_TOKEN
                          </span>{' '}
                          في قائمة الأسرار (Secrets) ثم اضغط &quot;إرسال رسالة
                          تجريبية&quot; أو أعد إرسال أي تنبيه مسجل أدناه.
                        </div>
                      )}

                      <div className="space-y-3">
                        {!data.whatsappNotifications ||
                        data.whatsappNotifications.length === 0 ? (
                          <div className="bg-white border border-[#e5e5e0] rounded-xl p-10 text-center text-sm text-[#57534e]">
                            لم يتم تسجيل أي رسائل واتساب حتى الآن. ستظهر هنا
                            تلقائياً عند وصول طلبات جديدة أو إرسال رسالة تجريبية.
                          </div>
                        ) : (
                          data.whatsappNotifications.map((wa) => {
                            const isSent = wa.deliveryStatus === 'sent';
                            const isFailed = wa.deliveryStatus === 'failed';
                            const statusLabel = isSent
                              ? 'تم الإرسال عبر واتساب'
                              : isFailed
                                ? 'تعذر الإرسال'
                                : 'مسجل (بانتظار التفعيل)';
                            const statusStyle = isSent
                              ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                              : isFailed
                                ? 'text-red-800 bg-red-50 border-red-200'
                                : 'text-amber-900 bg-amber-50 border-amber-200';
                            const targetLabel =
                              wa.recipientType === 'admin'
                                ? 'إشعار الإدارة'
                                : wa.recipientType === 'customer'
                                  ? 'إشعار العميل'
                                  : 'رسالة تجريبية';

                            return (
                              <div
                                key={wa.id}
                                className="bg-white border border-[#e5e5e0] rounded-xl p-5 space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-4">
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs font-bold text-[#9a3412]">
                                        {wa.trackingCode}
                                      </span>
                                      <span className="text-xs font-medium px-2 py-0.5 rounded bg-[#f4f4f1] text-[#141413]">
                                        {targetLabel}
                                      </span>
                                      <span
                                        className="font-mono text-xs text-[#141413]"
                                        dir="ltr"
                                      >
                                        {wa.recipientPhone}
                                      </span>
                                    </div>
                                    <p className="text-xs text-[#57534e]">
                                      العميل: {wa.customerName} ·{' '}
                                      {new Date(wa.createdAt).toLocaleString(
                                        'ar-SA'
                                      )}
                                      {wa.whapiMessageId ? (
                                        <span className="font-mono mr-2">
                                          · ID: {wa.whapiMessageId}
                                        </span>
                                      ) : null}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <span
                                      className={`text-xs px-2.5 py-1 rounded-md border ${statusStyle}`}
                                    >
                                      {statusLabel}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={resendingWaId === wa.id}
                                      onClick={() => handleResendWhatsapp(wa)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#141413] text-white hover:bg-[#292524] disabled:opacity-50 cursor-pointer"
                                    >
                                      <Send className="w-3 h-3" />
                                      <span>
                                        {resendingWaId === wa.id
                                          ? 'جاري الإرسال...'
                                          : 'إعادة إرسال عبر واتساب'}
                                      </span>
                                    </button>
                                  </div>
                                </div>

                                {wa.errorMessage && (
                                  <p className="text-xs text-red-700">
                                    تفاصيل Whapi.cloud: {wa.errorMessage}
                                  </p>
                                )}

                                <pre className="p-3.5 bg-[#fafaf9] border border-[#e5e5e0] rounded-lg text-xs text-[#141413] whitespace-pre-wrap leading-relaxed font-[family-name:var(--font-cairo)]">
                                  {wa.messageBody}
                                </pre>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {notifChannelTab === 'email' && (
                    <div className="space-y-4">
                      <div className="bg-white border border-[#e5e5e0] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <h3 className="text-base font-semibold text-[#141413]">
                            مركز التنبيهات البريدية الفورية (Resend)
                          </h3>
                          <p className="text-xs text-[#57534e] mt-1">
                            يتم إرسال رسالة فورية عبر{' '}
                            <span className="font-mono text-[#141413]">
                              resend.com
                            </span>{' '}
                            إلى{' '}
                            <span className="font-mono text-[#141413]">
                              {data.settings.adminNotificationEmail}
                            </span>{' '}
                            فور تسجيل كل طلب جديد متضمنة الرمز الفريد وتفاصيل
                            المنتجات والعميل.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setSettingsInitialTab('email');
                              setActiveTab('settings');
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#9a3412] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل قالب الرسالة التلقائية</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleEnableBrowserAlerts}
                            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1] cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>
                              {browserAlertsEnabled
                                ? 'إشعارات المتصفح مفعلة'
                                : 'تفعيل إشعارات المتصفح'}
                            </span>
                          </button>
                          <span className="text-xs text-[#57534e] tabular-nums">
                            قيد المتابعة: {data.analytics.unreadNotifications}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {data.notifications.length === 0 ? (
                          <div className="bg-white border border-[#e5e5e0] rounded-xl p-10 text-center text-sm text-[#57534e]">
                            لم يتم تسجيل أي تنبيهات حتى الآن.
                          </div>
                        ) : (
                          data.notifications.map((notif) => {
                            const isExpanded =
                              expandedNotificationId === notif.id;
                            const isSent = notif.deliveryStatus === 'sent';
                            const isFailed = notif.deliveryStatus === 'failed';
                            const isRead = notif.deliveryStatus === 'read';
                            const canMarkRead = !isRead && !isSent;

                            const statusLabel = isSent
                              ? 'تم الإرسال عبر Resend'
                              : isFailed
                                ? 'تعذر الإرسال عبر Resend'
                                : isRead
                                  ? 'تمت المراجعة'
                                  : 'بانتظار الإرسال عبر Resend';

                            const statusStyle =
                              isSent || isRead
                                ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                                : isFailed
                                  ? 'text-red-800 bg-red-50 border-red-200'
                                  : 'text-amber-900 bg-amber-50 border-amber-200';

                            const mailtoHref = `mailto:${encodeURIComponent(
                              notif.recipientEmail
                            )}?subject=${encodeURIComponent(
                              notif.subject
                            )}&body=${encodeURIComponent(notif.bodyText)}`;

                            return (
                              <div
                                key={notif.id}
                                className="bg-white border border-[#e5e5e0] rounded-xl p-5 space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-4">
                                  <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs font-bold text-[#9a3412]">
                                        {notif.trackingCode}
                                      </span>
                                      <span className="text-sm font-semibold text-[#141413]">
                                        {notif.subject}
                                      </span>
                                    </div>
                                    <p className="text-xs text-[#57534e]">
                                      المستلم: {notif.recipientEmail} · العميل:{' '}
                                      {notif.customerName} ({notif.customerEmail}
                                      ) ·{' '}
                                      {new Date(notif.createdAt).toLocaleString(
                                        'ar-SA'
                                      )}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <span
                                      className={`text-xs px-2.5 py-1 rounded-md border ${statusStyle}`}
                                    >
                                      {statusLabel}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedNotificationId(
                                          isExpanded ? null : notif.id
                                        )
                                      }
                                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1] cursor-pointer"
                                    >
                                      {isExpanded
                                        ? 'إخفاء التفاصيل'
                                        : 'عرض الرسالة'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openEditNotification(notif)
                                      }
                                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1] cursor-pointer"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                      <span>تعديل الرسالة</span>
                                    </button>
                                    <a
                                      href={mailtoHref}
                                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1]"
                                    >
                                      <Mail className="w-3 h-3" />
                                      <span>فتح بالبريد</span>
                                    </a>
                                    <button
                                      type="button"
                                      disabled={resendingId === notif.id}
                                      onClick={() =>
                                        handleResendViaResend(notif)
                                      }
                                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#141413] text-white hover:bg-[#292524] disabled:opacity-50 cursor-pointer"
                                    >
                                      <Send className="w-3 h-3" />
                                      <span>إرسال عبر Resend</span>
                                    </button>
                                    {canMarkRead && (
                                      <button
                                        type="button"
                                        disabled={markingReadId === notif.id}
                                        onClick={() =>
                                          handleMarkNotificationRead(notif)
                                        }
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1] disabled:opacity-50 cursor-pointer"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>تمت المراجعة</span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {notif.errorMessage && (
                                  <p className="text-xs text-red-700">
                                    تفاصيل Resend: {notif.errorMessage}
                                  </p>
                                )}

                                {isExpanded && (
                                  <pre className="mt-3 p-4 bg-[#fafaf9] border border-[#e5e5e0] rounded-lg text-xs text-[#141413] whitespace-pre-wrap leading-relaxed font-[family-name:var(--font-cairo)]">
                                    {notif.bodyText}
                                  </pre>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SETTINGS TAB */}
              {activeTab === 'settings' && (
                <AdminSiteSettingsEditor
                  key={settingsInitialTab}
                  authToken={authToken}
                  initialSettings={data.settings}
                  initialSectionTab={settingsInitialTab}
                  whapiConfigured={data.whapiConfigured}
                  onTestWhatsappSent={fetchOverview}
                  onSaved={(updated) => {
                    setData((prev) =>
                      prev ? { ...prev, settings: updated } : prev
                    );
                    onCatalogMutated();
                  }}
                  onSuccessMessage={showTempFeedback}
                  onErrorMessage={(msg) => setError(msg)}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* Edit Notification Message Modal */}
      {editingNotification && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e5e5e0] rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#e5e5e0] pb-4">
              <div>
                <h3 className="text-lg font-bold text-[#141413]">
                  تعديل الرسالة البريدية ({editingNotification.trackingCode})
                </h3>
                <p className="text-xs text-[#57534e] mt-0.5">
                  عدّل المستلم والعنوان ومحتوى الرسالة قبل حفظها أو إعادة إرسالها
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingNotification(null)}
                className="p-1.5 rounded-lg text-[#57534e] hover:bg-[#f4f4f1] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  البريد الإلكتروني المستقبل
                </label>
                <input
                  type="email"
                  required
                  value={notifForm.recipientEmail}
                  onChange={(e) =>
                    setNotifForm((prev) => ({
                      ...prev,
                      recipientEmail: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm font-mono border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  عنوان الرسالة (Subject)
                </label>
                <input
                  type="text"
                  required
                  value={notifForm.subject}
                  onChange={(e) =>
                    setNotifForm((prev) => ({
                      ...prev,
                      subject: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1">
                  نص الرسالة الكامل
                </label>
                <textarea
                  rows={10}
                  required
                  value={notifForm.bodyText}
                  onChange={(e) =>
                    setNotifForm((prev) => ({
                      ...prev,
                      bodyText: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-xs leading-relaxed border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-4 border-t border-[#e5e5e0]">
                <button
                  type="button"
                  onClick={() => setEditingNotification(null)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-[#e5e5e0] text-[#57534e] hover:bg-[#f4f4f1] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={savingNotifEdit}
                  onClick={() => handleSaveNotificationEdit(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-[#141413] text-[#141413] hover:bg-[#f4f4f1] disabled:opacity-50 cursor-pointer"
                >
                  حفظ التعديل فقط
                </button>
                <button
                  type="button"
                  disabled={savingNotifEdit}
                  onClick={() => handleSaveNotificationEdit(true)}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#9a3412] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {savingNotifEdit
                      ? 'جاري المعالجة...'
                      : 'حفظ وإرسال عبر Resend'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Product Create/Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e5e5e0] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#e5e5e0] pb-4">
              <h3 className="text-lg font-bold text-[#141413]">
                {productForm.id ? 'تعديل المنتج' : 'إضافة منتج جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1.5 rounded-lg text-[#57534e] hover:bg-[#f4f4f1] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1.5">
                  اسم المنتج
                </label>
                <input
                  type="text"
                  required
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1.5">
                    التصنيف
                  </label>
                  <input
                    type="text"
                    required
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        category: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1.5">
                    رمز SKU (اختياري)
                  </label>
                  <input
                    type="text"
                    value={productForm.sku}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        sku: e.target.value,
                      }))
                    }
                    placeholder="NW-001"
                    className="w-full px-3.5 py-2 text-sm font-mono border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1.5">
                    السعر (ر.س)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={productForm.price}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        price: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 text-sm tabular-nums border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#141413] mb-1.5">
                    الكمية في المخزون
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={productForm.stock}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        stock: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 text-sm tabular-nums border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1.5">
                  صورة المنتج (اختر من صور الاستوديو أو أدخل رابطاً)
                </label>
                <select
                  value={
                    STUDIO_IMAGE_PRESETS.some(
                      (p) => p.url === productForm.imageUrl
                    )
                      ? productForm.imageUrl
                      : 'custom'
                  }
                  onChange={(e) => {
                    if (e.target.value !== 'custom') {
                      setProductForm((prev) => ({
                        ...prev,
                        imageUrl: e.target.value,
                      }));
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
                  value={productForm.imageUrl}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      imageUrl: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-xs font-mono border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1.5">
                  وصف المنتج
                </label>
                <textarea
                  required
                  rows={3}
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.active}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        active: e.target.checked,
                      }))
                    }
                    className="rounded border-[#e5e5e0]"
                  />
                  <span>معروض في المتجر</span>
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.featured}
                    onChange={(e) =>
                      setProductForm((prev) => ({
                        ...prev,
                        featured: e.target.checked,
                      }))
                    }
                    className="rounded border-[#e5e5e0]"
                  />
                  <span>منتج مميز</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#e5e5e0]">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-[#e5e5e0] text-[#57534e] hover:bg-[#f4f4f1] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-[#141413] text-white hover:bg-[#292524] disabled:opacity-50 cursor-pointer"
                >
                  {savingProduct ? 'جاري الحفظ...' : 'حفظ المنتج'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
