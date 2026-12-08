import express from 'express';
import crypto from 'node:crypto';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { Server as SocketIOServer } from 'socket.io';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { connectDB } from './config/db.js';
import { loadServerConfig } from './config/env.js';
import { modelsByCollection } from './models/index.js';
import { configureArena } from './realtime/arena.js';
import { createFoodRouter } from './routes/food.js';
import { createDemoPaymentRouter } from './routes/demo-payments.js';
import { createComplaintsRouter } from './routes/complaints.js';
import { createCampusLocationsRouter } from './routes/campus-locations.js';
import { createProductivityRouter } from './routes/productivity.js';
import { createAttendanceRosterRouter } from './routes/attendance-roster.js';
import { createLibraryBookmarksRouter } from './routes/library-bookmarks.js';
import { createAdminSystemRouter } from './routes/admin-system.js';
import { createAdminAuditMiddleware } from './admin-audit.js';
import { createAdminManagementRouter } from './routes/admin-management.js';
import { createRateLimiter, securityHeaders } from './security-middleware.js';
import { requestGeminiAnswer } from './ai-provider.js';
import { buildAdminMetrics } from './admin-data.js';
import { parseAssignmentInput, parseAssignmentReview } from './assignment-utils.js';
import { calculateCourseAttendanceRate, isFacultyAssignedToCourse } from './dashboard-utils.js';
import {
  foodCategories as seedFoodCategories,
  foodCoupons as seedFoodCoupons,
  foodItems as seedFoodItems,
  foodRestaurants as seedFoodRestaurants
} from './data/foodData.js';
import {
  announcements,
  assignments,
  attendanceRecords,
  attendanceSessions,
  campusLocations,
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
  academicRecords,
  certificates,
  resources,
  timetable,
  users as seedUsers
} from './data/demoData.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const { port: PORT, isProduction, jwtSecret: JWT_SECRET, clientUrl: CLIENT_URL } = loadServerConfig();
app.set('trust proxy', isProduction ? 1 : false);
app.use(securityHeaders);
const SERVER_DIRECTORY = dirname(fileURLToPath(import.meta.url));
const UPLOAD_ROOT = resolve(SERVER_DIRECTORY, '../uploads');
const LOST_FOUND_UPLOADS = resolve(UPLOAD_ROOT, 'lost-found');
const FOOD_UPLOADS = resolve(UPLOAD_ROOT, 'food');
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return callback(new Error('Only JPEG, PNG, or WebP images are allowed.'));
    }
    return callback(null, true);
  }
});
const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const isMongoConnected = { value: false };
const CORS_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
const newsFeeds = {
  world: {
    label: 'The Hindu · World',
    url: 'https://www.thehindu.com/news/international/feeder/default.rss'
  },
  india: {
    label: 'The Hindu · India',
    url: 'https://www.thehindu.com/news/national/feeder/default.rss'
  }
};
const newsCache = new Map();
const NEWS_CACHE_TTL = 10 * 60 * 1000;
const loginIpRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 120 });
const loginAccountRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  keyGenerator: (req) => `${req.ip || req.socket?.remoteAddress || 'unknown'}:${String(req.body?.email || '').trim().toLowerCase() || 'missing-identifier'}`
});
const registrationRateLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, maxRequests: 10 });
const chatRateLimiter = createRateLimiter({ windowMs: 60 * 1000, maxRequests: 30 });

const appState = {
  users: isProduction ? [] : seedUsers.map((user) => ({
    ...user,
    passwordHash: bcrypt.hashSync(user.password, 10),
    password: undefined
  })),
  announcements: isProduction ? [] : [...announcements],
  assignments: isProduction ? [] : [...assignments],
  assignmentSubmissions: [],
  attendanceRecords: isProduction ? [] : [...attendanceRecords],
  attendanceSessions: isProduction ? [] : [...attendanceSessions],
  complaints: isProduction ? [] : [...complaints],
  courses: isProduction ? [] : [...courses],
  departments: isProduction
    ? departments.map(({ id, name, code }) => ({ id, name, code }))
    : [...departments],
  semesters: [],
  events: isProduction ? [] : [...events],
  notifications: isProduction ? [] : [...notifications],
  productivityTasks: [],
  libraryBookmarks: [],
  libraryItems: isProduction ? [] : [...libraryItems],
  libraryReservations: [],
  placementApplications: [],
  academicRecords: isProduction ? [] : [...academicRecords],
  certificates: isProduction ? [] : [...certificates],
  attendanceCorrections: [],
  supportAppointments: [],
  admissions: isProduction ? [] : [...admissions],
  placements: isProduction ? [] : [...placements],
  lostFound: isProduction ? [] : [...lostFound],
  lostFoundClaims: [],
  resources: isProduction ? [] : [...resources],
  timetable: isProduction ? [] : [...timetable],
  foodCategories: [...seedFoodCategories],
  foodRestaurants: isProduction ? [] : [...seedFoodRestaurants],
  foodItems: isProduction ? [] : [...seedFoodItems],
  foodCarts: [],
  foodAddresses: [],
  foodCoupons: isProduction ? [] : [...seedFoodCoupons],
  foodOrders: [],
  foodPayments: [],
  demoPayments: [],
  campusLocations: isProduction ? [] : [...campusLocations],
  academicObservations: [],
  courseProposals: [],
  timetableRequests: [],
  locationRequests: [],
  adminAuditLogs: []
};
const serverStartedAt = new Date();
const errorMonitor = { count: 0, recent: [], auditPersistenceFailures: 0 };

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
  return { ...safe, isActive: user.isActive !== false };
}

function findUserByEmail(email) {
  return appState.users.find((user) => user.email.toLowerCase() === String(email).toLowerCase());
}

function findUserByLoginIdentifier(identifier) {
  const normalized = String(identifier).trim().toLowerCase();
  return appState.users.find((user) =>
    user.email?.toLowerCase() === normalized ||
    user.studentId?.toLowerCase() === normalized ||
    user.enrollmentNumber?.toLowerCase() === normalized ||
    user.rollNo?.toLowerCase() === normalized ||
    user.applicationId?.toLowerCase() === normalized
  );
}

function findUserById(id) {
  return appState.users.find((user) => user.id === id);
}

function generateComplaintReference() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `CMP-${datePart}-${Math.floor(100 + Math.random() * 900)}`;
}

function generateAttendanceCode() {
  return `CPS-${crypto.randomInt(1000, 10000)}`;
}

function normalizeRole(role) {
  return String(role || '').toLowerCase();
}

function requireApprovedFaculty(req, res, next) {
  if (req.user.role !== 'faculty') return next();
  const faculty = findUserById(req.user.id);
  if (!faculty || faculty.facultyStatus !== 'approved') {
    return res.status(403).json({
      message: faculty?.facultyStatus === 'rejected'
        ? 'Your faculty registration was rejected. Contact the administrator.'
        : 'Your faculty account is awaiting administrator approval.'
    });
  }
  return next();
}

async function persistItem(collection, item) {
  if (!isMongoConnected.value) return;
  await modelsByCollection[collection].replaceOne({ id: item.id }, item, { upsert: true });
}

