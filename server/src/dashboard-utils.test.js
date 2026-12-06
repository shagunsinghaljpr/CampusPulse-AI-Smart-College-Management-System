import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCourseAttendanceRate, isFacultyAssignedToCourse } from './dashboard-utils.js';

test('calculates course attendance over enrolled students and sessions', () => {
  const students = [
    { id: 'student-1', role: 'student', enrolledCourseIds: ['course-1'] },
    { id: 'student-2', role: 'student', enrolledCourseIds: ['course-1'] },
    { id: 'student-3', role: 'student', enrolledCourseIds: ['course-1'] },
    { id: 'faculty-1', role: 'faculty', enrolledCourseIds: ['course-1'] }
  ];
  const sessions = [
    { id: 'session-1', courseId: 'course-1' },
    { id: 'session-2', courseId: 'course-1' },
    { id: 'session-other', courseId: 'course-2' }
  ];
  const records = [
    { sessionId: 'session-1', studentId: 'student-1', status: 'present' },
    { sessionId: 'session-1', studentId: 'student-1', status: 'present' },
    { sessionId: 'session-2', studentId: 'student-2', status: 'present' },
    { sessionId: 'session-1', studentId: 'student-outside-roster', status: 'present' },
    { sessionId: 'session-1', studentId: 'student-2', status: 'absent' },
    { sessionId: 'session-other', studentId: 'student-3', status: 'present' }
  ];

  assert.equal(calculateCourseAttendanceRate('course-1', students, sessions, records), 33);
});

test('returns zero when a course has no expected attendance records', () => {
  assert.equal(calculateCourseAttendanceRate('course-1', [], [], []), 0);
});

test('requires a faculty member to be explicitly assigned to a course', () => {
  assert.equal(isFacultyAssignedToCourse({ facultyId: 'faculty-1' }, 'faculty-1'), true);
  assert.equal(isFacultyAssignedToCourse({ facultyId: null }, 'faculty-1'), false);
  assert.equal(isFacultyAssignedToCourse({}, 'faculty-1'), false);
});
