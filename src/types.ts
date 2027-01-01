import { Product } from './data';

export type CartVariant = {
  id: string;
  label: string;
  price_iqd?: number | null;
  stock_quantity: number;
};

export type CartLine = {
  product: Product;
  qty: number;
  variant?: CartVariant | null;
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
  transfer_accounts?: string;
  policies?: Record<string, string> | null;
  store_closed?: boolean;
  store_closed_message?: string | null;
  story_title?: string | null;
  story_text?: string | null;
  story_image_url?: string | null;
  faq?: { question: string; answer: string }[] | null;
  hero_title?: string | null;
  hero_lead?: string | null;
  hero_image_url?: string | null;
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
  variant_label?: string | null;
  unit_price_iqd?: number | null;
  line_total_iqd?: number | null;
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
  payment_method?: string;
  payment_status?: string;
  created_at?: string;
  customer_name?: string | null;
  phone?: string | null;
  governorate?: string | null;
  city?: string | null;
  address?: string | null;
  subtotal_iqd?: number | null;
  discount_iqd?: number | null;
  coupon_code?: string | null;
  delivery_fee_iqd?: number | null;
  total_iqd?: number | null;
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
