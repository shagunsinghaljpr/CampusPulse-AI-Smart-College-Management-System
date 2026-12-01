import { createHmac, timingSafeEqual } from 'node:crypto';

export function calculateFoodTotals({ items, restaurant, coupon, taxBasisPoints = 500 }) {
  const subtotalPaise = items.reduce((total, item) => {
    if (!Number.isSafeInteger(item.pricePaise) || item.pricePaise < 0 ||
        !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new TypeError('Food item prices and quantities must be positive integers.');
    }
    return total + item.pricePaise * item.quantity;
  }, 0);

  if (!Number.isSafeInteger(subtotalPaise)) {
    throw new RangeError('Food subtotal is outside the supported amount range.');
  }

  let discountPaise = 0;
  if (coupon?.active) {
    if (subtotalPaise < (coupon.minimumOrderPaise || 0)) {
      throw new RangeError('The order does not meet the coupon minimum.');
    }
    const rawDiscount = coupon.discountType === 'fixed'
      ? coupon.discountValue
      : Math.round((subtotalPaise * coupon.discountValue) / 100);
    discountPaise = Math.min(
      subtotalPaise,
      rawDiscount,
      Number.isSafeInteger(coupon.maxDiscountPaise) ? coupon.maxDiscountPaise : subtotalPaise
    );
  }

  const taxablePaise = subtotalPaise - discountPaise;
  const taxPaise = Math.round((taxablePaise * taxBasisPoints) / 10000);
  const deliveryFeePaise = subtotalPaise >= (restaurant?.freeDeliveryAbovePaise || Number.MAX_SAFE_INTEGER)
    ? 0
    : restaurant?.deliveryFeePaise || 0;
  const totalPaise = taxablePaise + taxPaise + deliveryFeePaise;

  if (![taxPaise, deliveryFeePaise, totalPaise].every(Number.isSafeInteger)) {
    throw new RangeError('Food order total is outside the supported amount range.');
  }

  return { subtotalPaise, discountPaise, taxPaise, deliveryFeePaise, totalPaise };
}

export function verifyRazorpaySignature(orderId, paymentId, signature, secret) {
  if (![orderId, paymentId, signature, secret].every((value) => typeof value === 'string' && value.length > 0)) {
    return false;
  }

  const expected = createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
