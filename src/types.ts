import { Product } from './data';

export type CartLine = {
  product: Product;
  qty: number;
};

export type Toast = {
  text: string;
  kind?: 'ok' | 'error';
};

export type StoreSettings = {
  announcement: string;
  phone: string;
  instagram_url: string;
  facebook_url: string;
  delivery_fees: Record<string, number | null>;
  free_shipping_threshold?: number;
  show_prices?: boolean;
  delivery_note?: string;
  logo_url: string;
  homepage_banners: any[];
  store_name: string;
};

export type TrackHistoryEntry = {
  status: string;
  changed_at: string;
};

export type OrderItemRef = {
  product_id?: string | null;
  product_name: string;
  quantity: number;
};

export type CustomerAddress = {
  id: string;
  name: string;
  phone: string;
  governorate: string;
  city: string;
  address: string;
  is_default: boolean;
  created_at?: string;
};

export type TrackResult = {
  order_number: string;
  status: string;
  history: TrackHistoryEntry[];
  items?: OrderItemRef[];
};

export type Coupon = {
  id: string;
  code: string;
  discount_type: 'percent' | 'amount';
  discount_value: number;
  expires_at: string | null;
  starts_at?: string | null;
  usage_limit: number | null;
  min_order_iqd?: number | null;
  max_discount_iqd?: number | null;
  per_customer_limit?: number | null;
  once_per_customer?: boolean;
  first_order_only?: boolean;
  used_count: number;
  is_active: boolean;
  created_at?: string;
};

export const ORDER_STATUS: Record<string, { label: string; bg: string; text: string }> = {
  new: { label: 'جديد', bg: 'bg-amber-100', text: 'text-amber-800' },
  confirmed: { label: 'مؤكد', bg: 'bg-blue-100', text: 'text-blue-800' },
  processing: { label: 'قيد التجهيز', bg: 'bg-purple-100', text: 'text-purple-800' },
  shipped: { label: 'تم الشحن', bg: 'bg-indigo-100', text: 'text-indigo-800' },
  delivered: { label: 'تم التوصيل', bg: 'bg-emerald-100', text: 'text-emerald-800' },
  cancelled: { label: 'ملغي', bg: 'bg-rose-100', text: 'text-rose-800' },
  returned: { label: 'مرتجع', bg: 'bg-stone-100', text: 'text-stone-800' },
};
