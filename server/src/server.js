import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';

import { connectDB } from './config/db.js';
import { modelsByCollection } from './models/index.js';
import {
  announcements,
  assignments,
  attendanceRecords,
  attendanceSessions,
  complaints,
  courses,
  departments,
  events,
  faqKnowledge,
  libraryItems,
  lostFound,
  notifications,
  admissions,
  placements,
  resources,
  timetable,
  users as seedUsers
} from './data/demoData.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 5001;
const isProduction = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'campuspulse-demo-secret');
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:4173';
const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const isMongoConnected = { value: false };

if (isProduction && JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters when NODE_ENV=production.');
}
if (isProduction && !process.env.MONGO_URI) {
  throw new Error('MONGO_URI must be configured when NODE_ENV=production.');
}

const appState = {
  users: isProduction ? [] : seedUsers.map((user) => ({
    ...user,
    passwordHash: bcrypt.hashSync(user.password, 10),
    password: undefined
  })),
  announcements: isProduction ? [] : [...announcements],
  assignments: isProduction ? [] : [...assignments],
  attendanceRecords: isProduction ? [] : [...attendanceRecords],
  attendanceSessions: isProduction ? [] : [...attendanceSessions],
  complaints: isProduction ? [] : [...complaints],
  courses: isProduction ? [] : [...courses],
  departments: isProduction
    ? departments.map(({ id, name, code }) => ({ id, name, code }))
    : [...departments],
  events: isProduction ? [] : [...events],
  notifications: isProduction ? [] : [...notifications],
  libraryItems: isProduction ? [] : [...libraryItems],
  admissions: isProduction ? [] : [...admissions],
  placements: isProduction ? [] : [...placements],
  lostFound: isProduction ? [] : [...lostFound],
  resources: isProduction ? [] : [...resources],
  timetable: isProduction ? [] : [...timetable]
};

function createToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, password, ...safe } = user;
  return safe;
}

function findUserByEmail(email) {
  return appState.users.find((user) => user.email.toLowerCase() === String(email).toLowerCase());
}

function findUserById(id) {
  return appState.users.find((user) => user.id === id);
}

function generateComplaintReference() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `CMP-${datePart}-${Math.floor(100 + Math.random() * 900)}`;
}

function generateAttendanceCode() {
  return `CPS-${Math.floor(1000 + Math.random() * 9000)}`;
}

function normalizeRole(role) {
  return String(role || '').toLowerCase();
}

async function persistItem(collection, item) {
  if (!isMongoConnected.value) return;
  await modelsByCollection[collection].replaceOne({ id: item.id }, item, { upsert: true });
}

async function loadOrSeedMongoData() {
  for (const [collection, model] of Object.entries(modelsByCollection)) {
    await model.createCollection();
    const stored = await model.find().lean();
    if (stored.length) {
      appState[collection] = stored.map(({ _id, ...record }) => record);
      continue;
    }

    const records = appState[collection];
    if (records.length) await model.insertMany(records);
  }
}

async function ensureInitialAdmin() {
  if (!isProduction) return;

  const demoUserIds = new Set(seedUsers.map((user) => user.id));
  const demoUserEmails = new Set(seedUsers.map((user) => user.email.toLowerCase()));
  if (appState.users.some((user) =>
    demoUserIds.has(user.id) || demoUserEmails.has(user.email.toLowerCase())
  )) {
    throw new Error('Production database contains built-in demo accounts. Use a fresh database or remove those accounts before deployment.');
  }
  if (appState.users.some((user) => user.role === 'admin')) return;

  const email = String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD || '';
  const name = String(process.env.INITIAL_ADMIN_NAME || 'Campus Administrator').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
    throw new Error(
      'No administrator exists. Set a valid INITIAL_ADMIN_EMAIL and an INITIAL_ADMIN_PASSWORD of 12 to 128 characters.'
    );
  }

  const admin = {
    id: uuidv4(),
    name: name || 'Campus Administrator',
    email,
    role: 'admin',
    department: 'Administration',
    studentId: null,
    enrolledCourseIds: [],
    createdAt: new Date().toISOString(),
    passwordHash: bcrypt.hashSync(password, 10)
  };

  appState.users.push(admin);
  await persistItem('users', admin);
  console.log(`Created initial administrator account for ${email}.`);
}

function getCourse(courseId) {
  return appState.courses.find((course) => course.id === courseId);
}