async function deletePersistedItem(collection, id) {
  if (!isMongoConnected.value) return;
  await modelsByCollection[collection].deleteOne({ id });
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

  const demoFaculty = appState.users.find((user) =>
    user.role === 'faculty' && user.email === 'faculty@campuspulse.edu'
  );
  if (demoFaculty && !demoFaculty.facultyStatus) {
    demoFaculty.facultyStatus = 'approved';
    demoFaculty.facultyApprovedAt = demoFaculty.facultyApprovedAt || new Date().toISOString();
    demoFaculty.facultyApprovedBy = demoFaculty.facultyApprovedBy || 'system-migration';
    await persistItem('users', demoFaculty);
  }

  const placementDeadlineOverrides = {
    'placement-1': '2026-12-31T18:00:00.000Z',
    'placement-2': '2027-01-15T18:00:00.000Z'
  };
  for (const [id, applyBy] of Object.entries(placementDeadlineOverrides)) {
    const drive = appState.placements.find((entry) => entry.id === id);
    if (drive && drive.applyBy !== applyBy) {
      drive.applyBy = applyBy;
      await persistItem('placements', drive);
    }
  }

  for (const complaint of appState.complaints) {
    let changed = false;
    if (!complaint.requesterId && complaint.studentId) {
      complaint.requesterId = complaint.studentId;
      changed = true;
    }
    if (!complaint.requesterRole) {
      const owner = findUserById(complaint.requesterId || complaint.studentId);
      complaint.requesterRole = owner?.role === 'faculty' ? 'faculty' : 'student';
      changed = true;
    }
    if (!complaint.department) {
      const owner = findUserById(complaint.requesterId || complaint.studentId);
      if (owner?.department) {
        complaint.department = owner.department;
        changed = true;
      }
    }
    if (!complaint.requesterName) {
      const owner = findUserById(complaint.requesterId || complaint.studentId);
      if (owner?.name) {
        complaint.requesterName = owner.name;
        changed = true;
      }
    }
    if (changed) {
      await persistItem('complaints', complaint);
    }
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

function getAssignmentSubmission(assignmentId, studentId) {
  return appState.assignmentSubmissions.find(
    (submission) => submission.assignmentId === assignmentId && submission.studentId === studentId
  ) || null;
}

function getStudentAttendance(studentId) {
  const student = findUserById(studentId) || appState.users.find((user) =>
    user.role === 'student' &&
    (
      user.studentId?.toLowerCase() === String(studentId).trim().toLowerCase() ||
      user.enrollmentNumber?.toLowerCase() === String(studentId).trim().toLowerCase()
    )
  );
  if (student?.attendanceSummary) {
    const present = Number(student.attendanceSummary.present) || 0;
    const total = Number(student.attendanceSummary.total) || 0;
    return {
      ...student.attendanceSummary,
      percentage: total ? Number(((present / total) * 100).toFixed(2)) : 0,
      absent: Math.max(0, total - present)
    };
  }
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

function isNoticeActive(notice) {
  if (!notice.expiresAt) return true;
  const expiry = new Date(notice.expiresAt).getTime();
  return Number.isNaN(expiry) || expiry > Date.now();
}

function noticesForRole(role, user = null) {
  return appState.announcements.filter((notice) => {
    if (role === 'admin') return true;
    if (notice.approvalStatus && notice.approvalStatus !== 'approved') {
      return user && notice.authorId === user.id;
    }
    if (!isNoticeActive(notice)) {
      return user && notice.authorId === user.id;
    }
    if (notice.audience === 'course') {
      if (!user) return false;
      if (user.role === 'faculty') return notice.authorId === user.id || getCourse(notice.courseId)?.facultyId === user.id;
      return (user.enrolledCourseIds || []).includes(notice.courseId);
    }
    return notice.audience === 'all' || notice.audience === role;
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
      complaints: appState.complaints.filter((item) => (item.requesterId || item.studentId) === student.id).length
    },
    timetable: todaysClasses.map((entry) => ({
      ...entry,
      course: getCourse(entry.courseId)
    })),
    assignments: upcomingAssignments.map((assignment) => ({
      ...assignment,
      course: getCourse(assignment.courseId),
      submission: getAssignmentSubmission(assignment.id, student.id)
    })),
    announcements: noticesForRole('students').slice(0, 4),
    events: appState.events.slice(0, 3),
    complaints: appState.complaints.filter((item) => (item.requesterId || item.studentId) === student.id),
    lostFound: appState.lostFound.slice(0, 3),
    attendance
  };
}

function buildFacultyDashboard(faculty) {
  const facultyAssignments = appState.assignments.filter((item) => item.facultyId === faculty.id);
  const facultyAssignmentIds = new Set(facultyAssignments.map((item) => item.id));
  const assignedCourses = appState.courses.filter((course) => course.facultyId === faculty.id).map((course) => ({
    ...course,
    students: appState.users.filter((student) => student.role === 'student' && (student.enrolledCourseIds || []).includes(course.id)).length,
    attendance: calculateCourseAttendanceRate(
      course.id,
      appState.users,
      appState.attendanceSessions,
      appState.attendanceRecords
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
      pendingReviews: appState.assignmentSubmissions.filter((submission) =>
        facultyAssignmentIds.has(submission.assignmentId) && submission.status !== 'Reviewed'
      ).length,
      attendanceRate: assignedCourses.length
        ? Math.round(assignedCourses.reduce((sum, course) => sum + course.attendance, 0) / assignedCourses.length)
        : 0
    },
    courses: assignedCourses,
    assignments: facultyAssignments.map((entry) => ({
      ...entry,
      course: getCourse(entry.courseId)
    })),
    announcements: noticesForRole('faculty').slice(0, 3),
    timetable: appState.timetable
      .filter((entry) => entry.facultyId === faculty.id)
      .map((entry) => ({ ...entry, course: getCourse(entry.courseId) }))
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
    if (user.isActive === false) {
      return res.status(403).json({ message: 'This account has been deactivated. Contact an administrator.' });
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

function decodeXmlText(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, value) => {
      const namedEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
      if (value[0] !== '#') return namedEntities[value.toLowerCase()] || entity;
      const codePoint = value[1].toLowerCase() === 'x'
        ? Number.parseInt(value.slice(2), 16)
        : Number.parseInt(value.slice(1), 10);
      return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function readRssTag(xml, tagName) {
  const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = xml.match(new RegExp(`<${escapedTag}\\b[^>]*>([\\s\\S]*?)<\\/${escapedTag}>`, 'i'));
  return match ? decodeXmlText(match[1]) : '';
}

function trustedNewsUrl(value, image = false) {
  try {
    const url = new URL(value);
    const trustedHosts = image
      ? ['th-i.thgim.com', 'www.thehindu.com', 'thehindu.com']
      : ['www.thehindu.com', 'thehindu.com'];
    return url.protocol === 'https:' && trustedHosts.includes(url.hostname) ? url.href : '';
  } catch {
    return '';
  }
}

function parseHinduFeed(xml, source) {
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)]
    .slice(0, 10)
    .map(([, item]) => {
      const mediaImage = item.match(/<media:content\b[^>]*\burl=["']([^"']+)["'][^>]*\/?>/i);
      const imageTag = item.match(/<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*\/?>/i);
      const published = readRssTag(item, 'pubDate');
      const publishedAt = published && Number.isFinite(Date.parse(published))
        ? new Date(published).toISOString()
        : null;

      return {
        title: readRssTag(item, 'title').slice(0, 220),
        summary: readRssTag(item, 'description').slice(0, 320),
        link: trustedNewsUrl(readRssTag(item, 'link')),
        image: trustedNewsUrl(mediaImage?.[1] || imageTag?.[1], true),
        publishedAt,
        source
      };
    })
    .filter((item) => item.title && item.link);
}

app.use(cors({
  origin: (origin, callback) => {
    const isLocalDevelopmentOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
    if (!origin || origin === CLIENT_URL || (!isProduction && isLocalDevelopmentOrigin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by the CampusPulse API.'));
  },
  methods: CORS_METHODS,
  credentials: true
}));
app.use('/uploads/lost-found', express.static(LOST_FOUND_UPLOADS, {
  dotfiles: 'deny',
  index: false,
  immutable: true,
  maxAge: '1y',
  setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff')
}));
app.use('/uploads/food', express.static(FOOD_UPLOADS, {
  dotfiles: 'deny',
  index: false,
  immutable: true,
  maxAge: '1y',
  setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff')
}));
app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
    return res.status(400).json({ message: 'Request body must be a JSON object.' });
  }
  if (req.body === undefined) req.body = {};
  return next();
});
app.use('/api/auth/login', loginIpRateLimiter, loginAccountRateLimiter);
app.use('/api/auth/register', registrationRateLimiter);
app.use('/api/chat', chatRateLimiter);
const adminAuditMiddleware = createAdminAuditMiddleware({ appState, persistItem, errorMonitor });
app.use('/api', adminAuditMiddleware);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: (origin, callback) => {
      const isLocalDevelopmentOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
      if (!origin || origin === CLIENT_URL || (!isProduction && isLocalDevelopmentOrigin)) return callback(null, true);
      return callback(new Error('Origin is not allowed by the CampusPulse API.'));
    },
    methods: CORS_METHODS,
    credentials: true
  }
});
configureArena(io, { jwtSecret: JWT_SECRET, findUserById });
app.use('/api/admin', createAdminSystemRouter({
  requireAuth,
  requireRole,
  appState,
  isMongoConnected: () => isMongoConnected.value,
  aiConfigured: () => Boolean(process.env.GEMINI_API_KEY),
  startedAt: serverStartedAt,
  errorMonitor
}));
app.use('/api/admin', createAdminManagementRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  models: modelsByCollection,
  isMongoConnected: () => isMongoConnected.value,
  persistItem
}));
app.use('/api/food', createFoodRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem,
  imageUpload,
  fileTypeFromBuffer,
  allowedImageTypes: ALLOWED_IMAGE_TYPES,
  foodUploads: FOOD_UPLOADS
}));
app.use('/api/demo-payments', createDemoPaymentRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  findUserById
}));
app.use('/api/complaints', createComplaintsRouter({
  requireAuth,
  requireRole,
  requireApprovedFaculty,
  asyncHandler,
  appState,
  persistItem,
  findUserById,
  generateComplaintReference,
  sendEmail
}));
app.use('/api/campus-locations', createCampusLocationsRouter({
  requireAuth,
  requireRole,
  requireApprovedFaculty,
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem,
  findUserById
}));
app.use('/api/productivity', createProductivityRouter({
  requireAuth,
  requireRole,
  requireApprovedFaculty,
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem
}));
app.use('/api/attendance', createAttendanceRosterRouter({
  requireAuth,
  requireRole,
  requireApprovedFaculty,
  asyncHandler,
  appState,
  persistItem
}));
app.use('/api/library/bookmarks', createLibraryBookmarksRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem
}));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    mode: isMongoConnected.value ? 'mongodb' : 'demo',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/news', requireAuth, asyncHandler(async (req, res) => {
  const topic = req.query.topic === undefined ? 'world' : req.query.topic;
  if (typeof topic !== 'string') return res.status(400).json({ message: 'Choose a supported news topic: world or india.' });
  const feed = newsFeeds[topic];
  if (!feed) return res.status(400).json({ message: 'Choose a supported news topic: world or india.' });

  const cached = newsCache.get(topic);
  if (cached && Date.now() - cached.fetchedAt < NEWS_CACHE_TTL) {
    return res.json({ data: { ...cached.data, stale: false } });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(feed.url, {
      headers: { Accept: 'application/rss+xml, application/xml, text/xml;q=0.9' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error(`Publisher RSS returned HTTP ${response.status}.`);
    const xml = await response.text();
    const articles = parseHinduFeed(xml, feed.label);
    if (!articles.length) throw new Error('Publisher RSS did not contain usable headlines.');

    const data = {
      source: feed.label,
      sourceUrl: topic === 'india'
        ? 'https://www.thehindu.com/news/national/'
        : 'https://www.thehindu.com/news/international/',
      updatedAt: new Date().toISOString(),
      stale: false,
      articles
    };
    newsCache.set(topic, { data, fetchedAt: Date.now() });
    return res.json({ data });
  } catch (error) {
    if (cached) {
      return res.json({
        data: {
          ...cached.data,
          stale: true,
          warning: 'The publisher feed is temporarily unavailable. Showing the last saved headlines.'
        }
      });
    }
    console.error(`Could not load ${feed.label} RSS feed.`, error);
    return res.status(502).json({ message: 'The news feed is temporarily unavailable. Please try again.' });
  } finally {
    clearTimeout(timeout);
  }
}));

