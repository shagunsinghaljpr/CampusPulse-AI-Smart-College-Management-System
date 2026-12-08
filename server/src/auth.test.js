import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createServer } from 'node:http';
import { createLoginHandler, createRequireAuth, createRequireRole, findUserByLoginIdentifier } from './auth.js';
import { users as demoUsers } from './data/demoData.js';

const secret = 'local-auth-test-secret-with-adequate-entropy';
const demoPasswords = new Map(demoUsers.map((user) => [user.id, user.password]));
const users = demoUsers.map(({ password, ...user }) => ({
  ...user,
  passwordHash: bcrypt.hashSync(password, 10),
  isActive: true
}));
users.push(
  { id: 'pending-1', email: 'pending@example.edu', role: 'faculty', facultyStatus: 'pending', passwordHash: bcrypt.hashSync('Pending@123', 10) },
  { id: 'invalid-role-1', email: 'invalid-role@example.edu', role: 'superadmin', passwordHash: bcrypt.hashSync('Invalid@123', 10) },
  { id: 'inactive-1', email: 'inactive@example.edu', role: 'student', isActive: false, passwordHash: bcrypt.hashSync('Inactive@123', 10) }
);

let server;
let baseUrl;
before(async () => {
  const app = express();
  app.use(express.json());
  app.post('/api/auth/login', createLoginHandler({
    findUser: (identifier) => findUserByLoginIdentifier(users, identifier),
    comparePassword: (plain, hash) => bcrypt.compareSync(plain, hash),
    createToken: (user) => jwt.sign({ id: user.id, email: user.email, role: user.role }, secret, { expiresIn: '7d' }),
    sanitizeUser: (user) => {
      const { passwordHash, password, ...safe } = user;
      return safe;
    }
  }));
  const requireAuth = createRequireAuth({ jwtSecret: secret, findUserById: (id) => users.find((user) => user.id === id) });
  app.get('/api/protected', requireAuth, (req, res) => res.json({ id: req.user.id, role: req.user.role }));
  app.get('/api/admin', requireAuth, createRequireRole('admin'), (req, res) => res.json({ role: req.user.role }));
  server = createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function login(email, password, extra = {}) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, ...extra })
  });
  return { response, body: await response.json() };
}

test('student, faculty and admin bcrypt logins return their stored roles and valid JWTs', async () => {
  for (const account of users.slice(0, 3)) {
    const { response, body } = await login(account.email, `${account.role[0].toUpperCase()}${account.role.slice(1)}@123`, { role: 'admin' });
    assert.equal(response.status, 200);
    assert.equal(body.user.role, account.role);
    assert.equal('passwordHash' in body.user, false);
    const claims = jwt.verify(body.token, secret);
    assert.equal(claims.id, account.id);
    assert.equal(claims.role, account.role);
    assert.equal(claims.email, account.email);
    const protectedResponse = await fetch(`${baseUrl}/api/protected`, {
      headers: { Authorization: `Bearer ${body.token}` }
    });
    assert.equal(protectedResponse.status, 200);
    assert.equal((await protectedResponse.json()).role, account.role);
    const adminResponse = await fetch(`${baseUrl}/api/admin`, {
      headers: { Authorization: `Bearer ${body.token}` }
    });
    assert.equal(adminResponse.status, account.role === 'admin' ? 200 : 403);
  }
});

test('protected endpoints reject absent and invalid JWTs', async () => {
  const missing = await fetch(`${baseUrl}/api/protected`);
  const invalid = await fetch(`${baseUrl}/api/protected`, { headers: { Authorization: 'Bearer not-a-jwt' } });
  assert.equal(missing.status, 401);
  assert.equal(invalid.status, 401);
});

test('student email and roll-number identifiers are case-insensitive', async () => {
  const student = users.find((user) => user.role === 'student');
  const studentPassword = demoPasswords.get(student.id);
  const emailLogin = await login(` ${student.email.toUpperCase()} `, studentPassword);
  const rollLogin = await login(student.rollNo.toLowerCase(), studentPassword);
  assert.equal(emailLogin.response.status, 200);
  assert.equal(rollLogin.response.status, 200);
  assert.equal(rollLogin.body.user.id, student.id);
});

test('bad passwords, unknown accounts and unsupported roles are rejected', async () => {
  for (const [email, password] of [
    [users.find((user) => user.role === 'student').email, 'wrong-password'],
    ['missing@example.edu', 'Student@123'],
    ['invalid-role@example.edu', 'Invalid@123']
  ]) {
    const { response, body } = await login(email, password);
    assert.equal(response.status, 401);
    assert.equal(body.message, 'Invalid credentials.');
  }
});

test('inactive users and pending faculty retain their existing denial behavior', async () => {
  const inactive = await login('inactive@example.edu', 'Inactive@123');
  const pending = await login('pending@example.edu', 'Pending@123');
  assert.equal(inactive.response.status, 403);
  assert.match(inactive.body.message, /deactivated/);
  assert.equal(pending.response.status, 403);
  assert.match(pending.body.message, /awaiting administrator approval/);
});
