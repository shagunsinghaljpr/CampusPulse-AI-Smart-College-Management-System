export const STUDENT_SERVICE_CATEGORIES = [
  'Academic queries',
  'Library and book requests',
  'Infrastructure and classroom complaints',
  'Wi-Fi and IT support',
  'Fee and administration queries',
  'Lost and found',
  'Student support requests'
];

export const FACULTY_SERVICE_CATEGORIES = [
  'Classroom and laboratory maintenance',
  'Projector and equipment requests',
  'IT and Wi-Fi support',
  'Timetable and scheduling issues',
  'Attendance correction requests',
  'Examination and result-related requests',
  'Department and administration requests'
];

export const SERVICE_PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'];
export const SERVICE_STATUSES = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'];

const DEPARTMENT_ALIASES = new Map([
  ['computer science', 'dept-cs'],
  ['cs', 'dept-cs'],
  ['mca (full stack) - school of computer applications', 'dept-cs'],
  ['school of computer applications', 'dept-cs'],
  ['electronics', 'dept-ece'],
  ['ece', 'dept-ece'],
  ['business management', 'dept-mgmt'],
  ['bms', 'dept-mgmt'],
  ['applied arts', 'dept-arts'],
  ['art', 'dept-arts']
]);

export function canonicalDepartmentKey(department) {
  const normalized = String(department || '').trim().toLowerCase();
  if (!normalized) return '';
  return DEPARTMENT_ALIASES.get(normalized) || normalized;
}

export function areDepartmentsRelated(deptA, deptB) {
  const keyA = canonicalDepartmentKey(deptA);
  const keyB = canonicalDepartmentKey(deptB);
  return Boolean(keyA && keyB && keyA === keyB);
}

export function getAllowedCategoriesForRole(role) {
  if (role === 'faculty') return FACULTY_SERVICE_CATEGORIES;
  if (role === 'student') return STUDENT_SERVICE_CATEGORIES;
  return [];
}

export function sanitizeWorkflowDetails(rawDetails) {
  if (!rawDetails || typeof rawDetails !== 'object' || Array.isArray(rawDetails)) {
    return {};
  }
  const clean = {};
  for (const [key, value] of Object.entries(rawDetails)) {
    if (typeof key !== 'string' || !/^[a-zA-Z0-9_]{1,40}$/.test(key)) continue;
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (!text) continue;
    clean[key] = text.slice(0, 240);
  }
  return clean;
}

export function parseServiceRequestInput(body, role) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const category = typeof body?.category === 'string' ? body.category.trim() : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const location = typeof body?.location === 'string' ? body.location.trim() : '';
  const priority = typeof body?.priority === 'string' && body.priority.trim()
    ? body.priority.trim()
    : 'Normal';

  if (!title || title.length > 120 ||
      !category || category.length > 80 ||
      !description || description.length > 2000 ||
      !location || location.length > 120) {
    return { error: 'Title, category, description, and location are required.' };
  }

  const allowedCategories = getAllowedCategoriesForRole(role);
  if (allowedCategories.length && !allowedCategories.includes(category)) {
    return { error: `Select a valid ${role} service category.` };
  }

  if (!SERVICE_PRIORITIES.includes(priority)) {
    return { error: 'Select a valid priority level.' };
  }

  return {
    value: {
      title,
      category,
      description,
      location,
      priority,
      workflowDetails: sanitizeWorkflowDetails(body?.workflowDetails)
    }
  };
}

export function canUserViewServiceRequest(user, complaint) {
  if (!user || !complaint) return false;
  const requesterId = complaint.requesterId || complaint.studentId;
  const requesterRole = complaint.requesterRole || (complaint.studentId ? 'student' : '');

  if (user.role === 'admin') return true;
  if (user.role === 'student') {
    return requesterId === user.id;
  }
  if (user.role === 'faculty') {
    if (user.facultyStatus !== 'approved') return false;
    if (requesterId === user.id) return true;
    return requesterRole === 'student' && areDepartmentsRelated(complaint.department, user.department);
  }
  return false;
}

export function canUserUpdateServiceRequestStatus(user, complaint, findUserById) {
  if (!user || !complaint) return false;
  if (user.role === 'admin') return true;
  if (user.role !== 'faculty' || user.facultyStatus !== 'approved') return false;

  const requesterId = complaint.requesterId || complaint.studentId;
  if (requesterId === user.id) return true;

  const requesterRole = complaint.requesterRole || (complaint.studentId ? 'student' : '');
  if (requesterRole !== 'student') return false;

  const student = typeof findUserById === 'function' ? findUserById(complaint.studentId || requesterId) : null;
  const targetDepartment = complaint.department || student?.department || '';
  return areDepartmentsRelated(targetDepartment, user.department);
}