app.post('/api/auth/register', asyncHandler(async (req, res) => {
  const { name, email, password, role, department, studentId, phone, facultyEmployeeId } = req.body;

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
  if (safeRole === 'faculty' &&
      (typeof facultyEmployeeId !== 'string' || !facultyEmployeeId.trim() || facultyEmployeeId.trim().length > 50)) {
    return res.status(400).json({ message: 'Faculty employee ID is required for verification.' });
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
    facultyStatus: safeRole === 'faculty' ? 'pending' : null,
    facultyApprovedAt: null,
    facultyApprovedBy: null,
    facultyEmployeeId: safeRole === 'faculty' ? facultyEmployeeId.trim() : null,
    isActive: true,
    phone: phone?.trim() || '+91 90000 00000',
    createdAt: new Date().toISOString(),
    passwordHash: bcrypt.hashSync(password, 10)
  };

  appState.users.push(newUser);
  try {
    await persistItem('users', newUser);
  } catch (error) {
    appState.users = appState.users.filter((user) => user.id !== newUser.id);
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'User already exists with this email.' });
    }
    throw error;
  }
  const token = createToken(newUser);

  return res.status(201).json({
    message: safeRole === 'faculty'
      ? 'Registration submitted. Your faculty account requires administrator approval.'
      : 'Registration successful.',
    token,
    user: sanitizeUser(newUser)
  });
}));

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  const user = findUserByLoginIdentifier(email.trim());
  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  const valid = bcrypt.compareSync(password, user.passwordHash);
  if (!valid) {
    return res.status(401).json({ message: 'Invalid credentials.' });
  }

  if (user.isActive === false) {
    return res.status(403).json({ message: 'This account has been deactivated. Contact an administrator.' });
  }

  if (user.role === 'faculty' && user.facultyStatus !== 'approved') {
    return res.status(403).json({
      message: user.facultyStatus === 'rejected'
        ? 'Your faculty registration was rejected. Contact the administrator.'
        : 'Your faculty account is awaiting administrator approval.'
    });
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

app.patch('/api/profile', requireAuth, asyncHandler(async (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User profile not found.' });
  const allowedFields = ['name', 'phone', 'department', 'city', 'permanentAddress'];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      if (typeof req.body[field] !== 'string' || req.body[field].length > 300) {
        return res.status(400).json({ message: `${field} must be a string of up to 300 characters.` });
      }
      user[field] = req.body[field].trim();
    }
  }
  await persistItem('users', user);
  return res.json({ message: 'Profile updated.', user: sanitizeUser(user) });
}));

app.patch('/api/profile/password', requireAuth, asyncHandler(async (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({ message: 'Current password and new password are required.' });
  }
  if (!bcrypt.compareSync(currentPassword, user.passwordHash)) {
    return res.status(401).json({ message: 'Current password is incorrect.' });
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({ message: 'New password must be 8 to 128 characters.' });
  }
  user.passwordHash = bcrypt.hashSync(newPassword, 12);
  await persistItem('users', user);
  return res.json({ message: 'Password changed successfully.' });
}));

app.get('/api/dashboard/student', requireAuth, requireRole('student'), (req, res) => {
  const student = findUserById(req.user.id);
  return res.json({ data: buildStudentDashboard(student) });
});

app.get('/api/dashboard/faculty', requireAuth, requireRole('faculty'), requireApprovedFaculty, (req, res) => {
  const faculty = findUserById(req.user.id);
  return res.json({ data: buildFacultyDashboard(faculty) });
});

app.get('/api/dashboard/admin', requireAuth, requireRole('admin'), asyncHandler(async (_req, res) => {
  const metrics = await buildAdminMetrics({ models: modelsByCollection, appState, isMongoConnected: () => isMongoConnected.value });
  return res.json({ data: {
    ...metrics,
    summary: {
      students: metrics.totals.students,
      faculty: metrics.totals.faculty,
      courses: metrics.totals.courses,
      departments: metrics.totals.departments,
      complaints: metrics.serviceDesk.total,
      events: metrics.campusActivity.events
    },
    recentComplaints: appState.complaints.slice(0, 4),
    announcements: appState.announcements,
    events: appState.events,
    departments: appState.departments,
    chartData: [
      { name: 'Students', value: metrics.totals.students },
      { name: 'Faculty', value: metrics.totals.faculty },
      { name: 'Courses', value: metrics.totals.courses },
      { name: 'Complaints', value: metrics.serviceDesk.total }
    ]
  } });
}));

app.get('/api/announcements', (req, res) => {
  const bearer = req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null;
  let user = null;
  if (bearer) {
    try {
      const payload = jwt.verify(bearer, JWT_SECRET);
      user = typeof payload.id === 'string' ? findUserById(payload.id) : null;
      if (!user) return res.status(401).json({ message: 'Invalid or expired token.' });
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token.' });
    }
  }
  const role = user?.role || null;
  const audienceRole = role === 'student' ? 'students' : role;
  const data = noticesForRole(audienceRole, user).filter((notice) => audienceRole || (notice.audience === 'all' && (!notice.approvalStatus || notice.approvalStatus === 'approved') && isNoticeActive(notice)));
  return res.json({ data });
});

app.post('/api/announcements', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const { title, content, audience = 'all', courseId = null, expiresAt = null, attachments = [] } = req.body;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 120 ||
      typeof content !== 'string' || !content.trim() || content.trim().length > 2000) {
    return res.status(400).json({ message: 'Announcement title and content are required.' });
  }
  if (!['all', 'students', 'faculty', 'course'].includes(audience)) {
    return res.status(400).json({ message: 'Audience must be all, students, faculty, or course.' });
  }
  if (audience === 'course') {
    if (typeof courseId !== 'string' || !courseId || !getCourse(courseId)) {
      return res.status(400).json({ message: 'Select a valid course for class announcements.' });
    }
    if (req.user.role === 'faculty' && getCourse(courseId).facultyId !== req.user.id) {
      return res.status(403).json({ message: 'You can only publish class announcements for your assigned courses.' });
    }
  }
  let parsedExpiry = null;
  if (expiresAt) {
    const dt = new Date(expiresAt);
    if (Number.isNaN(dt.getTime())) {
      return res.status(400).json({ message: 'Provide a valid expiry date.' });
    }
    parsedExpiry = dt.toISOString();
  }
  const cleanAttachments = Array.isArray(attachments)
    ? attachments
      .filter((item) => item && typeof item.name === 'string' && item.name.trim())
      .slice(0, 5)
      .map((item) => ({ name: item.name.trim().slice(0, 120), url: typeof item.url === 'string' ? item.url.trim().slice(0, 500) : '' }))
    : [];

  const isFacultyCollegeWide = req.user.role === 'faculty' && audience !== 'course';
  const author = findUserById(req.user.id);
  const announcement = {
    id: uuidv4(),
    title: title.trim(),
    content: content.trim(),
    audience,
    courseId: audience === 'course' ? courseId : null,
    department: author?.department || '',
    expiresAt: parsedExpiry,
    attachments: cleanAttachments,
    approvalStatus: isFacultyCollegeWide ? 'pending' : 'approved',
    approvedBy: isFacultyCollegeWide ? null : req.user.id,
    authorId: req.user.id,
    authorName: author?.name || '',
    createdAt: new Date().toISOString()
  };
  appState.announcements.unshift(announcement);
  await persistItem('announcements', announcement);
  return res.status(201).json({
    message: isFacultyCollegeWide
      ? 'College-wide notice submitted for administrator approval.'
      : 'Notice published.',
    announcement
  });
}));

app.patch('/api/announcements/:id', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const notice = appState.announcements.find((item) => item.id === req.params.id);
  if (!notice) return res.status(404).json({ message: 'Notice not found.' });
  if (req.user.role !== 'admin' && notice.authorId !== req.user.id) {
    return res.status(403).json({ message: 'You can only edit your own announcements.' });
  }
  const { title, content, audience, expiresAt, approvalStatus } = req.body || {};
  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 120) {
      return res.status(400).json({ message: 'Title must be 1 to 120 characters.' });
    }
    notice.title = title.trim();
  }
  if (content !== undefined) {
    if (typeof content !== 'string' || !content.trim() || content.trim().length > 2000) {
      return res.status(400).json({ message: 'Content must be 1 to 2000 characters.' });
    }
    notice.content = content.trim();
  }
  if (audience !== undefined && ['all', 'students', 'faculty', 'course'].includes(audience)) {
    notice.audience = audience;
  }
  if (expiresAt !== undefined) {
    if (expiresAt === null || expiresAt === '') {
      notice.expiresAt = null;
    } else if (typeof expiresAt !== 'string' || Number.isNaN(Date.parse(expiresAt))) {
      return res.status(400).json({ message: 'Provide a valid expiry date.' });
    } else {
      notice.expiresAt = new Date(expiresAt).toISOString();
    }
  }
  if (approvalStatus !== undefined) {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only administrators can approve or reject notices.' });
    }
    if (!['approved', 'pending', 'rejected'].includes(approvalStatus)) {
      return res.status(400).json({ message: 'Invalid approval status.' });
    }
    notice.approvalStatus = approvalStatus;
    notice.approvedBy = approvalStatus === 'approved' ? req.user.id : null;
  }
  notice.updatedAt = new Date().toISOString();
  await persistItem('announcements', notice);
  return res.json({ message: 'Notice updated.', announcement: notice });
}));

app.delete('/api/announcements/:id', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const notice = appState.announcements.find((item) => item.id === req.params.id);
  if (!notice) return res.status(404).json({ message: 'Notice not found.' });
  if (req.user.role !== 'admin' && notice.authorId !== req.user.id) {
    return res.status(403).json({ message: 'You can only delete your own announcements.' });
  }
  appState.announcements = appState.announcements.filter((item) => item.id !== req.params.id);
  await deletePersistedItem('announcements', req.params.id);
  return res.json({ message: 'Notice deleted.' });
}));

app.get('/api/courses', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  let visibleCourses = appState.courses;
  if (user.role === 'student') {
    const enrolledCourseIds = user.enrolledCourseIds || [];
    visibleCourses = appState.courses.filter((course) => enrolledCourseIds.includes(course.id));
  } else if (user.role === 'faculty') {
    if (req.query.scope === 'department') {
      const dept = appState.departments.find((d) => d.name === user.department || d.code === user.department);
      visibleCourses = dept
        ? appState.courses.filter((course) => course.departmentId === dept.id)
        : appState.courses.filter((course) => course.facultyId === user.id);
    } else {
      visibleCourses = appState.courses.filter((course) => course.facultyId === user.id);
    }
  }
  return res.json({ data: visibleCourses });
});

