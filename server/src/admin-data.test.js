import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAdminMetrics, createCsvReport, createPdfReport, getAdminReport } from './admin-data.js';

test('dashboard aggregates report an empty Mongo database without NaN values', async () => {
  const emptyModel = { countDocuments: async () => 0, aggregate: async () => [], find: () => ({ lean: async () => [] }) };
  const models = Object.fromEntries(['users', 'departments', 'courses', 'attendanceRecords', 'academicRecords', 'courseProposals', 'timetableRequests', 'complaints', 'events'].map((key) => [key, emptyModel]));
  const result = await buildAdminMetrics({ models, appState: {}, isMongoConnected: () => true, now: new Date('2026-12-08T00:00:00.000Z') });
  assert.equal(result.source, 'mongodb');
  assert.deepEqual(result.totals, { students: 0, faculty: 0, departments: 0, courses: 0, enrollments: 0 });
  assert.equal(result.attendance.rate, 0);
  assert.equal(result.academicPerformance.averagePercentage, 0);
  assert.equal(result.serviceDesk.total, 0);
});

test('dashboard Mongo result combines actual collection counts and aggregate metrics', async () => {
  const countModel = (count) => ({ countDocuments: async () => count });
  const models = {
    users: { ...countModel(0), countDocuments: async (filter) => filter.role === 'student' ? 7 : filter.role === 'faculty' ? 3 : 2,
      aggregate: async (pipeline) => {
        const key = pipeline.filter((stage) => stage.$group).at(-1)?.$group?._id;
        if (key === null) return [{ total: 11 }];
        if (key === '$department' && pipeline[0].$match.role === 'student') return [{ _id: 'Computing', students: 4 }];
        if (key === '$department') return [{ _id: 'Computing', faculty: 2 }];
        return [{ _id: 'dept-1', departmentId: 'dept-1', name: 'Computing', code: 'CS', students: 4, enrollments: 11 }];
      } },
    departments: { ...countModel(2), find: () => ({ lean: async () => [{ id: 'dept-1', name: 'Computing', code: 'CS' }, { id: 'dept-2', name: 'Empty', code: 'EM' }] }) },
    courses: { ...countModel(5), aggregate: async () => [{ _id: 'dept-1', courses: 3, faculty: 2 }] }, attendanceRecords: { aggregate: async () => [{ _id: 'present', count: 8 }, { _id: 'absent', count: 2 }] },
    academicRecords: { aggregate: async () => [{ records: 9, students: 6, averagePercentage: 74.5 }] },
    courseProposals: { countDocuments: async () => 2 }, timetableRequests: { countDocuments: async () => 4 },
    complaints: { aggregate: async () => [{ _id: 'Submitted', count: 3 }], countDocuments: async () => 1 },
    events: { countDocuments: async () => 2, aggregate: async () => [{ total: 15 }] }
  };
  const result = await buildAdminMetrics({ models, appState: {}, isMongoConnected: () => true });
  assert.equal(result.totals.students, 7);
  assert.equal(result.totals.enrollments, 11);
  assert.equal(result.departmentEnrollments.length, 2);
  assert.equal(result.departmentEnrollments[1].students, 0);
  assert.equal(result.departmentEnrollments[0].courses, 3);
  assert.equal(result.departmentEnrollments[0].faculty, 2);
  assert.equal(result.attendance.rate, 80);
  assert.equal(result.academicPerformance.averagePercentage, 74.5);
  assert.equal(result.pending.timetableRequests, 4);
  assert.equal(result.campusActivity.registrations, 15);
});

test('CSV report escapes cells and neutralizes spreadsheet formulas', () => {
  const csv = createCsvReport('Test', ['label', 'value'], [{ label: 'A, "B"', value: '=1+1' }], new Date('2026-12-08T00:00:00.000Z'));
  assert.match(csv, /"A, ""B""","'=1\+1"/);
  assert.match(csv, /Generated: 2026-12-08/);
});

test('PDF report is a valid multi-page PDF with title and headings', () => {
  const pdf = createPdfReport('Student Directory', ['name', 'department'], Array.from({ length: 80 }, (_, index) => ({ name: `Student ${index}`, department: 'Computing' })), new Date('2026-12-08T00:00:00.000Z'));
  const text = pdf.toString('ascii');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.match(text, /Student Directory/);
  assert.match(text, /\/Type \/Pages[^>]+\/Count 2/);
  assert.ok(text.endsWith('%%EOF'));
});

test('campus activity report includes persisted event fields and handles an empty event collection', async () => {
  const report = await getAdminReport('campusActivity', { models: {}, appState: { events: [] }, isMongoConnected: () => false, now: new Date('2026-12-08T00:00:00.000Z') });
  assert.equal(report.title, 'Campus Activity Report');
  assert.deepEqual(report.columns, ['eventId', 'title', 'date', 'location', 'category', 'seats', 'registered']);
  assert.deepEqual(report.rows, []);
  const csv = createCsvReport(report.title, report.columns, report.rows, report.generatedAt);
  assert.match(csv, /Campus Activity Report/);
  assert.match(csv, /"eventId","title","date","location","category","seats","registered"/);
  assert.equal(csv.trim().split('\r\n').length, 3);
  const pdf = createPdfReport(report.title, report.columns, report.rows, report.generatedAt).toString('ascii');
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.match(pdf, /Campus Activity Report/);
  assert.match(pdf, /eventId \| title \| date/);
});
