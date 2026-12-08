import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { seedMissingProductionDemoAccounts } from './demo-account-seed.js';

const fixtures = [
  { id: 'student-1', name: 'Student', email: 'student@example.edu', password: 'Student@123', role: 'student', studentId: 'ST-1', aadhaarNumber: 'must-not-copy', permanentAddress: 'must-not-copy' },
  { id: 'faculty-1', name: 'Faculty', email: 'faculty@example.edu', password: 'Faculty@123', role: 'faculty' },
  { id: 'admin-1', name: 'Admin', email: 'admin@example.edu', password: 'Admin@123', role: 'admin' }
];

function memoryUserModel(records) {
  const matches = (record, filter) =>
    (filter.email && record.email === filter.email) ||
    (filter.id && record.id === filter.id) ||
    (filter.$or && filter.$or.some((clause) => matches(record, clause)));
  return {
    updateOne: async (filter, update, options) => {
      assert.equal(options.upsert, true);
      if (records.some((record) => matches(record, filter))) return { upsertedCount: 0 };
      records.push({ ...update.$setOnInsert });
      return { upsertedCount: 1 };
    },
    findOne: (filter) => ({ lean: async () => records.find((record) => matches(record, filter)) || null })
  };
}

test('production demo seeding is opt-in and leaves the database untouched by default', async () => {
  const appState = { users: [] };
  let writes = 0;
  const userModel = {
    updateOne: async () => { writes += 1; return { upsertedCount: 1 }; },
    findOne: () => ({ lean: async () => null })
  };

  const result = await seedMissingProductionDemoAccounts({
    enabled: false,
    appState,
    userModel,
    demoUsers: fixtures,
    hashPassword: bcrypt.hashSync
  });

  assert.deepEqual(result, { added: 0, skipped: 0 });
  assert.equal(writes, 0);
  assert.equal(appState.users.length, 0);
});

test('opt-in production demo seeding adds only missing users, hashes passwords and is idempotent', async () => {
  const records = [];
  const appState = { users: [] };
  const userModel = memoryUserModel(records);
  const options = {
    enabled: true,
    appState,
    userModel,
    demoUsers: fixtures,
    hashPassword: (password, rounds) => bcrypt.hashSync(password, rounds)
  };

  const first = await seedMissingProductionDemoAccounts(options);
  assert.deepEqual(first, { added: 3, skipped: 0 });
  assert.equal(records.length, 3);
  assert.equal(appState.users.length, 3);
  for (const account of appState.users) {
    assert.equal(typeof account.passwordHash, 'string');
    assert.equal('password' in account, false);
    assert.equal(bcrypt.compareSync(fixtures.find((item) => item.email === account.email).password, account.passwordHash), true);
    assert.equal('aadhaarNumber' in account, false);
    assert.equal('permanentAddress' in account, false);
  }

  const second = await seedMissingProductionDemoAccounts(options);
  assert.deepEqual(second, { added: 0, skipped: 3 });
  assert.equal(records.length, 3);
});

test('a matching existing demo account retains its current fields and password hash', async () => {
  const existingHash = bcrypt.hashSync('ExistingPassword@123', 10);
  const existingStudent = {
    id: 'student-1',
    name: 'Existing Student',
    email: 'student@example.edu',
    role: 'student',
    department: 'Existing Department',
    passwordHash: existingHash
  };
  const records = [{ ...existingStudent }];
  const appState = { users: [{ ...existingStudent }] };
  const result = await seedMissingProductionDemoAccounts({
    enabled: true,
    appState,
    userModel: memoryUserModel(records),
    demoUsers: [fixtures[0]],
    hashPassword: (password, rounds) => bcrypt.hashSync(password, rounds)
  });

  assert.deepEqual(result, { added: 0, skipped: 1 });
  assert.equal(records.length, 1);
  assert.equal(records[0].name, 'Existing Student');
  assert.equal(records[0].department, 'Existing Department');
  assert.equal(records[0].passwordHash, existingHash);
});

test('seeding honors configured initial admin credentials instead of inserting the demo administrator', async () => {
  const appState = { users: [] };
  const records = [];
  await seedMissingProductionDemoAccounts({
    enabled: true,
    appState,
    userModel: memoryUserModel(records),
    demoUsers: [fixtures[2]],
    hashPassword: (password, rounds) => bcrypt.hashSync(password, rounds),
    initialAdminEmail: 'configured@example.edu'
  });
  assert.equal(records.length, 0);
});

test('demo administrator account is inserted when its email is missing, even if another admin exists', async () => {
  const appState = { users: [{ id: 'other-admin', email: 'other@example.edu', role: 'admin' }] };
  const records = [];
  await seedMissingProductionDemoAccounts({
    enabled: true,
    appState,
    userModel: memoryUserModel(records),
    demoUsers: [fixtures[2]],
    hashPassword: (password, rounds) => bcrypt.hashSync(password, rounds)
  });
  assert.equal(records.length, 1);
  assert.equal(records[0].email, 'admin@example.edu');
});