function getStudentAttendance(studentId) {
  const student = findUserById(studentId);
  if (student?.attendanceSummary) return student.attendanceSummary;
  const courseIds = student?.enrolledCourseIds || [];
  const sessions = appState.attendanceSessions.filter((session) => courseIds.includes(session.courseId));
  const attendedIds = new Set(
    appState.attendanceRecords
      .filter((record) => record.studentId === studentId && record.status === 'present')
      .map((record) => record.sessionId)
  );
  const present = sessions.filter((session) => attendedIds.has(session.id)).length;

  return {
    percentage: sessions.length ? Math.round((present / sessions.length) * 100) : 0,
    present,
    total: sessions.length
  };
}

function noticesForRole(role) {
  return appState.announcements.filter((notice) => {
    return notice.audience === 'all' || notice.audience === role || role === 'admin';
  });
}

function buildStudentDashboard(student) {
  const enrolledCourseIds = student.enrolledCourseIds || [];
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const todaysClasses = appState.timetable.filter((entry) => entry.day === today);
  const upcomingAssignments = appState.assignments.filter((assignment) => 
    enrolledCourseIds.includes(assignment.courseId)
  );
  const attendance = getStudentAttendance(student.id);

  return {
    student,
    summary: {
      attendance: attendance.percentage,
      assignmentsDue: upcomingAssignments.length,
      events: appState.events.length,
      complaints: appState.complaints.filter((item) => item.studentId === student.id).length
    },
    timetable: todaysClasses.map((entry) => ({
      ...entry,
      course: getCourse(entry.courseId)
    })),
    assignments: upcomingAssignments.map((assignment) => ({
      ...assignment,
      course: getCourse(assignment.courseId)
    })),
    announcements: noticesForRole('students').slice(0, 4),
    events: appState.events.slice(0, 3),
    complaints: appState.complaints.filter((item) => item.studentId === student.id),
    lostFound: appState.lostFound.slice(0, 3),
    attendance
  };
}

function buildFacultyDashboard(faculty) {
  const assignedCourses = appState.courses.filter((course) => course.facultyId === faculty.id).map((course) => ({
    ...course,
    students: appState.users.filter((student) => student.role === 'student' && (student.enrolledCourseIds || []).includes(course.id)).length,
    attendance: Math.round(
      (appState.attendanceRecords.filter((record) =>
        record.status === 'present' && appState.attendanceSessions.some((session) =>
          session.id === record.sessionId && session.courseId === course.id
        )
      ).length /
        Math.max(1, appState.attendanceSessions.filter((session) => session.courseId === course.id).length)) * 100
    ),
    assignments: appState.assignments.filter((item) => item.courseId === course.id).length
  }));

  return {
    faculty,
    summary: {
      courses: assignedCourses.length,
      students: new Set(assignedCourses.flatMap((course) =>
        appState.users.filter((student) => student.role === 'student' && (student.enrolledCourseIds || []).includes(course.id)).map((student) => student.id)
      )).size,
      pendingReviews: appState.assignments.filter((item) => item.facultyId === faculty.id).length,
      attendanceRate: assignedCourses.length
        ? Math.round(assignedCourses.reduce((sum, course) => sum + course.attendance, 0) / assignedCourses.length)
        : 0
    },
    courses: assignedCourses,
    assignments: appState.assignments.filter((entry) => entry.facultyId === faculty.id),
    announcements: noticesForRole('faculty').slice(0, 3),
    timetable: appState.timetable.slice(0, 4)
  };
}

function buildAdminDashboard() {
  return {
    summary: {
      students: appState.users.filter((user) => user.role === 'student').length,
      faculty: appState.users.filter((user) => user.role === 'faculty').length,
      courses: appState.courses.length,
      departments: appState.departments.length,
      complaints: appState.complaints.length,
      events: appState.events.length
    },
    recentComplaints: appState.complaints.slice(0, 4),
    announcements: appState.announcements,
    events: appState.events,
    departments: appState.departments,
    chartData: [
      { name: 'Students', value: appState.users.filter((user) => user.role === 'student').length },
      { name: 'Faculty', value: appState.users.filter((user) => user.role === 'faculty').length },
      { name: 'Courses', value: appState.courses.length },
      { name: 'Complaints', value: appState.complaints.length }
    ]
  };
}

