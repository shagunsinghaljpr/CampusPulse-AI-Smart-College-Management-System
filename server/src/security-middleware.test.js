import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createRateLimiter, securityHeaders } from './security-middleware.js';

let now = 1_000_000;
const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2, now: () => now, keyGenerator: (req) => req.headers['x-test-client'] || 'default' });
const app = express();
app.use(securityHeaders);
app.get('/limited', limiter, (_req, res) => res.json({ ok: true }));
let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
after(async () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

test('API responses include defensive security headers', async () => {
  const response = await fetch(`${baseUrl}/limited`);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
});

test('rate limiter caps requests per key and resets its window', async () => {
  const options = { headers: { 'x-test-client': 'client-a' } };
  assert.equal((await fetch(`${baseUrl}/limited`, options)).status, 200);
  assert.equal((await fetch(`${baseUrl}/limited`, options)).status, 200);
  const limited = await fetch(`${baseUrl}/limited`, options);
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal((await fetch(`${baseUrl}/limited`, { headers: { 'x-test-client': 'client-b' } })).status, 200);
  now += 60_001;
  assert.equal((await fetch(`${baseUrl}/limited`, options)).status, 200);
});