app.patch('/api/courses/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const course = getCourse(req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found.' });
  const { name, code, departmentId, semesterId, credits, facultyId } = req.body || {};
  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
      return res.status(400).json({ message: 'Course name must be 1 to 120 characters.' });
    }
    course.name = name.trim();
  }
  if (code !== undefined) {
    if (typeof code !== 'string' || !code.trim() || code.trim().length > 20) {
      return res.status(400).json({ message: 'Course code must be 1 to 20 characters.' });
    }
    const normalized = code.trim().toUpperCase();
    if (appState.courses.some((c) => c.id !== course.id && c.code.toUpperCase() === normalized)) {
      return res.status(409).json({ message: 'Another course already uses this code.' });
    }
    course.code = normalized;
  }
  if (departmentId !== undefined) {
    if (!appState.departments.some((d) => d.id === departmentId && d.isActive !== false)) {
      return res.status(400).json({ message: 'Select a valid department.' });
    }
    course.departmentId = departmentId;
  }
  if (semesterId !== undefined) {
    if (semesterId && !appState.semesters.some((semester) => semester.id === semesterId && semester.isActive !== false)) {
      return res.status(400).json({ message: 'Select a valid active semester.' });
    }
    course.semesterId = semesterId || null;
  }
  if (credits !== undefined) {
    if (!Number.isInteger(Number(credits)) || Number(credits) < 1 || Number(credits) > 10) {
      return res.status(400).json({ message: 'Credits must be 1 to 10.' });
    }
    course.credits = Number(credits);
  }
  if (facultyId !== undefined) {
    if (facultyId && findUserById(facultyId)?.role !== 'faculty') {
      return res.status(400).json({ message: 'Select a valid faculty member.' });
    }
    course.facultyId = facultyId || null;
  }
  await persistItem('courses', course);
  return res.json({ message: 'Course updated.', course });
}));

app.delete('/api/courses/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const course = getCourse(req.params.id);
  if (!course) return res.status(404).json({ message: 'Course not found.' });
  appState.courses = appState.courses.filter((c) => c.id !== req.params.id);
  await deletePersistedItem('courses', req.params.id);
  return res.json({ message: 'Course deleted.' });
}));

app.get('/api/courses/proposals', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, (req, res) => {
  const list = req.user.role === 'admin'
    ? appState.courseProposals
    : appState.courseProposals.filter((p) => p.proposedBy === req.user.id);
  return res.json({ data: [...list].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)) });
});

app.post('/api/courses/proposals', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const { name, code, departmentId, credits = 3, rationale = '' } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
      typeof code !== 'string' || !code.trim() || code.trim().length > 20) {
    return res.status(400).json({ message: 'Course name and code are required.' });
  }
  const faculty = findUserById(req.user.id);
  const resolvedDeptId = departmentId || appState.departments.find((d) => d.name === faculty?.department)?.id;
  if (!resolvedDeptId || !appState.departments.some((d) => d.id === resolvedDeptId)) {
    return res.status(400).json({ message: 'Select a valid department.' });
  }
  if (!Number.isInteger(Number(credits)) || Number(credits) < 1 || Number(credits) > 10) {
    return res.status(400).json({ message: 'Credits must be 1 to 10.' });
  }
  const upperCode = code.trim().toUpperCase();
  if (appState.courses.some((c) => c.code.toUpperCase() === upperCode)) {
    return res.status(409).json({ message: 'A course with this code already exists.' });
  }
  const proposal = {
    id: uuidv4(),
    name: name.trim(),
    code: upperCode,
    departmentId: resolvedDeptId,
    credits: Number(credits),
    rationale: typeof rationale === 'string' ? rationale.trim().slice(0, 1000) : '',
    proposedBy: req.user.id,
    proposedByName: faculty?.name || 'Faculty',
    status: 'pending',
    reviewNote: '',
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString()
  };
  appState.courseProposals.unshift(proposal);
  await persistItem('courseProposals', proposal);
  return res.status(201).json({ message: 'Course proposal submitted to Admin.', proposal });
}));

app.patch('/api/courses/proposals/:id/review', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const proposal = appState.courseProposals.find((p) => p.id === req.params.id);
  if (!proposal) return res.status(404).json({ message: 'Course proposal not found.' });
  const { status, reviewNote = '' } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be approved or rejected.' });
  }
  proposal.status = status;
  proposal.reviewNote = typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 500) : '';
  proposal.reviewedBy = req.user.id;
  proposal.reviewedAt = new Date().toISOString();

  let createdCourse = null;
  if (status === 'approved' && !appState.courses.some((c) => c.code.toUpperCase() === proposal.code.toUpperCase())) {
    createdCourse = {
      id: uuidv4(),
      name: proposal.name,
      code: proposal.code,
      departmentId: proposal.departmentId,
      credits: proposal.credits,
      facultyId: proposal.proposedBy
    };
    appState.courses.push(createdCourse);
    await persistItem('courses', createdCourse);
  }
  await persistItem('courseProposals', proposal);
  return res.json({ message: `Course proposal ${status}.`, proposal, course: createdCourse });
}));

app.post('/api/courses', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { name, code, departmentId, semesterId = null, credits = 3, facultyId } = req.body;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120 ||
      typeof code !== 'string' || !code.trim() || code.trim().length > 20 ||
      typeof departmentId !== 'string' || !departmentId) {
    return res.status(400).json({ message: 'Course name, course code, and department are required.' });
  }
  if (appState.courses.some((course) => course.code.toLowerCase() === code.trim().toLowerCase())) {
    return res.status(409).json({ message: 'A course with this code already exists.' });
  }
  if (!appState.departments.some((department) => department.id === departmentId && department.isActive !== false)) {
    return res.status(400).json({ message: 'Select a valid department.' });
  }
  if (semesterId && !appState.semesters.some((semester) => semester.id === semesterId && semester.isActive !== false)) {
    return res.status(400).json({ message: 'Select a valid active semester.' });
  }
  if (!Number.isInteger(Number(credits)) || Number(credits) < 1 || Number(credits) > 10) {
    return res.status(400).json({ message: 'Credits must be a whole number from 1 to 10.' });
  }
  if (facultyId !== undefined && facultyId !== '' &&
      (typeof facultyId !== 'string' || findUserById(facultyId)?.role !== 'faculty')) {
    return res.status(400).json({ message: 'Select a valid faculty member.' });
  }

  const course = { id: uuidv4(), name: name.trim(), code: code.trim().toUpperCase(), departmentId, semesterId: semesterId || null, credits: Number(credits), facultyId: facultyId || null };
  appState.courses.push(course);
  await persistItem('courses', course);
  return res.status(201).json({ message: 'Course created.', course });
}));

function getStudentAcademicSummary(studentId, scopedCourseIds = null) {
  const records = appState.academicRecords.filter((record) =>
    record.studentId === studentId &&
    (!scopedCourseIds || scopedCourseIds.includes(record.courseId))
  );
  if (!records.length) return { averagePercentage: null, recordCount: 0, records: [] };
  const totalPct = records.reduce((sum, rec) => {
    const max = Number(rec.maxMarks) || 100;
    const obtained = (Number(rec.internalMarks) || 0) + (Number(rec.externalMarks) || 0);
    return sum + (obtained / max) * 100;
  }, 0);
  const averagePercentage = Math.round(totalPct / records.length);
  return { averagePercentage, recordCount: records.length, records };
}

app.get('/api/admin/students', requireAuth, requireRole('admin'), (req, res) => {
  const students = appState.users
    .filter((user) => user.role === 'student')
    .map((user) => {
      const attendance = getStudentAttendance(user.id);
      const academicSummary = getStudentAcademicSummary(user.id);
      return {
        ...sanitizeUser(user),
        attendance,
        academicSummary: {
          averagePercentage: academicSummary.averagePercentage,
          recordCount: academicSummary.recordCount
        }
      };
    });
  return res.json({ data: students });
});

app.get('/api/faculty/students', requireAuth, requireRole('faculty'), requireApprovedFaculty, (req, res) => {
  const assignedCourses = appState.courses.filter((course) => course.facultyId === req.user.id);
  const assignedCourseIds = assignedCourses.map((course) => course.id);
  const assignedCourseSet = new Set(assignedCourseIds);

  const students = appState.users
    .filter((user) => user.role === 'student' && (user.enrolledCourseIds || []).some((id) => assignedCourseSet.has(id)))
    .map((student) => {
      const enrolledInMyCourses = (student.enrolledCourseIds || []).filter((id) => assignedCourseSet.has(id));
      const attendance = getStudentAttendance(student.id);
      const academicSummary = getStudentAcademicSummary(student.id, assignedCourseIds);
      const observations = (appState.academicObservations || [])
        .filter((obs) => obs.studentId === student.id && obs.facultyId === req.user.id)
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      return {
        ...sanitizeUser(student),
        enrolledCourseIds: enrolledInMyCourses,
        attendance,
        academicSummary,
        observations
      };
    });

  return res.json({ data: students, courses: assignedCourses });
});

app.get('/api/faculty/verification-status', requireAuth, requireRole('faculty'), (req, res) => {
  const faculty = findUserById(req.user.id);
  if (!faculty) return res.status(404).json({ message: 'Faculty account not found.' });
  const missingFields = [];
  if (!faculty.department) missingFields.push('department');
  if (!faculty.phone) missingFields.push('phone');
  if (!faculty.facultyEmployeeId) missingFields.push('facultyEmployeeId');

  const approvalNotifications = appState.notifications
    .filter((n) => n.recipientUserId === faculty.id || (n.audience === 'faculty' && !n.recipientUserId))
    .slice(0, 10);

  return res.json({
    data: {
      facultyStatus: faculty.facultyStatus || 'pending',
      facultyEmployeeId: faculty.facultyEmployeeId || null,
      facultyApprovedAt: faculty.facultyApprovedAt || null,
      facultyRejectedAt: faculty.facultyRejectedAt || null,
      missingFields,
      notifications: approvalNotifications
    }
  });
});

