import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { createCsvReport, createPdfReport, getAdminReport } from '../admin-data.js';

const reports = new Set(['students', 'faculty', 'departments', 'enrollments', 'attendance', 'academics', 'approvals', 'serviceDesk', 'campusActivity']);
const validName = (value, max = 100) => typeof value === 'string' && Boolean(value.trim()) && value.trim().length <= max;
const duplicate = (error) => error?.code === 11000;
const dateOnly = (value) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value || '').slice(0, 10);

export function createAdminManagementRouter({ requireAuth, requireRole, asyncHandler, appState, models, isMongoConnected, persistItem }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('admin'));

  router.get('/departments', (req, res) => {
    const query = String(req.query.q || '').trim().toLowerCase();
    const data = appState.departments
      .filter((department) => !query || `${department.name} ${department.code} ${department.head || ''}`.toLowerCase().includes(query))
      .map((department) => {
        const deptCourses = appState.courses.filter((course) => course.departmentId === department.id);
        const courseIds = new Set(deptCourses.map((course) => course.id));
        const students = appState.users.filter((user) => user.role === 'student' &&
          (user.department === department.name || user.department === department.code || (user.enrolledCourseIds || []).some((id) => courseIds.has(id))));
        const assignedFacultyIds = new Set(deptCourses.map((course) => course.facultyId).filter(Boolean));
        const faculty = appState.users.filter((user) => user.role === 'faculty' &&
          (assignedFacultyIds.has(user.id) || user.department === department.name || user.department === department.code));
        return { ...department, isActive: department.isActive !== false, counts: {
          students: students.length, faculty: faculty.length, courses: deptCourses.length,
          enrollments: students.reduce((sum, user) => sum + (user.enrolledCourseIds || []).filter((id) => courseIds.has(id)).length, 0)
        }, students: students.map(({ id, name, studentId, email }) => ({ id, name, studentId, email })),
        faculty: faculty.map(({ id, name, email, facultyEmployeeId, facultyStatus }) => ({ id, name, email, facultyEmployeeId, facultyStatus })), courses: deptCourses };
      });
    return res.json({ data });
  });

  router.post('/departments', asyncHandler(async (req, res) => {
    const { name, code, head = '' } = req.body || {};
    if (!validName(name, 100) || !validName(code, 12) || (typeof head !== 'string' || head.length > 100)) {
      return res.status(400).json({ message: 'Department name, a code up to 12 characters, and a valid department head are required.' });
    }
    const normalizedCode = code.trim().toUpperCase();
    if (appState.departments.some((item) => item.name.toLowerCase() === name.trim().toLowerCase() || item.code.toUpperCase() === normalizedCode)) {
      return res.status(409).json({ message: 'A department already uses this name or code.' });
    }
    const department = { id: uuidv4(), name: name.trim(), code: normalizedCode, head: head.trim(), isActive: true };
    appState.departments.push(department);
    try { await persistItem('departments', department); }
    catch (error) { appState.departments = appState.departments.filter((item) => item.id !== department.id); if (duplicate(error)) return res.status(409).json({ message: 'A department already uses this code.' }); throw error; }
    return res.status(201).json({ message: 'Department created.', department });
  }));

  router.patch('/departments/:id', asyncHandler(async (req, res) => {
    const department = appState.departments.find((item) => item.id === req.params.id);
    if (!department) return res.status(404).json({ message: 'Department not found.' });
    const { name, code, head, isActive } = req.body || {};
    if (name !== undefined && !validName(name, 100)) return res.status(400).json({ message: 'Department name must be 1 to 100 characters.' });
    if (code !== undefined && !validName(code, 12)) return res.status(400).json({ message: 'Department code must be 1 to 12 characters.' });
    if (head !== undefined && (typeof head !== 'string' || head.length > 100)) return res.status(400).json({ message: 'Department head must be up to 100 characters.' });
    if (isActive !== undefined && typeof isActive !== 'boolean') return res.status(400).json({ message: 'isActive must be a boolean.' });
    const nextName = name?.trim() || department.name;
    const nextCode = code?.trim().toUpperCase() || department.code;
    if (appState.departments.some((item) => item.id !== department.id && (item.name.toLowerCase() === nextName.toLowerCase() || item.code.toUpperCase() === nextCode))) {
      return res.status(409).json({ message: 'A department already uses this name or code.' });
    }
    const previous = { ...department };
    Object.assign(department, { name: nextName, code: nextCode });
    if (head !== undefined) department.head = head.trim();
    if (isActive !== undefined) department.isActive = isActive;
    try { await persistItem('departments', department); }
    catch (error) {
      Object.assign(department, previous);
      if (duplicate(error)) return res.status(409).json({ message: 'A department already uses this code.' });
      throw error;
    }
    return res.json({ message: 'Department updated.', department });
  }));

  router.get('/semesters', (_req, res) => res.json({ data: [...appState.semesters]
    .sort((a, b) => dateOnly(a.startDate).localeCompare(dateOnly(b.startDate)))
    .map((semester) => ({ ...semester, startDate: dateOnly(semester.startDate), endDate: dateOnly(semester.endDate) })) }));
  router.post('/semesters', asyncHandler(async (req, res) => {
    const result = validateSemester(req.body || {}, appState.semesters);
    if (result.error) return res.status(result.status).json({ message: result.error });
    const semester = { id: uuidv4(), ...result.value, isActive: req.body.isActive !== false, createdAt: new Date().toISOString() };
    appState.semesters.push(semester);
    try { await persistItem('semesters', semester); }
    catch (error) { appState.semesters = appState.semesters.filter((item) => item.id !== semester.id); if (duplicate(error)) return res.status(409).json({ message: 'This semester code already exists in that academic year.' }); throw error; }
    return res.status(201).json({ message: 'Semester created.', semester });
  }));
  router.patch('/semesters/:id', asyncHandler(async (req, res) => {
    const semester = appState.semesters.find((item) => item.id === req.params.id);
    if (!semester) return res.status(404).json({ message: 'Semester not found.' });
    const result = validateSemester({ ...semester, ...req.body }, appState.semesters, semester.id);
    if (result.error) return res.status(result.status).json({ message: result.error });
    const previous = { ...semester };
    Object.assign(semester, result.value);
    if (req.body.isActive !== undefined) semester.isActive = req.body.isActive;
    try { await persistItem('semesters', semester); }
    catch (error) { Object.assign(semester, previous); if (duplicate(error)) return res.status(409).json({ message: 'This semester name or code already exists in that academic year.' }); throw error; }
    return res.json({ message: 'Semester updated.', semester });
  }));

  router.get('/reports/:report.:format', asyncHandler(async (req, res) => {
    if (!reports.has(req.params.report)) return res.status(404).json({ message: 'Unknown report.' });
    const format = req.params.format.toLowerCase();
    if (!['csv', 'pdf'].includes(format)) return res.status(400).json({ message: 'Report format must be CSV or PDF.' });
    const report = await getAdminReport(req.params.report, { models, appState, isMongoConnected });
    const date = report.generatedAt.toISOString().slice(0, 10);
    const filename = `campuspulse-${req.params.report}-${date}.${format}`;
    res.set('Content-Disposition', `attachment; filename="${filename}"`);
    res.set('Cache-Control', 'private, no-store');
    if (format === 'csv') return res.type('text/csv; charset=utf-8').send(createCsvReport(report.title, report.columns, report.rows, report.generatedAt));
    return res.type('application/pdf').send(createPdfReport(report.title, report.columns, report.rows, report.generatedAt));
  }));

  return router;
}

