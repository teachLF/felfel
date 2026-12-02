import type { SiteSettingsValues } from '@/src/lib/site-settings-defaults.ts';

export type SiteSettings = SiteSettingsValues & {
  id?: number;
  key?: string;
  updatedAt?: string;
};

export interface Product {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  sku: string;
  imageUrl: string;
  featured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'completed'
  | 'cancelled';

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  productName: string;
  productSku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  trackingCode: string;
  customerName: string;
  customerEmail: string;
  phone: string;
  status: OrderStatus;
  totalAmount: number;
  itemsCount: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface EmailNotification {
  id: number;
  orderId: number | null;
  trackingCode: string;
  recipientEmail: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  bodyText: string;
  bodyHtml: string;
  deliveryStatus: string;
  deliveryProvider: string;
  errorMessage: string | null;
  createdAt: string;
}

export interface WhatsappNotification {
  id: number;
  orderId: number | null;
  trackingCode: string;
  recipientType: 'admin' | 'customer' | 'test' | string;
  recipientPhone: string;
  customerName: string;
  messageBody: string;
  deliveryStatus: string;
  whapiMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface DailySeriesPoint {
  dateKey: string;
  label: string;
  revenue: number;
  ordersCount: number;
}

export interface CategoryBreakdownItem {
  category: string;
  revenue: number;
  units: number;
}

export interface AdminAnalytics {
  totalRevenue: number;
  totalOrders: number;
  pendingOrders: number;
  lowStockProducts: number;
  unreadNotifications: number;
  averageOrderValue: number;
  dailySeries: DailySeriesPoint[];
  categoryBreakdown: CategoryBreakdownItem[];
  statusCounts: Record<OrderStatus, number>;
}

export interface AdminOverviewData {
  admin: {
    name: string;
    email: string;
    method: string;
  };
  settings: SiteSettings;
  products: Product[];
  orders: Order[];
  notifications: EmailNotification[];
  whatsappNotifications: WhatsappNotification[];
  whapiConfigured: boolean;
  analytics: AdminAnalytics;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'قيد المراجعة',
  confirmed: 'تم التأكيد',
  preparing: 'جاري التجهيز',
  shipped: 'تم الشحن',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const STUDIO_IMAGE_PRESETS = [
  {
    label: 'واجهة المتجر الرئيسية',
    url: '/images/hero_curated_boutique_1796106537403.jpg',
  },
  {
    label: 'سماعات استوديو أوبسيديان',
    url: '/images/product_studio_headphones_1796106538295.jpg',
  },
  {
    label: 'ساعة أتيليه الميكانيكية',
    url: '/images/product_minimal_watch_1796106537891.jpg',
  },
  {
    label: 'مصباح مكتب معماري',
    url: '/images/product_ambient_lamp_1796106540343.jpg',
  },
  {
    label: 'طقم تقطير القهوة الخزفي',
    url: '/images/product_ceramic_dripper_1796106539475.jpg',
  },
  {
    label: 'حافظة جلدية فاخرة',
    url: '/images/product_leather_folio_1796106539889.jpg',
  },
];
