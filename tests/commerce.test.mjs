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
