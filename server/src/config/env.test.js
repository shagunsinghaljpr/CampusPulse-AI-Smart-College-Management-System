import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadServerConfig } from './env.js';

const validProductionEnvironment = {
  NODE_ENV: 'production',
  PORT: '10000',
  JWT_SECRET: 'A-long-random-production-secret-0123456789',
  MONGO_URI: 'mongodb+srv://campus:password@cluster.example/campuspulse?retryWrites=true',
  CLIENT_URL: 'https://campus.example.com/'
};

test('loads validated Render production settings and normalizes the client origin', () => {
  const config = loadServerConfig(validProductionEnvironment);
  assert.equal(config.port, 10000);
  assert.equal(config.isProduction, true);
  assert.equal(config.clientUrl, 'https://campus.example.com');
  assert.equal(config.mongoUri, validProductionEnvironment.MONGO_URI);
});

test('rejects missing or weak production secrets and database configuration', () => {
  assert.throws(() => loadServerConfig({ ...validProductionEnvironment, JWT_SECRET: '' }), /JWT_SECRET/);
  assert.throws(() => loadServerConfig({ ...validProductionEnvironment, JWT_SECRET: 'x'.repeat(48) }), /JWT_SECRET/);
  assert.throws(() => loadServerConfig({ ...validProductionEnvironment, MONGO_URI: '' }), /MONGO_URI/);
  assert.throws(() => loadServerConfig({ ...validProductionEnvironment, MONGO_URI: 'https://db.example' }), /MONGO_URI/);
  assert.throws(() => loadServerConfig({
    ...validProductionEnvironment,
    MONGO_URI: 'mongodb://localhost/campuspulse'
  }), /TLS/);
});

test('requires a valid HTTPS frontend origin and complete initial admin credentials', () => {
  assert.throws(() => loadServerConfig({ ...validProductionEnvironment, CLIENT_URL: 'http://campus.example.com' }), /CLIENT_URL/);
  assert.throws(() => loadServerConfig({ ...validProductionEnvironment, CLIENT_URL: 'https://campus.example.com/app' }), /CLIENT_URL/);
  assert.throws(() => loadServerConfig({
    ...validProductionEnvironment,
    INITIAL_ADMIN_EMAIL: 'admin@example.com'
  }), /both INITIAL_ADMIN/);
});

test('rejects invalid ports and retains local development defaults', () => {
  assert.throws(() => loadServerConfig({ PORT: '70000' }), /PORT/);
  assert.deepEqual(loadServerConfig({}), {
    port: 5001,
    isProduction: false,
    jwtSecret: 'campuspulse-demo-secret',
    mongoUri: '',
    clientUrl: 'http://localhost:4173'
  });
});