async function sendEmail({ to, subject, text }) {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS } = process.env;

  if (!EMAIL_HOST || !EMAIL_USER || !EMAIL_PASS) {
    console.log(`Email queued for ${to} (${subject})`);
    return { queued: true };
  }

  const transporter = nodemailer.createTransport({
    host: EMAIL_HOST,
    port: Number(EMAIL_PORT || 587),
    secure: false,
    auth: { user: EMAIL_USER, pass: EMAIL_PASS }
  });

  await transporter.sendMail({
    from: EMAIL_USER,
    to,
    subject,
    text
  });

  return { queued: false };
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (typeof payload.id !== 'string') {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }
    const user = findUserById(payload.id);
    if (!user) {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }
    req.user = { id: user.id, email: user.email, role: user.role };
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to access this resource.' });
    }
    return next();
  };
}

function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

app.use(cors({
  origin: (origin, callback) => {
    const isLocalDevelopmentOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
    if (!origin || origin === CLIENT_URL || (!isProduction && isLocalDevelopmentOrigin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by the CampusPulse API.'));
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
    return res.status(400).json({ message: 'Request body must be a JSON object.' });
  }
  if (req.body === undefined) req.body = {};
  return next();
});

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    mode: isMongoConnected.value ? 'mongodb' : 'demo',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString()
  });
});

app.post('/api/auth/register', asyncHandler(async (req, res) => {
  const { name, email, password, role, department, studentId, phone } = req.body;

  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
      typeof email !== 'string' || !email.trim() || email.trim().length > 254 ||
      typeof password !== 'string' || password.length < 8 || password.length > 128) {
    return res.status(400).json({ message: 'Provide a name (up to 100 characters), valid email, and password (8 to 128 characters).' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }
  const safeRole = normalizeRole(role || 'student');
  if (safeRole === 'admin') {
    return res.status(403).json({ message: 'Administrator role cannot be self-assigned.' });
  }
  if (!['student', 'faculty'].includes(safeRole)) {
    return res.status(400).json({ message: 'Role must be student or faculty.' });
  }
  if (department !== undefined && (typeof department !== 'string' || department.trim().length > 80)) {
    return res.status(400).json({ message: 'Department must be a string of up to 80 characters.' });
  }
  if (studentId !== undefined && (typeof studentId !== 'string' || studentId.trim().length > 50)) {
    return res.status(400).json({ message: 'Student ID must be a string of up to 50 characters.' });
  }
  if (phone !== undefined && (typeof phone !== 'string' || phone.trim().length > 30)) {
    return res.status(400).json({ message: 'Phone must be a string of up to 30 characters.' });
  }
  if (findUserByEmail(normalizedEmail)) {
    return res.status(409).json({ message: 'User already exists with this email.' });
  }

  const newUser = {
    id: uuidv4(),
    name: name.trim(),
    email: normalizedEmail,
    role: safeRole,
    department: department?.trim() || 'Computer Science',
    studentId: safeRole === 'student' ? studentId?.trim() || `ST-${Math.floor(1000 + Math.random() * 9000)}` : null,
    enrolledCourseIds: [],
    phone: phone?.trim() || '+91 90000 00000',
    createdAt: new Date().toISOString(),
    passwordHash: bcrypt.hashSync(password, 10)
  };

  appState.users.push(newUser);
  await persistItem('users', newUser);
  const token = createToken(newUser);

  return res.status(201).json({
    message: 'Registration successful.',
    token,
    user: sanitizeUser(newUser)
  });
}));

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = findUserByEmail(email.trim());
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const valid = bcrypt.compareSync(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const token = createToken(user);
  return res.json({ token, user: sanitizeUser(user) });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: 'No matching user found.' });
  }

  return res.json({ user: sanitizeUser(user) });
});

app.get('/api/profile', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User profile not found.' });
  return res.json({ user: sanitizeUser(user) });
});

app.get('/api/dashboard/student', requireAuth, requireRole('student'), (req, res) => {
  const student = findUserById(req.user.id);
  return res.json({ data: buildStudentDashboard(student) });
});

app.get('/api/dashboard/faculty', requireAuth, requireRole('faculty'), (req, res) => {
  const faculty = findUserById(req.user.id);
  return res.json({ data: buildFacultyDashboard(faculty) });
});

app.get('/api/dashboard/admin', requireAuth, requireRole('admin'), (req, res) => {
  return res.json({ data: buildAdminDashboard() });
});

