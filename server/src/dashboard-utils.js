export function calculateCourseAttendanceRate(courseId, students, sessions, records) {
  const enrolledStudentIds = new Set(
    students
      .filter((student) => student.role === 'student' && (student.enrolledCourseIds || []).includes(courseId))
      .map((student) => student.id)
  );
  const courseSessions = sessions.filter((session) => session.courseId === courseId);
  const expectedRecords = enrolledStudentIds.size * courseSessions.length;

  if (!expectedRecords) return 0;

  const courseSessionIds = new Set(courseSessions.map((session) => session.id));
  const presentRecords = new Set(
    records
      .filter((record) =>
        record.status === 'present' &&
        courseSessionIds.has(record.sessionId) &&
        enrolledStudentIds.has(record.studentId)
      )
      .map((record) => JSON.stringify([record.sessionId, record.studentId]))
  );

  return Math.round((presentRecords.size / expectedRecords) * 100);
}

export function isFacultyAssignedToCourse(course, facultyId) {
  return course?.facultyId === facultyId;
}
