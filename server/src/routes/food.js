import { Router } from 'express';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { calculateFoodTotals, verifyRazorpaySignature } from '../food-utils.js';

const ORDER_STATUSES = [
  'Order Placed',
  'Order Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled'
];
const MAX_QUANTITY = 20;
const MAX_CART_ITEMS = 30;
const MAX_COD_ORDER_PAISE = 500000;

class FoodRequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function text(value, maximum, label, { optional = false } = {}) {
  if (optional && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) {
    throw new FoodRequestError(400, `${label} is required and must be at most ${maximum} characters.`);
  }
  return value.trim();
}

function rupeesToPaise(value, label, { optional = false, maximum = 100000 } = {}) {
  if (optional && (value === undefined || value === null || value === '')) return 0;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > maximum) {
    throw new FoodRequestError(400, `${label} must be a non-negative amount.`);
  }
  return Math.round(amount * 100);
}

function integer(value, label, minimum, maximum) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new FoodRequestError(400, `${label} must be between ${minimum} and ${maximum}.`);
  }
  return number;
}

function replaceInState(records, record) {
  const index = records.findIndex((entry) => entry.id === record.id);
  if (index === -1) records.push(record);
  else records[index] = record;
}

function safeOrder(order) {
  const { checkoutRequestId, ...visible } = order;
  return visible;
}

function razorpayAuthorization(keyId, keySecret) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

