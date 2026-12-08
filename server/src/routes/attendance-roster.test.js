import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createAttendanceRosterRouter } from './attendance-roster.js';

const appState = {
  users: [
    { id: 'faculty-1', role: 'faculty' },
    { id: 'student-1', role: 'student', enrolledCourseIds: ['course-1'] },
    { id: 'student-2', role: 'student', enrolledCourseIds: ['course-1'] },
    { id: 'student-other', role: 'student', enrolledCourseIds: ['course-2'] }
  ],
  courses: [{ id: 'course-1', facultyId: 'faculty-1' }, { id: 'course-2', facultyId: 'faculty-2' }],
  attendanceSessions: [{ id: 'session-1', facultyId: 'faculty-1', courseId: 'course-1' }, { id: 'session-other', facultyId: 'faculty-2', courseId: 'course-2' }],
  attendanceRecords: []
};
const persisted = [];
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
app.use('/api/attendance', createAttendanceRosterRouter({
  requireAuth, requireRole, requireApprovedFaculty: (_req, _res, next) => next(), asyncHandler, appState,
  persistItem: async (collection, item) => persisted.push({ collection, ...item })
}));
app.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }));
let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/attendance`;
});
after(async () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

async function request(path, identity, body) {
  const response = await fetch(`${baseUrl}${path}`, { method: 'POST', headers: { ...(identity ? { Authorization: `Bearer ${identity}` } : {}), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() };
}

test('faculty bulk attendance enforces course roster and persists creates and edits', async () => {
  const path = '/sessions/session-1/records';
  assert.equal((await request(path, null, { records: [{ studentId: 'student-1', status: 'present' }] })).status, 401);
  assert.equal((await request(path, 'student:student-1', { records: [{ studentId: 'student-1', status: 'present' }] })).status, 403);
  assert.equal((await request('/sessions/session-other/records', 'faculty:faculty-1', { records: [{ studentId: 'student-1', status: 'present' }] })).status, 403);
  assert.equal((await request(path, 'faculty:faculty-1', { records: [{ studentId: 'student-other', status: 'present' }] })).status, 403);
  assert.equal((await request(path, 'faculty:faculty-1', { records: [{ studentId: 'student-1', status: 'present' }, { studentId: 'student-1', status: 'absent' }] })).status, 400);
  assert.equal((await request(path, 'faculty:faculty-1', { records: [{ studentId: 'student-1', status: 'late' }] })).status, 400);

  const saved = await request(path, 'faculty:faculty-1', { records: [{ studentId: 'student-1', status: 'present' }, { studentId: 'student-2', status: 'absent' }] });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.data.length, 2);
  assert.equal(appState.attendanceRecords.length, 2);
  assert.ok(persisted.every((item) => item.collection === 'attendanceRecords'));
  const corrected = await request(path, 'faculty:faculty-1', { records: [{ studentId: 'student-2', status: 'present' }] });
  assert.equal(corrected.status, 200);
  assert.equal(appState.attendanceRecords.find((record) => record.studentId === 'student-2').status, 'present');
  assert.equal(appState.attendanceRecords.length, 2);
});
