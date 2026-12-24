// Pure commerce rules shared by the storefront and automated tests.
export const IRAQI_PHONE_RE = /^07[0-9]{9}$/;

export const normalizeIraqiPhone = (value) => String(value ?? '').replace(/[\s-]/g, '');

export const isIraqiPhone = (value) => IRAQI_PHONE_RE.test(normalizeIraqiPhone(value));

export const formatIQD = (value) =>
  `${new Intl.NumberFormat('ar-IQ', { maximumFractionDigits: 0 }).format(Number(value) || 0)} د.ع`;

export const deliveryFeeFor = (subtotal, freeShippingThreshold, baseDeliveryFee) => {
  const base = Number(baseDeliveryFee) || 0;
  const threshold = Number(freeShippingThreshold) || 0;
  const sub = Number(subtotal) || 0;
  return threshold > 0 && sub >= threshold ? 0 : base;
};

export const calculateDiscount = (subtotal, discountType, discountValue) => {
  const sub = Math.max(0, Number(subtotal) || 0);
  const value = Math.max(0, Number(discountValue) || 0);
  if (!sub) return 0;
  const raw = discountType === 'percent' ? Math.round((sub * value) / 100) : Math.round(value);
  return Math.min(sub, Math.max(0, raw));
};

export const calculateOrderTotal = (subtotal, discount, deliveryFee) =>
  Math.max(0, (Number(subtotal) || 0) - (Number(discount) || 0) + (Number(deliveryFee) || 0));

export const ORDER_TRANSITIONS = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};

export const nextOrderStatuses = (status) =>
  Object.prototype.hasOwnProperty.call(ORDER_TRANSITIONS, status)
    ? [status, ...ORDER_TRANSITIONS[status]]
    : [status];

export const canTransitionOrderStatus = (from, to) =>
  from === to ||
  (Object.prototype.hasOwnProperty.call(ORDER_TRANSITIONS, from) &&
    ORDER_TRANSITIONS[from].includes(to));

export const isValidSlug = (value) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(value ?? '').trim());

export const normalizeWhatsAppPhone = (phone, fallback = '') => {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (!digits) return fallback;
  return digits.startsWith('964') ? digits : `964${digits.replace(/^0/, '')}`;
};

export const enabledGovernorates = (deliveryFees, allGovernorates) => {
  if (!deliveryFees || typeof deliveryFees !== 'object') return [...allGovernorates];
  const keys = Object.keys(deliveryFees);
  if (!keys.length) return [...allGovernorates];
  const enabled = allGovernorates.filter((g) => {
    const value = deliveryFees[g];
    return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  });
  return enabled.length ? enabled : [];
};

export const summarizeOrders = (orders) => {
  const result = {
    totalOrders: 0,
    activeOrders: 0,
    activeOrderValue: 0,
    deliveredRevenue: 0,
    totalDiscounts: 0,
    totalDeliveryCollected: 0,
    pendingOrders: 0,
    cancelledOrders: 0,
    returnedOrders: 0,
    deliveredOrders: 0,
  };
  for (const order of orders || []) {
    result.totalOrders += 1;
    const status = order?.status;
    const total = Number(order?.total_iqd) || 0;
    if (status === 'cancelled') {
      result.cancelledOrders += 1;
      continue;
    }
    if (status === 'returned') {
      result.returnedOrders += 1;
      continue;
    }
    result.activeOrders += 1;
    result.activeOrderValue += total;
    result.totalDiscounts += Number(order?.discount_iqd) || 0;
    result.totalDeliveryCollected += Number(order?.delivery_fee_iqd) || 0;
    if (status === 'delivered') {
      result.deliveredOrders += 1;
      result.deliveredRevenue += total;
    }
    if (status === 'new' || status === 'confirmed') result.pendingOrders += 1;
  }
  return result;
};