app.get('/api/observations', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, (req, res) => {
  const list = appState.academicObservations || [];
  const visible = req.user.role === 'admin'
    ? list
    : list.filter((obs) => obs.facultyId === req.user.id);
  return res.json({
    data: [...visible].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
  });
});

app.post('/api/observations', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const { studentId, courseId = null, category = 'general', riskLevel = 'moderate', note } = req.body || {};
  const student = findUserById(studentId);
  if (!student || student.role !== 'student') {
    return res.status(404).json({ message: 'Student not found.' });
  }
  if (typeof note !== 'string' || !note.trim() || note.trim().length > 2000) {
    return res.status(400).json({ message: 'Observation note is required (up to 2000 characters).' });
  }
  if (!['attendance', 'performance', 'general'].includes(category)) {
    return res.status(400).json({ message: 'Category must be attendance, performance, or general.' });
  }
  if (!['low', 'moderate', 'high'].includes(riskLevel)) {
    return res.status(400).json({ message: 'Risk level must be low, moderate, or high.' });
  }
  if (req.user.role === 'faculty') {
    const assignedIds = new Set(appState.courses.filter((c) => c.facultyId === req.user.id).map((c) => c.id));
    if (!(student.enrolledCourseIds || []).some((id) => assignedIds.has(id))) {
      return res.status(403).json({ message: 'You can only add observations for students enrolled in your courses.' });
    }
    if (courseId && !assignedIds.has(courseId)) {
      return res.status(403).json({ message: 'You are not assigned to this course.' });
    }
  }
  const actor = findUserById(req.user.id);
  const observation = {
    id: uuidv4(),
    studentId: student.id,
    studentName: student.name,
    facultyId: req.user.id,
    facultyName: actor?.name || 'Faculty',
    courseId: courseId || null,
    category,
    riskLevel,
    note: note.trim(),
    createdAt: new Date().toISOString()
  };
  appState.academicObservations = appState.academicObservations || [];
  appState.academicObservations.unshift(observation);
  await persistItem('academicObservations', observation);
  return res.status(201).json({ message: 'Academic observation saved.', observation });
}));

app.get('/api/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  return res.json({ data: appState.users.map(sanitizeUser) });
});

app.patch('/api/admin/users/:id/status', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const user = findUserById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  const { isActive } = req.body || {};
  if (typeof isActive !== 'boolean') {
    return res.status(400).json({ message: 'isActive must be a boolean.' });
  }
  if (!isActive && user.id === req.user.id) {
    return res.status(400).json({ message: 'You cannot deactivate your own administrator account.' });
  }
  if (!isActive && user.role === 'admin' && appState.users.filter((item) => item.role === 'admin' && item.isActive !== false).length <= 1) {
    return res.status(409).json({ message: 'The last active administrator cannot be deactivated.' });
  }
  user.isActive = isActive;
  await persistItem('users', user);
  return res.json({ message: `Account ${isActive ? 'activated' : 'deactivated'}.`, user: sanitizeUser(user) });
}));

app.get('/api/admin/faculty/pending', requireAuth, requireRole('admin'), (req, res) => {
  const pending = appState.users
    .filter((user) => user.role === 'faculty' && user.facultyStatus === 'pending')
    .map(sanitizeUser);
  return res.json({ data: pending });
});

app.patch('/api/admin/faculty/:id/status', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const faculty = findUserById(req.params.id);
  if (!faculty || faculty.role !== 'faculty') {
    return res.status(404).json({ message: 'Faculty account not found.' });
  }
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be approved or rejected.' });
  }

  faculty.facultyStatus = status;
  if (status === 'approved') {
    faculty.facultyApprovedAt = new Date().toISOString();
    faculty.facultyApprovedBy = req.user.id;
    faculty.facultyRejectedAt = null;
    faculty.facultyRejectedBy = null;
  } else {
    faculty.facultyRejectedAt = new Date().toISOString();
    faculty.facultyRejectedBy = req.user.id;
    faculty.facultyApprovedAt = null;
    faculty.facultyApprovedBy = null;
  }
  await persistItem('users', faculty);
  await sendEmail({
    to: faculty.email,
    subject: `Faculty registration ${status}`,
    text: status === 'approved'
      ? 'Your faculty account has been approved. You can now access faculty campus tools.'
      : 'Your faculty registration was rejected. Please contact the campus administrator.'
  });
  return res.json({ message: `Faculty account ${status}.`, user: sanitizeUser(faculty) });
}));

app.get('/api/departments', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, (req, res) => {
  if (req.user.role === 'admin') {
    return res.json({ data: appState.departments });
  }
  const faculty = findUserById(req.user.id);
  const dept = appState.departments.find((d) => d.name === faculty?.department || d.code === faculty?.department);
  const scopedDepartments = dept ? [dept] : [];
  return res.json({ data: scopedDepartments });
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

app.post('/api/timetable', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const { day, slot, courseId, room, facultyId, departmentId, semesterId = null } = req.body;
  if (!WEEK_DAYS.includes(day) || typeof slot !== 'string' ||
      typeof courseId !== 'string' || !courseId ||
      typeof room !== 'string' || !room.trim() || room.trim().length > 80) {
    return res.status(400).json({ message: 'Day, time slot, course, and room are required.' });
  }
  if (!getCourse(courseId)) return res.status(404).json({ message: 'Course not found.' });
  const resolvedSemesterId = semesterId || getCourse(courseId).semesterId || null;
  if (resolvedSemesterId && !appState.semesters.some((semester) => semester.id === resolvedSemesterId && semester.isActive !== false)) {
    return res.status(400).json({ message: 'Select a valid active semester.' });
  }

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
  const entry = { id: uuidv4(), day, slot: slot.trim(), courseId, semesterId: resolvedSemesterId, room: room.trim(), facultyId: assignedFacultyId, departmentId: departmentId || getCourse(courseId).departmentId };
  const conflict = findTimetableConflict(entry);
  if (conflict) return res.status(409).json({ message: conflict });

  appState.timetable.push(entry);
  await persistItem('timetable', entry);
  return res.status(201).json({ message: 'Class added to the timetable.', entry });
}));

app.patch('/api/timetable/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const entry = appState.timetable.find((item) => item.id === req.params.id);
  if (!entry) return res.status(404).json({ message: 'Timetable slot not found.' });

  const { day, slot, courseId, room, facultyId, semesterId } = req.body || {};
  const candidate = {
    day: day ?? entry.day,
    slot: typeof slot === 'string' ? slot.trim() : entry.slot,
    courseId: courseId ?? entry.courseId,
    room: typeof room === 'string' ? room.trim() : entry.room,
    facultyId: facultyId ?? entry.facultyId
  };
  if (!WEEK_DAYS.includes(candidate.day) || !candidate.room || !getCourse(candidate.courseId) || findUserById(candidate.facultyId)?.role !== 'faculty') {
    return res.status(400).json({ message: 'Provide valid day, slot, course, faculty, and room.' });
  }
  if (semesterId !== undefined && semesterId && !appState.semesters.some((semester) => semester.id === semesterId && semester.isActive !== false)) {
    return res.status(400).json({ message: 'Select a valid active semester.' });
  }
  const conflict = findTimetableConflict(candidate, entry.id);
  if (conflict) return res.status(409).json({ message: conflict });

  Object.assign(entry, candidate, { departmentId: getCourse(candidate.courseId).departmentId });
  if (semesterId !== undefined) entry.semesterId = semesterId || null;
  else if (courseId !== undefined) entry.semesterId = getCourse(candidate.courseId).semesterId || null;
  await persistItem('timetable', entry);
  return res.json({ message: 'Timetable slot updated.', entry });
}));

app.delete('/api/timetable/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const entry = appState.timetable.find((item) => item.id === req.params.id);
  if (!entry) return res.status(404).json({ message: 'Timetable slot not found.' });
  appState.timetable = appState.timetable.filter((item) => item.id !== req.params.id);
  await deletePersistedItem('timetable', req.params.id);
  return res.json({ message: 'Timetable slot removed.' });
}));

app.get('/api/timetable/requests', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, (req, res) => {
  const list = appState.timetableRequests || [];
  const visible = req.user.role === 'admin' ? list : list.filter((item) => item.facultyId === req.user.id);
  return res.json({
    data: [...visible]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .map((item) => ({
        ...item,
        course: getCourse(item.courseId),
        faculty: sanitizeUser(findUserById(item.facultyId))
      }))
  });
});

app.post('/api/timetable/requests', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const { day, slot, courseId, room, requestType = 'add', targetEntryId = null, reason = '' } = req.body || {};
  if (!WEEK_DAYS.includes(day) || typeof slot !== 'string' || typeof courseId !== 'string' || !courseId || typeof room !== 'string' || !room.trim()) {
    return res.status(400).json({ message: 'Day, slot, course, and room are required.' });
  }
  const course = getCourse(courseId);
  if (!course) return res.status(404).json({ message: 'Course not found.' });
  if (course.facultyId !== req.user.id) {
    return res.status(403).json({ message: 'You can only request timetable slots for your assigned courses.' });
  }
  if (!['add', 'change'].includes(requestType)) {
    return res.status(400).json({ message: 'Request type must be add or change.' });
  }
  const conflict = findTimetableConflict({ day, slot: slot.trim(), room: room.trim(), facultyId: req.user.id }, targetEntryId || undefined);
  if (conflict) return res.status(409).json({ message: conflict });

  const requestItem = {
    id: uuidv4(),
    day,
    slot: slot.trim(),
    courseId,
    facultyId: req.user.id,
    room: room.trim(),
    departmentId: course.departmentId,
    requestType,
    targetEntryId: targetEntryId || null,
    reason: typeof reason === 'string' ? reason.trim().slice(0, 500) : '',
    status: 'pending',
    reviewNote: '',
    reviewedBy: null,
    reviewedAt: null,
    createdAt: new Date().toISOString()
  };
  appState.timetableRequests = appState.timetableRequests || [];
  appState.timetableRequests.unshift(requestItem);
  await persistItem('timetableRequests', requestItem);
  return res.status(201).json({ message: 'Timetable request submitted for approval.', request: requestItem });
}));