app.get('/api/announcements', (req, res) => {
  const bearer = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
  let role = null;
  if (bearer) {
    try {
      const payload = jwt.verify(bearer, JWT_SECRET);
      const user = typeof payload.id === 'string' ? findUserById(payload.id) : null;
      if (!user) return res.status(401).json({ message: 'Invalid or expired token.' });
      role = user.role;
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }
  }
  const audienceRole = role === 'student' ? 'students' : role;
  return res.json({ data: noticesForRole(audienceRole).filter((notice) => audienceRole || notice.audience === 'all') });
});

app.post('/api/announcements', requireAuth, requireRole('admin', 'faculty'), asyncHandler(async (req, res) => {
  const { title, content, audience = 'all' } = req.body;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120 ||
      typeof content !== 'string' || !content.trim() || content.trim().length > 2000) {
    return res.status(400).json({ message: 'Announcement title and content are required.' });
  }
  if (!['all', 'students', 'faculty'].includes(audience)) {
    return res.status(400).json({ message: 'Audience must be all, students, or faculty.' });
  }

  const announcement = {
    id: uuidv4(),
    title: title.trim(),
    content: content.trim(),
    audience,
    authorId: req.user.id,
    createdAt: new Date().toISOString()
  };
  appState.announcements.unshift(announcement);
  await persistItem('announcements', announcement);
  return res.status(201).json({ message: 'Notice published.', announcement });
}));

app.get('/api/courses', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  let visibleCourses = appState.courses;
  if (user.role === 'student') {
    const enrolledCourseIds = user.enrolledCourseIds || [];
    visibleCourses = appState.courses.filter((course) => enrolledCourseIds.includes(course.id));
  } else if (user.role === 'faculty') {
    visibleCourses = appState.courses.filter((course) => course.facultyId === user.id);
  }
  return res.json({ data: visibleCourses });
});

app.post('/api/courses', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { name, code, departmentId, credits = 3, facultyId } = req.body;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
      typeof code !== 'string' || !code.trim() || code.trim().length > 20 ||
      typeof departmentId !== 'string' || !departmentId) {
    return res.status(400).json({ message: 'Course name, course code, and department are required.' });
  }
  if (appState.courses.some((course) => course.code.toLowerCase() === code.trim().toLowerCase())) {
    return res.status(409).json({ message: 'A course with this code already exists.' });
  }
  if (!appState.departments.some((department) => department.id === departmentId)) {
    return res.status(400).json({ message: 'Select a valid department.' });
  }
  if (!Number.isInteger(Number(credits)) || Number(credits) < 1 || Number(credits) > 10) {
    return res.status(400).json({ message: 'Credits must be a whole number from 1 to 10.' });
  }
  if (facultyId !== undefined && facultyId !== '' &&
      (typeof facultyId !== 'string' || findUserById(facultyId)?.role !== 'faculty')) {
    return res.status(400).json({ message: 'Select a valid faculty member.' });
  }

  const course = { id: uuidv4(), name: name.trim(), code: code.trim().toUpperCase(), departmentId, credits: Number(credits), facultyId: facultyId || null };
  appState.courses.push(course);
  await persistItem('courses', course);
  return res.status(201).json({ message: 'Course created.', course });
}));

app.get('/api/admin/students', requireAuth, requireRole('admin'), (req, res) => {
  const students = appState.users
    .filter((user) => user.role === 'student')
    .map((user) => ({ ...sanitizeUser(user), attendance: getStudentAttendance(user.id) }));
  return res.json({ data: students });
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  return res.json({ data: appState.users.map(sanitizeUser) });
});

app.get('/api/departments', requireAuth, requireRole('admin'), (req, res) => {
  return res.json({ data: appState.departments });
});

app.patch('/api/admin/users/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const user = findUserById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });

  const { department, role, enrolledCourseIds } = req.body;
  if (role !== undefined && !['student', 'faculty', 'admin'].includes(role)) {
    return res.status(400).json({ message: 'Role must be student, faculty, or admin.' });
  }
  if (department !== undefined && (typeof department !== 'string' || !department.trim() || department.trim().length > 80)) {
    return res.status(400).json({ message: 'Department must be a non-empty string of up to 80 characters.' });
  }
  if (enrolledCourseIds !== undefined) {
    if ((role || user.role) !== 'student') {
      return res.status(400).json({ message: 'Only students can be assigned enrolled courses.' });
    }
    if (!Array.isArray(enrolledCourseIds) ||
        enrolledCourseIds.some((id) => typeof id !== 'string' || !appState.courses.some((course) => course.id === id))) {
      return res.status(400).json({ message: 'Enrollment must contain valid course IDs.' });
    }
  }
  if (department !== undefined) user.department = department.trim();
  if (role) user.role = role;
  if (enrolledCourseIds !== undefined) user.enrolledCourseIds = [...new Set(enrolledCourseIds)];
  await persistItem('users', user);
  return res.json({ message: 'User record updated.', user: sanitizeUser(user) });
}));