function verifyWebhookSignature(body, signature, secret) {
  if (!Buffer.isBuffer(body) || typeof signature !== 'string' || !secret) return false;
  const expected = createHmac('sha256', secret).update(body).digest();
  const supplied = Buffer.from(signature, 'hex');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function createFoodRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem,
  imageUpload,
  fileTypeFromBuffer,
  allowedImageTypes,
  foodUploads
}) {
  const router = Router();

  const find = (collection, id) => appState[collection].find((record) => record.id === id);

  const save = async (collection, record) => {
    await persistItem(collection, record);
    replaceInState(appState[collection], record);
    return record;
  };

  const remove = async (collection, record) => {
    await deletePersistedItem(collection, record.id);
    appState[collection] = appState[collection].filter((entry) => entry.id !== record.id);
  };

  const getCart = (userId) => appState.foodCarts.find((cart) => cart.userId === userId) || {
    id: userId,
    userId,
    items: [],
    couponCode: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const cartDetails = (cart) => {
    const items = cart.items.map((line) => {
      const item = find('foodItems', line.foodItemId);
      if (!item) throw new FoodRequestError(409, 'A saved cart item is no longer available. Remove it and try again.');
      if (!item.isAvailable) throw new FoodRequestError(409, `${item.name} is currently unavailable.`);
      return {
        ...item,
        quantity: line.quantity,
        lineTotalPaise: item.pricePaise * line.quantity
      };
    });
    const restaurantIds = [...new Set(items.map((item) => item.restaurantId))];
    if (restaurantIds.length > 1) {
      throw new FoodRequestError(409, 'A cart can contain items from one restaurant at a time.');
    }

    const restaurant = restaurantIds.length ? find('foodRestaurants', restaurantIds[0]) : null;
    if (restaurantIds.length && !restaurant) {
      throw new FoodRequestError(409, 'This restaurant is no longer available. Remove its items and try again.');
    }
    let coupon = null;
    if (cart.couponCode) {
      coupon = appState.foodCoupons.find((entry) =>
        entry.code === cart.couponCode && entry.active &&
        (!entry.startsAt || new Date(entry.startsAt) <= new Date()) &&
        (!entry.expiresAt || new Date(entry.expiresAt) > new Date())
      );
      if (!coupon) throw new FoodRequestError(409, 'The coupon in this cart is no longer valid. Remove it before checkout.');
    }
    let totals;
    try {
      totals = calculateFoodTotals({
        items: items.map((item) => ({
          pricePaise: item.pricePaise,
          quantity: item.quantity
        })),
        restaurant,
        coupon
      });
    } catch (error) {
      if (error instanceof RangeError) throw new FoodRequestError(400, error.message);
      throw error;
    }
    return { cart, items, restaurant, coupon, totals };
  };

  const getOwnedAddress = (userId, addressId) => {
    const address = find('foodAddresses', addressId);
    return address && address.userId === userId ? address : null;
  };

  const persistOrderAndPayment = async (order, payment) => {
    await persistItem('foodOrders', order);
    try {
      await persistItem('foodPayments', payment);
    } catch (error) {
      await deletePersistedItem('foodOrders', order.id);
      throw error;
    }
    replaceInState(appState.foodOrders, order);
    replaceInState(appState.foodPayments, payment);
  };

  const updatePaymentState = async (order, payment, status, paymentId = payment.razorpayPaymentId || null) => {
    const nextOrder = { ...order, paymentStatus: status, updatedAt: new Date().toISOString() };
    const nextPayment = {
      ...payment,
      status,
      razorpayPaymentId: paymentId,
      updatedAt: new Date().toISOString()
    };
    await persistItem('foodOrders', nextOrder);
    try {
      await persistItem('foodPayments', nextPayment);
    } catch (error) {
      await persistItem('foodOrders', order);
      throw error;
    }
    replaceInState(appState.foodOrders, nextOrder);
    replaceInState(appState.foodPayments, nextPayment);
    return { order: nextOrder, payment: nextPayment };
  };

  const clearCart = async (userId) => {
    const cart = getCart(userId);
    const emptyCart = {
      ...cart,
      items: [],
      couponCode: null,
      updatedAt: new Date().toISOString()
    };
    await save('foodCarts', emptyCart);
  };

  const recordImage = async (file) => {
    if (!file) return null;
    const detected = await fileTypeFromBuffer(file.buffer);
    if (!detected || !allowedImageTypes.has(detected.mime) ||
        !['jpg', 'png', 'webp'].includes(detected.ext)) {
      throw new FoodRequestError(400, 'The uploaded file is not a supported JPEG, PNG, or WebP image.');
    }
    const filename = `${randomUUID()}.${detected.ext}`;
    const filepath = join(foodUploads, filename);
    await mkdir(foodUploads, { recursive: true });
    await writeFile(filepath, file.buffer, { flag: 'wx' });
    return `/uploads/food/${filename}`;
  };

  router.post('/payments/webhook', asyncHandler(async (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers['x-razorpay-signature'];
    if (!webhookSecret) return res.status(503).json({ message: 'Razorpay webhooks are not configured.' });
    if (!verifyWebhookSignature(req.body, signature, webhookSecret)) {
      return res.status(401).json({ message: 'Invalid payment webhook signature.' });
    }

    let event;
    try {
      event = JSON.parse(req.body.toString('utf8'));
    } catch {
      return res.status(400).json({ message: 'Invalid payment webhook payload.' });
    }

    const paymentEntity = event.payload?.payment?.entity;
    if (!['payment.captured', 'payment.failed'].includes(event.event) || !paymentEntity?.order_id) {
      return res.json({ received: true });
    }
    const payment = appState.foodPayments.find((entry) => entry.razorpayOrderId === paymentEntity.order_id);
    const order = payment && find('foodOrders', payment.orderId);
    if (!payment || !order || payment.status === 'paid') return res.json({ received: true });
    if (Number(paymentEntity.amount) !== payment.amountPaise || paymentEntity.currency !== 'INR') {
      return res.status(400).json({ message: 'Payment amount or currency did not match the order.' });
    }

    const status = event.event === 'payment.captured' ? 'paid' : 'failed';
    await updatePaymentState(order, payment, status, paymentEntity.id || null);
    if (status === 'paid') await clearCart(order.userId);
    return res.json({ received: true });
  }));

  router.use(requireAuth);

  router.get('/categories', (_req, res) => {
    res.json({ data: appState.foodCategories.filter((category) => category.active) });
  });

  router.get('/config', (_req, res) => {
    res.json({
      data: {
        razorpayEnabled: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        cashOnDeliveryEnabled: process.env.FOOD_COD_ENABLED === 'true',
        sampleCatalog: appState.foodItems.some((item) => item.sampleData)
      }
    });
  });

  router.get('/items', (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const restaurantId = typeof req.query.restaurantId === 'string' ? req.query.restaurantId : '';
    const diet = typeof req.query.diet === 'string' ? req.query.diet : '';
    const minPrice = req.query.minPrice === undefined ? 0 : Number(req.query.minPrice) * 100;
    const maxPrice = req.query.maxPrice === undefined ? Number.MAX_SAFE_INTEGER : Number(req.query.maxPrice) * 100;
    const minRating = req.query.minRating === undefined ? 0 : Number(req.query.minRating);
    if (![minPrice, maxPrice, minRating].every(Number.isFinite) ||
        minPrice < 0 || maxPrice < minPrice || minRating < 0 || minRating > 5) {
      return res.status(400).json({ message: 'Price and rating filters are invalid.' });
    }
    const items = appState.foodItems.filter((item) =>
      item.isAvailable &&
      (!query || `${item.name} ${item.description} ${item.ingredients.join(' ')}`.toLowerCase().includes(query)) &&
      (!category || item.category === category) &&
      (!restaurantId || item.restaurantId === restaurantId) &&
      (!diet || item.diet === diet) &&
      item.pricePaise >= minPrice &&
      item.pricePaise <= maxPrice &&
      item.rating >= minRating
    );
    const sort = req.query.sort;
    if (sort === 'rating') items.sort((a, b) => b.rating - a.rating);
    else if (sort === 'price-low') items.sort((a, b) => a.pricePaise - b.pricePaise);
    else if (sort === 'price-high') items.sort((a, b) => b.pricePaise - a.pricePaise);
    else items.sort((a, b) => b.popularity - a.popularity);
    return res.json({ data: items });
  });

  router.get('/items/:itemId', (req, res) => {
    const item = find('foodItems', req.params.itemId);
    if (!item || !item.isAvailable) return res.status(404).json({ message: 'Food item not found or unavailable.' });
    return res.json({
      data: {
        item,
        restaurant: find('foodRestaurants', item.restaurantId)
      }
    });
  });

  router.get('/restaurants', (_req, res) => {
    res.json({
      data: appState.foodRestaurants.filter((restaurant) => restaurant.isAvailable)
    });
  });

  router.get('/restaurants/:restaurantId', (req, res) => {
    const restaurant = find('foodRestaurants', req.params.restaurantId);
    if (!restaurant || !restaurant.isAvailable) {
      return res.status(404).json({ message: 'Restaurant not found or unavailable.' });
    }
    return res.json({
      data: {
        restaurant,
        menu: appState.foodItems.filter((item) =>
          item.restaurantId === restaurant.id && item.isAvailable
        )
      }
    });
  });

  router.get('/offers', (_req, res) => {
    const now = new Date();
    const offers = appState.foodCoupons.filter((coupon) =>
      coupon.active &&
      (!coupon.startsAt || new Date(coupon.startsAt) <= now) &&
      (!coupon.expiresAt || new Date(coupon.expiresAt) > now)
    );
    res.json({ data: offers });
  });

  router.get('/cart', (req, res) => {
    const cart = getCart(req.user.id);
    res.json({ data: cartDetails(cart) });
  });

  router.post('/cart/items', asyncHandler(async (req, res) => {
    const foodItemId = text(req.body.foodItemId, 120, 'Food item');
    const quantity = integer(req.body.quantity ?? 1, 'Quantity', 1, MAX_QUANTITY);
    const item = find('foodItems', foodItemId);
    if (!item || !item.isAvailable) return res.status(404).json({ message: 'This food item is not available.' });
    const restaurant = find('foodRestaurants', item.restaurantId);
    if (!restaurant?.isAvailable || !restaurant.isOpen) {
      return res.status(409).json({ message: 'This restaurant is currently closed.' });
    }

    const cart = getCart(req.user.id);
    const existingRestaurant = cart.items
      .map((line) => find('foodItems', line.foodItemId)?.restaurantId)
      .find(Boolean);
    if (existingRestaurant && existingRestaurant !== item.restaurantId) {
      return res.status(409).json({ message: 'Your cart contains another restaurant. Clear it before adding this item.' });
    }
    const existing = cart.items.find((line) => line.foodItemId === item.id);
    if (!existing && cart.items.length >= MAX_CART_ITEMS) {
      return res.status(400).json({ message: 'Your cart has reached its item limit.' });
    }
    const items = existing
      ? cart.items.map((line) => line.foodItemId === item.id
        ? { ...line, quantity: integer(line.quantity + quantity, 'Quantity', 1, MAX_QUANTITY) }
        : line)
      : [...cart.items, { foodItemId: item.id, quantity }];
    const updated = { ...cart, items, updatedAt: new Date().toISOString() };
    await save('foodCarts', updated);
    return res.status(201).json({ data: cartDetails(updated) });
  }));

  router.patch('/cart/items/:itemId', asyncHandler(async (req, res) => {
    const quantity = integer(req.body.quantity, 'Quantity', 1, MAX_QUANTITY);
    const cart = getCart(req.user.id);
    if (!cart.items.some((line) => line.foodItemId === req.params.itemId)) {
      return res.status(404).json({ message: 'This item is not in your cart.' });
    }
    const updated = {
      ...cart,
      items: cart.items.map((line) => line.foodItemId === req.params.itemId
        ? { ...line, quantity }
        : line),
      updatedAt: new Date().toISOString()
    };
    await save('foodCarts', updated);
    return res.json({ data: cartDetails(updated) });
  }));

  router.delete('/cart/items/:itemId', asyncHandler(async (req, res) => {
    const cart = getCart(req.user.id);
    const updated = {
      ...cart,
      items: cart.items.filter((line) => line.foodItemId !== req.params.itemId),
      updatedAt: new Date().toISOString()
    };
    await save('foodCarts', updated);
    return res.json({ data: cartDetails(updated) });
  }));

  router.post('/cart/coupon', asyncHandler(async (req, res) => {
    const code = text(req.body.code, 32, 'Coupon code').toUpperCase();
    const coupon = appState.foodCoupons.find((entry) =>
      entry.code === code && entry.active &&
      (!entry.startsAt || new Date(entry.startsAt) <= new Date()) &&
      (!entry.expiresAt || new Date(entry.expiresAt) > new Date())
    );
    if (!coupon) return res.status(404).json({ message: 'That offer is not available.' });
    const cart = getCart(req.user.id);
    if (!cart.items.length) return res.status(400).json({ message: 'Add food to your cart before applying an offer.' });
    const updated = { ...cart, couponCode: coupon.code, updatedAt: new Date().toISOString() };
    const details = cartDetails(updated);
    await save('foodCarts', updated);
    return res.json({ data: details });
  }));

  router.delete('/cart/coupon', asyncHandler(async (req, res) => {
    const cart = getCart(req.user.id);
    const updated = { ...cart, couponCode: null, updatedAt: new Date().toISOString() };
    await save('foodCarts', updated);
    return res.json({ data: cartDetails(updated) });
  }));

  router.get('/addresses', (req, res) => {
    res.json({
      data: appState.foodAddresses.filter((address) => address.userId === req.user.id)
    });
  });

  router.post('/addresses', asyncHandler(async (req, res) => {
    const address = {
      id: uuidv4(),
      userId: req.user.id,
      name: text(req.body.name, 100, 'Recipient name'),
      phone: text(req.body.phone, 24, 'Phone number'),
      addressLine1: text(req.body.addressLine1, 180, 'Address'),
      addressLine2: text(req.body.addressLine2 || '', 180, 'Address line 2', { optional: true }),
      city: text(req.body.city, 80, 'City'),
      state: text(req.body.state, 80, 'State'),
      postalCode: text(req.body.postalCode, 12, 'Postal code'),
      label: ['Home', 'Hostel', 'Other'].includes(req.body.label) ? req.body.label : 'Hostel',
      createdAt: new Date().toISOString()
    };
    await persistItem('foodAddresses', address);
    appState.foodAddresses.push(address);
    return res.status(201).json({ data: address });
  }));

  router.delete('/addresses/:addressId', asyncHandler(async (req, res) => {
    const address = getOwnedAddress(req.user.id, req.params.addressId);
    if (!address) return res.status(404).json({ message: 'Delivery address not found.' });
    await remove('foodAddresses', address);
    return res.json({ message: 'Delivery address removed.' });
  }));

  router.get('/orders', (req, res) => {
    const orders = appState.foodOrders
      .filter((order) => order.userId === req.user.id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(safeOrder);
    return res.json({ data: orders });
  });

  router.get('/orders/:orderId', (req, res) => {
    const order = find('foodOrders', req.params.orderId);
    if (!order || order.userId !== req.user.id) return res.status(404).json({ message: 'Order not found.' });
    return res.json({ data: safeOrder(order) });
  });

  router.get('/orders/:orderId/payment', (req, res) => {
    const order = find('foodOrders', req.params.orderId);
    if (!order || order.userId !== req.user.id) return res.status(404).json({ message: 'Order not found.' });
    const payment = appState.foodPayments.find((entry) => entry.orderId === order.id);
    if (order.status === 'Cancelled' || payment?.provider !== 'razorpay' ||
        payment.status === 'paid' || !process.env.RAZORPAY_KEY_ID) {
      return res.status(409).json({ message: 'No pending online payment is available for this order.' });
    }
    return res.json({
      data: {
        provider: payment.provider,
        status: payment.status,
        razorpayOrderId: payment.razorpayOrderId,
        keyId: process.env.RAZORPAY_KEY_ID
      }
    });
  });

  router.post('/orders/:orderId/cancel', asyncHandler(async (req, res) => {
    const order = find('foodOrders', req.params.orderId);
    if (!order || order.userId !== req.user.id) return res.status(404).json({ message: 'Order not found.' });
    if (!['Order Placed', 'Order Confirmed'].includes(order.status) || order.paymentStatus === 'paid') {
      return res.status(409).json({ message: 'This order can no longer be cancelled online. Contact the campus vendor.' });
    }
    if (order.paymentMethod === 'razorpay') {
      return res.status(409).json({ message: 'An online payment is still in progress. Contact the campus vendor before cancelling.' });
    }
    const updated = { ...order, status: 'Cancelled', updatedAt: new Date().toISOString() };
    await save('foodOrders', updated);
    return res.json({ data: safeOrder(updated) });
  }));

  router.post('/orders', asyncHandler(async (req, res) => {
    const checkoutRequestId = req.get('Idempotency-Key');
    if (typeof checkoutRequestId !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(checkoutRequestId)) {
      return res.status(400).json({ message: 'A unique Idempotency-Key is required to place an order safely.' });
    }
    const existingOrder = appState.foodOrders.find((order) =>
      order.userId === req.user.id && order.checkoutRequestId === checkoutRequestId
    );
    if (existingOrder) {
      if (existingOrder.status === 'Cancelled') {
        return res.status(409).json({ message: 'This checkout was cancelled. Start a new checkout.' });
      }
      const payment = appState.foodPayments.find((entry) => entry.orderId === existingOrder.id);
      return res.json({
        data: {
          order: safeOrder(existingOrder),
          payment: payment ? {
            provider: payment.provider,
            status: payment.status,
            razorpayOrderId: payment.razorpayOrderId,
            keyId: payment.provider === 'razorpay' ? process.env.RAZORPAY_KEY_ID || null : null
          } : null
        }
      });
    }

    const cart = getCart(req.user.id);
    const details = cartDetails(cart);
    if (!details.items.length || !details.restaurant) {
      return res.status(400).json({ message: 'Your cart is empty.' });
    }
    if (!details.restaurant.isOpen || !details.restaurant.isAvailable) {
      return res.status(409).json({ message: 'This restaurant is currently closed.' });
    }
    if (details.totals.subtotalPaise < details.restaurant.minimumOrderPaise) {
      return res.status(400).json({
        message: `This restaurant has a minimum order of ₹${(details.restaurant.minimumOrderPaise / 100).toFixed(2)}.`
      });
    }
    const address = getOwnedAddress(req.user.id, req.body.addressId);
    if (!address) return res.status(400).json({ message: 'Choose a saved delivery address.' });
    const instructions = text(req.body.instructions || '', 400, 'Delivery instructions', { optional: true });
    const paymentMethod = req.body.paymentMethod;
    if (!['razorpay', 'cod'].includes(paymentMethod)) {
      return res.status(400).json({ message: 'Choose Razorpay or an enabled cash-on-delivery option.' });
    }
    if (paymentMethod === 'cod' && process.env.FOOD_COD_ENABLED !== 'true') {
      return res.status(409).json({ message: 'Cash on delivery is not enabled by the campus administrator.' });
    }
    if (paymentMethod === 'cod' && details.totals.totalPaise > MAX_COD_ORDER_PAISE) {
      return res.status(400).json({ message: 'This order is above the cash-on-delivery limit.' });
    }
    if (paymentMethod === 'razorpay' &&
        (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)) {
      return res.status(503).json({ message: 'Online payments are not configured. Add Razorpay test credentials on the server.' });
    }

    const duplicatePendingPayment = appState.foodOrders.find((order) =>
      order.userId === req.user.id &&
      order.paymentMethod === 'razorpay' &&
      order.paymentStatus === 'pending' &&
      order.status !== 'Cancelled'
    );
    if (paymentMethod === 'razorpay' && duplicatePendingPayment) {
      return res.status(409).json({ message: 'You already have an unpaid order. Finish or cancel it before starting another checkout.' });
    }

    const orderId = uuidv4();
    const orderNumber = `CP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomUUID().slice(0, 8).toUpperCase()}`;
    let gatewayOrder = null;
    if (paymentMethod === 'razorpay') {
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: razorpayAuthorization(process.env.RAZORPAY_KEY_ID, process.env.RAZORPAY_KEY_SECRET),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          amount: details.totals.totalPaise,
          currency: 'INR',
          receipt: orderNumber,
          notes: { campusPulseOrderId: orderId }
        })
      });
      if (!response.ok) {
        console.error('Razorpay order creation failed with HTTP status', response.status);
        return res.status(502).json({ message: 'The payment provider could not start checkout. No order was placed.' });
      }
      gatewayOrder = await response.json();
      if (gatewayOrder.amount !== details.totals.totalPaise || gatewayOrder.currency !== 'INR' || !gatewayOrder.id) {
        return res.status(502).json({ message: 'The payment provider returned an invalid order. Please try again.' });
      }
    }

    const now = new Date().toISOString();
    const order = {
      id: orderId,
      userId: req.user.id,
      orderNumber,
      checkoutRequestId,
      restaurantId: details.restaurant.id,
      restaurantName: details.restaurant.name,
      items: details.items.map((item) => ({
        foodItemId: item.id,
        name: item.name,
        image: item.image,
        pricePaise: item.pricePaise,
        quantity: item.quantity
      })),
      address: {
        name: address.name,
        phone: address.phone,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        label: address.label
      },
      instructions,
      couponCode: details.coupon?.code || null,
      ...details.totals,
      paymentMethod,
      paymentStatus: 'pending',
      status: 'Order Placed',
      estimatedDeliveryMinutes: details.restaurant.deliveryMinutes,
      createdAt: now,
      updatedAt: now
    };
    const payment = {
      id: uuidv4(),
      orderId,
      userId: req.user.id,
      provider: paymentMethod,
      status: 'pending',
      amountPaise: details.totals.totalPaise,
      ...(gatewayOrder?.id ? { razorpayOrderId: gatewayOrder.id } : {}),
      createdAt: now,
      updatedAt: now
    };
    await persistOrderAndPayment(order, payment);
    if (paymentMethod === 'cod') await clearCart(req.user.id);

    return res.status(201).json({
      data: {
        order: safeOrder(order),
        payment: {
          provider: payment.provider,
          status: payment.status,
          razorpayOrderId: payment.razorpayOrderId,
          keyId: paymentMethod === 'razorpay' ? process.env.RAZORPAY_KEY_ID : null
        }
      }
    });
  }));

  router.post('/payments/verify', asyncHandler(async (req, res) => {
    const orderId = text(req.body.orderId, 120, 'Order');
    const razorpayOrderId = text(req.body.razorpay_order_id, 120, 'Razorpay order');
    const razorpayPaymentId = text(req.body.razorpay_payment_id, 120, 'Razorpay payment');
    const signature = text(req.body.razorpay_signature, 256, 'Payment signature');
    const order = find('foodOrders', orderId);
    if (!order || order.userId !== req.user.id) return res.status(404).json({ message: 'Order not found.' });
    if (order.status === 'Cancelled') return res.status(409).json({ message: 'This order was cancelled.' });
    const payment = appState.foodPayments.find((entry) => entry.orderId === order.id);
    if (!payment || payment.provider !== 'razorpay' || payment.razorpayOrderId !== razorpayOrderId) {
      return res.status(400).json({ message: 'Payment does not match this order.' });
    }
    if (payment.status === 'paid') {
      if (payment.razorpayPaymentId !== razorpayPaymentId) {
        return res.status(409).json({ message: 'This order has already been paid with a different payment.' });
      }
      return res.json({ data: { order: safeOrder(order), paymentStatus: 'paid' } });
    }
    if (!process.env.RAZORPAY_KEY_SECRET ||
        !verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, signature, process.env.RAZORPAY_KEY_SECRET)) {
      return res.status(400).json({ message: 'Payment verification failed. The order has not been marked paid.' });
    }

    const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpayPaymentId)}`, {
      headers: {
        Authorization: razorpayAuthorization(process.env.RAZORPAY_KEY_ID, process.env.RAZORPAY_KEY_SECRET)
      }
    });
    if (!response.ok) {
      console.error('Razorpay payment lookup failed with HTTP status', response.status);
      return res.status(502).json({ message: 'Could not verify the payment with the provider. The order remains unpaid.' });
    }
    const verifiedPayment = await response.json();
    if (verifiedPayment.order_id !== payment.razorpayOrderId ||
        verifiedPayment.amount !== payment.amountPaise ||
        verifiedPayment.currency !== 'INR') {
      return res.status(400).json({ message: 'The provider payment details do not match this order.' });
    }
    if (verifiedPayment.status !== 'captured') {
      const paymentStatus = verifiedPayment.status === 'authorized' ? 'authorized' : 'failed';
      if (paymentStatus !== payment.status) await updatePaymentState(order, payment, paymentStatus, razorpayPaymentId);
      return res.status(409).json({
        message: paymentStatus === 'authorized'
          ? 'Payment is authorized but not captured yet. The order is not marked paid.'
          : 'Payment was not captured. The order is not marked paid.',
        paymentStatus
      });
    }

    const updated = await updatePaymentState(order, payment, 'paid', razorpayPaymentId);
    await clearCart(req.user.id);
    return res.json({ data: { order: safeOrder(updated.order), paymentStatus: 'paid' } });
  }));

  router.get('/admin/analytics', requireRole('admin'), (_req, res) => {
    const delivered = appState.foodOrders.filter((order) =>
      order.status === 'Delivered' && (order.paymentStatus === 'paid' || order.paymentMethod === 'cod')
    );
    const popular = new Map();
    for (const order of appState.foodOrders) {
      for (const item of order.items) {
        const summary = popular.get(item.foodItemId) || { name: item.name, quantity: 0 };
        summary.quantity += item.quantity;
        popular.set(item.foodItemId, summary);
      }
    }
    return res.json({
      data: {
        orders: appState.foodOrders.length,
        deliveredOrders: delivered.length,
        grossSalesPaise: delivered.reduce((total, order) => total + order.totalPaise, 0),
        pendingOrders: appState.foodOrders.filter((order) =>
          !['Delivered', 'Cancelled'].includes(order.status)
        ).length,
        popularItems: [...popular.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5)
      }
    });
  });

  router.get('/admin/orders', requireRole('admin'), (_req, res) => {
    const orders = [...appState.foodOrders]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(safeOrder);
    return res.json({ data: orders });
  });

  router.patch('/admin/orders/:orderId/status', requireRole('admin'), asyncHandler(async (req, res) => {
    const order = find('foodOrders', req.params.orderId);
    const status = req.body.status;
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    if (!ORDER_STATUSES.includes(status)) return res.status(400).json({ message: 'Choose a valid order status.' });
    if (order.status === 'Cancelled' || order.status === 'Delivered') {
      return res.status(409).json({ message: 'This order has already reached a final status.' });
    }
    const currentPosition = ORDER_STATUSES.indexOf(order.status);
    const nextPosition = ORDER_STATUSES.indexOf(status);
    if (status !== 'Cancelled' && nextPosition < currentPosition) {
      return res.status(409).json({ message: 'Order status cannot move backwards.' });
    }
    if (status === 'Cancelled' && order.paymentStatus === 'paid') {
      return res.status(409).json({ message: 'Refund a paid order through Razorpay before cancelling it.' });
    }
    if (order.paymentMethod === 'razorpay' && order.paymentStatus !== 'paid' && status !== 'Cancelled') {
      return res.status(409).json({ message: 'Online payment must be verified before an order can be advanced.' });
    }
    if (order.paymentMethod === 'razorpay' && order.paymentStatus !== 'paid' && status === 'Cancelled') {
      return res.status(409).json({ message: 'An online payment is still in progress. Resolve it with the customer before cancelling.' });
    }
    const updated = { ...order, status, updatedAt: new Date().toISOString() };
    await save('foodOrders', updated);
    if (status === 'Delivered' && order.paymentMethod === 'cod') {
      const payment = appState.foodPayments.find((entry) => entry.orderId === order.id);
      if (payment && payment.status !== 'paid') await updatePaymentState(updated, payment, 'paid');
    }
    return res.json({ data: safeOrder(updated) });
  }));

  router.get('/admin/items', requireRole('admin'), (_req, res) => {
    res.json({ data: appState.foodItems });
  });

  router.post('/admin/items', requireRole('admin'), imageUpload.single('image'), asyncHandler(async (req, res) => {
    const restaurantId = text(req.body.restaurantId, 120, 'Restaurant');
    if (!find('foodRestaurants', restaurantId)) return res.status(400).json({ message: 'Choose an existing restaurant.' });
    const image = await recordImage(req.file);
    const item = {
      id: uuidv4(),
      name: text(req.body.name, 120, 'Food name'),
      restaurantId,
      category: text(req.body.category, 80, 'Category'),
      description: text(req.body.description, 500, 'Description'),
      ingredients: String(req.body.ingredients || '').split(',').map((part) => part.trim()).filter(Boolean).slice(0, 30),
      pricePaise: rupeesToPaise(req.body.priceRupees, 'Price', { maximum: 100000 }),
      image: image || text(req.body.image || '', 300, 'Food image', { optional: true }),
      diet: req.body.diet,
      rating: Number(req.body.rating || 0),
      popularity: 0,
      prepMinutes: integer(req.body.prepMinutes || 15, 'Preparation time', 1, 240),
      isAvailable: req.body.isAvailable !== 'false',
      sampleData: false,
      createdAt: new Date().toISOString()
    };
    if (!['Veg', 'Vegan', 'Egg', 'Non-Veg'].includes(item.diet)) {
      return res.status(400).json({ message: 'Choose Veg, Vegan, Egg, or Non-Veg.' });
    }
    if (!Number.isFinite(item.rating) || item.rating < 0 || item.rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 0 and 5.' });
    }
    if (!item.image) return res.status(400).json({ message: 'Upload a food photo or choose a local image.' });
    if (!item.image.startsWith('/food/') && !item.image.startsWith('/uploads/food/')) {
      return res.status(400).json({ message: 'Food images must use a local food asset or an uploaded food image.' });
    }
    await persistItem('foodItems', item);
    appState.foodItems.push(item);
    return res.status(201).json({ data: item });
  }));

  router.patch('/admin/items/:itemId', requireRole('admin'), imageUpload.single('image'), asyncHandler(async (req, res) => {
    const item = find('foodItems', req.params.itemId);
    if (!item) return res.status(404).json({ message: 'Food item not found.' });
    const next = { ...item };
    if (req.body.name !== undefined) next.name = text(req.body.name, 120, 'Food name');
    if (req.body.restaurantId !== undefined) {
      next.restaurantId = text(req.body.restaurantId, 120, 'Restaurant');
      if (!find('foodRestaurants', next.restaurantId)) return res.status(400).json({ message: 'Choose an existing restaurant.' });
    }
    if (req.body.category !== undefined) next.category = text(req.body.category, 80, 'Category');
    if (req.body.description !== undefined) next.description = text(req.body.description, 500, 'Description');
    if (req.body.ingredients !== undefined) {
      next.ingredients = String(req.body.ingredients).split(',').map((part) => part.trim()).filter(Boolean).slice(0, 30);
    }
    if (req.body.priceRupees !== undefined) next.pricePaise = rupeesToPaise(req.body.priceRupees, 'Price', { maximum: 100000 });
    if (req.body.prepMinutes !== undefined) next.prepMinutes = integer(req.body.prepMinutes, 'Preparation time', 1, 240);
    if (req.body.diet !== undefined) {
      if (!['Veg', 'Vegan', 'Egg', 'Non-Veg'].includes(req.body.diet)) {
        return res.status(400).json({ message: 'Choose Veg, Vegan, Egg, or Non-Veg.' });
      }
      next.diet = req.body.diet;
    }
    if (req.body.isAvailable !== undefined) next.isAvailable = req.body.isAvailable === 'true';
    if (req.file) next.image = await recordImage(req.file);
    next.updatedAt = new Date().toISOString();
    await save('foodItems', next);
    return res.json({ data: next });
  }));

  router.delete('/admin/items/:itemId', requireRole('admin'), asyncHandler(async (req, res) => {
    const item = find('foodItems', req.params.itemId);
    if (!item) return res.status(404).json({ message: 'Food item not found.' });
    if (appState.foodOrders.some((order) => order.items.some((line) => line.foodItemId === item.id))) {
      return res.status(409).json({ message: 'This item appears in order history. Mark it unavailable instead of deleting it.' });
    }
    await remove('foodItems', item);
    if (item.image?.startsWith('/uploads/food/')) {
      try {
        await unlink(join(foodUploads, basename(item.image)));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    return res.json({ message: 'Food item removed.' });
  }));

  router.get('/admin/restaurants', requireRole('admin'), (_req, res) => {
    res.json({ data: appState.foodRestaurants });
  });

  router.post('/admin/restaurants', requireRole('admin'), asyncHandler(async (req, res) => {
    const restaurant = {
      id: uuidv4(),
      name: text(req.body.name, 120, 'Restaurant name'),
      cuisine: text(req.body.cuisine, 200, 'Cuisine'),
      description: text(req.body.description, 500, 'Description'),
      image: text(req.body.image || '/food/indian-meal.jpg', 300, 'Restaurant image'),
      rating: Number(req.body.rating || 0),
      deliveryMinutes: integer(req.body.deliveryMinutes || 25, 'Delivery time', 1, 240),
      minimumOrderPaise: rupeesToPaise(req.body.minimumOrderRupees, 'Minimum order'),
      deliveryFeePaise: rupeesToPaise(req.body.deliveryFeeRupees, 'Delivery fee'),
      freeDeliveryAbovePaise: rupeesToPaise(req.body.freeDeliveryAboveRupees, 'Free-delivery threshold'),
      isOpen: req.body.isOpen !== 'false',
      isAvailable: req.body.isAvailable !== 'false',
      sampleData: false,
      createdAt: new Date().toISOString()
    };
    if (!restaurant.image.startsWith('/food/') && !restaurant.image.startsWith('/uploads/food/')) {
      return res.status(400).json({ message: 'Restaurant images must use a local food asset or an uploaded food image.' });
    }
    await persistItem('foodRestaurants', restaurant);
    appState.foodRestaurants.push(restaurant);
    return res.status(201).json({ data: restaurant });
  }));

  router.patch('/admin/restaurants/:restaurantId', requireRole('admin'), asyncHandler(async (req, res) => {
    const restaurant = find('foodRestaurants', req.params.restaurantId);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
    const next = { ...restaurant };
    if (req.body.name !== undefined) next.name = text(req.body.name, 120, 'Restaurant name');
    if (req.body.cuisine !== undefined) next.cuisine = text(req.body.cuisine, 200, 'Cuisine');
    if (req.body.description !== undefined) next.description = text(req.body.description, 500, 'Description');
    if (req.body.image !== undefined) {
      const image = text(req.body.image, 300, 'Restaurant image');
      if (!image.startsWith('/food/') && !image.startsWith('/uploads/food/')) {
        return res.status(400).json({ message: 'Restaurant images must use a local food asset or an uploaded food image.' });
      }
      next.image = image;
    }
    if (req.body.deliveryMinutes !== undefined) next.deliveryMinutes = integer(req.body.deliveryMinutes, 'Delivery time', 1, 240);
    if (req.body.minimumOrderRupees !== undefined) next.minimumOrderPaise = rupeesToPaise(req.body.minimumOrderRupees, 'Minimum order');
    if (req.body.deliveryFeeRupees !== undefined) next.deliveryFeePaise = rupeesToPaise(req.body.deliveryFeeRupees, 'Delivery fee');
    if (req.body.freeDeliveryAboveRupees !== undefined) next.freeDeliveryAbovePaise = rupeesToPaise(req.body.freeDeliveryAboveRupees, 'Free-delivery threshold');
    if (req.body.isOpen !== undefined) next.isOpen = req.body.isOpen === 'true';
    if (req.body.isAvailable !== undefined) next.isAvailable = req.body.isAvailable === 'true';
    next.updatedAt = new Date().toISOString();
    await save('foodRestaurants', next);
    return res.json({ data: next });
  }));

  router.delete('/admin/restaurants/:restaurantId', requireRole('admin'), asyncHandler(async (req, res) => {
    const restaurant = find('foodRestaurants', req.params.restaurantId);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found.' });
    if (appState.foodItems.some((item) => item.restaurantId === restaurant.id) ||
        appState.foodOrders.some((order) => order.restaurantId === restaurant.id)) {
      return res.status(409).json({ message: 'This restaurant has menu or order history. Mark it unavailable instead of deleting it.' });
    }
    await remove('foodRestaurants', restaurant);
    return res.json({ message: 'Restaurant removed.' });
  }));

  router.get('/admin/categories', requireRole('admin'), (_req, res) => {
    res.json({ data: appState.foodCategories });
  });

  router.post('/admin/categories', requireRole('admin'), asyncHandler(async (req, res) => {
    const name = text(req.body.name, 80, 'Category');
    if (appState.foodCategories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
      return res.status(409).json({ message: 'This category already exists.' });
    }
    const category = {
      id: `food-category-${randomUUID()}`,
      name,
      active: true,
      createdAt: new Date().toISOString()
    };
    await persistItem('foodCategories', category);
    appState.foodCategories.push(category);
    return res.status(201).json({ data: category });
  }));

  router.patch('/admin/categories/:categoryId', requireRole('admin'), asyncHandler(async (req, res) => {
    const category = find('foodCategories', req.params.categoryId);
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    const next = { ...category };
    if (req.body.name !== undefined) next.name = text(req.body.name, 80, 'Category');
    if (req.body.active !== undefined) next.active = req.body.active === true || req.body.active === 'true';
    await save('foodCategories', next);
    return res.json({ data: next });
  }));

  router.delete('/admin/categories/:categoryId', requireRole('admin'), asyncHandler(async (req, res) => {
    const category = find('foodCategories', req.params.categoryId);
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    if (appState.foodItems.some((item) => item.category === category.name)) {
      return res.status(409).json({ message: 'Food items use this category. Deactivate it instead of deleting it.' });
    }
    await remove('foodCategories', category);
    return res.json({ message: 'Category removed.' });
  }));

  router.get('/admin/coupons', requireRole('admin'), (_req, res) => {
    res.json({ data: appState.foodCoupons });
  });

  router.post('/admin/coupons', requireRole('admin'), asyncHandler(async (req, res) => {
    const code = text(req.body.code, 32, 'Coupon code').toUpperCase();
    if (appState.foodCoupons.some((coupon) => coupon.code === code)) {
      return res.status(409).json({ message: 'That coupon code already exists.' });
    }
    const discountType = req.body.discountType;
    if (!['percent', 'fixed'].includes(discountType)) {
      return res.status(400).json({ message: 'Choose a percentage or fixed-amount discount.' });
    }
    const discountValue = integer(req.body.discountValue, 'Discount value', 1, discountType === 'percent' ? 100 : 100000);
    const coupon = {
      id: uuidv4(),
      code,
      description: text(req.body.description, 240, 'Description'),
      discountType,
      discountValue: discountType === 'fixed' ? discountValue * 100 : discountValue,
      minimumOrderPaise: rupeesToPaise(req.body.minimumOrderRupees || 0, 'Minimum order'),
      maxDiscountPaise: discountType === 'percent'
        ? rupeesToPaise(req.body.maxDiscountRupees, 'Maximum discount')
        : null,
      active: req.body.active !== 'false',
      sampleData: false,
      createdAt: new Date().toISOString()
    };
    await persistItem('foodCoupons', coupon);
    appState.foodCoupons.push(coupon);
    return res.status(201).json({ data: coupon });
  }));

  router.patch('/admin/coupons/:couponId', requireRole('admin'), asyncHandler(async (req, res) => {
    const coupon = find('foodCoupons', req.params.couponId);
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    const next = { ...coupon };
    if (req.body.active !== undefined) next.active = req.body.active === true || req.body.active === 'true';
    if (req.body.description !== undefined) next.description = text(req.body.description, 240, 'Description');
    if (req.body.maxDiscountRupees !== undefined && next.discountType === 'percent') {
      next.maxDiscountPaise = rupeesToPaise(req.body.maxDiscountRupees, 'Maximum discount');
    }
    await save('foodCoupons', next);
    return res.json({ data: next });
  }));

  router.delete('/admin/coupons/:couponId', requireRole('admin'), asyncHandler(async (req, res) => {
    const coupon = find('foodCoupons', req.params.couponId);
    if (!coupon) return res.status(404).json({ message: 'Coupon not found.' });
    await remove('foodCoupons', coupon);
    return res.json({ message: 'Coupon removed.' });
  }));

  router.use((error, _req, res, next) => {
    if (error instanceof FoodRequestError) {
      return res.status(error.status).json({ message: error.message });
    }
    return next(error);
  });

  return router;
}
