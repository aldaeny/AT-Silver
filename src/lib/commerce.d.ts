export const IRAQI_PHONE_RE: RegExp;
export type OrderStatusValue =
  | 'new'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';
export const normalizeIraqiPhone: (value: unknown) => string;
export const isIraqiPhone: (value: unknown) => boolean;
export const formatIQD: (value: number) => string;
export const deliveryFeeFor: (
  subtotal: number,
  freeShippingThreshold: number,
  baseDeliveryFee: number,
) => number;
export const calculateDiscount: (
  subtotal: number,
  discountType: 'percent' | 'amount',
  discountValue: number,
) => number;
export const calculateOrderTotal: (subtotal: number, discount: number, deliveryFee: number) => number;
export const ORDER_TRANSITIONS: Record<string, string[]>;
export const nextOrderStatuses: (status: string) => string[];
export const canTransitionOrderStatus: (from: string, to: string) => boolean;
export const isValidSlug: (value: unknown) => boolean;
export const normalizeWhatsAppPhone: (phone: unknown, fallback?: string) => string;
export const enabledGovernorates: (
  deliveryFees: Record<string, number | null> | null | undefined,
  allGovernorates: string[],
) => string[];
export type OrderSummary = {
  totalOrders: number;
  activeOrders: number;
  activeOrderValue: number;
  deliveredRevenue: number;
  totalDiscounts: number;
  totalDeliveryCollected: number;
  pendingOrders: number;
  cancelledOrders: number;
  returnedOrders: number;
  deliveredOrders: number;
};
export const summarizeOrders: (orders: Array<Record<string, unknown>>) => OrderSummary;