function slotMinutes(slot) {
  const match = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec(String(slot || ''));
  if (!match) return null;
  const [, startHour, startMinute, endHour, endMinute] = match;
  if ([startHour, endHour].some((hour) => Number(hour) > 23)) return null;
  const start = Number(startHour) * 60 + Number(startMinute);
  const end = Number(endHour) * 60 + Number(endMinute);
  return end > start ? [start, end] : null;
}

function findTimetableConflict(candidate, ignoredId) {
  const candidateMinutes = slotMinutes(candidate.slot);
  if (!candidateMinutes) return 'Use a valid time range such as 09:00-10:30.';
  const [start, end] = candidateMinutes;
  const conflict = appState.timetable.find((entry) => {
    if (entry.id === ignoredId || entry.day !== candidate.day) return false;
    const existing = slotMinutes(entry.slot);
    if (!existing || start >= existing[1] || existing[0] >= end) return false;
    return entry.room === candidate.room || entry.facultyId === candidate.facultyId;
  });
  return conflict ? `This time overlaps with an existing class in ${conflict.room} (${conflict.slot}).` : null;
}

app.get('/api/timetable', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  let entries = appState.timetable;
  if (user.role === 'student') {
    const enrolledCourseIds = user.enrolledCourseIds || [];
    entries = entries.filter((entry) => enrolledCourseIds.includes(entry.courseId));
  } else if (user.role === 'faculty') {
    entries = entries.filter((entry) => entry.facultyId === user.id);
  }
  return res.json({
    data: entries.map((entry) => ({
      ...entry,
      course: getCourse(entry.courseId),
      faculty: sanitizeUser(findUserById(entry.facultyId))
    }))
  });
});

app.post('/api/timetable', requireAuth, requireRole('admin', 'faculty'), asyncHandler(async (req, res) => {
  const { day, slot, courseId, room, facultyId, departmentId } = req.body;
  if (!WEEK_DAYS.includes(day) || typeof slot !== 'string' ||
      typeof courseId !== 'string' || !courseId ||
      typeof room !== 'string' || !room.trim() || room.trim().length > 80) {
    return res.status(400).json({ message: 'Day, time slot, course, and room are required.' });
  }
  if (!getCourse(courseId)) return res.status(404).json({ message: 'Course not found.' });

  const assignedFacultyId = req.user.role === 'faculty' ? req.user.id : facultyId;
  if (req.user.role === 'faculty' && getCourse(courseId).facultyId !== req.user.id) {
    return res.status(403).json({ message: 'You are not assigned to this course.' });
  }
  if (!assignedFacultyId || findUserById(assignedFacultyId)?.role !== 'faculty') {
    return res.status(400).json({ message: 'Select a valid faculty member.' });
  }
  if (departmentId !== undefined && departmentId !== null && typeof departmentId !== 'string') {
    return res.status(400).json({ message: 'Select a valid department.' });
  }
  const entry = { id: uuidv4(), day, slot: slot.trim(), courseId, room: room.trim(), facultyId: assignedFacultyId, departmentId: departmentId || getCourse(courseId).departmentId };
  const conflict = findTimetableConflict(entry);
  if (conflict) return res.status(409).json({ message: conflict });

  appState.timetable.push(entry);
  await persistItem('timetable', entry);
  return res.status(201).json({ message: 'Class added to the timetable.', entry });
}));

app.get('/api/attendance/mine', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  if (user.role !== 'student') return res.status(403).json({ message: 'Student access is required.' });
  const courseIds = user.enrolledCourseIds || [];
  const sessions = appState.attendanceSessions
    .filter((session) => courseIds.includes(session.courseId))
    .map((session) => {
      const record = appState.attendanceRecords.find((item) => item.sessionId === session.id && item.studentId === user.id);
      return {
        sessionId: session.id,
        course: getCourse(session.courseId),
        room: session.room,
        date: session.createdAt,
        status: record?.status || 'absent',
        markedAt: record?.markedAt || null
      };
    });
  return res.json({ data: { summary: getStudentAttendance(user.id), sessions } });
});

app.get('/api/events', (req, res) => {
  res.json({ data: appState.events });
});

app.get('/api/resources', requireAuth, (req, res) => {
  res.json({ data: appState.resources });
});

