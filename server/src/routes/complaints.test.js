import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';
import { createServer } from 'node:http';
import { createComplaintsRouter } from './complaints.js';

const users = [
  { id: 'student-cs-1', name: 'Aarav CS', email: 's1@example.test', role: 'student', department: 'Computer Science', studentId: 'CS001' },
  { id: 'student-cs-2', name: 'Diya CS', email: 's2@example.test', role: 'student', department: 'Computer Science', studentId: 'CS002' },
  { id: 'student-ece-1', name: 'Kabir ECE', email: 's3@example.test', role: 'student', department: 'Electronics', studentId: 'ECE001' },
  { id: 'faculty-cs-1', name: 'Prof. CS', email: 'f1@example.test', role: 'faculty', department: 'Computer Science', facultyStatus: 'approved' },
  { id: 'faculty-cs-2', name: 'Prof. CS Two', email: 'f2@example.test', role: 'faculty', department: 'Computer Science', facultyStatus: 'approved' },
  { id: 'faculty-pending', name: 'Prof. Pending', email: 'fp@example.test', role: 'faculty', department: 'Computer Science', facultyStatus: 'pending' },
  { id: 'admin-1', name: 'Admin One', email: 'admin@example.test', role: 'admin', department: 'Administration' }
];

const appState = { complaints: [], notifications: [] };
const app = express();
app.use(express.json());
const requireAuth = (req, res, next) => {
  const user = users.find((entry) => entry.id === req.headers.authorization?.replace('Bearer ', ''));
  if (!user) return res.status(401).json({ message: 'Authentication required.' });
  req.user = { id: user.id, email: user.email, role: user.role };
  return next();
};
const requireRole = (...roles) => (req, res, next) => (
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'Forbidden.' })
);
const requireApprovedFaculty = (req, res, next) => {
  if (req.user.role !== 'faculty') return next();
  const faculty = users.find((u) => u.id === req.user.id);
  if (!faculty || faculty.facultyStatus !== 'approved') {
    return res.status(403).json({ message: 'Your faculty account is awaiting administrator approval.' });
  }
  return next();
};
const asyncHandler = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const persisted = [];
const persistItem = async (collection, item) => persisted.push({ collection, id: item.id });
let refSeq = 100;

app.use('/api/complaints', createComplaintsRouter({
  requireAuth,
  requireRole,
  requireApprovedFaculty,
  asyncHandler,
  appState,
  persistItem,
  findUserById: (id) => users.find((u) => u.id === id),
  generateComplaintReference: () => `CMP-TEST-${++refSeq}`,
  sendEmail: async () => ({ queued: true })
}));
app.use((error, _req, res, _next) => res.status(500).json({ message: error.message }));