app.patch('/api/timetable/requests/:id/review', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const requestItem = (appState.timetableRequests || []).find((item) => item.id === req.params.id);
  if (!requestItem) return res.status(404).json({ message: 'Timetable request not found.' });
  const { status, reviewNote = '' } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be approved or rejected.' });
  }

  let appliedEntry = null;
  if (status === 'approved') {
    const conflict = findTimetableConflict(requestItem, requestItem.targetEntryId || undefined);
    if (conflict) return res.status(409).json({ message: conflict });

    if (requestItem.requestType === 'change' && requestItem.targetEntryId) {
      const existing = appState.timetable.find((e) => e.id === requestItem.targetEntryId);
      if (existing) {
        existing.day = requestItem.day;
        existing.slot = requestItem.slot;
        existing.room = requestItem.room;
        existing.courseId = requestItem.courseId;
        existing.semesterId = getCourse(requestItem.courseId)?.semesterId || null;
        await persistItem('timetable', existing);
        appliedEntry = existing;
      }
    }
    if (!appliedEntry) {
      appliedEntry = {
        id: uuidv4(),
        day: requestItem.day,
        slot: requestItem.slot,
        courseId: requestItem.courseId,
        semesterId: getCourse(requestItem.courseId)?.semesterId || null,
        facultyId: requestItem.facultyId,
        room: requestItem.room,
        departmentId: requestItem.departmentId
      };
      appState.timetable.push(appliedEntry);
      await persistItem('timetable', appliedEntry);
    }
  }

  requestItem.status = status;
  requestItem.reviewNote = typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 500) : '';
  requestItem.reviewedBy = req.user.id;
  requestItem.reviewedAt = new Date().toISOString();
  await persistItem('timetableRequests', requestItem);

  return res.json({ message: `Timetable request ${status}.`, request: requestItem, entry: appliedEntry });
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

app.get('/api/attendance/courses', requireAuth, requireRole('faculty'), requireApprovedFaculty, (req, res) => {
  const sessions = appState.attendanceSessions
    .filter((session) => session.facultyId === req.user.id)
    .map((session) => {
      const course = getCourse(session.courseId);
      const students = appState.users.filter((user) =>
        user.role === 'student' && (user.enrolledCourseIds || []).includes(session.courseId)
      );
      const records = appState.attendanceRecords.filter((record) => record.sessionId === session.id);
      const presentIds = new Set(records.filter((record) => record.status === 'present').map((record) => record.studentId));
      return {
        sessionId: session.id,
        course,
        room: session.room,
        date: session.createdAt,
        expiresAt: session.expiresAt,
        code: session.code,
        enrolledCount: students.length,
        presentCount: presentIds.size,
        students: students.map((student) => ({
          id: student.id,
          name: student.name,
          studentId: student.studentId || null,
          status: presentIds.has(student.id) ? 'present' : 'absent'
        }))
      };
    });
  return res.json({ data: sessions });
});

app.get('/api/events', (req, res) => {
  res.json({ data: appState.events });
});

app.get('/api/resources', requireAuth, (req, res) => {
  res.json({ data: appState.resources });
});

app.get('/api/notifications', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  const roleAudience = user.role === 'student' ? 'students' : user.role;
  const visible = appState.notifications.filter((notification) =>
    (!notification.recipientUserId || notification.recipientUserId === user.id) &&
    (
      !notification.audience ||
      notification.audience === 'all' ||
      notification.audience === roleAudience ||
      user.role === 'admin'
    )
  );
  res.json({ data: visible });
});

app.patch('/api/notifications/:id/read', requireAuth, asyncHandler(async (req, res) => {
  const notification = appState.notifications.find((item) => item.id === req.params.id);
  if (!notification) return res.status(404).json({ message: 'Notification not found.' });
  const user = findUserById(req.user.id);
  const roleAudience = user.role === 'student' ? 'students' : user.role;
  const allowed =
    (!notification.recipientUserId || notification.recipientUserId === user.id) &&
    (
      !notification.audience ||
      notification.audience === 'all' ||
      notification.audience === roleAudience ||
      user.role === 'admin'
    );
  if (!allowed) return res.status(403).json({ message: 'You cannot access this notification.' });
  notification.read = true;
  await persistItem('notifications', notification);
  return res.json({ message: 'Notification marked as read.', notification });
}));

app.get('/api/library', requireAuth, (req, res) => {
  res.json({ data: appState.libraryItems });
});

app.get('/api/admissions', requireAuth, (req, res) => {
  res.json({ data: appState.admissions });
});

app.get('/api/placements', requireAuth, (req, res) => {
  res.json({ data: appState.placements });
});

app.post('/api/library/reserve', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const { itemId } = req.body;
  const item = appState.libraryItems.find((entry) => entry.id === itemId);
  if (!item) return res.status(404).json({ message: 'Library item not found.' });
  if (item.availability !== 'Available') {
    return res.status(409).json({ message: 'This item is not currently available.' });
  }
  const existing = appState.libraryReservations.find((entry) =>
    entry.studentId === req.user.id && entry.itemId === itemId && entry.status === 'Reserved'
  );
  if (existing) return res.status(409).json({ message: 'You already reserved this item.' });
  const reservation = {
    id: uuidv4(),
    studentId: req.user.id,
    itemId,
    status: 'Reserved',
    reservedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString()
  };
  appState.libraryReservations.push(reservation);
  await persistItem('libraryReservations', reservation);
  return res.status(201).json({ message: 'Library copy reserved.', reservation });
}));

app.get('/api/library/reservations', requireAuth, requireRole('student'), (req, res) => {
  const reservations = appState.libraryReservations
    .filter((entry) => entry.studentId === req.user.id)
    .map((entry) => ({
      ...entry,
      item: appState.libraryItems.find((item) => item.id === entry.itemId) || null
    }));
  return res.json({ data: reservations });
});

app.post('/api/placements/:id/apply', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const drive = appState.placements.find((entry) => entry.id === req.params.id);
  if (!drive) return res.status(404).json({ message: 'Placement opportunity not found.' });
  if (drive.applyBy && new Date(drive.applyBy).getTime() < Date.now()) {
    return res.status(409).json({ message: 'The application deadline has passed.' });
  }
  const existing = appState.placementApplications.find((entry) =>
    entry.studentId === req.user.id && entry.driveId === drive.id
  );
  if (existing) return res.status(409).json({ message: 'You have already applied for this opportunity.' });
  const application = {
    id: uuidv4(),
    studentId: req.user.id,
    driveId: drive.id,
    status: 'Applied',
    appliedAt: new Date().toISOString()
  };
  appState.placementApplications.push(application);
  await persistItem('placementApplications', application);
  return res.status(201).json({ message: 'Placement application submitted.', application });
}));

app.get('/api/placements/applications/mine', requireAuth, requireRole('student'), (req, res) => {
  const applications = appState.placementApplications
    .filter((entry) => entry.studentId === req.user.id)
    .map((entry) => ({
      ...entry,
      drive: appState.placements.find((drive) => drive.id === entry.driveId) || null
    }));
  return res.json({ data: applications });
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

  const data = filtered.map((assignment) => ({
    ...assignment,
    course: getCourse(assignment.courseId),
    ...(user.role === 'student'
      ? { submission: getAssignmentSubmission(assignment.id, user.id) }
      : {})
  }));
  res.json({ data });
});

app.post('/api/assignments', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const parsed = parseAssignmentInput(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  const course = getCourse(parsed.value.courseId);
  if (!course || course.facultyId !== req.user.id) {
    return res.status(403).json({ message: 'You may only create assignments for your assigned courses.' });
  }

  const assignment = {
    id: uuidv4(),
    ...parsed.value,
    facultyId: req.user.id,
    createdAt: new Date().toISOString()
  };
  await persistItem('assignments', assignment);
  appState.assignments.unshift(assignment);
  return res.status(201).json({ message: 'Assignment created.', assignment: { ...assignment, course } });
}));

app.get('/api/assignments/:id/submissions', requireAuth, requireRole('faculty'), requireApprovedFaculty, (req, res) => {
  const assignment = appState.assignments.find((item) =>
    item.id === req.params.id && item.facultyId === req.user.id
  );
  if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });

  const submissions = appState.assignmentSubmissions
    .filter((submission) => submission.assignmentId === assignment.id)
    .map((submission) => {
      const student = findUserById(submission.studentId);
      return {
        ...submission,
        student: student ? {
          id: student.id,
          name: student.name,
          studentId: student.studentId || null
        } : null
      };
    });
  return res.json({ data: submissions });
});

app.patch('/api/assignments/:id/submissions/:submissionId/review', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const assignment = appState.assignments.find((item) =>
    item.id === req.params.id && item.facultyId === req.user.id
  );
  if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });

  const submission = appState.assignmentSubmissions.find((item) =>
    item.id === req.params.submissionId && item.assignmentId === assignment.id
  );
  if (!submission) return res.status(404).json({ message: 'Submission not found.' });

  const parsed = parseAssignmentReview(req.body, Number(assignment.maxMarks) || 100);
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  const previousSubmission = { ...submission };
  Object.assign(submission, {
    ...parsed.value,
    status: 'Reviewed',
    reviewedBy: req.user.id,
    reviewedAt: new Date().toISOString()
  });
  try {
    await persistItem('assignmentSubmissions', submission);
  } catch (error) {
    Object.assign(submission, previousSubmission);
    throw error;
  }
  return res.json({ message: 'Submission reviewed.', data: submission });
}));

app.post('/api/assignments/:id/submit', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const assignment = appState.assignments.find((item) => item.id === req.params.id);
  if (!assignment) {
    return res.status(404).json({ message: 'Assignment not found.' });
  }

  const student = findUserById(req.user.id);
  if (!(student.enrolledCourseIds || []).includes(assignment.courseId)) {
    return res.status(403).json({ message: 'You are not enrolled in this assignment course.' });
  }
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text || text.length > 10000) {
    return res.status(400).json({ message: 'Provide a submission response of 1 to 10,000 characters.' });
  }

  const existing = getAssignmentSubmission(assignment.id, student.id);
  const submission = {
    id: existing?.id || uuidv4(),
    assignmentId: assignment.id,
    studentId: student.id,
    text,
    status: 'Submitted',
    submittedAt: new Date().toISOString()
  };
  if (existing) {
    appState.assignmentSubmissions = appState.assignmentSubmissions.map((item) =>
      item.id === existing.id ? submission : item
    );
  } else {
    appState.assignmentSubmissions.push(submission);
  }
  await persistItem('assignmentSubmissions', submission);

  return res.json({ message: 'Assignment submission saved.', data: submission });
}));

