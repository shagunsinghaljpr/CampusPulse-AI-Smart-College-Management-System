import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createAdminAuditMiddleware } from '../admin-audit.js';
import { createAdminSystemRouter } from './admin-system.js';

const appState = { adminAuditLogs: [] };
const errorMonitor = { count: 2, recent: [{ method: 'GET', route: '/api/test', statusCode: 500, occurredAt: '2026-12-08T00:00:00.000Z' }], auditPersistenceFailures: 0 };
const persisted = [];
const persistItem = async (collection, item) => persisted.push({ collection, item });
const requireAuth = (req, res, next) => {
  const role = req.headers.authorization?.replace('Bearer ', '');
  if (!role) return res.status(401).json({ message: 'Authentication required.' });
  req.user = { id: `${role}-1`, role };
  return next();
};
const requireRole = (...roles) => (req, res, next) => roles.includes(req.user.role)
  ? next()
  : res.status(403).json({ message: 'Forbidden.' });
const app = express();
app.use(express.json());
app.use('/api', createAdminAuditMiddleware({ appState, persistItem, errorMonitor }));
app.use('/api/admin', createAdminSystemRouter({
  requireAuth,
  requireRole,
  appState,
  isMongoConnected: () => true,
  aiConfigured: () => false,
  startedAt: new Date('2026-12-08T00:00:00.000Z'),
  errorMonitor
}));
app.post('/api/admin/example', requireAuth, requireRole('admin'), (_req, res) => res.status(201).json({ ok: true }));
app.get('/api/admin/private', requireAuth, requireRole('admin'), (_req, res) => res.json({ ok: true }));

let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/admin`;
});
after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(path, role, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { ...(role ? { Authorization: `Bearer ${role}` } : {}), ...options.headers }
  });
  return { status: response.status, body: await response.json() };
}

test('system monitoring is admin-only and reports connection/configuration state', async () => {
  assert.equal((await request('/system')).status, 401);
  assert.equal((await request('/system', 'student')).status, 403);
  const admin = await request('/system', 'admin');
  assert.equal(admin.status, 200);
  assert.equal(admin.body.data.database.mode, 'mongodb');
  assert.equal(admin.body.data.gemini.configured, false);
  assert.equal(admin.body.data.errors.countSinceRestart, 2);
});

test('audit log reads are admin-only and limit validation is bounded', async () => {
  assert.equal((await request('/audit-logs', 'faculty')).status, 403);
  assert.equal((await request('/audit-logs', 'admin', { headers: { 'X-Test': '1' } })).status, 200);
  assert.equal((await request('/audit-logs?limit=101', 'admin')).status, 400);
});

test('admin mutations are recorded without request bodies and persisted', async () => {
  const result = await request('/example', 'admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'must-not-be-stored' })
  });
  assert.equal(result.status, 201);
  assert.equal(appState.adminAuditLogs.length, 1);
  assert.equal(persisted.length, 1);
  assert.equal(persisted[0].collection, 'adminAuditLogs');
  assert.equal(appState.adminAuditLogs[0].resource, 'example');
  assert.deepEqual(Object.keys(appState.adminAuditLogs[0]).sort(), ['action', 'actorId', 'createdAt', 'id', 'resource', 'statusCode']);
  assert.equal(JSON.stringify(appState.adminAuditLogs).includes('must-not-be-stored'), false);
});