function validateSemester(input, existing, ignoredId) {
  const { name, code, academicYear, startDate, endDate, isActive } = input;
  if (!validName(name, 60) || !validName(code, 20) || !/^\d{4}-\d{4}$/.test(String(academicYear || ''))) {
    return { status: 400, error: 'Provide a semester name, code, and academic year in YYYY-YYYY format.' };
  }
  const normalizedCode = code.trim().toUpperCase();
  if (existing.some((item) => item.id !== ignoredId && item.academicYear === academicYear &&
    (item.code.toUpperCase() === normalizedCode || item.name.toLowerCase() === name.trim().toLowerCase()))) {
    return { status: 409, error: 'This semester name or code already exists in that academic year.' };
  }
  const normalizeDate = (value) => {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : value;
  };
  const normalizedStart = normalizeDate(startDate);
  const normalizedEnd = normalizeDate(endDate);
  const start = normalizedStart ? new Date(`${normalizedStart}T00:00:00.000Z`) : new Date(NaN);
  const end = normalizedEnd ? new Date(`${normalizedEnd}T00:00:00.000Z`) : new Date(NaN);
  if (!normalizedStart || !normalizedEnd || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    return { status: 400, error: 'Semester start date must be before its end date.' };
  }
  if (typeof isActive !== 'boolean' && isActive !== undefined) return { status: 400, error: 'isActive must be a boolean.' };
  const active = isActive !== false;
  if (active && existing.some((item) => item.id !== ignoredId && item.isActive !== false && item.academicYear === academicYear &&
    start.getTime() <= new Date(item.endDate).getTime() && new Date(item.startDate).getTime() <= end.getTime())) {
    return { status: 409, error: 'Active semesters in the same academic year cannot have overlapping dates.' };
  }
  return { value: { name: name.trim(), code: normalizedCode, academicYear, startDate: normalizedStart, endDate: normalizedEnd, isActive: active } };
}
