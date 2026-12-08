const empty = (value = 0) => value ?? 0;

export async function buildAdminMetrics({ models, appState, isMongoConnected, now = new Date() }) {
  if (!isMongoConnected()) {
    const users = appState.users;
    const students = users.filter((user) => user.role === 'student');
    const faculty = users.filter((user) => user.role === 'faculty');
    const departmentWise = appState.departments.map((department) => {
      const departmentCourses = appState.courses.filter((course) => course.departmentId === department.id);
      const courseIds = new Set(departmentCourses.map((course) => course.id));
      const departmentStudents = students.filter((student) =>
        student.department === department.name || student.department === department.code ||
        (student.enrolledCourseIds || []).some((id) => courseIds.has(id))
      );
      return { departmentId: department.id, name: department.name, code: department.code, students: departmentStudents.length,
        enrollments: departmentStudents.reduce((sum, student) => sum + (student.enrolledCourseIds || []).filter((id) => courseIds.has(id)).length, 0) };
    });
    const present = appState.attendanceRecords.filter((row) => row.status === 'present').length;
    const absent = appState.attendanceRecords.filter((row) => row.status === 'absent').length;
    const published = appState.academicRecords.filter((row) => row.status === 'Published');
    const academicPct = (row) => ((Number(row.internalMarks) || 0) + (Number(row.externalMarks) || 0)) / (Number(row.maxMarks) || 100) * 100;
    const requestsByStatus = appState.complaints.reduce((out, item) => ({ ...out, [item.status]: (out[item.status] || 0) + 1 }), {});
    return {
      source: 'demo-memory', generatedAt: now.toISOString(),
      totals: { students: students.length, faculty: faculty.length, departments: appState.departments.length, courses: appState.courses.length,
        enrollments: students.reduce((sum, item) => sum + (item.enrolledCourseIds || []).filter((id) => appState.courses.some((course) => course.id === id)).length, 0) },
      departmentEnrollments: departmentWise,
      attendance: { present, absent, total: present + absent, rate: present + absent ? Math.round(present / (present + absent) * 100) : 0 },
      academicPerformance: { records: published.length, averagePercentage: published.length ? Number((published.reduce((s, row) => s + academicPct(row), 0) / published.length).toFixed(1)) : 0 },
      pending: { facultyApprovals: faculty.filter((item) => item.facultyStatus === 'pending').length,
        courseProposals: (appState.courseProposals || []).filter((item) => item.status === 'pending').length,
        timetableRequests: (appState.timetableRequests || []).filter((item) => item.status === 'pending').length },
      serviceDesk: { total: appState.complaints.length, byStatus: requestsByStatus },
      campusActivity: { events: appState.events.length, registrations: appState.events.reduce((sum, event) => sum + (event.registered || 0), 0),
        newServiceRequests30Days: appState.complaints.filter((item) => new Date(item.createdAt || 0) >= new Date(now.getTime() - 30 * 86400000)).length }
    };
  }

  const since = new Date(now.getTime() - 30 * 86400000);
  const [students, faculty, departments, courses, departmentRows, departmentMembers, departmentCourseCounts, enrollments, departmentEnrollmentRows, attendance, performance,
    pendingFacultyApprovals, pendingCourseProposals, pendingTimetableRequests, serviceDesk, events, eventRegistrations, newServiceRequests30Days] = await Promise.all([
    models.users.countDocuments({ role: 'student' }),
    models.users.countDocuments({ role: 'faculty' }),
    models.departments.countDocuments({}),
    models.courses.countDocuments({}),
    models.departments.find({}).lean(),
    models.users.aggregate([{ $match: { role: 'student' } }, { $group: { _id: '$department', students: { $sum: 1 } } }]),
    models.courses.aggregate([
      { $group: { _id: '$departmentId', courses: { $sum: 1 }, facultyIds: { $addToSet: '$facultyId' } } },
      {
        $project: {
          courses: 1,
          faculty: {
            $size: {
              $filter: {
                input: '$facultyIds',
                as: 'facultyId',
                cond: { $ne: ['$$facultyId', null] }
              }
            }
          }
        }
      }
    ]),
    models.users.aggregate([
      { $match: { role: 'student' } }, { $unwind: '$enrolledCourseIds' },
      { $lookup: { from: 'courses', localField: 'enrolledCourseIds', foreignField: 'id', as: 'course' } }, { $unwind: '$course' },
      { $group: { _id: { studentId: '$id', courseId: '$enrolledCourseIds' } } },
      { $group: { _id: null, total: { $sum: 1 } } }
    ]),
    models.users.aggregate([
      { $match: { role: 'student' } }, { $unwind: '$enrolledCourseIds' },
      { $lookup: { from: 'courses', localField: 'enrolledCourseIds', foreignField: 'id', as: 'course' } }, { $unwind: '$course' },
      { $group: { _id: '$course.departmentId', students: { $addToSet: '$id' }, enrollments: { $sum: 1 } } },
      { $lookup: { from: 'departments', localField: '_id', foreignField: 'id', as: 'department' } },
      { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, departmentId: '$_id', name: { $ifNull: ['$department.name', 'Unknown department'] }, code: { $ifNull: ['$department.code', ''] }, students: { $size: '$students' }, enrollments: 1 } },
      { $sort: { name: 1 } }
    ]),
    models.attendanceRecords.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    models.academicRecords.aggregate([
      { $match: { status: 'Published' } },
      { $project: { studentId: 1, percentage: { $multiply: [{ $divide: [{ $add: [{ $ifNull: ['$internalMarks', 0] }, { $ifNull: ['$externalMarks', 0] }] }, { $max: [1, { $ifNull: ['$maxMarks', 100] }] }] }, 100] } } },
      { $group: { _id: null, records: { $sum: 1 }, averagePercentage: { $avg: '$percentage' }, students: { $addToSet: '$studentId' } } },
      { $project: { _id: 0, records: 1, averagePercentage: { $round: ['$averagePercentage', 1] }, students: { $size: '$students' } } }
    ]),
    models.users.countDocuments({ role: 'faculty', facultyStatus: 'pending' }),
    models.courseProposals.countDocuments({ status: 'pending' }),
    models.timetableRequests.countDocuments({ status: 'pending' }),
    models.complaints.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    models.events.countDocuments({}),
    models.events.aggregate([{ $group: { _id: null, total: { $sum: { $ifNull: ['$registered', 0] } } } }]),
    models.complaints.countDocuments({ createdAt: { $gte: since } })
  ]);
  const attendanceByStatus = Object.fromEntries(attendance.map((row) => [row._id, row.count]));
  const enrollmentByDepartmentId = new Map(departmentEnrollmentRows.map((row) => [row.departmentId, row]));
  const studentsByDepartment = new Map(departmentMembers.map((row) => [String(row._id || '').toLowerCase(), row.students]));
  const coursesByDepartment = new Map(departmentCourseCounts.map((row) => [row._id, row]));
  const departmentEnrollments = departmentRows.map((department) => {
    const enrollment = enrollmentByDepartmentId.get(department.id);
    const assignedStudents = studentsByDepartment.get(String(department.name || '').toLowerCase()) ||
      studentsByDepartment.get(String(department.code || '').toLowerCase()) || 0;
    return { departmentId: department.id, name: department.name, code: department.code,
      students: Math.max(assignedStudents, enrollment?.students || 0), enrollments: enrollment?.enrollments || 0,
      courses: coursesByDepartment.get(department.id)?.courses || 0,
      faculty: coursesByDepartment.get(department.id)?.faculty || 0 };
  });
  const present = empty(attendanceByStatus.present);
  const absent = empty(attendanceByStatus.absent);
  const requestsByStatus = Object.fromEntries(serviceDesk.map((row) => [row._id || 'Unspecified', row.count]));
  const performanceData = performance[0] || { records: 0, students: 0, averagePercentage: 0 };
  return {
    source: 'mongodb', generatedAt: now.toISOString(),
    totals: { students, faculty, departments, courses, enrollments: empty(enrollments[0]?.total) },
    departmentEnrollments,
    attendance: { present, absent, total: present + absent, rate: present + absent ? Number((present / (present + absent) * 100).toFixed(1)) : 0 },
    academicPerformance: { records: performanceData.records, students: performanceData.students, averagePercentage: performanceData.averagePercentage },
    pending: { facultyApprovals: pendingFacultyApprovals, courseProposals: pendingCourseProposals, timetableRequests: pendingTimetableRequests },
    serviceDesk: { total: Object.values(requestsByStatus).reduce((sum, count) => sum + count, 0), byStatus: requestsByStatus },
    campusActivity: { events, registrations: empty(eventRegistrations[0]?.total), newServiceRequests30Days }
  };
}

