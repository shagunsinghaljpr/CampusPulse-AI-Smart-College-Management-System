import mongoose from 'mongoose';

const { Schema } = mongoose;

const identity = { id: { type: String, required: true, unique: true, index: true } };
const commonOptions = { strict: false, timestamps: true, versionKey: false };

function model(name, collection, fields) {
  const schema = new Schema({ ...identity, ...fields }, commonOptions);
  return mongoose.models[name] || mongoose.model(name, schema, collection);
}

export const modelsByCollection = {
  users: model('CampusUser', 'users', {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'faculty', 'admin'], required: true },
    department: { type: String, required: true },
    studentId: { type: String, default: null },
    enrolledCourseIds: { type: [String], default: [] }
  }),
  announcements: model('Announcement', 'announcements', {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    audience: { type: String, enum: ['all', 'students', 'faculty'], default: 'all' },
    authorId: String
  }),
  assignments: model('Assignment', 'assignments', {
    title: { type: String, required: true },
    courseId: { type: String, required: true, index: true },
    facultyId: { type: String, required: true },
    deadline: { type: Date, required: true }
  }),
  attendanceRecords: model('AttendanceRecord', 'attendanceRecords', {
    studentId: { type: String, required: true, index: true },
    sessionId: { type: String, required: true, index: true },
    status: { type: String, enum: ['present', 'absent'], required: true },
    markedAt: Date
  }),
  attendanceSessions: model('AttendanceSession', 'attendanceSessions', {
    facultyId: { type: String, required: true },
    courseId: { type: String, required: true, index: true },
    room: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: true }
  }),
  complaints: model('Complaint', 'complaints', {
    reference: { type: String, required: true, unique: true },
    studentId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    status: { type: String, enum: ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'], required: true }
  }),
  courses: model('Course', 'courses', {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, unique: true },
    departmentId: { type: String, required: true, index: true },
    facultyId: { type: String, default: null },
    credits: { type: Number, min: 1, max: 10, default: 3 }
  }),
  departments: model('Department', 'departments', {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true }
  }),
  events: model('CampusEvent', 'events', {
    title: { type: String, required: true },
    date: Date,
    seats: { type: Number, min: 1 },
    registered: { type: Number, min: 0, default: 0 },
    registeredUserIds: { type: [String], default: [] }
  }),
  notifications: model('Notification', 'notifications', {
    type: { type: String, default: 'announcement' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    audience: { type: String, default: 'students' },
    read: { type: Boolean, default: false }
  }),
  libraryItems: model('LibraryItem', 'libraryItems', {
    title: { type: String, required: true },
    category: { type: String, required: true },
    location: { type: String, required: true },
    availability: { type: String, default: 'Available' },
    dueDate: Date
  }),
  admissions: model('AdmissionCycle', 'admissions', {
    cycle: { type: String, required: true },
    title: { type: String, required: true },
    category: { type: String, required: true },
    status: { type: String, default: 'Open' },
    deadline: Date,
    description: String
  }),
  placements: model('PlacementDrive', 'placements', {
    company: { type: String, required: true },
    role: { type: String, required: true },
    type: { type: String, required: true },
    location: { type: String, required: true },
    applyBy: Date,
    description: String
  }),
  resources: model('CampusResource', 'resources', {
    title: { type: String, required: true },
    category: { type: String, required: true },
    summary: { type: String, required: true },
    icon: String,
    link: String
  }),
  lostFound: model('LostFound', 'lostFound', {
    type: { type: String, enum: ['lost', 'found'], required: true },
    title: { type: String, required: true },
    status: { type: String, enum: ['Open', 'Resolved', 'Returned'], default: 'Open' }
  }),
  timetable: model('TimetableEntry', 'timetable', {
    day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], required: true },
    slot: { type: String, required: true },
    courseId: { type: String, required: true, index: true },
    facultyId: { type: String, required: true },
    room: { type: String, required: true }
  })
};