app.get('/api/lost-found', (req, res) => {
  res.json({ data: appState.lostFound });
});

app.post('/api/lost-found', requireAuth, imageUpload.single('image'), asyncHandler(async (req, res) => {
  const { type, title, description, category, location } = req.body;
  const listingType = type || 'lost';
  if (!['lost', 'found'].includes(listingType) ||
      typeof title !== 'string' || !title.trim() || title.trim().length > 120 ||
      typeof description !== 'string' || !description.trim() || description.trim().length > 1000 ||
      typeof category !== 'string' || !category.trim() || category.trim().length > 60 ||
      typeof location !== 'string' || !location.trim() || location.trim().length > 120) {
    return res.status(400).json({ message: 'Title, description, category, and location are required.' });
  }

  let savedImagePath;
  let image;
  if (req.file) {
    const detected = await fileTypeFromBuffer(req.file.buffer);
    if (!detected || !ALLOWED_IMAGE_TYPES.has(detected.mime) || !['jpg', 'png', 'webp'].includes(detected.ext)) {
      return res.status(400).json({ message: 'The uploaded file is not a supported JPEG, PNG, or WebP image.' });
    }
    const filename = `${randomUUID()}.${detected.ext}`;
    savedImagePath = join(LOST_FOUND_UPLOADS, filename);
    await mkdir(LOST_FOUND_UPLOADS, { recursive: true });
    await writeFile(savedImagePath, req.file.buffer, { flag: 'wx' });
    image = `/uploads/lost-found/${filename}`;
  }

  const item = {
    id: uuidv4(),
    type: listingType,
    title: title.trim(),
    description: description.trim(),
    category: category.trim(),
    location: location.trim(),
    status: 'Open',
    createdAt: new Date().toISOString(),
    image: image || null
  };

  appState.lostFound.unshift(item);
  try {
    await persistItem('lostFound', item);
  } catch (error) {
    appState.lostFound = appState.lostFound.filter((entry) => entry.id !== item.id);
    if (savedImagePath) {
      try {
        await unlink(savedImagePath);
      } catch (cleanupError) {
        console.error('Could not remove an image after its listing failed to save:', cleanupError);
      }
    }
    throw error;
  }
  return res.status(201).json({ message: 'Lost and found item recorded.', item });
}));

app.post('/api/lost-found/:id/claim', requireAuth, requireRole('student', 'faculty'), asyncHandler(async (req, res) => {
  const item = appState.lostFound.find((entry) => entry.id === req.params.id);
  if (!item || item.status !== 'Open') {
    return res.status(404).json({ message: 'This item is not available for a new ownership claim.' });
  }
  const existing = appState.lostFoundClaims.find((entry) =>
    entry.itemId === item.id && entry.claimantId === req.user.id
  );
  if (existing) return res.status(409).json({ message: 'You already submitted a claim for this item.' });
  const claim = {
    id: uuidv4(),
    itemId: item.id,
    claimantId: req.user.id,
    status: 'Submitted',
    createdAt: new Date().toISOString()
  };
  appState.lostFoundClaims.push(claim);
  await persistItem('lostFoundClaims', claim);
  return res.status(201).json({ message: 'Ownership claim submitted for Campus Security review.', claim });
}));

app.post('/api/attendance/corrections', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const { sessionId, reason } = req.body;
  const session = appState.attendanceSessions.find((entry) => entry.id === sessionId);
  if (!session) return res.status(404).json({ message: 'Attendance session not found.' });
  const user = findUserById(req.user.id);
  if (!(user.enrolledCourseIds || []).includes(session.courseId)) {
    return res.status(403).json({ message: 'You are not enrolled in this course.' });
  }
  if (typeof reason !== 'string' || reason.trim().length < 10 || reason.trim().length > 2000) {
    return res.status(400).json({ message: 'Provide a correction reason of 10 to 2000 characters.' });
  }
  const existing = appState.attendanceCorrections.find((entry) =>
    entry.studentId === user.id && entry.sessionId === sessionId && entry.status === 'Submitted'
  );
  if (existing) return res.status(409).json({ message: 'A pending correction request already exists for this session.' });
  const correction = {
    id: uuidv4(),
    studentId: user.id,
    sessionId,
    courseId: session.courseId,
    reason: reason.trim(),
    status: 'Submitted',
    createdAt: new Date().toISOString()
  };
  appState.attendanceCorrections.push(correction);
  await persistItem('attendanceCorrections', correction);
  return res.status(201).json({ message: 'Attendance correction request submitted.', correction });
}));

app.get('/api/attendance/corrections/mine', requireAuth, requireRole('student'), (req, res) => {
  const corrections = appState.attendanceCorrections
    .filter((entry) => entry.studentId === req.user.id)
    .map((entry) => ({ ...entry, course: getCourse(entry.courseId) }));
  return res.json({ data: corrections });
});

app.get('/api/attendance/corrections', requireAuth, requireRole('faculty'), requireApprovedFaculty, (req, res) => {
  const assignedCourseIds = new Set(
    appState.courses.filter((course) => isFacultyAssignedToCourse(course, req.user.id)).map((course) => course.id)
  );
  const corrections = appState.attendanceCorrections
    .filter((entry) => assignedCourseIds.has(entry.courseId))
    .map((entry) => ({
      ...entry,
      course: getCourse(entry.courseId),
      student: sanitizeUser(findUserById(entry.studentId))
    }));
  return res.json({ data: corrections });
});

app.patch('/api/attendance/corrections/:id/review', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const correction = appState.attendanceCorrections.find((entry) => entry.id === req.params.id);
  if (!correction) return res.status(404).json({ message: 'Correction request not found.' });
  const course = getCourse(correction.courseId);
  if (!course || !isFacultyAssignedToCourse(course, req.user.id)) {
    return res.status(403).json({ message: 'You cannot review this attendance correction.' });
  }
  const { status, reviewNote } = req.body;
  if (!['Approved', 'Rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be Approved or Rejected.' });
  }
  correction.status = status;
  correction.reviewedBy = req.user.id;
  correction.reviewNote = typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 2000) : '';
  correction.reviewedAt = new Date().toISOString();

  if (status === 'Approved') {
    const existingRecord = appState.attendanceRecords.find((record) =>
      record.studentId === correction.studentId && record.sessionId === correction.sessionId
    );
    if (!existingRecord) {
      const record = {
        id: uuidv4(),
        studentId: correction.studentId,
        sessionId: correction.sessionId,
        status: 'present',
        markedAt: correction.reviewedAt
      };
      appState.attendanceRecords.push(record);
      await persistItem('attendanceRecords', record);
    } else {
      existingRecord.status = 'present';
      existingRecord.markedAt = correction.reviewedAt;
      await persistItem('attendanceRecords', existingRecord);
    }
  }
  await persistItem('attendanceCorrections', correction);
  return res.json({ message: `Attendance correction ${status.toLowerCase()}.`, correction });
}));

