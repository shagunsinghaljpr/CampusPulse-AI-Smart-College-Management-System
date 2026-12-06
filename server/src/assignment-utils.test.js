import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAssignmentInput, parseAssignmentReview } from './assignment-utils.js';

test('assignment input normalizes text and validates required values', () => {
  const result = parseAssignmentInput({
    title: '  Project report  ',
    description: '  Summarize the topic. ',
    courseId: ' course-101 ',
    deadline: '2027-01-15T12:00:00.000Z',
    maxMarks: '40'
  });

  assert.deepEqual(result.value, {
    title: 'Project report',
    description: 'Summarize the topic.',
    courseId: 'course-101',
    deadline: '2027-01-15T12:00:00.000Z',
    maxMarks: 40
  });
  assert.equal(parseAssignmentInput({ title: ' ', courseId: 'course-101' }).error, 'Assignment title must be between 1 and 160 characters.');
  assert.equal(parseAssignmentInput({
    title: 'Assignment',
    courseId: 'course-101',
    deadline: 'not-a-date'
  }).error, 'Provide a valid assignment deadline.');
});

test('assignment review rejects marks outside the assignment range', () => {
  assert.deepEqual(parseAssignmentReview({ marks: '8.5', feedback: '  Good work. ' }, 10), {
    value: { marks: 8.5, feedback: 'Good work.' }
  });
  assert.equal(parseAssignmentReview({ marks: 11 }, 10).error, 'Marks must be between 0 and 10.');
  assert.equal(parseAssignmentReview({ marks: -1 }, 10).error, 'Marks must be between 0 and 10.');
  assert.equal(parseAssignmentReview({}, 10).error, 'Marks must be between 0 and 10.');
  assert.equal(parseAssignmentReview({ marks: '' }, 10).error, 'Marks must be between 0 and 10.');
});
