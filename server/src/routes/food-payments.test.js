import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createFoodRouter } from './food.js';

const users = [
  { id: 'student-1', role: 'student' },
  { id: 'student-2', role: 'student' },
  { id: 'admin-1', role: 'admin' }
];

const appState = {
  foodCategories: [],
  foodRestaurants: [],
  foodItems: [],
  foodCoupons: [],
  foodCarts: [],
  foodAddresses: [],
  foodOrders: [],
  foodPayments: []
};

const app = express();
app.use(express.json());
const requireAuth = (req, res, next) => {
  const user = users.find((entry) => entry.id === req.headers.authorization?.replace('Bearer ', ''));
  if (!user) return res.status(401).json({ message: 'Authentication required.' });
  req.user = user;
  return next();
};
const requireRole = (...roles) => (req, res, next) => (
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden.' })
);
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const persistItem = async (collection, item) => {
  const records = appState[collection];
  const index = records.findIndex((entry) => entry.id === item.id);
  if (index === -1) records.push(item);
  else records[index] = item;
};
const imageUpload = { single: () => (_req, _res, next) => next() };

app.use('/api/food', createFoodRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem: async () => {},
  imageUpload,
  fileTypeFromBuffer: async () => null,
  allowedImageTypes: new Set(),
  foodUploads: ''
}));
app.use((error, _req, res, _next) => res.status(error.status || 500).json({ message: error.message }));

let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/food`;
});
after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});
beforeEach(() => {
  for (const key of Object.keys(appState)) appState[key] = [];
  appState.foodRestaurants.push({
    id: 'restaurant-1',
    name: 'Campus Kitchen',
    isAvailable: true,
    isOpen: true,
    minimumOrderPaise: 1000,
    deliveryFeePaise: 200,
    freeDeliveryAbovePaise: 50000,
    deliveryMinutes: 20
  });
  appState.foodItems.push({
    id: 'meal-1',
    restaurantId: 'restaurant-1',
    name: 'Demo meal',
    description: 'Test meal',
    ingredients: [],
    image: '/food/meal.jpg',
    pricePaise: 2500,
    isAvailable: true
  });
  for (const user of users.filter((entry) => entry.role === 'student')) {
    appState.foodAddresses.push({
      id: `address-${user.id}`,
      userId: user.id,
      name: user.id,
      phone: '1234567890',
      addressLine1: 'Campus Road',
      addressLine2: '',
      city: 'Jaipur',
      state: 'Rajasthan',
      postalCode: '302001',
      label: 'Hostel'
    });
    appState.foodCarts.push({
      id: user.id,
      userId: user.id,
      items: [{ foodItemId: 'meal-1', quantity: 1 }],
      couponCode: null
    });
  }
});

async function request(userId, path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${userId}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  return { status: response.status, body: await response.json() };
}

function checkout(userId, requestId, data = {}) {
  return request(userId, '/orders', {
    method: 'POST',
    headers: { 'Idempotency-Key': requestId },
    body: JSON.stringify({
      addressId: 'address-student-1',
      paymentMethod: 'demo_upi',
      demoOutcome: 'success',
      ...data
    })
  });
}

test('Food Hub success creates server-priced demo records visible to student and admin', async () => {
  const successPromise = checkout('student-1', 'food-checkout-success-1', {
    paymentStatus: 'paid',
    totalPaise: 1
  });
  await new Promise((resolve) => setTimeout(resolve, 50));
  const concurrent = await checkout('student-1', 'food-checkout-duplicate-2');
  assert.equal(concurrent.status, 409);

  const success = await successPromise;
  assert.equal(success.status, 201);
  assert.equal(success.body.data.order.paymentStatus, 'paid');
  assert.equal(success.body.data.order.demoMode, true);
  assert.equal(success.body.data.order.totalPaise, 2825);
  assert.match(success.body.data.order.transactionId, /^DEMO-FOOD-/);
  assert.equal(success.body.data.payment.status, 'paid');
  assert.equal(success.body.data.payment.method, 'demo_upi');
  assert.equal(appState.foodPayments.length, 1);
  assert.deepEqual(appState.foodCarts[0].items, []);

  const repeated = await checkout('student-1', 'food-checkout-success-1', { demoOutcome: 'failed' });
  assert.equal(repeated.status, 200);
  assert.equal(repeated.body.data.order.id, success.body.data.order.id);
  assert.equal(appState.foodOrders.length, 1);

  const studentHistory = await request('student-1', '/orders');
  const adminHistory = await request('admin-1', '/admin/orders');
  assert.equal(studentHistory.body.data[0].transactionId, success.body.data.order.transactionId);
  assert.equal(adminHistory.body.data[0].paymentStatus, 'paid');
  assert.equal((await request('student-2', '/orders')).body.data.length, 0);
  assert.equal((await request('admin-1', '/admin/analytics')).body.data.pendingOrders, 1);

  const delivered = await request('admin-1', `/admin/orders/${success.body.data.order.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Delivered' })
  });
  assert.equal(delivered.status, 200);
  const analytics = await request('admin-1', '/admin/analytics');
  assert.equal(analytics.body.data.grossSalesPaise, 2825);
  assert.equal(analytics.body.data.pendingOrders, 0);
});

