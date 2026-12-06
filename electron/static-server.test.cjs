const assert = require('node:assert/strict');
const { mkdtemp, mkdir, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { afterEach, beforeEach, test } = require('node:test');
const { createCampusPulseStaticServer } = require('./static-server.cjs');

let fixtureRoot;
let server;
let baseUrl;

beforeEach(async () => {
  fixtureRoot = await mkdtemp(join(tmpdir(), 'campuspulse-electron-test-'));
  await mkdir(join(fixtureRoot, 'assets'));
  await writeFile(join(fixtureRoot, 'index.html'), '<main>CampusPulse fixture</main>');
  await writeFile(join(fixtureRoot, 'assets', 'campus-background.mp4'), Buffer.from('0123456789'));
  server = createCampusPulseStaticServer(fixtureRoot);
  await new Promise((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterEach(async () => {
  if (server?.listening) await new Promise((resolveClose, rejectClose) => {
    server.close((error) => error ? rejectClose(error) : resolveClose());
  });
  await rm(fixtureRoot, { recursive: true, force: true });
});

test('serves SPA history routes from the application shell', async () => {
  const response = await fetch(`${baseUrl}/assignments`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /CampusPulse fixture/);
});

test('honors byte-range requests for media and reports invalid ranges', async () => {
  const response = await fetch(`${baseUrl}/assets/campus-background.mp4`, {
    headers: { Range: 'bytes=0-0' }
  });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 0-0/10');
  assert.equal((await response.arrayBuffer()).byteLength, 1);

  const suffixResponse = await fetch(`${baseUrl}/assets/campus-background.mp4`, {
    headers: { Range: 'bytes=-3' }
  });
  assert.equal(suffixResponse.status, 206);
  assert.equal(suffixResponse.headers.get('content-range'), 'bytes 7-9/10');
  assert.equal(Buffer.from(await suffixResponse.arrayBuffer()).toString(), '789');

  const invalidResponse = await fetch(`${baseUrl}/assets/campus-background.mp4`, {
    headers: { Range: 'bytes=11-12' }
  });
  assert.equal(invalidResponse.status, 416);
  assert.equal(invalidResponse.headers.get('content-range'), 'bytes */10');
});

test('does not fall back to the app shell for missing file assets', async () => {
  const response = await fetch(`${baseUrl}/assets/missing.js`);
  assert.equal(response.status, 404);
});
