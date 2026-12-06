export function parseAssignmentInput(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const courseId = typeof body?.courseId === 'string' ? body.courseId.trim() : '';
  const deadline = typeof body?.deadline === 'string' ? new Date(body.deadline) : null;
  const maxMarks = body?.maxMarks === undefined ? 100 : Number(body.maxMarks);

  if (!title || title.length > 160) {
    return { error: 'Assignment title must be between 1 and 160 characters.' };
  }
  if (description.length > 5000) {
    return { error: 'Assignment description must be 5,000 characters or fewer.' };
  }
  if (!courseId) return { error: 'Select a course for this assignment.' };
  if (!deadline || !Number.isFinite(deadline.getTime())) {
    return { error: 'Provide a valid assignment deadline.' };
  }
  if (!Number.isInteger(maxMarks) || maxMarks < 1 || maxMarks > 1000) {
    return { error: 'Maximum marks must be a whole number from 1 to 1,000.' };
  }

  return {
    value: {
      title,
      description,
      courseId,
      deadline: deadline.toISOString(),
      maxMarks
    }
  };
}

export function parseAssignmentReview(body, maxMarks) {
  const rawMarks = body?.marks;
  const hasMarks = typeof rawMarks === 'number' ||
    (typeof rawMarks === 'string' && rawMarks.trim() !== '');
  const marks = hasMarks ? Number(rawMarks) : Number.NaN;
  const feedback = typeof body?.feedback === 'string' ? body.feedback.trim() : '';

  if (!Number.isFinite(marks) || marks < 0 || marks > maxMarks) {
    return { error: `Marks must be between 0 and ${maxMarks}.` };
  }
  if (feedback.length > 2000) {
    return { error: 'Feedback must be 2,000 characters or fewer.' };
  }

  return { value: { marks, feedback } };
}