test('Food Hub records failed and cancelled demos without claiming success', async () => {
  const failed = await checkout('student-1', 'food-checkout-failed-1', { demoOutcome: 'failed' });
  assert.equal(failed.status, 201);
  assert.equal(failed.body.data.order.paymentStatus, 'failed');
  assert.equal(failed.body.data.payment.status, 'failed');
  assert.equal(failed.body.data.order.status, 'Order Placed');
  assert.equal(appState.foodCarts.find((cart) => cart.userId === 'student-1').items.length, 1);

  const adminAdvance = await request('admin-1', `/admin/orders/${failed.body.data.order.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Order Confirmed' })
  });
  assert.equal(adminAdvance.status, 409);

  const cancelled = await checkout('student-2', 'food-checkout-cancelled-1', {
    addressId: 'address-student-2',
    demoOutcome: 'cancelled',
    paymentMethod: 'demo_card'
  });
  assert.equal(cancelled.status, 201);
  assert.equal(cancelled.body.data.order.paymentStatus, 'cancelled');
  assert.equal(cancelled.body.data.order.status, 'Cancelled');
  assert.equal(cancelled.body.data.payment.method, 'demo_card');
  assert.equal(appState.foodCarts.find((cart) => cart.userId === 'student-2').items.length, 1);

  const cancelFailedOrder = await request('student-1', `/orders/${failed.body.data.order.id}/cancel`, {
    method: 'POST',
    body: JSON.stringify({})
  });
  assert.equal(cancelFailedOrder.status, 200);
  assert.equal(cancelFailedOrder.body.data.status, 'Cancelled');
  assert.equal(cancelFailedOrder.body.data.paymentStatus, 'failed');
});

test('Food Hub rejects invalid demo choices and ignores client-supplied payment status', async () => {
  assert.equal((await checkout('student-1', 'food-checkout-invalid-1', {
    paymentMethod: 'real_card'
  })).status, 400);
  assert.equal((await checkout('student-1', 'food-checkout-invalid-2', {
    demoOutcome: 'refunded'
  })).status, 400);
  assert.equal((await checkout('student-1', 'food-checkout-invalid-3', {
    demoOutcome: undefined,
    paymentStatus: 'paid'
  })).status, 400);

  const failed = await checkout('student-1', 'food-checkout-forged-1', {
    demoOutcome: 'failed',
    paymentStatus: 'paid'
  });
  assert.equal(failed.body.data.order.paymentStatus, 'failed');
  assert.equal(appState.foodPayments[0].status, 'failed');
});
