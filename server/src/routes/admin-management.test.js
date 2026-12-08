import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { modelsByCollection } from '../models/index.js';
import { createAdminManagementRouter } from './admin-management.js';

const appState = {
  users: [{ id: 'student-1', role: 'student', name: 'Sample Student', email: 'student@example.test', studentId: 'S-1', department: 'Computing', enrolledCourseIds: ['course-1'] }, { id: 'faculty-1', role: 'faculty', name: 'Sample Faculty', email: 'faculty@example.test', facultyEmployeeId: 'F-1', department: 'Computing', facultyStatus: 'approved' }],
  courses: [{ id: 'course-1', code: 'CS101', name: 'Foundations', departmentId: 'dept-1', facultyId: 'faculty-1' }],
  departments: [{ id: 'dept-1', name: 'Computing', code: 'CS', isActive: true }], semesters: [], attendanceRecords: [], attendanceSessions: [], academicRecords: [], courseProposals: [], timetableRequests: [], complaints: [],
  events: [{ id: 'event-1', title: 'Campus Research Day', date: '2026-12-12T09:00:00.000Z', location: 'Innovation Hall', category: 'Academic', seats: 120, registered: 42 }]
};
const persisted = [];
const app = express();
app.use(express.json());
const requireAuth = (req, res, next) => {
  const role = req.headers.authorization?.replace('Bearer ', '');
  if (!role) return res.status(401).json({ message: 'Authentication required.' });
  req.user = { id: `${role}-1`, role };
  return next();
};
const requireRole = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden.' });
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
app.use('/api/admin', createAdminManagementRouter({ requireAuth, requireRole, asyncHandler, appState, models: modelsByCollection, isMongoConnected: () => false, persistItem: async (collection, item) => persisted.push({ collection, item }) }));
app.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }));
let server;
let baseUrl;
before(async () => { server = createServer(app); await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve)); baseUrl = `http://127.0.0.1:${server.address().port}/api/admin`; });
after(async () => { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); });
async function request(path, role = 'admin', options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { ...(role ? { Authorization: `Bearer ${role}` } : {}), ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await response.json() : Buffer.from(await response.arrayBuffer());
  return { status: response.status, headers: response.headers, body };
}

test('department CRUD, search, detail summaries and role restrictions work', async () => {
  assert.equal((await request('/departments', 'student')).status, 403);
  const created = await request('/departments', 'admin', { method: 'POST', body: JSON.stringify({ name: 'Applied Testing', code: 'AT', head: 'Dr. Test' }) });
  assert.equal(created.status, 201);
  assert.equal(persisted.at(-1).collection, 'departments');
  assert.equal((await request('/departments', 'admin', { method: 'POST', body: JSON.stringify({ name: 'applied testing', code: 'AT2' }) })).status, 409);
  assert.equal((await request('/departments', 'admin', { method: 'POST', body: JSON.stringify({ name: 'Different Name', code: 'AT' }) })).status, 409);
  assert.equal((await request('/departments?q=testing')).body.data[0].counts.courses, 0);
  const updated = await request(`/departments/${created.body.department.id}`, 'admin', { method: 'PATCH', body: JSON.stringify({ name: 'Applied Test', isActive: false }) });
  assert.equal(updated.body.department.isActive, false);
  assert.equal((await request(`/departments/${created.body.department.id}`)).status, 404);
});

test('semester CRUD validates duplicates, dates and active overlaps', async () => {
  const payload = { name: 'Semester One', code: 'SEM1', academicYear: '2026-2027', startDate: '2026-08-01', endDate: '2026-12-20' };
  const created = await request('/semesters', 'admin', { method: 'POST', body: JSON.stringify(payload) });
  assert.equal(created.status, 201);
  assert.equal(persisted.at(-1).collection, 'semesters');
  assert.equal((await request('/semesters', 'admin', { method: 'POST', body: JSON.stringify(payload) })).status, 409);
  assert.equal((await request('/semesters', 'admin', { method: 'POST', body: JSON.stringify({ ...payload, code: 'SEM2', name: 'Semester Two', startDate: '2026-12-01', endDate: '2027-04-01' }) })).status, 409);
  assert.equal((await request('/semesters', 'admin', { method: 'POST', body: JSON.stringify({ ...payload, code: 'SEM3', name: 'Bad Calendar Date', startDate: '2026-02-30', endDate: '2026-05-01' }) })).status, 400);
  assert.equal((await request(`/semesters/${created.body.semester.id}`, 'admin', { method: 'PATCH', body: JSON.stringify({ endDate: '2026-07-01' }) })).status, 400);
  const inactive = await request(`/semesters/${created.body.semester.id}`, 'admin', { method: 'PATCH', body: JSON.stringify({ isActive: false }) });
  assert.equal(inactive.body.semester.isActive, false);
  assert.equal((await request('/semesters', 'faculty')).status, 403);
});

test('report downloads are admin-only, formatted, and expose only approved report columns', async () => {
  assert.equal((await request('/reports/students.csv', null)).status, 401);
  assert.equal((await request('/reports/students.csv', 'student')).status, 403);
  assert.equal((await request('/reports/campusActivity.csv', 'faculty')).status, 403);
  const csv = await request('/reports/students.csv');
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.match(csv.body.toString(), /Student Directory/);
  assert.match(csv.body.toString(), /student@example.test/);
  assert.doesNotMatch(csv.body.toString(), /passwordHash/);
  const pdf = await request('/reports/serviceDesk.pdf');
  assert.equal(pdf.status, 200);
  assert.ok(pdf.body.toString('ascii').startsWith('%PDF-1.4'));
  assert.match(pdf.headers.get('content-disposition'), /\.pdf/);
  const activityCsv = await request('/reports/campusActivity.csv');
  assert.equal(activityCsv.status, 200);
  assert.match(activityCsv.body.toString(), /Campus Activity Report/);
  assert.match(activityCsv.body.toString(), /eventId","title","date","location","category","seats","registered/);
  assert.match(activityCsv.body.toString(), /Campus Research Day/);
  assert.match(activityCsv.body.toString(), /Innovation Hall/);
  assert.match(activityCsv.body.toString(), /42/);
  const activityPdf = await request('/reports/campusActivity.pdf');
  assert.equal(activityPdf.status, 200);
  assert.ok(activityPdf.body.toString('ascii').startsWith('%PDF-1.4'));
  assert.match(activityPdf.body.toString('ascii'), /Campus Activity Report/);
});