app.get('/api/notifications', requireAuth, (req, res) => {
  res.json({ data: appState.notifications });
});

app.get('/api/library', requireAuth, (req, res) => {
  res.json({ data: appState.libraryItems });
});

app.get('/api/admissions', requireAuth, (req, res) => {
  res.json({ data: appState.admissions });
});

app.get('/api/placements', requireAuth, (req, res) => {
  res.json({ data: appState.placements });
});

app.post('/api/events/:id/register', requireAuth, asyncHandler(async (req, res) => {
  const event = appState.events.find((item) => item.id === req.params.id);
  if (!event) {
    return res.status(404).json({ message: 'Event not found.' });
  }

  if (event.registered >= event.seats) {
    return res.status(400).json({ message: 'This event is already full.' });
  }

  event.registeredUserIds = event.registeredUserIds || [];
  if (event.registeredUserIds.includes(req.user.id)) {
    return res.status(409).json({ message: 'You are already registered for this event.' });
  }
  event.registeredUserIds.push(req.user.id);
  event.registered += 1;
  await persistItem('events', event);
  return res.json({ message: 'Registration successful.', event });
}));

app.get('/api/assignments', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  const filtered =
    user.role === 'student'
      ? appState.assignments.filter((assignment) => (user.enrolledCourseIds || []).includes(assignment.courseId))
      : appState.assignments.filter((assignment) => assignment.facultyId === user.id);

  res.json({ data: filtered });
});

app.post('/api/assignments/:id/submit', requireAuth, requireRole('student'), (req, res) => {
  const assignment = appState.assignments.find((item) => item.id === req.params.id);
  if (!assignment) {
    return res.status(404).json({ message: 'Assignment not found.' });
  }

  res.json({
    message: 'Assignment submitted successfully.',
    data: {
      assignmentId: assignment.id,
      studentId: req.user.id,
      status: 'Submitted',
      submittedAt: new Date().toISOString()
    }
  });
});

app.get('/api/complaints', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  if (user.role === 'admin' || user.role === 'faculty') {
    return res.json({ data: appState.complaints });
  }
  return res.json({ data: appState.complaints.filter((item) => item.studentId === user.id) });
});

app.post('/api/complaints', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const { title, category, description, location } = req.body;

  if (!title || !category || !description || !location) {
    return res.status(400).json({ message: 'Title, category, description, and location are required.' });
  }

  const complaint = {
    id: uuidv4(),
    reference: generateComplaintReference(),
    studentId: req.user.id,
    title,
    category,
    description,
    location,
    status: 'Submitted',
    createdAt: new Date().toISOString(),
    history: [{ status: 'Submitted', changedAt: new Date().toISOString(), note: 'Complaint received.' }]
  };

  appState.complaints.unshift(complaint);
  await persistItem('complaints', complaint);

  await sendEmail({
    to: findUserById(req.user.id)?.email,
    subject: `Complaint ${complaint.reference} submitted`,
    text: `Your complaint has been submitted successfully. Reference: ${complaint.reference}`
  });

  return res.status(201).json({ message: 'Complaint submitted successfully.', complaint });
}));

app.patch('/api/complaints/:id/status', requireAuth, requireRole('admin', 'faculty'), asyncHandler(async (req, res) => {
  const complaint = appState.complaints.find((item) => item.id === req.params.id);
  if (!complaint) {
    return res.status(404).json({ message: 'Complaint not found.' });
  }

  const { status, note } = req.body;
  const validStatuses = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid complaint status.' });
  }

  complaint.status = status;
  complaint.history = [
    ...(complaint.history || []),
    { status, changedAt: new Date().toISOString(), note: note || 'Status updated by staff.' }
  ];
  await persistItem('complaints', complaint);

  const student = findUserById(complaint.studentId);
  await sendEmail({
    to: student?.email,
    subject: `Complaint ${complaint.reference} status updated to ${status}`,
    text: `Your complaint status is now: ${status}. ${note ? `Note: ${note}` : ''}`
  });

  return res.json({ message: 'Complaint status updated.', complaint });
}));

app.get('/api/lost-found', (req, res) => {
  res.json({ data: appState.lostFound });
});

