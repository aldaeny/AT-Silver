import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscount,
  calculateOrderTotal,
  canTransitionOrderStatus,
  deliveryFeeFor,
  formatIQD,
  isIraqiPhone,
  nextOrderStatuses,
  normalizeIraqiPhone,
  normalizeWhatsAppPhone,
  enabledGovernorates,
  summarizeOrders,
  isValidSlug,
} from '../src/lib/commerce.js';

test('Iraqi mobile validation accepts valid numbers and normalizes separators', () => {
  assert.equal(isIraqiPhone('07801234567'), true);
  assert.equal(isIraqiPhone('0771 234 5678'), true);
  assert.equal(isIraqiPhone('0780-123-4567'), true);
  assert.equal(normalizeIraqiPhone(' 0780-123 4567 '), '07801234567');
  assert.equal(isIraqiPhone('7801234567'), false);
  assert.equal(isIraqiPhone('0780123456'), false);
  assert.equal(isIraqiPhone('078012345678'), false);
  assert.equal(isIraqiPhone('0780abc4567'), false);
  assert.equal(isIraqiPhone(''), false);
  assert.equal(isIraqiPhone(null), false);
});

test('WhatsApp phone formatting uses Iraqi international format safely', () => {
  assert.equal(normalizeWhatsAppPhone('07804221305'), '9647804221305');
  assert.equal(normalizeWhatsAppPhone('9647804221305'), '9647804221305');
  assert.equal(normalizeWhatsAppPhone('0780 422 1305'), '9647804221305');
  assert.equal(normalizeWhatsAppPhone('', '9647804221305'), '9647804221305');
  assert.equal(normalizeWhatsAppPhone(undefined), '');
});

test('IQD formatting always includes the currency label', () => {
  const price = formatIQD(85000);
  assert.equal(price.endsWith(' د.ع'), true);
  assert.notEqual(formatIQD(85000), formatIQD(84000));
  assert.equal(formatIQD(Number.NaN).endsWith(' د.ع'), true);
});

test('delivery fee becomes zero only when a threshold is set and met', () => {
  assert.equal(deliveryFeeFor(80000, 0, 5000), 5000);
  assert.equal(deliveryFeeFor(99999, 100000, 5000), 5000);
  assert.equal(deliveryFeeFor(100000, 100000, 5000), 0);
  assert.equal(deliveryFeeFor(120000, 100000, 5000), 0);
  assert.equal(deliveryFeeFor(50000, 100000, 0), 0);
});

test('discount calculations match server rules and are capped by subtotal', () => {
  assert.equal(calculateDiscount(85000, 'percent', 10), 8500);
  assert.equal(calculateDiscount(85000, 'amount', 5000), 5000);
  assert.equal(calculateDiscount(4000, 'amount', 9000), 4000);
  assert.equal(calculateDiscount(85000, 'percent', 200), 85000);
  assert.equal(calculateDiscount(0, 'amount', 5000), 0);
  assert.equal(calculateDiscount(85000, 'amount', -100), 0);
});

test('order total never goes negative and combines subtotal, discount and delivery', () => {
  assert.equal(calculateOrderTotal(85000, 5000, 3000), 83000);
  assert.equal(calculateOrderTotal(85000, 0, 0), 85000);
  assert.equal(calculateOrderTotal(0, 5000, 0), 0);
  assert.equal(calculateOrderTotal(5000, 9000, 0), 0);
});

test('order status transitions follow the commerce lifecycle', () => {
  assert.equal(canTransitionOrderStatus('new', 'confirmed'), true);
  assert.equal(canTransitionOrderStatus('new', 'cancelled'), true);
  assert.equal(canTransitionOrderStatus('new', 'shipped'), false);
  assert.equal(canTransitionOrderStatus('confirmed', 'processing'), true);
  assert.equal(canTransitionOrderStatus('processing', 'shipped'), true);
  assert.equal(canTransitionOrderStatus('shipped', 'delivered'), true);
  assert.equal(canTransitionOrderStatus('shipped', 'returned'), true);
  assert.equal(canTransitionOrderStatus('delivered', 'returned'), true);
  assert.equal(canTransitionOrderStatus('delivered', 'shipped'), false);
  assert.equal(canTransitionOrderStatus('cancelled', 'confirmed'), false);
  assert.equal(canTransitionOrderStatus('returned', 'delivered'), false);
  assert.equal(canTransitionOrderStatus('new', 'new'), true);
  assert.deepEqual(nextOrderStatuses('new'), ['new', 'confirmed', 'cancelled']);
  assert.deepEqual(nextOrderStatuses('delivered'), ['delivered', 'returned']);
  assert.deepEqual(nextOrderStatuses('unknown'), ['unknown']);
});

test('enabled governorates skip disabled (null) fees and fall back when unconfigured', () => {
  const all = ['بغداد', 'البصرة', 'أربيل'];
  assert.deepEqual(enabledGovernorates({}, all), all);
  assert.deepEqual(enabledGovernorates(null, all), all);
  assert.deepEqual(enabledGovernorates({ بغداد: 5000, البصرة: null, أربيل: 7000 }, all), [
    'بغداد',
    'أربيل',
  ]);
  assert.deepEqual(enabledGovernorates({ بغداد: null, البصرة: null, أربيل: null }, all), []);
});

test('order summaries exclude cancelled and returned orders from revenue and totals', () => {
  const summary = summarizeOrders([
    { status: 'new', total_iqd: 50000, discount_iqd: 0, delivery_fee_iqd: 3000 },
    { status: 'confirmed', total_iqd: 60000, discount_iqd: 5000, delivery_fee_iqd: 3000 },
    { status: 'delivered', total_iqd: 85000, discount_iqd: 5000, delivery_fee_iqd: 3000 },
    { status: 'cancelled', total_iqd: 99999, discount_iqd: 1, delivery_fee_iqd: 1 },
    { status: 'returned', total_iqd: 88888, discount_iqd: 1, delivery_fee_iqd: 1 },
  ]);
  assert.equal(summary.totalOrders, 5);
  assert.equal(summary.activeOrders, 3);
  assert.equal(summary.activeOrderValue, 195000);
  assert.equal(summary.deliveredRevenue, 85000);
  assert.equal(summary.totalDiscounts, 10000);
  assert.equal(summary.totalDeliveryCollected, 9000);
  assert.equal(summary.pendingOrders, 2);
  assert.equal(summary.cancelledOrders, 1);
  assert.equal(summary.returnedOrders, 1);
  assert.equal(summary.deliveredOrders, 1);
  assert.deepEqual(summarizeOrders([]).activeOrderValue, 0);
});

test('category slug validation accepts URL-safe slugs only', () => {
  assert.equal(isValidSlug('rings'), true);
  assert.equal(isValidSlug('new-category-2'), true);
  assert.equal(isValidSlug('New Category'), false);
  assert.equal(isValidSlug('rings_2'), false);
  assert.equal(isValidSlug(''), false);
  assert.equal(isValidSlug(null), false);
});
