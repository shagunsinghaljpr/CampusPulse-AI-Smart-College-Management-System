import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { calculateFoodTotals, verifyRazorpaySignature } from './food-utils.js';

test('calculates tax, delivery, and capped coupon from integer paise', () => {
  const totals = calculateFoodTotals({
    items: [{ pricePaise: 17900, quantity: 2 }],
    restaurant: { deliveryFeePaise: 2000, freeDeliveryAbovePaise: 50000 },
    coupon: {
      active: true,
      discountType: 'percent',
      discountValue: 10,
      maxDiscountPaise: 1000,
      minimumOrderPaise: 20000
    }
  });

  assert.deepEqual(totals, {
    subtotalPaise: 35800,
    discountPaise: 1000,
    taxPaise: 1740,
    deliveryFeePaise: 2000,
    totalPaise: 38540
  });
});

test('rejects invalid quantities and coupons below their minimum', () => {
  assert.throws(
    () => calculateFoodTotals({
      items: [{ pricePaise: 1000, quantity: 0 }],
      restaurant: {}
    }),
    /positive integers/
  );
  assert.throws(
    () => calculateFoodTotals({
      items: [{ pricePaise: 1000, quantity: 1 }],
      restaurant: {},
      coupon: { active: true, minimumOrderPaise: 2000, discountType: 'fixed', discountValue: 500 }
    }),
    /coupon minimum/
  );
});

test('verifies Razorpay HMAC signatures and rejects malformed signatures', () => {
  const secret = 'test-secret';
  const orderId = 'order_123';
  const paymentId = 'pay_456';
  const signature = createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  assert.equal(verifyRazorpaySignature(orderId, paymentId, signature, secret), true);
  assert.equal(verifyRazorpaySignature(orderId, paymentId, 'not-a-signature', secret), false);
  assert.equal(verifyRazorpaySignature(orderId, paymentId, signature, ''), false);
});
