const dateInDays = (daysFromNow, hour = 12) => {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

export const departments = [
  { id: 'dept-cs', name: 'Computer Science', head: 'Dr. Aisha Rao', code: 'CS' },
  { id: 'dept-ece', name: 'Electronics', head: 'Dr. Vijay Kumar', code: 'ECE' },
  { id: 'dept-mgmt', name: 'Business Management', head: 'Prof. Nisha Mehta', code: 'BMS' },
  { id: 'dept-arts', name: 'Applied Arts', head: 'Prof. Aarav Singh', code: 'ART' }
];

export const courses = [
  { id: 'course-101', name: 'Data Visualization and User Experience Design', code: 'MCA227B', departmentId: 'dept-cs', credits: 4, facultyId: 'user-faculty' },
  { id: 'course-102', name: 'Data Visualization and UX Design Lab', code: 'MCA229B', departmentId: 'dept-cs', credits: 2, facultyId: 'user-faculty' },
  { id: 'course-103', name: 'Advanced Front-End Frameworks (React/Vue)', code: 'MCA310A', departmentId: 'dept-cs', credits: 4, facultyId: 'user-faculty' },
  { id: 'course-104', name: 'DevOps Practices for Continuous Integration and Delivery', code: 'MCA311A', departmentId: 'dept-cs', credits: 4, facultyId: 'user-faculty' },
  { id: 'course-105', name: 'Selenium Automation Testing with Node/Python', code: 'MCA317A', departmentId: 'dept-cs', credits: 4, facultyId: 'user-faculty' },
  { id: 'course-106', name: 'Selenium Automation Testing Lab', code: 'MCA317B', departmentId: 'dept-cs', credits: 2, facultyId: 'user-faculty' },
  { id: 'course-107', name: 'DevOps Lab', code: 'MCA318A', departmentId: 'dept-cs', credits: 2, facultyId: 'user-faculty' },
  { id: 'course-108', name: 'Technical Research Paper Writing', code: 'MCA600A', departmentId: 'dept-cs', credits: 3, facultyId: 'user-faculty' }
];

export const users = [
  {
    id: 'user-admin',
    name: 'Dr. Sarah Connor',
    email: 'admin@campuspulse.edu',
    password: 'Admin@123',
    role: 'admin',
    department: 'Administration',
    studentId: null,
    phone: '+91 98765 43210',
    createdAt: new Date().toISOString()
  },
  {
    id: 'user-faculty',
    name: 'Prof. Rahul Verma',
    email: 'faculty@campuspulse.edu',
    password: 'Faculty@123',
    role: 'faculty',
    department: 'Computer Science',
    facultyStatus: 'approved',
    facultyApprovedAt: new Date().toISOString(),
    facultyApprovedBy: 'user-admin',
    studentId: null,
    phone: '+91 98765 43211',
    createdAt: new Date().toISOString()
  },
  {
    id: 'user-student',
    name: 'Shagun Singhal',
    email: 'shagunsinghal.pr@gmail.com',
    password: 'Student@123',
    role: 'student',
    department: 'MCA (Full Stack) - School of Computer Applications',
    college: 'JECRC University',
    studentId: '25MCAN0042',
    enrollmentNumber: '25MCAN0042',
    applicationId: 'JU25/2528620523',
    admissionBatch: '2025-26',
    academicYear: '2026-2027',
    semester: 'III',
    division: 'A',
    rollNo: '25MCAN0042',
    enrolledCourseIds: ['course-101', 'course-102', 'course-103', 'course-104', 'course-105', 'course-106', 'course-107', 'course-108'],
    phone: '98765 00042',
    fatherName: 'Manish Singhal',
    motherName: 'Reena Singhal',
    fatherMobile: '98765 00043',
    motherMobile: '98765 00044',
    gender: 'Female',
    dateOfBirth: '13/11/2003',
    aadhaarNumber: '5462 1908 7341',
    nationality: 'Indian',
    religion: 'Hindu',
    category: 'General',
    bloodGroup: 'AB+',
    city: 'Jaipur',
    taluka: 'Jaipur',
    district: 'Jaipur',
    permanentAddress: 'Demo Address, Ajmer Road, Jaipur',
    admissionStatus: 'Admitted',
    attendanceSummary: { percentage: 89.25, present: 151, total: 175, absent: 24, od: 0 },
    feeSummary: {
      totalFee: 135500,
      paid: 135500,
      outstanding: 0,
      lastReceipt: 'CITF/25/97816',
      status: 'Cleared'
    },
    academicSummary: {
      semester: 'III',
      session: 'July-Dec 2026-2027',
      resultStatus: 'Active',
      courses: 8
    },
    createdAt: new Date().toISOString()
  }
];

export const announcements = [
  {
    id: 'ann-1',
    title: 'Semester Exam Schedule Published',
    content: 'The final semester timetable and exam venue list has been uploaded to the student portal.',
    createdAt: '2026-10-13T09:00:00.000Z',
    audience: 'all'
  },
  {
    id: 'ann-2',
    title: 'Faculty Feedback Week',
    content: 'Students can share course feedback between 10 AM and 4 PM in the admin block.',
    createdAt: '2026-10-12T10:00:00.000Z',
    audience: 'students'
  }
];

export const events = [
  {
    id: 'evt-1',
    title: 'AI & Robotics Expo',
    description: 'A hands-on technology showcase with AI demos, startup talks, and prototype exhibitions.',
    date: dateInDays(7, 10),
    venue: 'Innovation Hub',
    seats: 120,
    registered: 94,
    image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80'
  },
  {
    id: 'evt-2',
    title: 'Cultural Fest Night',
    description: 'Live music, dance, and campus trivia with food stalls and open-mic talent.',
    date: dateInDays(14, 18),
    venue: 'Main Auditorium',
    seats: 200,
    registered: 142,
    image: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1200&q=80'
  }
];

export const assignments = [
  {
    id: 'asgn-1',
    title: 'Tree Traversal Report',
    description: 'Prepare a 3-page report comparing DFS and BFS with complexity analysis.',
    deadline: dateInDays(3, 18),
    courseId: 'course-101',
    facultyId: 'user-faculty',
    createdAt: '2026-10-10T08:00:00.000Z',
    attachments: []
  },
  {
    id: 'asgn-2',
    title: 'ER Diagram Lab',
    description: 'Construct a normalized ER model and explain the relationship constraints.',
    deadline: dateInDays(6, 18),
    courseId: 'course-102',
    facultyId: 'user-faculty',
    createdAt: '2026-10-12T08:00:00.000Z',
    attachments: []
  }
];

export const complaints = [
  {
    id: 'compl-1',
    reference: 'CMP-202610-101',
    studentId: 'user-student',
    requesterId: 'user-student',
    requesterRole: 'student',
    requesterName: 'Shagun Singhal',
    department: 'MCA (Full Stack) - School of Computer Applications',
    title: 'Broken projector in Room 303',
    category: 'Infrastructure and classroom complaints',
    priority: 'High',
    workflowDetails: { buildingBlock: 'Academic Block A', roomNumber: 'Room 303' },
    description: 'Projector in the lecture hall is flickering and not displaying clearly during morning lectures.',
    location: 'Academic Block A · Room 303',
    status: 'Under Review',
    createdAt: '2026-10-11T09:00:00.000Z',
    updatedAt: '2026-10-11T11:30:00.000Z',
    history: [
      { status: 'Submitted', changedAt: '2026-10-11T09:00:00.000Z', note: 'Student service ticket submitted.' },
      { status: 'Under Review', changedAt: '2026-10-11T11:30:00.000Z', note: 'Assigned to campus facilities maintenance.' }
    ]
  },
  {
    id: 'compl-2',
    reference: 'CMP-202610-102',
    studentId: null,
    requesterId: 'user-faculty',
    requesterRole: 'faculty',
    requesterName: 'Prof. Rahul Verma',
    department: 'Computer Science',
    title: 'Smartboard calibration & HDMI adapter for CS-204',
    category: 'Projector and equipment requests',
    priority: 'Normal',
    workflowDetails: { courseCode: 'MCA227B', equipmentType: 'HDMI Adapter & Smartboard Calibration' },
    description: 'Need an HDMI-to-USB-C adapter and smartboard touch recalibration before the afternoon lab batch.',
    location: 'Academic Block A · CS-204',
    status: 'In Progress',
    createdAt: '2026-10-12T08:15:00.000Z',
    updatedAt: '2026-10-12T10:00:00.000Z',
    history: [
      { status: 'Submitted', changedAt: '2026-10-12T08:15:00.000Z', note: 'Faculty equipment request logged.' },
      { status: 'In Progress', changedAt: '2026-10-12T10:00:00.000Z', note: 'AV technician dispatched to CS-204.' }
    ]
  }
];

export const lostFound = [
  {
    id: 'lf-1',
    type: 'lost',
    title: 'Black Laptop Sleeve',
    description: 'Lost near the library reading room on Tuesday afternoon.',
    category: 'Electronics',
    location: 'Library',
    createdAt: '2026-10-10T09:00:00.000Z',
    status: 'Open',
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'lf-2',
    type: 'found',
    title: 'Blue USB Drive',
    description: 'Found in the computer lab after the 11 AM practical session.',
    category: 'Accessories',
    location: 'Computer Lab',
    createdAt: '2026-10-09T12:00:00.000Z',
    status: 'Resolved',
    image: 'https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?auto=format&fit=crop&w=800&q=80'
  }
];

export const timetable = [
  { id: 'tt-1', day: 'Monday', slot: '09:00-10:30', courseId: 'course-101', facultyId: 'user-faculty', room: 'CS-204', departmentId: 'dept-cs' },
  { id: 'tt-2', day: 'Tuesday', slot: '11:00-12:30', courseId: 'course-102', facultyId: 'user-faculty', room: 'CS-102', departmentId: 'dept-cs' },
  { id: 'tt-3', day: 'Wednesday', slot: '10:00-11:30', courseId: 'course-103', facultyId: 'user-faculty', room: 'IT-301', departmentId: 'dept-cs' },
  { id: 'tt-4', day: 'Thursday', slot: '14:00-15:30', courseId: 'course-104', facultyId: 'user-faculty', room: 'ECE-205', departmentId: 'dept-ece' },
  { id: 'tt-5', day: 'Monday', slot: '11:00-12:30', courseId: 'course-102', facultyId: 'user-faculty', room: 'CS-102', departmentId: 'dept-cs' },
  { id: 'tt-6', day: 'Wednesday', slot: '13:00-14:30', courseId: 'course-101', facultyId: 'user-faculty', room: 'CS-204', departmentId: 'dept-cs' }
];

export const attendanceSessions = [
  {
    id: 'sess-1',
    facultyId: 'user-faculty',
    courseId: 'course-101',
    room: 'CS-204',
    code: 'CPS-9872',
    expiresAt: new Date(Date.now() + 1000 * 60 * 15).toISOString(),
    createdAt: new Date().toISOString()
  }
];

export const attendanceRecords = [
  { id: 'att-1', studentId: 'user-student', sessionId: 'sess-1', status: 'present', markedAt: new Date().toISOString() }
];

export const resources = [
  {
    id: 'res-1',
    title: 'Academic Calendar',
    category: 'Academics',
    summary: 'Semester deadlines, exam windows, and key campus events for the current academic cycle.',
    icon: 'Calendar',
    link: 'https://jecrcu.edu.in/'
  },
  {
    id: 'res-2',
    title: 'Library Portal',
    category: 'Student Support',
    summary: 'Reserve study rooms, access digital journals, and check book availability in real time.',
    icon: 'Library',
    link: 'https://jecrcu.edu.in/'
  },
  {
    id: 'res-3',
    title: 'Career Services',
    category: 'Placements',
    summary: 'Explore internship openings, mock interviews, and placement support from the training office.',
    icon: 'Briefcase',
    link: 'https://jecrcu.edu.in/placements'
  },
  {
    id: 'res-4',
    title: 'Scholarship Desk',
    category: 'Finance',
    summary: 'Track merit and need-based scholarship applications, eligibility, and award deadlines.',
    icon: 'Award',
    link: 'https://jecrcu.edu.in/'
  }
];

export const notifications = [
  {
    id: 'notify-1',
    type: 'announcement',
    title: 'Exam timetable live',
    message: 'The semester exam timetable has been published for all students.',
    audience: 'students',
    createdAt: '2026-10-13T09:15:00.000Z',
    read: false
  },
  {
    id: 'notify-2',
    type: 'complaint',
    title: 'Complaint updated',
    message: 'Your complaint was marked as Under Review by the admin team.',
    audience: 'student',
    createdAt: '2026-10-12T14:00:00.000Z',
    read: false
  },
  {
    id: 'notify-3',
    type: 'placement',
    title: 'Placement drive',
    message: 'A new placement drive is open for final-year students with Google Cloud and TCS.',
    audience: 'students',
    createdAt: '2026-10-11T10:00:00.000Z',
    read: false
  }
];

export const libraryItems = [
  {
    id: 'lib-1',
    title: 'Operating Systems Essentials',
    category: 'Computer Science',
    location: 'Shelf A-12',
    availability: 'Available',
    dueDate: '2026-10-20T18:00:00.000Z'
  },
  {
    id: 'lib-2',
    title: 'Financial Management',
    category: 'Business',
    location: 'Shelf C-04',
    availability: 'Checked out',
    dueDate: '2026-10-18T18:00:00.000Z'
  },
  {
    id: 'lib-3',
    title: 'Research Methodology',
    category: 'Academics',
    location: 'Digital Archive',
    availability: 'Available',
    dueDate: '2026-10-25T18:00:00.000Z'
  }
];

export const admissions = [
  {
    id: 'adms-1',
    cycle: '2026-27',
    title: 'UG Admissions Open',
    category: 'Undergraduate',
    status: 'Open',
    deadline: '2026-11-10T18:00:00.000Z',
    description: 'Applications for B.Tech, BBA, and B.A. programs remain open for the upcoming intake.'
  },
  {
    id: 'adms-2',
    cycle: '2026-27',
    title: 'International Exchange',
    category: 'Global Programs',
    status: 'Review',
    deadline: '2026-11-30T18:00:00.000Z',
    description: 'Exchange and dual-degree applications are currently in review for selected disciplines.'
  }
];

export const placements = [
  {
    id: 'placement-1',
    company: 'Google Cloud',
    role: 'Associate Cloud Engineer',
    type: 'Full-time',
    location: 'Bengaluru',
    applyBy: '2026-12-31T18:00:00.000Z',
    description: 'Students with cloud fundamentals and problem-solving skills are encouraged to apply.'
  },
  {
    id: 'placement-2',
    company: 'TCS',
    role: 'Software Development Intern',
    type: 'Internship',
    location: 'Remote',
    applyBy: '2027-01-15T18:00:00.000Z',
    description: 'Internship opportunity for final-year engineering students in software engineering.'
  }
];

export const academicRecords = [
  {
    id: 'acad-1',
    studentId: 'user-student',
    semester: 'III',
    session: 'July-Dec 2026-2027',
    courseId: 'course-101',
    internalMarks: 28,
    externalMarks: 58,
    maxMarks: 100,
    grade: 'A+',
    creditPoints: 9,
    status: 'Published'
  }
];

export const certificates = [
  {
    id: 'cert-1',
    studentId: 'user-student',
    title: 'Full Stack Development',
    issuer: 'JECRC University',
    credentialId: 'JU-FSD-2026-0042',
    grade: 'Distinction',
    issuedAt: '2026-08-15T00:00:00.000Z'
  }
];

export const faqKnowledge = [
  {
    keywords: ['timing', 'college timing', 'open', 'hours', 'working hours'],
    answer: 'The college is open from 8:30 AM to 4:30 PM, Monday to Saturday. Labs and library hours may extend until 6:00 PM on weekdays.'
  },
  {
    keywords: ['department', 'courses', 'computer science', 'programs'],
    answer: 'CampusPulse supports Computer Science, Electronics, Business Management, and Applied Arts departments. Course details are available in the student portal and academic dashboard.'
  },
  {
    keywords: ['assignment', 'deadline', 'submission'],
    answer: 'Assignments are usually due by 6:00 PM on the stated deadline. Students should submit through the portal and verify the uploaded file before final submission.'
  },
  {
    keywords: ['event', 'fest', 'workshop', 'campus event'],
    answer: 'Upcoming events are listed in the events section. Registration is open for eligible students and seat limits apply to popular programs.'
  },
  {
    keywords: ['attendance', 'policy', 'present'],
    answer: 'Attendance is tracked via QR-based validation during authorized class sessions. Students must scan the active attendance code after login to mark themselves present.'
  },
  {
    keywords: ['complaint', 'issue', 'report'],
    answer: 'Students can raise complaints from the complaints section. Each complaint gets a reference ID and updates are shared by email and portal notifications.'
  },
  {
    keywords: ['lost', 'found', 'item', 'lost and found'],
    answer: 'Students can create loss or found-item reports with photos and locations. Campus staff verify items and update the status once a match is confirmed or the item is returned.'
  }
];

export const campusLocations = [
  {
    id: 'loc-acad-a',
    name: 'Academic Block A',
    subtitle: 'Computer Science & Engineering Wing',
    category: 'Academic',
    description: 'Primary lecture halls, smart classrooms, and School of Computer Applications faculty offices.',
    lat: 26.7758,
    lng: 75.8766,
    floors: 4,
    openRooms: 12,
    totalRooms: 16,
    accessHours: '08:00 - 20:00',
    status: 'Open · Classes in progress',
    facilities: ['Computer Science', 'Data Analytics', 'Software Engineering Labs'],
    color: '#70a5ff',
    isActive: true,
    routes: [
      {
        id: 'route-acad-lib',
        toLocationId: 'loc-lib',
        label: 'Walkway to Central University Library',
        distanceMeters: 95,
        durationMinutes: 2,
        coordinates: [
          [26.7758, 75.8766],
          [26.7755, 75.8768],
          [26.7752, 75.8772]
        ]
      },
      {
        id: 'route-acad-ai',
        toLocationId: 'loc-ai-lab',
        label: 'Walkway to Advanced AI & Robotics Lab',
        distanceMeters: 110,
        durationMinutes: 2,
        coordinates: [
          [26.7758, 75.8766],
          [26.7761, 75.8770],
          [26.7763, 75.8774]
        ]
      }
    ]
  },
  {
    id: 'loc-ai-lab',
    name: 'Advanced AI & Robotics Lab',
    subtitle: 'Innovation Wing · Level 2',
    category: 'Research',
    description: 'High-performance GPU workstations, IoT prototyping benches, and student robotics arena.',
    lat: 26.7763,
    lng: 75.8774,
    floors: 3,
    openRooms: 4,
    totalRooms: 6,
    accessHours: '08:30 - 21:00',
    status: 'Open · Active GPU Cluster',
    facilities: ['AI Research Group', 'Robotics & IoT', 'Cloud Computing Lab'],
    color: '#8b5cf6',
    isActive: true,
    routes: [
      {
        id: 'route-ai-aud',
        toLocationId: 'loc-aud',
        label: 'Walkway to Main Campus Auditorium',
        distanceMeters: 125,
        durationMinutes: 2,
        coordinates: [
          [26.7763, 75.8774],
          [26.7760, 75.8778],
          [26.7756, 75.8781]
        ]
      }
    ]
  },
  {
    id: 'loc-lib',
    name: 'Central University Library',
    subtitle: 'Knowledge & Digital Archives',
    category: 'Library',
    description: 'Five-floor quiet reading rooms, digital journal terminals, and group discussion pods.',
    lat: 26.7752,
    lng: 75.8772,
    floors: 5,
    openRooms: 8,
    totalRooms: 10,
    accessHours: '08:00 - 22:00',
    status: 'Open till 10:00 PM',
    facilities: ['Silent Study Zones', 'Digital Archives', 'Discussion Pods'],
    color: '#7bd49b',
    isActive: true,
    routes: [
      {
        id: 'route-lib-cafe',
        toLocationId: 'loc-cafe',
        label: 'Walkway to Campus Dining & Commons',
        distanceMeters: 105,
        durationMinutes: 2,
        coordinates: [
          [26.7752, 75.8772],
          [26.7749, 75.8768],
          [26.7747, 75.8764]
        ]
      }
    ]
  },
  {
    id: 'loc-aud',
    name: 'Main Campus Auditorium',
    subtitle: 'Events, Seminars & Convocation',
    category: 'Events',
    description: 'Main campus auditorium hosting symposiums, technical fests, and placement briefings.',
    lat: 26.7756,
    lng: 75.8781,
    floors: 2,
    openRooms: 2,
    totalRooms: 3,
    accessHours: '09:00 - 20:00',
    status: 'Open · Event Setup Active',
    facilities: ['Main Hall (800 Seats)', 'Placement Seminar Room', 'AV Control Booth'],
    color: '#f1c676',
    isActive: true,
    routes: [
      {
        id: 'route-aud-lib',
        toLocationId: 'loc-lib',
        label: 'Walkway to Central University Library',
        distanceMeters: 115,
        durationMinutes: 2,
        coordinates: [
          [26.7756, 75.8781],
          [26.7754, 75.8776],
          [26.7752, 75.8772]
        ]
      }
    ]
  },
  {
    id: 'loc-cafe',
    name: 'Campus Dining & Commons',
    subtitle: 'Student Hub & Food Court',
    category: 'Amenities',
    description: 'Central dining plaza, espresso counter, and student collaboration lounge.',
    lat: 26.7747,
    lng: 75.8764,
    floors: 2,
    openRooms: 3,
    totalRooms: 4,
    accessHours: '07:30 - 21:30',
    status: 'Serving · Food Hub Active',
    facilities: ['Main Dining Court', 'Espresso & Juice Bar', 'Outdoor Seating Lawn'],
    color: '#bd9cff',
    isActive: true,
    routes: [
      {
        id: 'route-cafe-acad',
        toLocationId: 'loc-acad-a',
        label: 'Walkway to Academic Block A',
        distanceMeters: 130,
        durationMinutes: 2,
        coordinates: [
          [26.7747, 75.8764],
          [26.7752, 75.8765],
          [26.7758, 75.8766]
        ]
      }
    ]
  },
  {
    id: 'loc-sports',
    name: 'Sports & Wellness Arena',
    subtitle: 'Gymnasium & Indoor Courts',
    category: 'Athletics',
    description: 'Indoor badminton courts, basketball court, and student fitness center.',
    lat: 26.7743,
    lng: 75.8778,
    floors: 2,
    openRooms: 5,
    totalRooms: 6,
    accessHours: '06:00 - 21:00',
    status: 'Open · Student Access Active',
    facilities: ['Indoor Badminton', 'Basketball Arena', 'Fitness Center'],
    color: '#70a5ff',
    isActive: true,
    routes: []
  }
];
