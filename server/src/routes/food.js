import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { calculateFoodTotals } from '../food-utils.js';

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
const DEMO_PAYMENT_METHODS = new Set(['demo_upi', 'demo_card', 'demo_netbanking']);
const DEMO_PAYMENT_OUTCOMES = new Set(['success', 'failed', 'cancelled']);
const DEMO_PAYMENT_DELAY_MS = 500;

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
  const activeCheckouts = new Set();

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

  const updatePaymentState = async (order, payment, status) => {
    const nextOrder = {
      ...order,
      paymentStatus: status,
      ...(status === 'cancelled' ? { status: 'Cancelled' } : {}),
      updatedAt: new Date().toISOString()
    };
    const nextPayment = {
      ...payment,
      status,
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

  router.use(requireAuth);

  router.get('/categories', (_req, res) => {
    res.json({ data: appState.foodCategories.filter((category) => category.active) });
  });

  router.get('/config', (_req, res) => {
    res.json({
      data: {
        demoPaymentsEnabled: true,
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

  router.post('/orders/:orderId/cancel', asyncHandler(async (req, res) => {
    const order = find('foodOrders', req.params.orderId);
    if (!order || order.userId !== req.user.id) return res.status(404).json({ message: 'Order not found.' });
    if (!['Order Placed', 'Order Confirmed'].includes(order.status) || order.paymentStatus === 'paid') {
      return res.status(409).json({ message: 'This order can no longer be cancelled online. Contact the campus vendor.' });
    }
    const payment = appState.foodPayments.find((entry) => entry.orderId === order.id);
    let updated;
    if (payment?.demoMode === true && payment.status === 'pending') {
      updated = (await updatePaymentState(order, payment, 'cancelled')).order;
    } else {
      updated = { ...order, status: 'Cancelled', updatedAt: new Date().toISOString() };
      await save('foodOrders', updated);
    }
    return res.json({ data: safeOrder(updated) });
  }));

  router.post('/orders', asyncHandler(async (req, res) => {
    const userId = req.user.id;
    if (activeCheckouts.has(userId)) {
      return res.status(409).json({ message: 'A checkout is already being processed. Please wait for its result.' });
    }
    activeCheckouts.add(userId);

    try {
      const checkoutRequestId = req.get('Idempotency-Key');
      if (typeof checkoutRequestId !== 'string' || !/^[A-Za-z0-9_-]{16,80}$/.test(checkoutRequestId)) {
        return res.status(400).json({ message: 'A unique Idempotency-Key is required to place an order safely.' });
      }
      const existingOrder = appState.foodOrders.find((order) =>
        order.userId === userId && order.checkoutRequestId === checkoutRequestId
      );
      if (existingOrder) {
        const payment = appState.foodPayments.find((entry) => entry.orderId === existingOrder.id);
        return res.json({
          data: {
            order: safeOrder(existingOrder),
            payment: payment ? {
              method: payment.method || null,
              status: payment.status,
              transactionId: payment.transactionId || null,
              demoMode: payment.demoMode === true
            } : null
          }
        });
      }

      const paymentMethod = req.body.paymentMethod;
      const outcome = req.body.demoOutcome;
      if (!DEMO_PAYMENT_METHODS.has(paymentMethod)) {
        return res.status(400).json({ message: 'Choose Demo UPI, Demo Card, or Demo Net Banking.' });
      }
      if (!DEMO_PAYMENT_OUTCOMES.has(outcome)) {
        return res.status(400).json({ message: 'Choose a simulated successful, failed, or cancelled outcome.' });
      }

      const duplicatePendingPayment = appState.foodOrders.find((order) =>
        order.userId === userId &&
        order.paymentStatus === 'pending' &&
        order.status !== 'Cancelled'
      );
      if (duplicatePendingPayment) {
        return res.status(409).json({ message: 'You already have a payment being processed. Wait for it to finish or cancel that order.' });
      }

      const cart = getCart(userId);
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
      const address = getOwnedAddress(userId, req.body.addressId);
      if (!address) return res.status(400).json({ message: 'Choose a saved delivery address.' });
      const instructions = text(req.body.instructions || '', 400, 'Delivery instructions', { optional: true });

      const orderId = uuidv4();
      const orderNumber = `CP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomUUID().slice(0, 8).toUpperCase()}`;
      const transactionId = `DEMO-FOOD-${randomUUID().toUpperCase()}`;
      const now = new Date().toISOString();
      const order = {
        id: orderId,
        userId,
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
        transactionId,
        demoMode: true,
        status: 'Order Placed',
        estimatedDeliveryMinutes: details.restaurant.deliveryMinutes,
        createdAt: now,
        updatedAt: now
      };
      const payment = {
        id: uuidv4(),
        orderId,
        userId,
        method: paymentMethod,
        status: 'pending',
        amountPaise: details.totals.totalPaise,
        transactionId,
        demoMode: true,
        createdAt: now,
        updatedAt: now
      };

      await persistOrderAndPayment(order, payment);
      await new Promise((resolve) => setTimeout(resolve, DEMO_PAYMENT_DELAY_MS));
      const paymentStatus = outcome === 'success' ? 'paid' : outcome;
      const updated = await updatePaymentState(order, payment, paymentStatus);
      if (paymentStatus === 'paid') await clearCart(userId);

      return res.status(201).json({
        data: {
          order: safeOrder(updated.order),
          payment: {
            method: updated.payment.method,
            status: updated.payment.status,
            transactionId: updated.payment.transactionId,
            demoMode: updated.payment.demoMode
          }
        }
      });
    } finally {
      activeCheckouts.delete(userId);
    }
  }));

  router.get('/admin/analytics', requireRole('admin'), (_req, res) => {
    const delivered = appState.foodOrders.filter((order) =>
      order.status === 'Delivered' && order.paymentStatus === 'paid' && order.demoMode === true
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
          order.paymentStatus === 'pending' ||
          (order.paymentStatus === 'paid' && !['Delivered', 'Cancelled'].includes(order.status))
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
      return res.status(409).json({ message: 'A successful demo order cannot be cancelled online.' });
    }
    if (status !== 'Cancelled' && order.paymentStatus !== 'paid') {
      return res.status(409).json({ message: 'A successful demo payment is required before an order can be advanced.' });
    }
    const payment = appState.foodPayments.find((entry) => entry.orderId === order.id);
    if (status === 'Cancelled' && payment?.demoMode === true && payment.status === 'pending') {
      await updatePaymentState(order, payment, 'cancelled');
      return res.json({ data: safeOrder(find('foodOrders', order.id)) });
    }
    const updated = { ...order, status, updatedAt: new Date().toISOString() };
    await save('foodOrders', updated);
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