app.post('/api/attendance/sessions', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const { courseId, room } = req.body;
  if (!courseId || !room) {
    return res.status(400).json({ message: 'Course and room are required.' });
  }
  const authorizedCourse = appState.courses.some((course) =>
    course.id === courseId && isFacultyAssignedToCourse(course, req.user.id)
  );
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

app.post('/api/support/appointments', requireAuth, requireRole('student'), asyncHandler(async (req, res) => {
  const { topic, preferredDate, preferredTime, privacyConsent } = req.body;
  if (typeof topic !== 'string' || topic.trim().length < 3 || topic.trim().length > 120) {
    return res.status(400).json({ message: 'Provide a support topic of 3 to 120 characters.' });
  }
  const date = new Date(preferredDate);
  if (!preferredDate || Number.isNaN(date.getTime()) || date.getTime() < Date.now()) {
    return res.status(400).json({ message: 'Choose a future appointment date.' });
  }
  if (typeof preferredTime !== 'string' || !preferredTime.trim()) {
    return res.status(400).json({ message: 'Choose an appointment time.' });
  }
  if (privacyConsent !== true) {
    return res.status(400).json({ message: 'Privacy consent is required.' });
  }
  const appointment = {
    id: uuidv4(),
    studentId: req.user.id,
    topic: topic.trim(),
    preferredDate: date.toISOString(),
    preferredTime: preferredTime.trim(),
    privacyConsent: true,
    status: 'Requested',
    createdAt: new Date().toISOString()
  };
  appState.supportAppointments.push(appointment);
  await persistItem('supportAppointments', appointment);
  return res.status(201).json({ message: 'Confidential support appointment requested.', appointment });
}));

app.get('/api/support/appointments/mine', requireAuth, requireRole('student'), (req, res) => {
  const appointments = appState.supportAppointments
    .filter((entry) => entry.studentId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return res.json({ data: appointments });
});

app.post('/api/admin/advising-invitations', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
  const { studentId, note } = req.body;
  const student = findUserById(studentId);
  if (!student || student.role !== 'student') {
    return res.status(404).json({ message: 'Student not found.' });
  }
  const notification = {
    id: uuidv4(),
    type: 'support',
    title: 'Academic advising invitation',
    message: typeof note === 'string' && note.trim()
      ? note.trim()
      : 'An academic advisor would like to schedule a supportive guidance appointment.',
    audience: 'students',
    recipientUserId: student.id,
    read: false,
    createdAt: new Date().toISOString()
  };
  appState.notifications.unshift(notification);
  await persistItem('notifications', notification);
  return res.status(201).json({ message: 'Advising invitation sent.', notification });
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

function gradeForPercentage(percentage) {
  if (percentage >= 90) return { grade: 'O', creditPoints: 10 };
  if (percentage >= 80) return { grade: 'A+', creditPoints: 9 };
  if (percentage >= 70) return { grade: 'A', creditPoints: 8 };
  if (percentage >= 60) return { grade: 'B+', creditPoints: 7 };
  if (percentage >= 50) return { grade: 'B', creditPoints: 6 };
  if (percentage >= 40) return { grade: 'C', creditPoints: 5 };
  return { grade: 'F', creditPoints: 0 };
}

app.get('/api/academics/mine', requireAuth, requireRole('student'), (req, res) => {
  const records = appState.academicRecords
    .filter((record) => record.studentId === req.user.id)
    .map((record) => ({ ...record, course: getCourse(record.courseId) }));
  const published = records.filter((record) => record.status === 'Published');
  const earnedCredits = published.reduce((sum, record) =>
    sum + (getCourse(record.courseId)?.credits || 0), 0);
  const weightedPoints = published.reduce((sum, record) =>
    sum + ((record.creditPoints || 0) * (getCourse(record.courseId)?.credits || 0)), 0);
  const sgpa = earnedCredits ? Number((weightedPoints / earnedCredits).toFixed(2)) : 0;
  return res.json({
    data: {
      records,
      sgpa,
      cgpa: sgpa,
      publishedCount: published.length
    }
  });
});

app.post('/api/academics/records', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
  const { studentId, courseId, semester, session, internalMarks, externalMarks, maxMarks = 100, status = 'Published' } = req.body;
  const course = getCourse(courseId);
  if (!course || !isFacultyAssignedToCourse(course, req.user.id)) {
    return res.status(403).json({ message: 'You may only publish results for your assigned courses.' });
  }
  const student = findUserById(studentId) || appState.users.find((user) =>
    user.role === 'student' &&
    (
      user.studentId?.toLowerCase() === String(studentId).trim().toLowerCase() ||
      user.enrollmentNumber?.toLowerCase() === String(studentId).trim().toLowerCase()
    )
  );
  if (!student || student.role !== 'student' || !(student.enrolledCourseIds || []).includes(courseId)) {
    return res.status(400).json({ message: 'Select an enrolled student for this course.' });
  }
  if (typeof semester !== 'string' || !semester.trim() || typeof session !== 'string' || !session.trim()) {
    return res.status(400).json({ message: 'Semester and academic session are required.' });
  }
  const parsedInternal = Number(internalMarks);
  const parsedExternal = Number(externalMarks);
  const parsedMax = Number(maxMarks);
  if (!Number.isFinite(parsedInternal) || !Number.isFinite(parsedExternal) ||
      !Number.isFinite(parsedMax) || parsedMax < 1 ||
      parsedInternal < 0 || parsedExternal < 0 ||
      parsedInternal + parsedExternal > parsedMax ||
      !['Pending', 'Published', 'Withheld'].includes(status)) {
    return res.status(400).json({ message: 'Enter valid marks and result status.' });
  }
  const percentage = ((parsedInternal + parsedExternal) / parsedMax) * 100;
  const resultGrade = gradeForPercentage(percentage);
  let record = appState.academicRecords.find((entry) =>
    entry.studentId === studentId && entry.courseId === courseId && entry.semester === semester.trim()
  );
  if (record) {
    Object.assign(record, {
      session: session.trim(),
      internalMarks: parsedInternal,
      externalMarks: parsedExternal,
      maxMarks: parsedMax,
      ...resultGrade,
      status,
      semesterId: course.semesterId || null
    });
  } else {
    record = {
      id: uuidv4(),
      studentId,
      courseId,
      semesterId: course.semesterId || null,
      semester: semester.trim(),
      session: session.trim(),
      internalMarks: parsedInternal,
      externalMarks: parsedExternal,
      maxMarks: parsedMax,
      ...resultGrade,
      status,
      createdAt: new Date().toISOString()
    };
    appState.academicRecords.push(record);
  }
  await persistItem('academicRecords', record);
  return res.json({ message: 'Academic result saved.', record: { ...record, course } });
}));

app.get('/api/certificates/mine', requireAuth, requireRole('student'), (req, res) => {
  const certificates = appState.certificates
    .filter((entry) => entry.studentId === req.user.id)
    .map((entry) => ({ ...entry }));
  return res.json({ data: certificates });
});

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
      .filter((entry) =>
        ids ? ids.includes(entry.courseId) :
          user.role === 'faculty' ? entry.facultyId === user.id :
            user.role === 'admin'
      )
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
    const assignmentsList = appState.assignments.filter((item) =>
      courseIds ? courseIds.includes(item.courseId) :
        user.role === 'faculty' ? item.facultyId === user.id :
          user.role === 'admin'
    );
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
    return res.status(400).json({
      message: 'Please ask a question about campus life or academics.'
    });
  }

  if (query.length > 2000) {
    return res.status(400).json({
      message: 'Please keep questions under 2,000 characters.'
    });
  }

  const user = findUserById(req.user.id);

  if (!user) {
    return res.status(401).json({ message: 'User not found. Please log in again.' });
  }

  const history = Array.isArray(req.body?.history)
    ? req.body.history
        .filter((message) =>
          message &&
          ['user', 'model'].includes(message.role) &&
          typeof message.text === 'string' &&
          message.text.trim()
        )
        .slice(-8)
        .map((message) => ({
          role: message.role,
          parts: [{ text: message.text.trim().slice(0, 2000) }]
        }))
    : [];

  const apiKey = process.env.GEMINI_API_KEY;

  // Local campus knowledge fallback when Gemini is not configured.
  if (!apiKey) {
    return res.json({
      response: getLocalCampusAnswer(query, user),
      provider: 'campus-knowledge',
      liveAiConfigured: false,
      suggestions: [
        'Show my timetable',
        'What is my attendance?',
        'Latest college notices'
      ]
    });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  const campusContext = {
    currentDate: new Date().toISOString(),
    userRole: user.role,

    student: user.role === 'student'
      ? {
          name: user.name,
          department: user.department
        }
      : null,

    courses: appState.courses.filter((course) =>
      user.role === 'admin' ||
      (user.role === 'student' &&
        (user.enrolledCourseIds || []).includes(course.id)) ||
      (user.role === 'faculty' && course.facultyId === user.id)
    ),

    timetable: appState.timetable
      .filter((entry) =>
        user.role === 'admin' ||
        (user.role === 'student' &&
          (user.enrolledCourseIds || []).includes(entry.courseId)) ||
        (user.role === 'faculty' && entry.facultyId === user.id)
      )
      .map((entry) => ({
        ...entry,
        courseName: getCourse(entry.courseId)?.name
      })),

    notices: noticesForRole(
      user.role === 'student' ? 'students' : user.role
    ).slice(0, 12),

    assignments: appState.assignments.filter((item) =>
      user.role === 'admin' ||
      (user.role === 'student' &&
        (user.enrolledCourseIds || []).includes(item.courseId)) ||
      (user.role === 'faculty' && item.facultyId === user.id)
    ),

    attendance: user.role === 'student'
      ? getStudentAttendance(user.id)
      : null,

    events: appState.events
  };

  const contents = [
    ...history,
    {
      role: 'user',
      parts: [{ text: query }]
    }
  ];

  const payload = {
    systemInstruction: {
      parts: [{
        text: `You are CampusPulse AI, an intelligent college management assistant.

Your responsibilities:
1. Help students with academic and campus-related questions.
2. Answer questions using the provided campus context.
3. Help faculty with their academic information.
4. Help administrators understand campus information.
5. Explain answers in simple, clear and friendly language.

Important rules:
- Use the campus context as the source of truth for campus-specific information.
- Never invent attendance, timetable, assignment, notice or event details.
- Never reveal another student's private information.
- Do not claim to perform actions that you have not actually performed.
- If information is unavailable, clearly explain that.
- Give practical and concise answers.
- Adapt your response according to the user's role.

CAMPUS CONTEXT:
${JSON.stringify(campusContext)}`
      }]
    },
    contents,
    generationConfig: { temperature: 0.3, maxOutputTokens: 800 }
  };
  const generated = await requestGeminiAnswer({ apiKey, model, payload });
  if (generated.provider === 'gemini') {
    return res.json({
      response: generated.answer,
      provider: 'gemini',
      liveAiConfigured: true,
      suggestions: ['Show my timetable', 'What is my attendance?', 'Latest college notices']
    });
  }

  return res.json({
    response: getLocalCampusAnswer(query, user),
    provider: 'campus-knowledge',
    liveAiConfigured: true,
    fallback: true,
    fallbackReason: generated.fallbackReason,
    suggestions: ['Show my timetable', 'What is my attendance?', 'Latest college notices']
  });
}));

app.get('/api/stats', requireAuth, (req, res) => {
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ message: 'User not found.' });
  }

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
  errorMonitor.count += 1;
  const routeParts = String(req.path || '/').split('/').filter(Boolean).slice(0, 2);
  if (isProduction) console.error('CampusPulse API request failed:', req.method, `/${routeParts.join('/')}`);
  else console.error(err);
  errorMonitor.recent.unshift({
    method: req.method,
    route: `/${routeParts.join('/')}`,
    statusCode: err instanceof multer.MulterError ? (err.code === 'LIMIT_FILE_SIZE' ? 413 : 400) : 500,
    occurredAt: new Date().toISOString()
  });
  errorMonitor.recent = errorMonitor.recent.slice(0, 25);

  if (res.headersSent) return next(err);

  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;

    return res.status(status).json({
      message: err.code === 'LIMIT_FILE_SIZE'
        ? 'Image must be 5 MB or smaller.'
        : 'Upload one image at a time.'
    });
  }

  if (err.message === 'Only JPEG, PNG, or WebP images are allowed.') {
    return res.status(400).json({ message: err.message });
  }

  return res.status(500).json({
    message: 'Internal server error.'
  });
});

const startServer = async () => {
  try {
    isMongoConnected.value = await connectDB();

    if (isMongoConnected.value) {
      await loadOrSeedMongoData();
    }

    if (isProduction) {
      await ensureInitialAdmin();
    }

    httpServer.listen(PORT, () => {
      console.log(`CampusPulse AI API running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('CampusPulse startup failed:', error);
    process.exitCode = 1;
  }
};

startServer();
