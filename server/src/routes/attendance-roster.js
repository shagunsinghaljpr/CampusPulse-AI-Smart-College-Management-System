import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { isFacultyAssignedToCourse } from '../dashboard-utils.js';

export function createAttendanceRosterRouter({ requireAuth, requireRole, requireApprovedFaculty, asyncHandler, appState, persistItem }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('faculty'), requireApprovedFaculty);

  router.post('/sessions/:sessionId/records', asyncHandler(async (req, res) => {
    const session = appState.attendanceSessions.find((item) => item.id === req.params.sessionId);
    if (!session) return res.status(404).json({ message: 'Attendance session not found.' });
    if (session.facultyId !== req.user.id) return res.status(403).json({ message: 'You can only mark attendance for your own session.' });
    const course = appState.courses.find((item) => item.id === session.courseId);
    if (!isFacultyAssignedToCourse(course, req.user.id)) return res.status(403).json({ message: 'You are no longer assigned to this course.' });

    const records = req.body?.records;
    if (!Array.isArray(records) || records.length < 1 || records.length > 300) {
      return res.status(400).json({ message: 'Provide 1 to 300 student attendance records.' });
    }
    const seen = new Set();
    const validated = [];
    for (const entry of records) {
      if (!entry || typeof entry.studentId !== 'string' || !entry.studentId || !['present', 'absent'].includes(entry.status)) {
        return res.status(400).json({ message: 'Each attendance record needs a student and a present or absent status.' });
      }
      if (seen.has(entry.studentId)) return res.status(400).json({ message: 'A student may appear only once in a bulk attendance request.' });
      seen.add(entry.studentId);
      const student = appState.users.find((item) => item.id === entry.studentId && item.role === 'student');
      if (!student || !(student.enrolledCourseIds || []).includes(session.courseId)) {
        return res.status(403).json({ message: 'Attendance may only be recorded for students enrolled in this course.' });
      }
      validated.push({ studentId: student.id, status: entry.status });
    }

    const changed = [];
    for (const entry of validated) {
      let record = appState.attendanceRecords.find((item) => item.sessionId === session.id && item.studentId === entry.studentId);
      if (record) {
        record.status = entry.status;
        record.markedAt = new Date().toISOString();
      } else {
        record = { id: uuidv4(), sessionId: session.id, studentId: entry.studentId, status: entry.status, markedAt: new Date().toISOString() };
        appState.attendanceRecords.push(record);
      }
      await persistItem('attendanceRecords', record);
      changed.push(record);
    }
    return res.json({ message: 'Attendance roster saved.', data: changed });
  }));

  return router;
}
