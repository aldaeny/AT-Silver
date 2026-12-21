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
  delivery_fees: Record<string, number>;
  logo_url: string;
  homepage_banners: any[];
  store_name: string;
};

export type TrackHistoryEntry = {
  status: string;
  notes?: string;
  created_at: string;
};

export type TrackResult = {
  order_number: string;
  customer_name: string;
  phone: string;
  governorate: string;
  city: string;
  address: string;
  total_amount: number;
  discount_amount: number;
  delivery_fee: number;
  final_total: number;
  coupon_code?: string;
  gift_wrap: boolean;
  gift_message?: string;
  created_at: string;
  order_status: string;
  order_status_history: TrackHistoryEntry[];
  order_items: Array<{
    id: string;
    product_id: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
    products?: {
      name: string;
      images?: string[];
    };
  }>;
};

export const ORDER_STATUS: Record<string, { label: string; bg: string; text: string }> = {
  new: { label: 'جديد', bg: 'bg-amber-100', text: 'text-amber-800' },
  confirmed: { label: 'مؤكد', bg: 'bg-blue-100', text: 'text-blue-800' },
  processing: { label: 'قيد التجهيز', bg: 'bg-purple-100', text: 'text-purple-800' },
  shipped: { label: 'تم الشحن', bg: 'bg-indigo-100', text: 'text-indigo-800' },
  delivered: { label: 'تم التوصيل', bg: 'bg-emerald-100', text: 'text-emerald-800' },
  cancelled: { label: 'ملغي', bg: 'bg-rose-100', text: 'text-rose-800' },
};
