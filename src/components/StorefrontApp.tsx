'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider } from '@/src/lib/firebase.ts';
import {
  CartItem,
  ORDER_STATUS_LABELS,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  SiteSettings,
} from '@/src/types/store.ts';
import { DEFAULT_SITE_SETTINGS } from '@/src/lib/site-settings-defaults.ts';
import { ProductImage } from './ProductImage.tsx';
import { AdminDashboard } from './AdminDashboard.tsx';

interface OrderReceipt {
  order: Order;
  items: OrderItem[];
  trackingCode: string;
  notificationRecipient: string;
}

interface TrackedOrderResult {
  order: {
    id: number;
    trackingCode: string;
    customerName: string;
    status: OrderStatus;
    totalAmount: number;
    itemsCount: number;
    createdAt: string;
    updatedAt: string;
  };
  items: OrderItem[];
}

export function StorefrontApp() {
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [addedProductId, setAddedProductId] = useState<number | null>(null);

  // Checkout / Identity form state
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Admin session (stored strictly in React memory)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminIdentity, setAdminIdentity] = useState<{
    name: string;
    email: string;
  } | null>(null);
  const [viewMode, setViewMode] = useState<'store' | 'admin'>('store');

  // Admin access modal
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminFormName, setAdminFormName] = useState('');
  const [adminFormEmail, setAdminFormEmail] = useState('');
  const [adminAuthLoading, setAdminAuthLoading] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);

  // Order Tracker
  const [trackCodeInput, setTrackCodeInput] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] =
    useState<TrackedOrderResult | null>(null);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setCatalogError(null);
    try {
      const res = await fetch('/api/products', { cache: 'no-store' });
      const json = (await res.json()) as {
        products?: Product[];
        settings?: SiteSettings;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'تعذر تحميل المنتجات.');
      }
      setProducts(json.products || []);
      if (json.settings) {
        setSettings(json.settings);
      }
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'تعذر تحميل المنتجات.'
      );
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/products', { cache: 'no-store' })
      .then(async (res) => {
        const json = (await res.json()) as {
          products?: Product[];
          settings?: SiteSettings;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error || 'تعذر تحميل المنتجات.');
        }
        if (!cancelled) {
          setProducts(json.products || []);
          if (json.settings) {
            setSettings(json.settings);
          }
          setCatalogError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCatalogError(
            err instanceof Error ? err.message : 'تعذر تحميل المنتجات.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingProducts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);


  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const isTypedAdminCredentials =
    customerName.trim().toLowerCase() === 'nawaf' &&
    customerEmail.trim().toLowerCase() === 's3904844@mkhb.moe.gov.sa';

  const handleAddToCart = (product: Product) => {
    if (product.stock <= 0) return;

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });

    setReceipt(null);
    setAddedProductId(product.id);
    setTimeout(() => {
      setAddedProductId((curr) => (curr === product.id ? null : curr));
    }, 1200);
  };

  const handleUpdateCartQuantity = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (nextQty > item.product.stock) return item;
          return { ...item, quantity: nextQty };
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleCheckoutOrIdentifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    setSubmittingOrder(true);

    try {
      const identifyRes = await fetch('/api/auth/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: customerName.trim(),
          email: customerEmail.trim(),
        }),
      });
      const identifyJson = (await identifyRes.json()) as {
        isAdmin?: boolean;
        token?: string;
        admin?: { name: string; email: string };
        error?: string;
      };

      if (!identifyRes.ok) {
        throw new Error(identifyJson.error || 'بيانات العميل غير صالحة.');
      }

      // Direct Admin entry if name=nawaf & email=s3904844@mkhb.moe.gov.sa
      if (identifyJson.isAdmin && identifyJson.token && identifyJson.admin) {
        setAdminToken(identifyJson.token);
        setAdminIdentity(identifyJson.admin);
        setCartOpen(false);
        setViewMode('admin');
        return;
      }

      if (cart.length === 0) {
        throw new Error('سلة المشتريات فارغة. أضف منتجاً قبل تأكيد الطلب.');
      }

      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          notes: orderNotes.trim() || undefined,
          items: cart.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });

      const orderJson = (await orderRes.json()) as OrderReceipt & {
        error?: string;
      };
      if (!orderRes.ok) {
        throw new Error(orderJson.error || 'تعذر إتمام الطلب.');
      }

      setReceipt(orderJson);
      setCart([]);
      setOrderNotes('');
      await loadProducts();
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة الطلب.'
      );
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleAdminModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthLoading(true);
    setAdminAuthError(null);

    try {
      const res = await fetch('/api/auth/identify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: adminFormName.trim(),
          email: adminFormEmail.trim(),
        }),
      });
      const json = (await res.json()) as {
        isAdmin?: boolean;
        token?: string;
        admin?: { name: string; email: string };
        error?: string;
      };

      if (!res.ok) {
        throw new Error(json.error || 'تعذر التحقق من البيانات.');
      }

      if (!json.isAdmin || !json.token || !json.admin) {
        throw new Error(
          'هذه البيانات لا تملك صلاحية دخول الإدارة. استخدم الاسم nawaf والبريد s3904844@mkhb.moe.gov.sa أو حساب Google المصرّح.'
        );
      }

      setAdminToken(json.token);
      setAdminIdentity(json.admin);
      setAdminModalOpen(false);
      setViewMode('admin');
    } catch (err) {
      setAdminAuthError(
        err instanceof Error ? err.message : 'تعذر تسجيل الدخول للإدارة.'
      );
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    setAdminAuthLoading(true);
    setAdminAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/firebase', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      const json = (await res.json()) as {
        isAdmin?: boolean;
        user?: { name?: string | null; email: string };
        error?: string;
      };

      if (!res.ok) {
        throw new Error(json.error || 'فشل التحقق من حساب Google.');
      }
      if (!json.isAdmin) {
        throw new Error('حساب Google هذا غير مصرّح له بصلاحيات الإدارة.');
      }

      setAdminToken(idToken);
      setAdminIdentity({
        name: json.user?.name || 'Admin',
        email: json.user?.email || '',
      });
      setAdminModalOpen(false);
      setViewMode('admin');
    } catch (err) {
      setAdminAuthError(
        err instanceof Error ? err.message : 'تعذر إتمام الدخول عبر Google.'
      );
    } finally {
      setAdminAuthLoading(false);
    }
  };

  const handleTrackOrder = async (codeOverride?: string) => {
    const code = (codeOverride ?? trackCodeInput).trim().toUpperCase();
    if (!code) return;

    setTrackingLoading(true);
    setTrackingError(null);
    try {
      const res = await fetch(
        `/api/orders/track?code=${encodeURIComponent(code)}`
      );
      const json = (await res.json()) as TrackedOrderResult & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'لم يتم العثور على الطلب.');
      }
      setTrackedOrder(json);
    } catch (err) {
      setTrackedOrder(null);
      setTrackingError(
        err instanceof Error ? err.message : 'تعذر تتبع الطلب حالياً.'
      );
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleCopyTrackingCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  if (viewMode === 'admin' && adminToken && adminIdentity) {
    return (
      <AdminDashboard
        authToken={adminToken}
        adminIdentity={adminIdentity}
        onExitToStore={() => {
          setViewMode('store');
          void loadProducts();
        }}
        onLogout={() => {
          setAdminToken(null);
          setAdminIdentity(null);
          setViewMode('store');
        }}
        onCatalogMutated={loadProducts}
      />
    );
  }

  const trackerSteps: { key: OrderStatus; label: string }[] = [
    { key: 'pending', label: 'استلام الطلب' },
    { key: 'confirmed', label: 'تأكيد الطلب' },
    { key: 'preparing', label: 'تجهيز المنتجات' },
    { key: 'shipped', label: 'تم الشحن' },
    { key: 'completed', label: 'مكتمل' },
  ];

  const activeStepIdx = trackedOrder
    ? trackerSteps.findIndex((s) => s.key === trackedOrder.order.status)
    : -1;

  return (
    <div className="min-h-screen flex flex-col bg-[#fafaf9] text-[#141413]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#fafaf9]/95 backdrop-blur border-b border-[#e5e5e0]">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#"
            className="text-xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
          >
            {settings.brandName}
          </a>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#141413] text-white hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>السلة</span>
              <span className="font-mono text-xs bg-white/15 px-1.5 py-0.5 rounded tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-7xl mx-auto px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-medium text-[#9a3412] tracking-wide">
                {settings.heroEyebrow}
              </p>
              <h1
                className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#141413] leading-[1.25]"
                style={{ textWrap: 'balance' }}
              >
                {settings.heroTitle}
              </h1>
              <p className="text-base text-[#57534e] leading-relaxed max-w-xl">
                {settings.heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#catalog"
                  className="px-6 py-3 text-sm font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0"
                >
                  {settings.heroPrimaryCta}
                </a>
                <a
                  href="#track"
                  className="px-6 py-3 text-sm font-medium rounded-lg border border-[#e5e5e0] bg-white text-[#141413] hover:bg-[#f4f4f1] transition-colors whitespace-nowrap shrink-0"
                >
                  {settings.heroSecondaryCta}
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="w-full h-72 sm:h-96 lg:h-full min-h-[340px] rounded-xl overflow-hidden border border-[#e5e5e0] bg-[#f4f4f1]">
                <ProductImage
                  src={settings.heroImageUrl}
                  alt={settings.brandName}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Catalog Grid Section */}
        <section
          id="catalog"
          className="max-w-7xl mx-auto px-6 py-10 border-t border-[#e5e5e0]"
        >
          {catalogError && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-xl p-4 mb-6 text-sm flex items-center justify-between">
              <span>{catalogError}</span>
              <button
                type="button"
                onClick={loadProducts}
                className="underline font-medium cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {loadingProducts ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-white border border-[#e5e5e0] rounded-xl overflow-hidden h-[420px] animate-pulse"
                />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white border border-[#e5e5e0] rounded-xl p-12 text-center">
              <p className="text-base font-medium text-[#141413]">
                لا توجد منتجات متوفرة حالياً
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => {
                const inCartQty =
                  cart.find((c) => c.product.id === product.id)?.quantity || 0;
                const outOfStock = product.stock <= 0;
                const reachedMax = inCartQty >= product.stock;
                const justAdded = addedProductId === product.id;

                return (
                  <article
                    key={product.id}
                    className="group bg-white border border-[#e5e5e0] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="aspect-[4/3] w-full bg-[#f4f4f1] overflow-hidden cursor-pointer text-right"
                    >
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        {/* Clean unboxed metadata with typographic separator */}
                        <div className="flex items-center gap-2 text-xs text-[#57534e]">
                          <span>{product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {outOfStock
                              ? 'نفدت الكمية'
                              : `المتوفر ${product.stock} قطعة`}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="text-right block w-full cursor-pointer"
                        >
                          <h3 className="text-base font-semibold text-[#141413] group-hover:text-[#9a3412] transition-colors">
                            {product.name}
                          </h3>
                        </button>

                        <p className="text-xs text-[#57534e] line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#e5e5e0] flex items-center justify-between gap-3">
                        <span className="text-base font-bold text-[#141413] tabular-nums">
                          {product.price.toLocaleString('en-US')} ر.س
                        </span>

                        <button
                          type="button"
                          disabled={outOfStock || reachedMax}
                          onClick={() => handleAddToCart(product)}
                          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            justAdded
                              ? 'bg-emerald-700 text-white'
                              : 'bg-[#141413] text-white hover:bg-[#9a3412]'
                          }`}
                        >
                          {outOfStock
                            ? 'غير متوفر'
                            : reachedMax
                              ? 'الحد الأقصى بالسلة'
                              : justAdded
                                ? 'تمت الإضافة'
                                : 'أضف إلى السلة'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Order Tracker Section */}
        <section
          id="track"
          className="max-w-7xl mx-auto px-6 py-12 border-t border-[#e5e5e0]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Order Tracker */}
            <div className="lg:col-span-12 bg-white border border-[#e5e5e0] rounded-xl p-6 sm:p-8 space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#141413]">
                  {settings.trackTitle}
                </h2>
                <p className="text-sm text-[#57534e] mt-1">
                  {settings.trackSubtitle}
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleTrackOrder();
                }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <input
                  type="text"
                  value={trackCodeInput}
                  onChange={(e) => setTrackCodeInput(e.target.value)}
                  placeholder="أدخل الرمز الفريد مثل NW-72A4-19E1"
                  className="flex-1 px-4 py-2.5 text-sm font-mono uppercase bg-[#fafaf9] border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
                <button
                  type="submit"
                  disabled={trackingLoading || !trackCodeInput.trim()}
                  className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {trackingLoading ? 'جاري البحث...' : 'تحقق من الطلب'}
                </button>
              </form>

              {trackingError && (
                <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-3 text-sm">
                  {trackingError}
                </div>
              )}

              {trackedOrder && (
                <div className="pt-4 border-t border-[#e5e5e0] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#57534e]">
                        العميل: {trackedOrder.order.customerName}
                      </p>
                      <p className="font-mono text-base font-bold text-[#141413] mt-0.5">
                        {trackedOrder.order.trackingCode}
                      </p>
                    </div>
                    <div className="text-left">
                      <span className="inline-block text-xs font-semibold px-3 py-1 rounded-md bg-[#fafaf9] border border-[#e5e5e0] text-[#141413]">
                        {ORDER_STATUS_LABELS[trackedOrder.order.status]}
                      </span>
                      <p className="text-sm font-bold text-[#9a3412] mt-1 tabular-nums">
                        {trackedOrder.order.totalAmount.toLocaleString('en-US')}{' '}
                        ر.س
                      </p>
                    </div>
                  </div>

                  {trackedOrder.order.status !== 'cancelled' && (
                    <div className="grid grid-cols-5 gap-2 pt-2">
                      {trackerSteps.map((step, idx) => {
                        const completed = idx <= activeStepIdx;
                        return (
                          <div key={step.key} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full ${
                                completed ? 'bg-[#9a3412]' : 'bg-[#e5e5e0]'
                              }`}
                            />
                            <p
                              className={`text-[11px] truncate ${
                                completed
                                  ? 'text-[#141413] font-semibold'
                                  : 'text-[#57534e]'
                              }`}
                            >
                              {step.label}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="space-y-2 pt-2 border-t border-[#e5e5e0]">
                    {trackedOrder.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs text-[#57534e]"
                      >
                        <span className="text-[#141413] font-medium">
                          {item.productName} × {item.quantity}
                        </span>
                        <span className="tabular-nums">
                          {item.lineTotal.toLocaleString('en-US')} ر.س
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-[#e5e5e0] bg-white">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#57534e]">
          <span>{settings.footerCopyright}</span>
          <div className="flex items-center gap-6">
            <a href="#catalog" className="hover:text-[#141413]">
              المنتجات
            </a>
            <a href="#track" className="hover:text-[#141413]">
              تتبع الطلب
            </a>
            <span className="font-mono">{settings.footerContactEmail}</span>
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e5e5e0] rounded-xl max-w-2xl w-full overflow-hidden grid grid-cols-1 md:grid-cols-2">
            <div className="aspect-[4/3] md:aspect-auto bg-[#f4f4f1]">
              <ProductImage
                src={selectedProduct.imageUrl}
                alt={selectedProduct.name}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs text-[#57534e] flex items-center gap-2">
                    <span>{selectedProduct.category}</span>
                    <span>·</span>
                    <span className="font-mono">{selectedProduct.sku}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="p-1 text-[#57534e] hover:text-[#141413] cursor-pointer"
                    aria-label="إغلاق التفاصيل"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="text-xl font-bold text-[#141413]">
                  {selectedProduct.name}
                </h3>

                <p className="text-lg font-bold text-[#9a3412] tabular-nums">
                  {selectedProduct.price.toLocaleString('en-US')} ر.س
                </p>

                <p className="text-sm text-[#57534e] leading-relaxed">
                  {selectedProduct.description}
                </p>

                <p className="text-xs text-[#57534e] tabular-nums">
                  {selectedProduct.stock > 0
                    ? `متاح حالياً في المخزون: ${selectedProduct.stock} قطعة`
                    : 'المنتج غير متوفر حالياً'}
                </p>
              </div>

              <button
                type="button"
                disabled={selectedProduct.stock <= 0}
                onClick={() => {
                  handleAddToCart(selectedProduct);
                  setSelectedProduct(null);
                  setCartOpen(true);
                }}
                className="w-full py-3 text-sm font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#9a3412] transition-colors cursor-pointer disabled:opacity-45"
              >
                {selectedProduct.stock > 0
                  ? 'إضافة إلى السلة ومتابعة الطلب'
                  : 'نفدت الكمية'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Cart & Identity / Order Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div className="bg-white w-full max-w-md h-full flex flex-col border-r border-[#e5e5e0] shadow-xl">
            <div className="px-6 py-4 border-b border-[#e5e5e0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#141413]">
                  سلة المشتريات وتأكيد البيانات
                </h2>
                <span className="font-mono text-xs text-[#57534e] tabular-nums">
                  ({cartCount})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="p-1.5 rounded-lg text-[#57534e] hover:bg-[#f4f4f1] cursor-pointer"
                aria-label="إغلاق السلة"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {receipt ? (
                <div className="space-y-5">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
                    <p className="text-xs font-semibold text-emerald-800">
                      {settings.checkoutSuccessBadge}
                    </p>
                    <p className="text-sm text-[#141413]">
                      {settings.checkoutSuccessHint}
                    </p>
                    <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-lg px-4 py-3">
                      <span className="font-mono text-lg font-bold text-[#141413] tracking-wider">
                        {receipt.trackingCode}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyTrackingCode(receipt.trackingCode)
                        }
                        className="flex items-center gap-1.5 text-xs font-medium text-[#9a3412] hover:underline cursor-pointer"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>نسخ الرمز</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      تم إرسال إشعار فوري بتفاصيل الطلب والمنتجات والرمز الفريد
                      إلى بريد الإدارة ({receipt.notificationRecipient}).
                    </p>
                  </div>

                  <div className="border border-[#e5e5e0] rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-semibold text-[#141413]">
                      ملخص الطلب
                    </h3>
                    <div className="space-y-2 text-xs">
                      {receipt.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between text-[#57534e]"
                        >
                          <span className="text-[#141413]">
                            {item.productName} × {item.quantity}
                          </span>
                          <span className="tabular-nums font-medium">
                            {item.lineTotal.toLocaleString('en-US')} ر.س
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[#e5e5e0] flex items-center justify-between text-sm font-bold">
                      <span>الإجمالي</span>
                      <span className="tabular-nums text-[#9a3412]">
                        {receipt.order.totalAmount.toLocaleString('en-US')} ر.س
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const code = receipt.trackingCode;
                        setTrackCodeInput(code);
                        setCartOpen(false);
                        handleTrackOrder(code);
                        document
                          .getElementById('track')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#292524] cursor-pointer"
                    >
                      تتبع الطلب الآن
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReceipt(null);
                        setCartOpen(false);
                      }}
                      className="w-full py-2.5 text-sm font-medium rounded-lg border border-[#e5e5e0] text-[#57534e] hover:bg-[#f4f4f1] cursor-pointer"
                    >
                      العودة للتسوق
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Cart Items */}
                  {cart.length === 0 ? (
                    <div className="text-center py-8 border border-dashed border-[#e5e5e0] rounded-xl space-y-2">
                      <ShoppingBag className="w-7 h-7 mx-auto text-[#57534e] opacity-60" />
                      <p className="text-sm font-medium text-[#141413]">
                        السلة فارغة حالياً
                      </p>
                      <p className="text-xs text-[#57534e]">
                        اختر منتجات من المتجر أو أدخل بيانات الإدارة أدناه
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((item) => (
                        <div
                          key={item.product.id}
                          className="flex items-center gap-3 p-3 border border-[#e5e5e0] rounded-xl"
                        >
                          <ProductImage
                            src={item.product.imageUrl}
                            alt={item.product.name}
                            className="w-16 h-14 rounded-lg object-cover shrink-0 bg-[#f4f4f1]"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-[#141413] truncate">
                              {item.product.name}
                            </p>
                            <p className="text-xs text-[#57534e] tabular-nums mt-0.5">
                              {item.product.price.toLocaleString('en-US')} ر.س
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCartQuantity(item.product.id, -1)
                                }
                                className="w-7 h-7 flex items-center justify-center rounded border border-[#e5e5e0] hover:bg-[#f4f4f1] cursor-pointer"
                                aria-label="تقليل الكمية"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-mono font-semibold w-6 text-center tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdateCartQuantity(item.product.id, 1)
                                }
                                disabled={item.quantity >= item.product.stock}
                                className="w-7 h-7 flex items-center justify-center rounded border border-[#e5e5e0] hover:bg-[#f4f4f1] disabled:opacity-40 cursor-pointer"
                                aria-label="زيادة الكمية"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveFromCart(item.product.id)
                            }
                            className="p-1.5 text-[#57534e] hover:text-red-600 cursor-pointer"
                            aria-label={`إزالة ${item.product.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}

                      <div className="pt-3 border-t border-[#e5e5e0] flex items-center justify-between text-sm font-bold">
                        <span>الإجمالي التقديري (بدون دفع)</span>
                        <span className="tabular-nums text-[#9a3412]">
                          {cartTotal.toLocaleString('en-US')} ر.س
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Required Customer Name & Email Form */}
                  <form
                    onSubmit={handleCheckoutOrIdentifySubmit}
                    className="pt-4 border-t border-[#e5e5e0] space-y-4"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-[#141413]">
                        {settings.checkoutTitle}
                      </h3>
                      <p className="text-xs text-[#57534e] mt-0.5">
                        {settings.checkoutSubtitle}
                      </p>
                    </div>

                    {checkoutError && (
                      <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-3 py-2 text-xs">
                        {checkoutError}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-[#141413] mb-1">
                        الاسم
                      </label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="أدخل اسمك"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#fafaf9] border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#141413] mb-1">
                        البريد الإلكتروني
                      </label>
                      <input
                        type="email"
                        required
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#fafaf9] border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#141413] mb-1">
                        رقم الجوال
                      </label>
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="05XXXXXXXX"
                        className="w-full px-3.5 py-2.5 text-sm bg-[#fafaf9] border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413] font-mono tabular-nums text-right"
                      />
                    </div>

                    {isTypedAdminCredentials ? (
                      <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg px-3.5 py-2.5 text-xs">
                        تم التعرف على بيانات المشرف — سيتم نقلك مباشرة إلى لوحة
                        تحكم الإدارة.
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-[#141413] mb-1">
                          ملاحظات الطلب (اختياري)
                        </label>
                        <textarea
                          rows={2}
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          placeholder="عنوان التوصيل أو أي تفاصيل إضافية"
                          className="w-full px-3.5 py-2 text-sm bg-[#fafaf9] border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={
                        submittingOrder ||
                        (!isTypedAdminCredentials && cart.length === 0)
                      }
                      className="w-full py-3 text-sm font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#9a3412] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      {submittingOrder
                        ? 'جاري المعالجة...'
                        : isTypedAdminCredentials
                          ? 'الدخول المباشر للوحة الإدارة'
                          : 'تأكيد الطلب وإصدار الرمز الفريد'}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Portal Access Modal */}
      {adminModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e5e5e0] rounded-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#e5e5e0] pb-4">
              <h3 className="text-lg font-bold text-[#141413]">
                الدخول إلى لوحة الإدارة
              </h3>
              <button
                type="button"
                onClick={() => setAdminModalOpen(false)}
                className="p-1.5 rounded-lg text-[#57534e] hover:bg-[#f4f4f1] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {adminAuthError && (
              <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-3.5 py-2.5 text-xs">
                {adminAuthError}
              </div>
            )}

            <form onSubmit={handleAdminModalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1.5">
                  الاسم
                </label>
                <input
                  type="text"
                  required
                  value={adminFormName}
                  onChange={(e) => setAdminFormName(e.target.value)}
                  placeholder="nawaf"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#141413] mb-1.5">
                  البريد الإلكتروني
                </label>
                <input
                  type="email"
                  required
                  value={adminFormEmail}
                  onChange={(e) => setAdminFormEmail(e.target.value)}
                  placeholder="s3904844@mkhb.moe.gov.sa"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#e5e5e0] rounded-lg focus:outline-none focus:border-[#141413]"
                />
              </div>

              <button
                type="submit"
                disabled={adminAuthLoading}
                className="w-full py-2.5 text-sm font-semibold rounded-lg bg-[#141413] text-white hover:bg-[#292524] transition-colors cursor-pointer disabled:opacity-50"
              >
                {adminAuthLoading ? 'جاري التحقق...' : 'دخول لوحة الإدارة'}
              </button>
            </form>

            <div className="pt-4 border-t border-[#e5e5e0] space-y-2.5">
              <p className="text-xs text-center text-[#57534e]">
                أو عبر حساب Google المصرّح للمشروع
              </p>
              <button
                type="button"
                disabled={adminAuthLoading}
                onClick={handleGoogleAdminLogin}
                className="w-full py-2.5 text-sm font-medium rounded-lg border border-[#e5e5e0] text-[#141413] hover:bg-[#f4f4f1] transition-colors cursor-pointer disabled:opacity-50"
              >
                تسجيل الدخول بحساب Google
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
