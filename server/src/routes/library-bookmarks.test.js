import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createLibraryBookmarksRouter } from './library-bookmarks.js';

const appState = {
  users: [],
  libraryItems: [{ id: 'book-1', title: 'Distributed Systems', category: 'Computer Science', location: 'Rack A1', availability: 'Available' }],
  libraryBookmarks: []
};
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
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
app.use('/api/library/bookmarks', createLibraryBookmarksRouter({
  requireAuth, requireRole, asyncHandler, appState,
  persistItem: async (collection, item) => { assert.equal(collection, 'libraryBookmarks'); persisted.set(item.id, { ...item }); },
  deletePersistedItem: async (collection, id) => { assert.equal(collection, 'libraryBookmarks'); persisted.delete(id); }
}));
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }));
let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/library/bookmarks`;
});
after(async () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

async function request(path, identity, method = 'GET', body) {
  const response = await fetch(`${baseUrl}${path}`, { method, headers: { ...(identity ? { Authorization: `Bearer ${identity}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, body: await response.json() };
}

test('library bookmarks are student-only, private, validated and persistent', async () => {
  assert.equal((await request('/', null)).status, 401);
  assert.equal((await request('/', 'faculty:faculty-1')).status, 403);
  assert.equal((await request('/', 'admin:admin-1')).status, 403);
  assert.equal((await request('/', 'student:student-1', 'POST', { itemId: 'missing' })).status, 404);
  assert.equal((await request('/', 'student:student-1', 'POST', {})).status, 400);

  const created = await request('/', 'student:student-1', 'POST', { itemId: 'book-1' });
  assert.equal(created.status, 201);
  assert.equal(created.body.bookmark.item.title, 'Distributed Systems');
  const bookmarkId = created.body.bookmark.id;
  assert.equal(persisted.has(bookmarkId), true);
  assert.equal((await request('/', 'student:student-1', 'POST', { itemId: 'book-1' })).status, 409);
  assert.equal((await request('/', 'student:student-2')).body.data.length, 0);
  assert.equal((await request(`/${bookmarkId}`, 'student:student-2', 'DELETE')).status, 404);
  assert.equal((await request(`/${bookmarkId}`, 'student:student-1', 'DELETE')).status, 200);
  assert.equal(persisted.has(bookmarkId), false);
  assert.equal(appState.libraryBookmarks.length, 0);
});
