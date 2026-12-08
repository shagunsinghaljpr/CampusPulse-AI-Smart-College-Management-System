import mongoose from 'mongoose';

const { Schema } = mongoose;

const identity = { id: { type: String, required: true, unique: true, index: true } };
const commonOptions = { strict: false, timestamps: true, versionKey: false };

function model(name, collection, fields, indexes = []) {
  const schema = new Schema({ ...identity, ...fields }, commonOptions);
  indexes.forEach(([fields, options]) => schema.index(fields, options));
  return mongoose.models[name] || mongoose.model(name, schema, collection);
}

export const modelsByCollection = {
  users: model('CampusUser', 'users', {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    passwordHash: { type: String, required: true },
    isActive: { type: Boolean, default: true, index: true },
    role: { type: String, enum: ['student', 'faculty', 'admin'], required: true, index: true },
    department: { type: String, required: true },
    studentId: { type: String, default: null },
    enrolledCourseIds: { type: [String], default: [] },
    facultyEmployeeId: { type: String, default: null },
    facultyStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: null, index: true },
    facultyApprovedAt: { type: Date, default: null },
    facultyApprovedBy: { type: String, default: null },
    facultyRejectedAt: { type: Date, default: null },
    facultyRejectedBy: { type: String, default: null }
  }),
  announcements: model('Announcement', 'announcements', {
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    audience: { type: String, enum: ['all', 'students', 'faculty', 'course'], default: 'all' },
    courseId: { type: String, default: null, index: true },
    department: { type: String, default: '' },
    expiresAt: { type: Date, default: null },
    attachments: { type: [Schema.Types.Mixed], default: [] },
    approvalStatus: { type: String, enum: ['approved', 'pending', 'rejected'], default: 'approved' },
    approvedBy: { type: String, default: null },
    authorId: String
  }),
  assignments: model('Assignment', 'assignments', {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    courseId: { type: String, required: true, index: true },
    facultyId: { type: String, required: true },
    deadline: { type: Date, required: true },
    maxMarks: { type: Number, min: 1, max: 1000, default: 100 }
  }),
  assignmentSubmissions: model('AssignmentSubmission', 'assignmentSubmissions', {
    assignmentId: { type: String, required: true, index: true },
    studentId: { type: String, default: null, index: true },
    text: { type: String, required: true, maxlength: 10000 },
    submittedAt: { type: Date, required: true },
    status: { type: String, enum: ['Submitted', 'Reviewed'], default: 'Submitted' },
    marks: { type: Number, min: 0 },
    feedback: { type: String, default: '' },
    reviewedBy: String,
    reviewedAt: Date
  }, [[{ assignmentId: 1, studentId: 1 }, { unique: true }]]),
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
    studentId: { type: String, default: null, index: true },
    requesterId: { type: String, required: true, index: true },
    requesterRole: { type: String, enum: ['student', 'faculty'], required: true, index: true },
    requesterName: { type: String, default: '' },
    department: { type: String, default: '', index: true },
    category: { type: String, required: true, index: true },
    priority: { type: String, enum: ['Low', 'Normal', 'High', 'Urgent'], default: 'Normal' },
    workflowDetails: { type: Schema.Types.Mixed, default: {} },
    description: { type: String, required: true },
    location: { type: String, required: true },
    title: { type: String, required: true },
    status: { type: String, enum: ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'], required: true },
    history: { type: [Schema.Types.Mixed], default: [] }
  }),
  campusLocations: model('CampusLocation', 'campusLocations', {
    name: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '', trim: true },
    category: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    floors: { type: Number, min: 1, max: 50, default: null },
    openRooms: { type: Number, min: 0, default: null },
    totalRooms: { type: Number, min: 0, default: null },
    accessHours: { type: String, default: '' },
    status: { type: String, default: 'Configured' },
    facilities: { type: [String], default: [] },
    routes: { type: [Schema.Types.Mixed], default: [] },
    color: { type: String, default: '#70a5ff' },
    isActive: { type: Boolean, default: true }
  }),
  courses: model('Course', 'courses', {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, unique: true },
    departmentId: { type: String, required: true, index: true },
    semesterId: { type: String, default: null, index: true },
    facultyId: { type: String, default: null },
    credits: { type: Number, min: 1, max: 10, default: 3 }
  }),
  departments: model('Department', 'departments', {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true, unique: true },
    head: { type: String, default: '' },
    isActive: { type: Boolean, default: true }
  }),
  semesters: model('Semester', 'semesters', {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    academicYear: { type: String, required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true, index: true }
  }, [[{ academicYear: 1, code: 1 }, { unique: true }]]),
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
    recipientUserId: { type: String, default: null, index: true },
    read: { type: Boolean, default: false }
  }),
  productivityTasks: model('ProductivityTask', 'productivityTasks', {
    ownerId: { type: String, required: true, index: true },
    ownerRole: { type: String, enum: ['student', 'faculty'], required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    notes: { type: String, default: '', maxlength: 2000 },
    category: { type: String, enum: ['task', 'reminder', 'study'], default: 'task', index: true },
    dueAt: { type: Date, default: null, index: true },
    isCompleted: { type: Boolean, default: false, index: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true }
  }, [[{ ownerId: 1, dueAt: 1, isCompleted: 1 }, {}]]),
  libraryBookmarks: model('LibraryBookmark', 'libraryBookmarks', {
    studentId: { type: String, required: true, index: true },
    itemId: { type: String, required: true, index: true },
    createdAt: { type: Date, required: true }
  }, [[{ studentId: 1, itemId: 1 }, { unique: true }]]),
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
  academicRecords: model('AcademicRecord', 'academicRecords', {
    studentId: { type: String, required: true, index: true },
    semesterId: { type: String, default: null, index: true },
    semester: { type: String, required: true },
    session: { type: String, required: true },
    courseId: { type: String, required: true, index: true },
    internalMarks: { type: Number, min: 0, default: 0 },
    externalMarks: { type: Number, min: 0, default: 0 },
    maxMarks: { type: Number, min: 1, default: 100 },
    grade: { type: String, default: '' },
    creditPoints: { type: Number, min: 0, max: 10, default: 0 },
    status: { type: String, enum: ['Pending', 'Published', 'Withheld'], default: 'Pending', index: true }
  }, [[{ studentId: 1, semester: 1, courseId: 1 }, { unique: true }]]),
  libraryReservations: model('LibraryReservation', 'libraryReservations', {
    studentId: { type: String, required: true, index: true },
    itemId: { type: String, required: true, index: true },
    status: { type: String, enum: ['Reserved', 'Cancelled', 'Collected', 'Overdue'], default: 'Reserved' },
    reservedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true }
  }, [[{ studentId: 1, itemId: 1, status: 1 }, { unique: false }]]),
  placementApplications: model('PlacementApplication', 'placementApplications', {
    studentId: { type: String, required: true, index: true },
    driveId: { type: String, required: true, index: true },
    status: { type: String, enum: ['Applied', 'Shortlisted', 'Rejected', 'Selected'], default: 'Applied' },
    appliedAt: { type: Date, required: true }
  }, [[{ studentId: 1, driveId: 1 }, { unique: true }]]),
  certificates: model('Certificate', 'certificates', {
    studentId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    issuer: { type: String, default: 'JECRC University' },
    credentialId: { type: String, required: true, unique: true },
    grade: { type: String, default: '' },
    issuedAt: { type: Date, required: true }
  }),
  attendanceCorrections: model('AttendanceCorrection', 'attendanceCorrections', {
    studentId: { type: String, required: true, index: true },
    sessionId: { type: String, required: true, index: true },
    courseId: { type: String, required: true },
    reason: { type: String, required: true, maxlength: 2000 },
    status: { type: String, enum: ['Submitted', 'Approved', 'Rejected'], default: 'Submitted' },
    reviewedBy: { type: String, default: null },
    reviewNote: { type: String, default: '' }
  }),
  supportAppointments: model('SupportAppointment', 'supportAppointments', {
    studentId: { type: String, required: true, index: true },
    topic: { type: String, required: true },
    preferredDate: { type: Date, required: true },
    preferredTime: { type: String, required: true },
    privacyConsent: { type: Boolean, enum: [true], required: true },
    status: { type: String, enum: ['Requested', 'Confirmed', 'Cancelled'], default: 'Requested' }
  }),
  lostFound: model('LostFound', 'lostFound', {
    type: { type: String, enum: ['lost', 'found'], required: true },
    title: { type: String, required: true },
    status: { type: String, enum: ['Open', 'Resolved', 'Returned'], default: 'Open' }
  }),
  lostFoundClaims: model('LostFoundClaim', 'lostFoundClaims', {
    itemId: { type: String, required: true, index: true },
    claimantId: { type: String, required: true, index: true },
    status: { type: String, enum: ['Submitted', 'Reviewing', 'Approved', 'Rejected'], default: 'Submitted' }
  }, [[{ itemId: 1, claimantId: 1 }, { unique: true }]]),
  timetable: model('TimetableEntry', 'timetable', {
    day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], required: true },
    slot: { type: String, required: true },
    courseId: { type: String, required: true, index: true },
    semesterId: { type: String, default: null, index: true },
    facultyId: { type: String, required: true },
    room: { type: String, required: true }
  }),
  foodCategories: model('FoodCategory', 'foodCategories', {
    name: { type: String, required: true, trim: true, unique: true },
    active: { type: Boolean, default: true }
  }),
  foodRestaurants: model('FoodRestaurant', 'foodRestaurants', {
    name: { type: String, required: true, trim: true },
    cuisine: { type: String, required: true },
    isOpen: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true },
    minimumOrderPaise: { type: Number, min: 0, required: true },
    deliveryFeePaise: { type: Number, min: 0, required: true },
    freeDeliveryAbovePaise: { type: Number, min: 0, required: true }
  }),
  foodItems: model('FoodItem', 'foodItems', {
    name: { type: String, required: true, trim: true },
    restaurantId: { type: String, required: true, index: true },
    category: { type: String, required: true, index: true },
    pricePaise: { type: Number, min: 1, required: true },
    diet: { type: String, enum: ['Veg', 'Vegan', 'Egg', 'Non-Veg'], required: true },
    isAvailable: { type: Boolean, default: true },
    rating: { type: Number, min: 0, max: 5, default: 0 }
  }, [[{ restaurantId: 1, name: 1 }, { unique: true }]]),
  foodCarts: model('FoodCart', 'foodCarts', {
    userId: { type: String, required: true, unique: true },
    items: { type: [Schema.Types.Mixed], default: [] },
    couponCode: { type: String, default: null }
  }),
  foodAddresses: model('FoodAddress', 'foodAddresses', {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    addressLine1: { type: String, required: true, trim: true },
    addressLine2: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    label: { type: String, enum: ['Home', 'Hostel', 'Other'], default: 'Hostel' }
  }),
  foodCoupons: model('FoodCoupon', 'foodCoupons', {
    code: { type: String, required: true, uppercase: true, trim: true, unique: true },
    discountType: { type: String, enum: ['percent', 'fixed'], required: true },
    discountValue: { type: Number, min: 1, required: true },
    minimumOrderPaise: { type: Number, min: 0, default: 0 },
    maxDiscountPaise: { type: Number, min: 0, default: null },
    active: { type: Boolean, default: true }
  }),
  foodOrders: model('FoodOrder', 'foodOrders', {
    userId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, unique: true },
    checkoutRequestId: { type: String, required: true },
    status: { type: String, required: true },
    paymentMethod: { type: String, enum: ['demo_upi', 'demo_card', 'demo_netbanking'], required: true },
    paymentStatus: { type: String, enum: ['pending', 'authorized', 'paid', 'failed', 'cancelled', 'refunded'], default: 'pending' },
    transactionId: { type: String, default: undefined },
    demoMode: { type: Boolean, enum: [true], default: true },
    totalPaise: { type: Number, min: 0, required: true }
  }, [[{ userId: 1, checkoutRequestId: 1 }, { unique: true }], [{ userId: 1, createdAt: -1 }, {}]]),
  foodPayments: model('FoodPayment', 'foodPayments', {
    userId: { type: String, required: true, index: true },
    orderId: { type: String, required: true, unique: true },
    method: { type: String, enum: ['demo_upi', 'demo_card', 'demo_netbanking'], required: true },
    status: { type: String, enum: ['pending', 'authorized', 'paid', 'failed', 'cancelled', 'refunded'], default: 'pending' },
    amountPaise: { type: Number, min: 0, required: true },
    transactionId: { type: String, required: true },
    demoMode: { type: Boolean, enum: [true], required: true }
  }, [
    [{ userId: 1, createdAt: -1 }, {}],
    [{ transactionId: 1 }, { unique: true, partialFilterExpression: { transactionId: { $type: 'string' } } }]
  ]),
  demoPayments: model('DemoPayment', 'demoPayments', {
    transactionId: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    userRole: { type: String, enum: ['student', 'faculty'], required: true, index: true },
    feeId: { type: String, required: true },
    feeTitle: { type: String, required: true },
    amountPaise: { type: Number, min: 1, required: true },
    currency: { type: String, enum: ['INR'], required: true },
    method: { type: String, enum: ['demo_upi', 'demo_card', 'demo_netbanking'], required: true },
    status: { type: String, enum: ['pending', 'success', 'failed'], required: true },
    demoMode: { type: Boolean, enum: [true], required: true },
    completedAt: { type: Date, default: null }
  }, [[{ userId: 1, createdAt: -1 }, {}], [{ userRole: 1, status: 1, createdAt: -1 }, {}]]),
  academicObservations: model('AcademicObservation', 'academicObservations', {
    studentId: { type: String, required: true, index: true },
    facultyId: { type: String, required: true, index: true },
    courseId: { type: String, default: null },
    category: { type: String, enum: ['attendance', 'performance', 'general'], default: 'general' },
    riskLevel: { type: String, enum: ['low', 'moderate', 'high'], default: 'moderate' },
    note: { type: String, required: true, maxlength: 2000 }
  }, [[{ studentId: 1, createdAt: -1 }, {}]]),
  courseProposals: model('CourseProposal', 'courseProposals', {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, trim: true },
    departmentId: { type: String, required: true, index: true },
    credits: { type: Number, min: 1, max: 10, default: 3 },
    rationale: { type: String, default: '' },
    proposedBy: { type: String, required: true, index: true },
    proposedByName: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewNote: { type: String, default: '' },
    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null }
  }),
  timetableRequests: model('TimetableRequest', 'timetableRequests', {
    day: { type: String, enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], required: true },
    slot: { type: String, required: true },
    courseId: { type: String, required: true, index: true },
    facultyId: { type: String, required: true, index: true },
    room: { type: String, required: true },
    departmentId: { type: String, default: '' },
    requestType: { type: String, enum: ['add', 'change'], default: 'add' },
    targetEntryId: { type: String, default: null },
    reason: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewNote: { type: String, default: '' },
    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null }
  }),
  locationRequests: model('LocationRequest', 'locationRequests', {
    locationId: { type: String, default: null, index: true },
    name: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '', trim: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    reason: { type: String, required: true, maxlength: 1000 },
    requestedBy: { type: String, required: true, index: true },
    requestedByName: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    reviewNote: { type: String, default: '' },
    reviewedBy: { type: String, default: null },
    reviewedAt: { type: Date, default: null }
  }),
  adminAuditLogs: model('AdminAuditLog', 'adminAuditLogs', {
    actorId: { type: String, required: true, index: true },
    action: { type: String, enum: ['POST', 'PUT', 'PATCH', 'DELETE'], required: true },
    resource: { type: String, required: true, maxlength: 80 },
    statusCode: { type: Number, required: true, min: 100, max: 599 },
    createdAt: { type: Date, required: true, index: true }
  }, [[{ createdAt: -1 }, {}], [{ actorId: 1, createdAt: -1 }, {}]])
};