const csvCell = (value) => {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

export function createCsvReport(title, columns, rows, generatedAt = new Date()) {
  return [csvCell(title), csvCell(`Generated: ${generatedAt.toISOString()}`), columns.map(csvCell).join(','),
    ...rows.map((row) => columns.map((column) => csvCell(row[column])).join(','))].join('\r\n') + '\r\n';
}

const pdfEscape = (value) => String(value ?? '').replace(/[^\x20-\x7E]/g, '?').replaceAll('\\', '\\\\').replaceAll('(', '\\(').replaceAll(')', '\\)');

export function createPdfReport(title, columns, rows, generatedAt = new Date()) {
  const heading = `${title} | Generated ${generatedAt.toISOString()}`;
  const rawLines = [heading, columns.join(' | '), ...rows.map((row) => columns.map((column) => row[column] ?? '').join(' | '))];
  const lines = rawLines.flatMap((line) => {
    const text = String(line).replace(/[^\x20-\x7E]/g, '?');
    if (!text) return [''];
    const parts = [];
    for (let offset = 0; offset < text.length; offset += 92) parts.push(text.slice(offset, offset + 92));
    return parts;
  });
  const pages = [];
  for (let i = 0; i < lines.length; i += 48) pages.push(lines.slice(i, i + 48));
  if (!pages.length) pages.push([]);

  const objects = [];
  const pageIds = pages.map((_, index) => 4 + index * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  pages.forEach((page, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const stream = ['BT', '/F1 9 Tf', '45 800 Td', '12 TL', ...page.flatMap((line) => [`(${pdfEscape(line)}) Tj`, 'T*']), 'ET'].join('\n');
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}\nendstream`;
  });
  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = Buffer.byteLength(body, 'ascii');
    body += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(body, 'ascii');
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) body += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(body, 'ascii');
}

async function loadReportData(report, models, appState, isMongoConnected) {
  if (!isMongoConnected()) return appState;
  const collectionNames = {
    users: 'users', courses: 'courses', departments: 'departments', attendanceRecords: 'attendanceRecords',
    attendanceSessions: 'attendanceSessions', academicRecords: 'academicRecords', courseProposals: 'courseProposals',
    timetableRequests: 'timetableRequests', complaints: 'complaints', events: 'events'
  };
  const needed = {
    students: ['users', 'courses'], faculty: ['users'], departments: ['users', 'courses', 'departments'],
    enrollments: ['users', 'courses', 'departments'], attendance: ['attendanceRecords', 'attendanceSessions', 'users'],
    academics: ['academicRecords', 'users', 'courses'], approvals: ['users', 'courseProposals', 'timetableRequests'], serviceDesk: ['complaints', 'users'],
    campusActivity: ['events']
  }[report];
  const loaded = {};
  await Promise.all(needed.map(async (key) => {
    let query = models[collectionNames[key]].find({});
    if (key === 'users') query = query.select('id role name email studentId facultyEmployeeId department facultyStatus isActive enrolledCourseIds createdAt');
    loaded[key] = await query.lean();
  }));
  return loaded;
}

export async function getAdminReport(report, { models, appState, isMongoConnected, now = new Date() }) {
  const data = await loadReportData(report, models, appState, isMongoConnected);
  const users = data.users || [];
  const courses = data.courses || [];
  const departments = data.departments || [];
  const byId = new Map(users.map((user) => [user.id, user]));
  const courseById = new Map(courses.map((course) => [course.id, course]));
  const specifications = {
    students: { title: 'Student Directory', columns: ['id', 'name', 'email', 'studentId', 'department', 'isActive'], rows: users.filter((user) => user.role === 'student').map((user) => ({ id: user.id, name: user.name, email: user.email, studentId: user.studentId || '', department: user.department, isActive: user.isActive !== false })) },
    faculty: { title: 'Faculty Directory', columns: ['id', 'name', 'email', 'facultyEmployeeId', 'department', 'facultyStatus', 'isActive'], rows: users.filter((user) => user.role === 'faculty').map((user) => ({ id: user.id, name: user.name, email: user.email, facultyEmployeeId: user.facultyEmployeeId || '', department: user.department, facultyStatus: user.facultyStatus || '', isActive: user.isActive !== false })) },
    departments: { title: 'Department Summary', columns: ['code', 'name', 'students', 'faculty', 'courses', 'enrollments'], rows: departments.map((department) => {
      const deptCourses = courses.filter((course) => course.departmentId === department.id);
      const students = users.filter((user) => user.role === 'student' && (user.department === department.name || user.department === department.code || (user.enrolledCourseIds || []).some((id) => deptCourses.some((course) => course.id === id))));
      const assignedFacultyIds = new Set(deptCourses.map((course) => course.facultyId).filter(Boolean));
      return { code: department.code, name: department.name, students: students.length, faculty: users.filter((user) => user.role === 'faculty' && assignedFacultyIds.has(user.id)).length, courses: deptCourses.length, enrollments: students.reduce((sum, user) => sum + (user.enrolledCourseIds || []).filter((id) => deptCourses.some((course) => course.id === id)).length, 0) };
    }) },
    enrollments: { title: 'Course Enrollment Report', columns: ['department', 'courseCode', 'courseName', 'faculty', 'studentId', 'studentName', 'studentEmail'], rows: courses.flatMap((course) => (users.filter((user) => user.role === 'student' && (user.enrolledCourseIds || []).includes(course.id)).map((student) => ({ department: departments.find((item) => item.id === course.departmentId)?.name || '', courseCode: course.code, courseName: course.name, faculty: byId.get(course.facultyId)?.name || '', studentId: student.studentId || '', studentName: student.name, studentEmail: student.email })))) },
    attendance: { title: 'Attendance Report', columns: ['studentId', 'studentName', 'courseCode', 'sessionId', 'status', 'markedAt'], rows: (data.attendanceRecords || []).map((record) => ({ studentId: byId.get(record.studentId)?.studentId || record.studentId, studentName: byId.get(record.studentId)?.name || '', courseCode: courseById.get((data.attendanceSessions || []).find((item) => item.id === record.sessionId)?.courseId)?.code || '', sessionId: record.sessionId, status: record.status, markedAt: record.markedAt || '' })) },
    academics: { title: 'Academic Performance Report', columns: ['studentId', 'studentName', 'semester', 'session', 'courseCode', 'internalMarks', 'externalMarks', 'maxMarks', 'grade', 'status'], rows: (data.academicRecords || []).map((record) => ({ studentId: byId.get(record.studentId)?.studentId || record.studentId, studentName: byId.get(record.studentId)?.name || '', semester: record.semester, session: record.session, courseCode: courseById.get(record.courseId)?.code || '', internalMarks: record.internalMarks, externalMarks: record.externalMarks, maxMarks: record.maxMarks, grade: record.grade, status: record.status })) },
    approvals: { title: 'Pending Approvals Report', columns: ['type', 'reference', 'name', 'department', 'status', 'submittedAt'], rows: [
      ...users.filter((user) => user.role === 'faculty' && user.facultyStatus === 'pending').map((user) => ({ type: 'Faculty', reference: user.id, name: user.name, department: user.department, status: user.facultyStatus, submittedAt: user.createdAt || '' })),
      ...(data.courseProposals || []).filter((item) => item.status === 'pending').map((item) => ({ type: 'Course proposal', reference: item.code, name: item.name, department: departments.find((dept) => dept.id === item.departmentId)?.name || '', status: item.status, submittedAt: item.createdAt || '' })),
      ...(data.timetableRequests || []).filter((item) => item.status === 'pending').map((item) => ({ type: 'Timetable', reference: item.id, name: `${item.day} ${item.slot}`, department: item.departmentId, status: item.status, submittedAt: item.createdAt || '' }))
    ] },
    serviceDesk: { title: 'Service Desk Report', columns: ['reference', 'requester', 'requesterRole', 'department', 'category', 'priority', 'title', 'status', 'createdAt'], rows: (data.complaints || []).map((item) => ({ reference: item.reference, requester: item.requesterName || byId.get(item.requesterId)?.name || '', requesterRole: item.requesterRole, department: item.department, category: item.category, priority: item.priority, title: item.title, status: item.status, createdAt: item.createdAt || '' })) },
    campusActivity: { title: 'Campus Activity Report', columns: ['eventId', 'title', 'date', 'location', 'category', 'seats', 'registered'], rows: (data.events || []).map((event) => ({ eventId: event.id, title: event.title || '', date: event.date || '', location: event.location || '', category: event.category || event.type || '', seats: event.seats ?? '', registered: event.registered ?? 0 })) }
  };
  const selected = specifications[report];
  if (!selected) return null;
  return { ...selected, generatedAt: now };
}
