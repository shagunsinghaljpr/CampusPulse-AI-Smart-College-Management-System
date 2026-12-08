import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createProductivityRouter } from './productivity.js';

const appState = { productivityTasks: [] };
const persisted = new Map();
const app = express();
app.use(express.json());
const requireAuth = (req, res, next) => {
  const identity = req.headers.authorization?.replace('Bearer ', '');
  if (!identity) return res.status(401).json({ message: 'Authentication required.' });
  const [role, id] = identity.split(':');
  req.user = { role, id };
  return next();
};
const requireRole = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden.' });
const requireApprovedFaculty = (req, res, next) => next();
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
app.use('/api/productivity', createProductivityRouter({
  requireAuth, requireRole, requireApprovedFaculty, asyncHandler, appState,
  persistItem: async (collection, item) => { assert.equal(collection, 'productivityTasks'); persisted.set(item.id, { ...item }); },
  deletePersistedItem: async (collection, id) => { assert.equal(collection, 'productivityTasks'); persisted.delete(id); }
}));
app.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }));
let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/productivity`;
});
after(async () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

async function request(path, identity, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { ...(identity ? { Authorization: `Bearer ${identity}` } : {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers }
  });
  return { status: response.status, body: await response.json() };
}

test('productivity tasks persist, validate inputs, and remain private to their owner', async () => {
  assert.equal((await request('/tasks', null)).status, 401);
  assert.equal((await request('/tasks', 'admin:admin-1')).status, 403);
  assert.equal((await request('/tasks', 'student:student-1', { method: 'POST', body: JSON.stringify({ title: ' ' }) })).status, 400);
  assert.equal((await request('/tasks', 'student:student-1', { method: 'POST', body: JSON.stringify({ title: 'Bad category', category: 'exam' }) })).status, 400);
  assert.equal((await request('/tasks', 'student:student-1', { method: 'POST', body: JSON.stringify({ title: 'Bad date', dueAt: 'tomorrow' }) })).status, 400);

  const created = await request('/tasks', 'student:student-1', { method: 'POST', body: JSON.stringify({ title: 'Prepare for networks exam', category: 'study', dueAt: '2026-12-15T10:30:00.000Z', notes: 'Review routing and subnetting.' }) });
  assert.equal(created.status, 201);
  const task = created.body.task;
  assert.equal(persisted.get(task.id).ownerId, 'student-1');
  assert.equal((await request('/tasks', 'faculty:faculty-1')).body.data.length, 0);
  assert.equal((await request(`/tasks/${task.id}`, 'faculty:faculty-1', { method: 'PATCH', body: JSON.stringify({ title: 'Unauthorized edit' }) })).status, 404);

  const updated = await request(`/tasks/${task.id}`, 'student:student-1', { method: 'PATCH', body: JSON.stringify({ isCompleted: true, notes: 'Reviewed routing and subnetting.' }) });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.task.isCompleted, true);
  assert.equal(persisted.get(task.id).notes, 'Reviewed routing and subnetting.');
  assert.equal((await request(`/tasks/${task.id}`, 'student:student-1', { method: 'PATCH', body: JSON.stringify({ isCompleted: 'yes' }) })).status, 400);
  assert.equal((await request('/tasks', 'student:student-1')).body.data[0].isCompleted, true);

  assert.equal((await request(`/tasks/${task.id}`, 'student:student-1', { method: 'DELETE' })).status, 200);
  assert.equal(persisted.has(task.id), false);
  assert.equal(appState.productivityTasks.length, 0);
});
