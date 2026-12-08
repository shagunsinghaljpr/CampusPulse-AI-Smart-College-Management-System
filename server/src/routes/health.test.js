import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createHealthRouter } from './health.js';

let server;
let baseUrl;
before(async () => {
  const app = express();
  app.use('/api/health', createHealthRouter({
    isMongoConnected: () => true,
    aiConfigured: () => false
  }));
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/health`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('GET /api/health returns service status without authentication', async () => {
  const response = await fetch(baseUrl);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(body).sort(), ['aiConfigured', 'mode', 'ok', 'timestamp']);
  assert.equal(body.ok, true);
  assert.equal(body.mode, 'mongodb');
  assert.equal(body.aiConfigured, false);
  assert.equal(Number.isNaN(Date.parse(body.timestamp)), false);
});