app.post('/api/lost-found', requireAuth, asyncHandler(async (req, res) => {
  const { type, title, description, category, location, image } = req.body;
  if (!title || !description || !category || !location) {
    return res.status(400).json({ message: 'Title, description, category, and location are required.' });
  }

  const item = {
    id: uuidv4(),
    type: type || 'lost',
    title,
    description,
    category,
    location,
    status: 'Open',
    createdAt: new Date().toISOString(),
    image: image || 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=800&q=80'
  };

  appState.lostFound.unshift(item);
  await persistItem('lostFound', item);
  return res.status(201).json({ message: 'Lost and found item recorded.', item });
}));

app.post('/api/attendance/sessions', requireAuth, requireRole('faculty'), asyncHandler(async (req, res) => {
  const { courseId, room } = req.body;
  if (!courseId || !room) {
    return res.status(400).json({ message: 'Course and room are required.' });
  }
  const authorizedCourse = appState.courses.some((course) => course.id === courseId && (!course.facultyId || course.facultyId === req.user.id));
  if (!authorizedCourse) return res.status(403).json({ message: 'You are not assigned to this course.' });

  const code = generateAttendanceCode();
  const session = {
    id: uuidv4(),
    facultyId: req.user.id,
    courseId,
    room,
    code,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString()
  };

  const qrImage = await QRCode.toDataURL(code);
  appState.attendanceSessions.unshift(session);
  await persistItem('attendanceSessions', session);

  return res.status(201).json({ message: 'Attendance session created.', data: { ...session, qrCode: qrImage } });
}));

app.post('/api/attendance/verify', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const { code } = req.body;
  const session = appState.attendanceSessions.find(
    (item) => item.code === code && new Date(item.expiresAt).getTime() > Date.now()
  );

  if (!session) {
    return res.status(400).json({ message: 'Attendance code is invalid or expired.' });
  }
  const student = findUserById(req.user.id);
  if (!(student.enrolledCourseIds || []).includes(session.courseId)) {
    return res.status(403).json({ message: 'You are not enrolled in this course.' });
  }

  const alreadyMarked = appState.attendanceRecords.some(
    (record) => record.studentId === req.user.id && record.sessionId === session.id
  );

  if (alreadyMarked) {
    return res.status(409).json({ message: 'Attendance has already been marked for this session.' });
  }

  const record = {
    id: uuidv4(),
    studentId: req.user.id,
    sessionId: session.id,
    status: 'present',
    markedAt: new Date().toISOString()
  };

  appState.attendanceRecords.push(record);
  await persistItem('attendanceRecords', record);
  return res.json({ message: 'Attendance confirmed.', record });
}));

function getLocalCampusAnswer(query, user) {
  const normalized = query.toLowerCase();
  if (/attendance|present|absent/.test(normalized)) {
    if (user.role !== 'student') return 'Personal attendance records are available to enrolled students in the Attendance module.';
    const attendance = getStudentAttendance(user.id);
    return `Your recorded attendance is ${attendance.percentage}% (${attendance.present} present out of ${attendance.total} recorded class sessions).`;
  }
  if (/timetable|class|lecture|subject|schedule/.test(normalized)) {
    const ids = user.role === 'student' ? user.enrolledCourseIds || [] : null;
    const classes = appState.timetable
      .filter((entry) => !ids || ids.includes(entry.courseId))
      .map((entry) => `${entry.day}, ${entry.slot}: ${getCourse(entry.courseId)?.name || 'Class'} in ${entry.room}`);
    return classes.length ? `Your current class timetable is: ${classes.join('; ')}.` : 'There are no classes in your timetable yet.';
  }
  if (/notice|announcement|college news/.test(normalized)) {
    return appState.announcements.length
      ? `Latest college notices: ${appState.announcements.slice(0, 4).map((notice) => `${notice.title} — ${notice.content}`).join(' | ')}`
      : 'There are no college notices at the moment.';
  }
  if (/assignment|deadline|due date/.test(normalized)) {
    const courseIds = user.role === 'student' ? user.enrolledCourseIds || [] : null;
    const assignmentsList = appState.assignments.filter((item) => !courseIds || courseIds.includes(item.courseId));
    return assignmentsList.length
      ? `Your current assignments: ${assignmentsList.map((item) => `${item.title} (${getCourse(item.courseId)?.code || 'Course'}) due ${new Date(item.deadline).toLocaleString()}`).join('; ')}.`
      : 'There are no assignments available for your courses.';
  }
  if (/event|fest|workshop/.test(normalized)) {
    return appState.events.length
      ? `Upcoming campus events: ${appState.events.map((event) => `${event.title} at ${new Date(event.date).toLocaleString()} in ${event.venue}`).join('; ')}.`
      : 'There are no upcoming campus events currently listed.';
  }
  const faq = faqKnowledge.find((entry) => entry.keywords.some((keyword) => normalized.includes(keyword.toLowerCase())));
  return faq?.answer || 'I can answer questions using current campus notices, class timetables, attendance, assignments, and events. Please include the subject, date, or module you are asking about.';
}

