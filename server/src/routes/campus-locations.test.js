import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createCampusLocationsRouter } from './campus-locations.js';

const users = [
  { id: 'student-1', role: 'student' },
  { id: 'faculty-1', role: 'faculty', facultyStatus: 'approved', name: 'Dr. Faculty' },
  { id: 'admin-1', role: 'admin' }
];
const appState = { campusLocations: [], locationRequests: [] };
const app = express();
app.use(express.json());
const requireAuth = (req, res, next) => {
  const user = users.find((u) => u.id === req.headers.authorization?.replace('Bearer ', ''));
  if (!user) return res.status(401).json({ message: 'Authentication required.' });
  req.user = user;
  return next();
};
const requireRole = (...roles) => (req, res, next) => (
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden.' })
);
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

app.use('/api/campus-locations', createCampusLocationsRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem: async () => {},
  deletePersistedItem: async () => {}
}));
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }));

let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/campus-locations`;
});
after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(userId, path = '', options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(userId ? { Authorization: `Bearer ${userId}` } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  return { status: response.status, body: await response.json() };
}

test('admin can create, update, and delete campus locations; non-admin is blocked', async () => {
  const studentCreate = await request('student-1', '', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Unauthorized Block',
      category: 'Academic',
      lat: 26.775,
      lng: 75.877
    })
  });
  assert.equal(studentCreate.status, 403);

  const invalidCoords = await request('admin-1', '', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Bad Coords',
      category: 'Academic',
      lat: 120,
      lng: 75.877
    })
  });
  assert.equal(invalidCoords.status, 400);

  const partialCoords = await request('admin-1', '', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Half Coords',
      category: 'Academic',
      lat: 26.775
    })
  });
  assert.equal(partialCoords.status, 400);

  const unconfiguredLocation = await request('admin-1', '', {
    method: 'POST',
    body: JSON.stringify({
      name: 'New Annex Building',
      category: 'Administration',
      status: 'Pending Coordinate Survey'
    })
  });
  assert.equal(unconfiguredLocation.status, 201);
  assert.equal(unconfiguredLocation.body.location.lat, null);
  assert.equal(unconfiguredLocation.body.location.openRooms, null);
  await request('admin-1', `/${unconfiguredLocation.body.location.id}`, { method: 'DELETE' });

  const created = await request('admin-1', '', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Innovation Centre',
      subtitle: 'Startup Incubator',
      category: 'Research',
      lat: 26.7761,
      lng: 75.8772,
      floors: 3,
      totalRooms: 10,
      openRooms: 6,
      facilities: ['Incubation Cell', 'Design Lab'],
      routes: [
        {
          label: 'To Library',
          distanceMeters: 80,
          durationMinutes: 1,
          coordinates: [[26.7761, 75.8772], [26.7752, 75.8772]]
        },
        {
          label: 'Invalid Single Point Route',
          coordinates: [[26.7761, 75.8772]]
        }
      ]
    })
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.location.routes.length, 1);

  const list = await request(null);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.length, 1);

  const id = created.body.location.id;
  const updated = await request('admin-1', `/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ openRooms: 4, status: 'Open · Demo Day' })
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.location.openRooms, 4);

  const deleted = await request('admin-1', `/${id}`, { method: 'DELETE' });
  assert.equal(deleted.status, 200);

  const listAfter = await request(null);
  assert.equal(listAfter.body.data.length, 0);
});

test('faculty can submit location correction requests and only admin can approve them', async () => {
  const loc = await request('admin-1', '', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Block A',
      category: 'Academic',
      lat: 26.7755,
      lng: 75.8770
    })
  });
  assert.equal(loc.status, 201);
  const locationId = loc.body.location.id;

  const studentReq = await request('student-1', '/requests', {
    method: 'POST',
    body: JSON.stringify({ locationId, name: 'Block A Updated', category: 'Academic', reason: 'Student cannot submit' })
  });
  assert.equal(studentReq.status, 403);

  const facReq = await request('faculty-1', '/requests', {
    method: 'POST',
    body: JSON.stringify({ locationId, name: 'Academic Block A · CS Wing', category: 'Academic', reason: 'Updated wing name' })
  });
  assert.equal(facReq.status, 201);
  const reqId = facReq.body.request.id;

  const facApprove = await request('faculty-1', `/requests/${reqId}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'approved' })
  });
  assert.equal(facApprove.status, 403);

  const adminApprove = await request('admin-1', `/requests/${reqId}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'approved' })
  });
  assert.equal(adminApprove.status, 200);
  assert.equal(adminApprove.body.request.status, 'approved');

  const locationsNow = await request(null);
  assert.equal(locationsNow.body.data[0].name, 'Academic Block A · CS Wing');
});
