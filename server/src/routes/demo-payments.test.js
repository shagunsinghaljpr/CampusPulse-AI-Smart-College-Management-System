import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createDemoPaymentRouter } from './demo-payments.js';

const users = [
  { id: 'student-1', name: 'Student One', email: 'student1@example.test', studentId: 'STU001', role: 'student' },
  { id: 'student-2', name: 'Student Two', email: 'student2@example.test', studentId: 'STU002', role: 'student' },
  { id: 'faculty-1', name: 'Faculty One', email: 'faculty@example.test', role: 'faculty' },
  { id: 'admin-1', name: 'Admin One', email: 'admin@example.test', role: 'admin' }
];

const appState = { demoPayments: [] };
const app = express();
app.use(express.json());
const requireAuth = (req, res, next) => {
  const user = users.find((entry) => entry.id === req.headers.authorization?.replace('Bearer ', ''));
  if (!user) return res.status(401).json({ message: 'Authentication required.' });
  req.user = { id: user.id, role: user.role };
  return next();
};
const requireRole = (...roles) => (req, res, next) => (
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden.' })
);
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const persistItem = async (_collection, item) => {
  const index = appState.demoPayments.findIndex((entry) => entry.id === item.id);
  if (index === -1) return;
  appState.demoPayments[index] = item;
};
app.use('/api/demo-payments', createDemoPaymentRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  findUserById: (id) => users.find((user) => user.id === id)
}));
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }));

let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/demo-payments`;
});
after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(userId, path = '', options = {}) {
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

async function pay(userId, data) {
  return request(userId, '', { method: 'POST', body: JSON.stringify(data) });
}

test('student can simulate successful and failed payments; records stay private', async () => {
  const fees = await request('student-1');
  assert.equal(fees.status, 200);
  assert.equal(fees.body.data.fees[0].amountPaise, 2500000);

  const tamperedAmount = await pay('student-1', {
    feeId: 'student-demo-tuition',
    method: 'demo_upi',
    outcome: 'success',
    amountPaise: 1
  });
  assert.equal(tamperedAmount.status, 400);
  const success = await pay('student-1', {
    feeId: 'student-demo-tuition',
    method: 'demo_upi',
    outcome: 'success'
  });
  const failure = await pay('student-1', {
    feeId: 'student-demo-library',
    method: 'demo_card',
    outcome: 'failed'
  });
  assert.equal(success.status, 201);
  assert.equal(success.body.data.status, 'success');
  assert.equal(success.body.data.amountPaise, 2500000);
  assert.equal(success.body.data.demoMode, true);
  assert.notEqual(success.body.data.transactionId, failure.body.data.transactionId);
  assert.equal(failure.body.data.status, 'failed');

  const otherStudentHistory = await request('student-2');
  assert.equal(otherStudentHistory.body.data.transactions.length, 0);
});

test('faculty can simulate both outcomes and only sees faculty transactions', async () => {
  const success = await pay('faculty-1', {
    feeId: 'faculty-demo-development',
    method: 'demo_netbanking',
    outcome: 'success'
  });
  const failure = await pay('faculty-1', {
    feeId: 'faculty-demo-resource',
    method: 'demo_upi',
    outcome: 'failed'
  });
  const history = await request('faculty-1');
  assert.equal(success.body.data.userRole, 'faculty');
  assert.equal(failure.body.data.status, 'failed');
  assert.equal(history.body.data.transactions.length, 2);
  assert.ok(history.body.data.transactions.every((transaction) => transaction.userRole === 'faculty'));
});

test('backend rejects unknown fees, methods, outcomes, and duplicate successful fees', async () => {
  assert.equal((await pay('student-1', { feeId: 'other-role-fee', method: 'demo_upi', outcome: 'success' })).status, 400);
  assert.equal((await pay('student-1', { feeId: 'student-demo-library', method: 'real_upi', outcome: 'success' })).status, 400);
  assert.equal((await pay('student-1', { feeId: 'student-demo-library', method: 'demo_card', outcome: 'real' })).status, 400);

  await pay('student-2', { feeId: 'student-demo-tuition', method: 'demo_card', outcome: 'success' });
  const duplicate = await pay('student-2', { feeId: 'student-demo-tuition', method: 'demo_card', outcome: 'success' });
  assert.equal(duplicate.status, 409);
});

test('admin analytics filter role and status and cannot mark payments as real', async () => {
  const all = await request('admin-1', '/admin');
  assert.equal(all.status, 200);
  assert.equal(all.body.data.summary.totalTransactions, 5);
  assert.equal(all.body.data.summary.success, 3);
  assert.equal(all.body.data.summary.failed, 2);
  assert.equal(all.body.data.summary.byRole.student.totalTransactions, 3);
  assert.equal(all.body.data.summary.byRole.faculty.totalTransactions, 2);

  const filtered = await request('admin-1', '/admin?role=faculty&status=failed');
  assert.equal(filtered.body.data.transactions.length, 1);
  assert.equal(filtered.body.data.transactions[0].user.name, 'Faculty One');
  assert.equal((await request('admin-1', '/admin?role=admin')).status, 400);
  assert.equal((await request('admin-1', '/admin?status=paid')).status, 400);
  assert.equal((await request('student-1', '/admin')).status, 403);
  assert.equal((await pay('admin-1', { feeId: 'student-demo-tuition', method: 'demo_upi', outcome: 'success' })).status, 403);
});

test('admin analytics can observe pending simulation without mutable payment controls', async () => {
  appState.demoPayments.splice(0, appState.demoPayments.length);
  const paymentPromise = pay('student-1', {
    feeId: 'student-demo-library',
    method: 'demo_upi',
    outcome: 'success'
  });
  await new Promise((resolve) => setTimeout(resolve, 100));
  const duplicatePending = await pay('student-1', {
    feeId: 'student-demo-library',
    method: 'demo_upi',
    outcome: 'success'
  });
  assert.equal(duplicatePending.status, 409);
  const pending = await request('admin-1', '/admin?status=pending');
  assert.equal(pending.body.data.summary.pending, 1);
  assert.equal(pending.body.data.transactions.length, 1);
  assert.equal((await paymentPromise).body.data.status, 'success');
  appState.demoPayments.splice(0, appState.demoPayments.length);
});