app.post('/api/chat', requireAuth, asyncHandler(async (req, res) => {
  const query = String(req.body?.query || '').trim();

  if (!query) {
    return res.status(400).json({ message: 'Please ask a question about campus life or academics.' });
  }

  if (query.length > 2000) return res.status(400).json({ message: 'Please keep questions under 2,000 characters.' });
  const history = Array.isArray(req.body.history)
    ? req.body.history.slice(-8).filter((message) =>
        ['user', 'model'].includes(message.role) && typeof message.text === 'string'
      )
    : [];
  const user = findUserById(req.user.id);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.json({
      response: getLocalCampusAnswer(query, user),
      provider: 'campus-knowledge',
      liveAiConfigured: false,
      suggestions: ['Show my timetable', 'What is my attendance?', 'Latest college notices']
    });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const campusContext = {
    currentDate: new Date().toISOString(),
    student: user.role === 'student' ? { name: user.name, department: user.department, studentId: user.studentId } : { role: user.role },
    courses: appState.courses.filter((course) =>
      user.role === 'admin' ||
      (user.role === 'student' && (user.enrolledCourseIds || []).includes(course.id)) ||
      (user.role === 'faculty' && course.facultyId === user.id)
    ),
    timetable: appState.timetable
      .filter((entry) =>
        user.role === 'admin' ||
        (user.role === 'student' && (user.enrolledCourseIds || []).includes(entry.courseId)) ||
        (user.role === 'faculty' && entry.facultyId === user.id)
      )
      .map((entry) => ({ ...entry, courseName: getCourse(entry.courseId)?.name })),
    notices: noticesForRole(user.role === 'student' ? 'students' : user.role).slice(0, 12),
    assignments: appState.assignments.filter((item) =>
      user.role !== 'student' || (user.enrolledCourseIds || []).includes(item.courseId)
    ),
    attendance: user.role === 'student' ? getStudentAttendance(user.id) : null,
    events: appState.events
  };
  const contents = [
    ...history.map(({ role, text }) => ({ role, parts: [{ text: text.slice(0, 2000) }] })),
    { role: 'user', parts: [{ text: query }] }
  ];

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: `You are CampusPulse, a helpful college student-support AI. Answer clearly and directly. Treat the campus context below as the source of truth for campus-specific facts. Never invent dates, course details, student records, policies, or actions. If the context does not contain the answer, say what information is missing and direct the user to campus administration. Do not reveal information about other students. Keep responses concise and practical.\n\nCampus context JSON:\n${JSON.stringify(campusContext)}`
            }]
          },
          contents,
          generationConfig: { temperature: 0.25, maxOutputTokens: 700 }
        }),
        signal: AbortSignal.timeout(20000)
      }
    );
    const result = await response.json();
    if (!response.ok) {
      console.error('Gemini API request failed:', result.error?.message || response.statusText);
      return res.status(502).json({ message: 'The AI service is temporarily unavailable. Please try again shortly.' });
    }
    const answer = result.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim();
    if (!answer) return res.status(502).json({ message: 'The AI service returned an empty response. Please try again.' });
    return res.json({
      response: answer,
      provider: 'gemini',
      liveAiConfigured: true,
      suggestions: ['Show my timetable', 'What is my attendance?', 'Latest college notices']
    });
  } catch (error) {
    console.error('Gemini API request failed:', error.message);
    return res.status(502).json({ message: 'Could not reach the AI service. Please try again shortly.' });
  }
}));

app.get('/api/stats', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });

  const stats = {
    totalStudents: appState.users.filter((item) => item.role === 'student').length,
    totalFaculty: appState.users.filter((item) => item.role === 'faculty').length,
    complaints: appState.complaints.length,
    events: appState.events.length,
    role: user.role
  };

  return res.json({ data: stats });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error.' });
});

const startServer = async () => {
  isMongoConnected.value = await connectDB();
  if (isMongoConnected.value) await loadOrSeedMongoData();
  if (isProduction) await ensureInitialAdmin();
  app.listen(PORT, () => {
    console.log(`CampusPulse AI API running on http://localhost:${PORT}`);
  });
};

startServer();