let server;
let baseUrl;
before(async () => {
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/complaints`;
});
after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function request(userId, path = '', options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${userId}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  });
  const body = await response.json();
  return { status: response.status, body };
}

test('student and faculty have distinct categories and cannot submit another role category', async () => {
  const badStudent = await request('student-cs-1', '', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Need projector',
      category: 'Projector and equipment requests',
      location: 'CS-101',
      description: 'Faculty only category should be rejected for student.'
    })
  });
  assert.equal(badStudent.status, 400);

  const goodStudent = await request('student-cs-1', '', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Wi-Fi drop in Block A',
      category: 'Wi-Fi and IT support',
      location: 'Block A Lab 2',
      description: 'Campus Wi-Fi disconnects every 10 minutes.',
      priority: 'High',
      workflowDetails: { deviceType: 'Laptop' }
    })
  });
  assert.equal(goodStudent.status, 201);
  assert.equal(goodStudent.body.complaint.requesterId, 'student-cs-1');
  assert.equal(goodStudent.body.complaint.requesterRole, 'student');
  assert.equal(goodStudent.body.complaint.department, 'Computer Science');

  const eceStudent = await request('student-ece-1', '', {
    method: 'POST',
    body: JSON.stringify({
      title: 'ECE Lab Oscilloscope issue',
      category: 'Infrastructure and classroom complaints',
      location: 'ECE-201',
      description: 'Oscilloscope channel 2 not calibrating.'
    })
  });
  assert.equal(eceStudent.status, 201);

  const facultyReq = await request('faculty-cs-1', '', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Projector lamp replacement',
      category: 'Projector and equipment requests',
      location: 'CS-204',
      description: 'Lamp brightness is too low for afternoon lectures.',
      workflowDetails: { courseCode: 'MCA227B' }
    })
  });
  assert.equal(facultyReq.status, 201);
  assert.equal(facultyReq.body.complaint.studentId, null);
  assert.equal(facultyReq.body.complaint.requesterRole, 'faculty');
});

test('students only view own requests; faculty view own and department student requests; admin manages all', async () => {
  const s1List = await request('student-cs-1');
  assert.equal(s1List.status, 200);
  assert.equal(s1List.body.data.length, 1);
  assert.equal(s1List.body.data[0].requesterId, 'student-cs-1');

  const eceTicket = appState.complaints.find((c) => c.requesterId === 'student-ece-1');
  const s1ViewEce = await request('student-cs-1', `/${eceTicket.id}`);
  assert.equal(s1ViewEce.status, 403);

  const pendingFac = await request('faculty-pending');
  assert.equal(pendingFac.status, 403);

  // Faculty 1 sees own faculty request + CS student request, NOT ECE student request
  const f1List = await request('faculty-cs-1');
  assert.equal(f1List.status, 200);
  assert.equal(f1List.body.data.length, 2);
  assert.ok(f1List.body.data.every((c) => c.requesterId === 'faculty-cs-1' || c.department === 'Computer Science'));

  // Faculty 2 does NOT see Faculty 1's personal faculty request
  const f2List = await request('faculty-cs-2');
  assert.equal(f2List.status, 200);
  assert.equal(f2List.body.data.length, 1);
  assert.equal(f2List.body.data[0].requesterId, 'student-cs-1');

  // Faculty 1 cannot moderate ECE student ticket
  const f1PatchEce = await request('faculty-cs-1', `/${eceTicket.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'In Progress' })
  });
  assert.equal(f1PatchEce.status, 403);

  // Student cannot update ticket status
  const csTicket = appState.complaints.find((c) => c.requesterId === 'student-cs-1');
  const s1Patch = await request('student-cs-1', `/${csTicket.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Resolved' })
  });
  assert.equal(s1Patch.status, 403);

  // Faculty 1 CAN moderate CS student ticket
  const f1PatchCs = await request('faculty-cs-1', `/${csTicket.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'In Progress', note: 'IT team checking router.' })
  });
  assert.equal(f1PatchCs.status, 200);
  assert.equal(f1PatchCs.body.complaint.status, 'In Progress');

  // Admin can view and manage all requests including faculty and ECE tickets
  const adminList = await request('admin-1');
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.data.length, 3);

  const facTicket = appState.complaints.find((c) => c.requesterId === 'faculty-cs-1');
  const adminPatch = await request('admin-1', `/${facTicket.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'Resolved', note: 'Lamp replaced.' })
  });
  assert.equal(adminPatch.status, 200);
  assert.equal(adminPatch.body.complaint.status, 'Resolved');
});

test('authorized users can add comments and attachments on service tickets', async () => {
  const csTicket = appState.complaints.find((c) => c.requesterId === 'student-cs-1');
  const blocked = await request('student-ece-1', `/${csTicket.id}/comments`, {
    method: 'POST',
    body: JSON.stringify({ message: 'Should not be allowed' })
  });
  assert.equal(blocked.status, 403);

  const facComment = await request('faculty-cs-1', `/${csTicket.id}/comments`, {
    method: 'POST',
    body: JSON.stringify({
      message: 'Verified in Room 204.',
      attachments: [{ name: 'diagnostic-log.pdf', url: 'https://example.edu/log.pdf' }]
    })
  });
  assert.equal(facComment.status, 201);
  assert.equal(facComment.body.complaint.comments.length, 1);
  assert.equal(facComment.body.complaint.comments[0].attachments[0].name, 'diagnostic-log.pdf');
});

test('only Admin can assign service tickets to active approved faculty and assignment persists', async () => {
  const ticket = { id: 'ticket-assignment-test', reference: 'CMP-ASSIGN-1', requesterId: 'student-cs-1', status: 'Submitted', history: [] };
  appState.complaints.push(ticket);
  assert.equal((await request('student-cs-1', `/${ticket.id}/assignee`, { method: 'PATCH', body: JSON.stringify({ facultyId: 'faculty-cs-1' }) })).status, 403);
  assert.equal((await request('admin-1', `/${ticket.id}/assignee`, { method: 'PATCH', body: JSON.stringify({ facultyId: 'faculty-pending' }) })).status, 400);
  const assigned = await request('admin-1', `/${ticket.id}/assignee`, { method: 'PATCH', body: JSON.stringify({ facultyId: 'faculty-cs-1' }) });
  assert.equal(assigned.status, 200);
  assert.equal(assigned.body.complaint.assignee.id, 'faculty-cs-1');
  assert.equal(persisted.some((entry) => entry.collection === 'complaints' && entry.id === ticket.id), true);
  const cleared = await request('admin-1', `/${ticket.id}/assignee`, { method: 'PATCH', body: JSON.stringify({ facultyId: null }) });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.complaint.assignee, null);
});
