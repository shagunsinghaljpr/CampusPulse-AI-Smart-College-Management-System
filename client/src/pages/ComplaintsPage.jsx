import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  GraduationCap,
  LifeBuoy,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  UserCheck,
  Wrench
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import CampusAppFrame from '../components/CampusAppFrame';
import Modal from '../components/Modal';
import Toast from '../components/Toast';
import { fadeUp, staggerChildren } from '../animations';

const STUDENT_CATEGORY_CONFIG = {
  'Academic queries': {
    summary: 'Course enrollment, syllabus clarifications, faculty consultation, or credit inquiries.',
    titlePlaceholder: 'e.g. Clarification on MCA310A internal weightage',
    locationPlaceholder: 'e.g. Academic Block A · Dept. of Computer Science',
    extraFields: [
      { key: 'courseCode', label: 'Course / Subject Code', placeholder: 'e.g. MCA310A' },
      { key: 'semester', label: 'Semester', placeholder: 'e.g. Semester III' }
    ]
  },
  'Library and book requests': {
    summary: 'Request new reference titles, report missing racks, or resolve book reservation holds.',
    titlePlaceholder: 'e.g. Request extra copies of Distributed Systems',
    locationPlaceholder: 'e.g. Central University Library · Floor 2',
    extraFields: [
      { key: 'bookTitle', label: 'Book / Journal Title', placeholder: 'e.g. Designing Data-Intensive Applications' },
      { key: 'authorOrIsbn', label: 'Author or Call Number', placeholder: 'e.g. Martin Kleppmann' }
    ]
  },
  'Infrastructure and classroom complaints': {
    summary: 'Report seating damage, AC/lighting faults, classroom cleanliness, or whiteboard issues.',
    titlePlaceholder: 'e.g. Air conditioning not cooling in Room 204',
    locationPlaceholder: 'e.g. Academic Block A · Room 204',
    extraFields: [
      { key: 'buildingBlock', label: 'Building / Block', placeholder: 'e.g. Academic Block A' },
      { key: 'roomNumber', label: 'Room / Hall Number', placeholder: 'e.g. Room 204' }
    ]
  },
  'Wi-Fi and IT support': {
    summary: 'Campus Wi-Fi dead zones, portal login issues, lab workstation software, or smartboard errors.',
    titlePlaceholder: 'e.g. Frequent Wi-Fi drops in Library Reading Hall',
    locationPlaceholder: 'e.g. Central Library · Wing B',
    extraFields: [
      { key: 'deviceOrPortal', label: 'Device / Portal Area', placeholder: 'e.g. Student Laptop / Campus Wi-Fi' },
      { key: 'networkOrError', label: 'SSID or Error Message', placeholder: 'e.g. CampusPulse-5G authentication timeout' }
    ]
  },
  'Fee and administration queries': {
    summary: 'Fee receipt verification, scholarship desk queries, bonafide letters, or ID card services.',
    titlePlaceholder: 'e.g. Update semester fee receipt reference',
    locationPlaceholder: 'e.g. Administration Block · Accounts Counter 2',
    extraFields: [
      { key: 'feeReference', label: 'Receipt / Reference No.', placeholder: 'e.g. CITF/25/97816' },
      { key: 'academicYear', label: 'Academic Cycle', placeholder: 'e.g. 2026-2027' }
    ]
  },
  'Lost and found': {
    summary: 'Escalate high-priority lost ID cards or valuables, or open the Lost & Found bulletin.',
    titlePlaceholder: 'e.g. Misplaced Student ID card near Auditorium',
    locationPlaceholder: 'e.g. Main Campus Auditorium · North Entrance',
    quickLink: { to: '/lost-found', label: 'Open Lost & Found Bulletin' },
    extraFields: [
      { key: 'itemType', label: 'Item Category', placeholder: 'e.g. Student ID / Electronics' },
      { key: 'timeSeen', label: 'Approximate Time Last Seen', placeholder: 'e.g. Today around 11:30 AM' }
    ]
  },
  'Student support requests': {
    summary: 'Academic mentorship, exam accommodation requests, or personal guidance follow-ups.',
    titlePlaceholder: 'e.g. Request academic advising slot for backlog planning',
    locationPlaceholder: 'e.g. Student Hub · Level 2 Advising Office',
    quickLink: { to: '/support', label: 'Book Confidential Advising Slot' },
    extraFields: [
      { key: 'supportArea', label: 'Support Area', placeholder: 'e.g. Academic Advising / Accessibility' },
      { key: 'preferredContact', label: 'Preferred Contact Window', placeholder: 'e.g. Weekdays 2:00 PM - 4:00 PM' }
    ]
  }
};

const FACULTY_CATEGORY_CONFIG = {
  'Classroom and laboratory maintenance': {
    summary: 'Report faulty lab benches, electrical outlets, HVAC, or classroom maintenance before classes.',
    titlePlaceholder: 'e.g. Power strip fault at Lab 3 workstations 12-16',
    locationPlaceholder: 'e.g. Advanced AI & Robotics Lab · Bay 3',
    extraFields: [
      { key: 'roomOrLabId', label: 'Classroom / Lab ID', placeholder: 'e.g. CS-102 Lab' },
      { key: 'facilityAffected', label: 'Facility / Fixture Affected', placeholder: 'e.g. Workstation Power & Cooling' }
    ]
  },
  'Projector and equipment requests': {
    summary: 'Request HDMI adapters, laser pointers, microphones, lab kits, or projector calibration.',
    titlePlaceholder: 'e.g. Wireless presenter & HDMI-C adapter for MCA227B',
    locationPlaceholder: 'e.g. Academic Block A · CS-204',
    extraFields: [
      { key: 'equipmentType', label: 'Equipment Required', placeholder: 'e.g. Projector / Wireless Mic / Lab Kit' },
      { key: 'sessionWindow', label: 'Required Date & Time', placeholder: 'e.g. Tomorrow · 09:00 AM - 10:30 AM' }
    ]
  },
  'IT and Wi-Fi support': {
    summary: 'Request software installation in computer labs, faculty portal access, or network fixes.',
    titlePlaceholder: 'e.g. Install Docker & Node 20 LTS on Lab 2 machines',
    locationPlaceholder: 'e.g. DevOps Lab · Block A Floor 3',
    extraFields: [
      { key: 'systemOrLab', label: 'System / Lab Scope', placeholder: 'e.g. All 30 terminals in DevOps Lab' },
      { key: 'softwareOrNetwork', label: 'Software / Network Detail', placeholder: 'e.g. Node 20, Git, LAN port activation' }
    ]
  },
  'Timetable and scheduling issues': {
    summary: 'Report room clashes, lab slot overlaps, or request temporary classroom swaps.',
    titlePlaceholder: 'e.g. Wednesday 10:00 AM room overlap in IT-301',
    locationPlaceholder: 'e.g. Academic Block B · IT-301',
    extraFields: [
      { key: 'courseCode', label: 'Course Code', placeholder: 'e.g. MCA310A' },
      { key: 'requestedSlot', label: 'Affected / Requested Slot', placeholder: 'e.g. Wednesday 10:00-11:30' }
    ]
  },
  'Attendance correction requests': {
    summary: 'Escalate bulk QR session sync issues or department attendance record adjustments.',
    titlePlaceholder: 'e.g. Sync attendance for students affected by server timeout',
    locationPlaceholder: 'e.g. Academic Block A · CS-204',
    extraFields: [
      { key: 'courseCode', label: 'Course Code', placeholder: 'e.g. MCA227B' },
      { key: 'sessionReference', label: 'Session Date / Student IDs', placeholder: 'e.g. 2026-10-14 · 25MCAN0042' }
    ]
  },
  'Examination and result-related requests': {
    summary: 'Coordinate answer-sheet verification, marks publishing windows, or invigilation logistics.',
    titlePlaceholder: 'e.g. Request external marksheet moderation unlock for MCA229B',
    locationPlaceholder: 'e.g. Examination Cell · Admin Block',
    extraFields: [
      { key: 'examSession', label: 'Exam / Academic Session', placeholder: 'e.g. End-Sem Dec 2026' },
      { key: 'courseCode', label: 'Course Code', placeholder: 'e.g. MCA229B' }
    ]
  },
  'Department and administration requests': {
    summary: 'Stationery, guest speaker clearances, departmental events, or HR/admin approvals.',
    titlePlaceholder: 'e.g. Guest lecture AV & gate pass approval for Friday',
    locationPlaceholder: 'e.g. Dept. of Computer Science · Faculty Wing',
    extraFields: [
      { key: 'adminSection', label: 'Administrative Section', placeholder: 'e.g. Registrar / Security / Dean Office' },
      { key: 'targetDate', label: 'Target Date', placeholder: 'e.g. 2026-10-20' }
    ]
  }
};

const STUDENT_CATEGORIES = Object.keys(STUDENT_CATEGORY_CONFIG);
const FACULTY_CATEGORIES = Object.keys(FACULTY_CATEGORY_CONFIG);
const STATUS_OPTIONS = ['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'];
const PRIORITIES = ['Low', 'Normal', 'High', 'Urgent'];

function statusBadgeClass(status) {
  if (status === 'Resolved') return 'present';
  if (status === 'Rejected') return 'absent';
  if (status === 'In Progress') return 'progress';
  if (status === 'Under Review') return 'review';
  return 'submitted';
}

export default function ComplaintsPage() {
  const { token, user } = useAuth();
  const isFaculty = user?.role === 'faculty';
  const isAdmin = user?.role === 'admin';
  const defaultCategory = isFaculty ? FACULTY_CATEGORIES[0] : STUDENT_CATEGORIES[0];

  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: defaultCategory,
    priority: 'Normal',
    location: '',
    description: ''
  });
  const [workflowDetails, setWorkflowDetails] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const [facultyView, setFacultyView] = useState('mine');
  const [adminRoleFilter, setAdminRoleFilter] = useState('all');
  const [filterCategory, setFilterCategory] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [assignableFaculty, setAssignableFaculty] = useState([]);

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusUpdate, setStatusUpdate] = useState({ status: 'Under Review', note: '' });
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [assigneeSelection, setAssigneeSelection] = useState('');
  const [updatingAssignee, setUpdatingAssignee] = useState(false);
  const [commentForm, setCommentForm] = useState({ message: '', attachmentName: '', attachmentUrl: '' });
  const [postingComment, setPostingComment] = useState(false);

  const roleCategories = isFaculty ? FACULTY_CATEGORIES : STUDENT_CATEGORIES;
  const activeCategoryConfig = (isFaculty ? FACULTY_CATEGORY_CONFIG : STUDENT_CATEGORY_CONFIG)[form.category]
    || (isFaculty ? FACULTY_CATEGORY_CONFIG[FACULTY_CATEGORIES[0]] : STUDENT_CATEGORY_CONFIG[STUDENT_CATEGORIES[0]]);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      category: isFaculty ? FACULTY_CATEGORIES[0] : STUDENT_CATEGORIES[0]
    }));
    setWorkflowDetails({});
    setFilterCategory('All');
  }, [isFaculty]);

  const fetchComplaints = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const response = await api.get('/complaints', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setComplaints(response.data.data || []);
      setLoadError('');
    } catch (err) {
      setLoadError(err.response?.data?.message || 'Unable to load service requests.');
      setComplaints([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  useEffect(() => {
    if (!isAdmin || !token) return;
    api.get('/admin/users', { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => setAssignableFaculty((data.data || []).filter((item) => item.role === 'faculty' && item.facultyStatus === 'approved' && item.isActive !== false)))
      .catch((err) => setToast({ type: 'error', title: 'Faculty List Unavailable', message: err.response?.data?.message || 'Could not load approved faculty for ticket assignment.' }));
  }, [isAdmin, token]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === 'category') {
      setWorkflowDetails({});
    }
  };

  const handleWorkflowDetailChange = (key, value) => {
    setWorkflowDetails((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!token) {
      setToast({
        type: 'warning',
        title: 'Authentication Required',
        message: 'Please sign in to submit a service request.'
      });
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post('/complaints', {
        ...form,
        workflowDetails
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setComplaints((prev) => [response.data.complaint, ...prev]);
      setToast({
        type: 'success',
        title: isFaculty ? 'Faculty Request Logged' : 'Ticket Submitted',
        message: `Logged with reference #${response.data.complaint.reference}.`
      });
      setForm({
        title: '',
        category: defaultCategory,
        priority: 'Normal',
        location: '',
        description: ''
      });
      setWorkflowDetails({});
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Submission Failed',
        message: err.response?.data?.message || 'Unable to submit service request.'
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openTicketDetails = async (item) => {
    setSelectedTicket(item);
    setAssigneeSelection(item.assigneeId || '');
    setStatusUpdate({ status: item.status || 'Under Review', note: '' });
    setDetailLoading(true);
    try {
      const response = await api.get(`/complaints/${item.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data?.complaint) {
        setSelectedTicket(response.data.complaint);
        setAssigneeSelection(response.data.complaint.assigneeId || '');
        setStatusUpdate({ status: response.data.complaint.status || 'Under Review', note: '' });
      }
    } catch {
      // Keep list record if detail refresh fails
    } finally {
      setDetailLoading(false);
    }
  };

  const handleAssigneeUpdate = async (event) => {
    event.preventDefault();
    if (!selectedTicket || updatingAssignee) return;
    setUpdatingAssignee(true);
    try {
      const response = await api.patch(`/complaints/${selectedTicket.id}/assignee`, { facultyId: assigneeSelection || null }, { headers: { Authorization: `Bearer ${token}` } });
      const updated = response.data.complaint;
      setSelectedTicket(updated);
      setComplaints((current) => current.map((item) => item.id === updated.id ? updated : item));
      setToast({ type: 'success', title: 'Ticket Assignment Updated', message: response.data.message });
    } catch (err) {
      setToast({ type: 'error', title: 'Assignment Failed', message: err.response?.data?.message || 'Could not assign this ticket.' });
    } finally {
      setUpdatingAssignee(false);
    }
  };

  const handleStatusUpdate = async (event) => {
    event.preventDefault();
    if (!selectedTicket || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      const response = await api.patch(
        `/complaints/${selectedTicket.id}/status`,
        statusUpdate,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = response.data.complaint;
      setSelectedTicket(updated);
      setComplaints((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setStatusUpdate((prev) => ({ ...prev, note: '' }));
      setToast({
        type: 'success',
        title: 'Status Updated',
        message: `Ticket #${updated.reference} is now ${updated.status}.`
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Update Failed',
        message: err.response?.data?.message || 'Could not update request status.'
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAddComment = async (event) => {
    event.preventDefault();
    if (!selectedTicket || !commentForm.message.trim() || postingComment) return;
    setPostingComment(true);
    try {
      const payload = {
        message: commentForm.message.trim(),
        attachments: commentForm.attachmentName.trim()
          ? [{ name: commentForm.attachmentName.trim(), url: commentForm.attachmentUrl.trim() }]
          : []
      };
      const response = await api.post(
        `/complaints/${selectedTicket.id}/comments`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const updated = response.data.complaint;
      setSelectedTicket(updated);
      setComplaints((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setCommentForm({ message: '', attachmentName: '', attachmentUrl: '' });
      setToast({
        type: 'success',
        title: 'Comment Added',
        message: `Response added to ticket #${updated.reference}.`
      });
    } catch (err) {
      setToast({
        type: 'error',
        title: 'Comment Failed',
        message: err.response?.data?.message || 'Could not add comment.'
      });
    } finally {
      setPostingComment(false);
    }
  };

  const scopedComplaints = useMemo(() => {
    if (isFaculty) {
      return complaints.filter((item) =>
        facultyView === 'mine'
          ? item.requesterId === user?.id
          : item.requesterId !== user?.id && item.requesterRole === 'student'
      );
    }
    if (isAdmin) {
      return complaints.filter((item) =>
        adminRoleFilter === 'all' || item.requesterRole === adminRoleFilter
      );
    }
    return complaints;
  }, [complaints, isFaculty, facultyView, isAdmin, adminRoleFilter, user?.id]);

  const filterCategories = useMemo(() => {
    const base = isAdmin
      ? Array.from(new Set([...STUDENT_CATEGORIES, ...FACULTY_CATEGORIES, ...scopedComplaints.map((c) => c.category)]))
      : isFaculty && facultyView === 'department'
        ? Array.from(new Set([...STUDENT_CATEGORIES, ...scopedComplaints.map((c) => c.category)]))
        : Array.from(new Set([...roleCategories, ...scopedComplaints.map((c) => c.category)]));
    return ['All', ...base.filter(Boolean)];
  }, [isAdmin, isFaculty, facultyView, roleCategories, scopedComplaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedComplaints.filter((item) => {
      const matchesCat = filterCategory === 'All' || item.category === filterCategory;
      const matchesStatus = filterStatus === 'All' || item.status === filterStatus;
      const matchesQuery =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.location?.toLowerCase().includes(q) ||
        item.reference?.toLowerCase().includes(q) ||
        item.requesterName?.toLowerCase().includes(q);
      return matchesCat && matchesStatus && matchesQuery;
    });
  }, [scopedComplaints, filterCategory, filterStatus, searchQuery]);

  const summaryCounts = useMemo(() => ({
    total: scopedComplaints.length,
    active: scopedComplaints.filter((c) => !['Resolved', 'Rejected'].includes(c.status)).length,
    resolved: scopedComplaints.filter((c) => c.status === 'Resolved').length
  }), [scopedComplaints]);

  const canModerateSelected = Boolean(
    selectedTicket &&
    (isAdmin || (isFaculty && (selectedTicket.requesterId === user?.id || selectedTicket.requesterRole === 'student')))
  );

  const pageTitle = isAdmin
    ? 'Campus Service Desk Management'
    : isFaculty
      ? 'Faculty Service & Operations Desk'
      : 'Student Service Desk';

  const pageSubtitle = isAdmin
    ? 'Review, prioritize, and update service requests across student and faculty portals.'
    : isFaculty
      ? 'Submit classroom, lab, AV, timetable, or exam requests and moderate student service tickets in your department.'
      : 'Submit academic, library, IT, fee, or campus facility requests and track your personal ticket history.';

  return (
    <CampusAppFrame currentPage={pageTitle}>
      <main className="container module-content service-desk-page">
        <header className="page-header glass-panel service-hero-header">
          <div className="service-hero-copy">
            <span className="eyebrow alt">
              {isFaculty ? <Wrench size={13} /> : isAdmin ? <ShieldCheck size={13} /> : <LifeBuoy size={13} />}
              {isFaculty ? 'Faculty Operations & Department Desk' : isAdmin ? 'Administrator Moderation Queue' : 'Student Helpdesk & Support'}
            </span>
            <h1>{pageTitle}</h1>
            <p>{pageSubtitle}</p>
          </div>
          <div className="service-summary-strip" aria-label="Service request summary">
            <div className="service-summary-stat">
              <span>Total</span>
              <strong>{summaryCounts.total}</strong>
            </div>
            <div className="service-summary-stat">
              <span>Active</span>
              <strong>{summaryCounts.active}</strong>
            </div>
            <div className="service-summary-stat">
              <span>Resolved</span>
              <strong>{summaryCounts.resolved}</strong>
            </div>
          </div>
        </header>

        {loadError && (
          <div className="error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{loadError}</span>
          </div>
        )}

        <div className={isAdmin ? 'service-admin-layout' : 'split-layout service-split-layout'}>
          {!isAdmin && (
            <section className="form-card glass-panel service-form-card">
              <div className="section-title-wrap">
                <Plus size={18} className="text-primary" />
                <div>
                  <h3>{isFaculty ? 'New Faculty Service Request' : 'Submit a Student Service Ticket'}</h3>
                  <p className="service-form-caption">
                    {isFaculty
                      ? `Department: ${user?.department || 'Assigned Department'}`
                      : `Requester: ${user?.name || 'Student'} · ${user?.studentId || user?.department || 'Campus Portal'}`}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="stack-form">
                <label htmlFor="complaint-category">
                  {isFaculty ? 'Faculty Service Category' : 'Student Service Category'}
                </label>
                <select
                  id="complaint-category"
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                >
                  {roleCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>

                <div className="service-category-hint">
                  <Tag size={14} />
                  <div>
                    <p>{activeCategoryConfig.summary}</p>
                    {activeCategoryConfig.quickLink && (
                      <Link to={activeCategoryConfig.quickLink.to} className="service-inline-link">
                        {activeCategoryConfig.quickLink.label} →
                      </Link>
                    )}
                  </div>
                </div>

                <label htmlFor="complaint-title">Subject Summary</label>
                <input
                  id="complaint-title"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder={activeCategoryConfig.titlePlaceholder}
                  maxLength={120}
                  required
                />

                <div className="service-form-row">
                  <div className="service-field-group">
                    <label htmlFor="complaint-location">
                      {isFaculty ? 'Classroom / Lab / Office' : 'Campus Location'}
                    </label>
                    <input
                      id="complaint-location"
                      name="location"
                      value={form.location}
                      onChange={handleChange}
                      placeholder={activeCategoryConfig.locationPlaceholder}
                      maxLength={120}
                      required
                    />
                  </div>
                  <div className="service-field-group">
                    <label htmlFor="complaint-priority">Priority</label>
                    <select
                      id="complaint-priority"
                      name="priority"
                      value={form.priority}
                      onChange={handleChange}
                    >
                      {PRIORITIES.map((priority) => (
                        <option key={priority} value={priority}>{priority}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {activeCategoryConfig.extraFields?.length > 0 && (
                  <div className="service-form-row">
                    {activeCategoryConfig.extraFields.map((field) => (
                      <div className="service-field-group" key={field.key}>
                        <label htmlFor={`workflow-${field.key}`}>{field.label}</label>
                        <input
                          id={`workflow-${field.key}`}
                          value={workflowDetails[field.key] || ''}
                          onChange={(e) => handleWorkflowDetailChange(field.key, e.target.value)}
                          placeholder={field.placeholder}
                          maxLength={200}
                        />
                      </div>
                    ))}
                  </div>
                )}

                <label htmlFor="complaint-desc">Detailed Description</label>
                <textarea
                  id="complaint-desc"
                  name="description"
                  value={form.description}
                  onChange={handleChange}
                  placeholder={
                    isFaculty
                      ? 'Include batch/course impact, required equipment specs, or action needed…'
                      : 'Describe the issue, timings, or details so the desk team can resolve it quickly…'
                  }
                  maxLength={2000}
                  required
                  rows={4}
                />

                <button
                  className="primary-btn wide"
                  type="submit"
                  disabled={submitting || !form.title.trim() || !form.location.trim() || !form.description.trim()}
                >
                  {submitting
                    ? 'Submitting Request…'
                    : isFaculty
                      ? 'Submit Faculty Request'
                      : 'Submit Service Ticket'}
                </button>
              </form>
            </section>
          )}

          <section className="cards-column service-cards-column">
            {isFaculty && (
              <div className="service-role-tabs glass-panel" role="tablist" aria-label="Faculty ticket views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={facultyView === 'mine'}
                  className={`service-role-tab ${facultyView === 'mine' ? 'active' : ''}`}
                  onClick={() => {
                    setFacultyView('mine');
                    setFilterCategory('All');
                  }}
                >
                  <FileText size={15} />
                  <span>My Faculty Requests</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={facultyView === 'department'}
                  className={`service-role-tab ${facultyView === 'department' ? 'active' : ''}`}
                  onClick={() => {
                    setFacultyView('department');
                    setFilterCategory('All');
                  }}
                >
                  <GraduationCap size={15} />
                  <span>Department Student Requests</span>
                </button>
              </div>
            )}

            {isAdmin && (
              <div className="service-role-tabs glass-panel" role="tablist" aria-label="Filter by requester role">
                {[
                  { id: 'all', label: 'All Requests' },
                  { id: 'student', label: 'Student Requests' },
                  { id: 'faculty', label: 'Faculty Requests' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={adminRoleFilter === tab.id}
                    className={`service-role-tab ${adminRoleFilter === tab.id ? 'active' : ''}`}
                    onClick={() => {
                      setAdminRoleFilter(tab.id);
                      setFilterCategory('All');
                    }}
                  >
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="service-feed-header glass-panel">
              <div className="service-feed-controls">
                <div className="search-input-wrap service-search-wrap">
                  <Search size={15} />
                  <input
                    type="search"
                    placeholder="Search by ticket ID, title, location…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search service requests"
                  />
                </div>
                <select
                  className="service-status-filter"
                  aria-label="Filter by ticket status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                >
                  <option value="All">All Statuses</option>
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
                <span className="pill tiny muted">{filteredComplaints.length} Tickets</span>
              </div>

              <div className="filter-pills service-filter-pills" role="tablist" aria-label="Filter by category">
                {filterCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`filter-pill ${filterCategory === cat ? 'active' : ''}`}
                    onClick={() => setFilterCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="loading-shell glass-panel">
                <div className="loading-spinner" />
                <span>Loading service requests…</span>
              </div>
            ) : (
              <motion.div
                className="ticket-list"
                variants={staggerChildren}
                initial="hidden"
                animate="visible"
              >
                {filteredComplaints.map((item) => (
                  <motion.article
                    key={item.id}
                    className="content-card glass-panel small-card service-ticket-card"
                    variants={fadeUp}
                  >
                    <div className="meta-row service-card-top">
                      <div className="service-card-badges">
                        <span className="pill muted">{item.reference}</span>
                        <span className="pill tiny">{item.requesterRole === 'faculty' ? 'Faculty' : 'Student'}</span>
                        {item.priority && item.priority !== 'Normal' && (
                          <span className={`pill tiny ${item.priority === 'Urgent' || item.priority === 'High' ? 'warning' : 'muted'}`}>
                            {item.priority}
                          </span>
                        )}
                      </div>
                      <span className={`status-pill ${statusBadgeClass(item.status)}`}>
                        {item.status}
                      </span>
                    </div>

                    <h4 className="service-ticket-title">{item.title}</h4>
                    <p className="service-ticket-desc">{item.description}</p>

                    <div className="meta-row tiny service-card-meta">
                      <span>
                        <Tag size={13} /> {item.category}
                      </span>
                      <span>
                        <MapPin size={13} /> {item.location}
                      </span>
                      {(isFaculty || isAdmin) && item.requesterName && (
                        <span>
                          <UserCheck size={13} /> {item.requesterName}
                        </span>
                      )}
                      {isAdmin && item.assignee?.name && <span>Assigned to {item.assignee.name}</span>}
                      <span>
                        <Clock size={13} /> {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="service-card-actions">
                      <button
                        type="button"
                        className="secondary-btn small"
                        onClick={() => openTicketDetails(item)}
                      >
                        <Eye size={14} /> View Details & Timeline
                      </button>
                    </div>
                  </motion.article>
                ))}

                {!filteredComplaints.length && (
                  <div className="empty-state glass-panel">
                    <CheckCircle2 size={32} color="var(--success)" />
                    <h3>No service tickets found</h3>
                    <p>
                      {isFaculty && facultyView === 'department'
                        ? 'No student service requests in your department match these filters.'
                        : 'No tickets match your current filters. Submit a new request using the form.'}
                    </p>
                  </div>
                )}
              </motion.div>
            )}
          </section>
        </div>
      </main>

      <Modal
        isOpen={!!selectedTicket}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket ? `Ticket ${selectedTicket.reference}` : 'Ticket Details'}
        maxWidth={640}
      >
        {selectedTicket && (
          <div className="service-detail-modal">
            <div className="service-detail-top">
              <div className="service-card-badges">
                <span className={`status-pill ${statusBadgeClass(selectedTicket.status)}`}>
                  {selectedTicket.status}
                </span>
                <span className="pill tiny muted">{selectedTicket.category}</span>
                <span className="pill tiny">{selectedTicket.priority || 'Normal'} Priority</span>
              </div>
              <small className="service-detail-time">
                Created {new Date(selectedTicket.createdAt).toLocaleString()}
              </small>
            </div>

            <h3>{selectedTicket.title}</h3>
            <p className="service-detail-description">{selectedTicket.description}</p>

            <div className="service-detail-grid">
              <div>
                <span>Requester</span>
                <strong>{selectedTicket.requesterName || selectedTicket.requester?.name || 'Campus User'}</strong>
              </div>
              <div>
                <span>Role</span>
                <strong style={{ textTransform: 'capitalize' }}>{selectedTicket.requesterRole || 'student'}</strong>
              </div>
              <div>
                <span>Department</span>
                <strong>{selectedTicket.department || 'Not specified'}</strong>
              </div>
              <div>
                <span>Location</span>
                <strong>{selectedTicket.location}</strong>
              </div>
              {isAdmin && (
                <div>
                  <span>Assigned Faculty</span>
                  <strong>{selectedTicket.assignee?.name || 'Unassigned'}</strong>
                </div>
              )}
            </div>

            {selectedTicket.workflowDetails && Object.keys(selectedTicket.workflowDetails).length > 0 && (
              <div className="service-workflow-box">
                <h4>Workflow Metadata</h4>
                <div className="service-detail-grid">
                  {Object.entries(selectedTicket.workflowDetails).map(([key, value]) => (
                    <div key={key}>
                      <span>{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                      <strong>{String(value)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="service-history-box">
              <h4>Status History</h4>
              {detailLoading ? (
                <p>Refreshing ticket timeline…</p>
              ) : (
                <ul className="service-history-list">
                  {(selectedTicket.history || []).map((entry, idx) => (
                    <li key={`${entry.changedAt}-${idx}`}>
                      <div className="service-history-row">
                        <strong>{entry.status}</strong>
                        <small>{new Date(entry.changedAt).toLocaleString()}</small>
                      </div>
                      <p>{entry.note}</p>
                      {entry.changedBy && (
                        <small className="service-history-actor">
                          Updated by {entry.changedBy} ({entry.changedByRole || 'staff'})
                        </small>
                      )}
                    </li>
                  ))}
                  {!(selectedTicket.history || []).length && (
                    <li>
                      <p>Ticket logged and awaiting staff review.</p>
                    </li>
                  )}
                </ul>
              )}
            </div>

            <div className="service-history-box">
              <h4>Comments & Supporting Attachments ({(selectedTicket.comments || []).length})</h4>
              {(selectedTicket.comments || []).length > 0 ? (
                <ul className="service-history-list">
                  {selectedTicket.comments.map((comment) => (
                    <li key={comment.id}>
                      <div className="service-history-row">
                        <strong>{comment.authorName} ({comment.authorRole})</strong>
                        <span>{new Date(comment.createdAt).toLocaleString()}</span>
                      </div>
                      <p>{comment.message}</p>
                      {Array.isArray(comment.attachments) && comment.attachments.length > 0 && (
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                          {comment.attachments.map((att, idx) => (
                            att.url ? (
                              <a key={idx} href={att.url} target="_blank" rel="noreferrer" className="pill tiny">
                                {att.name}
                              </a>
                            ) : (
                              <span key={idx} className="pill tiny muted">{att.name}</span>
                            )
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No comments yet.</p>
              )}
              <form className="stack-form" onSubmit={handleAddComment} style={{ marginTop: '10px' }}>
                <textarea
                  aria-label="Add ticket comment"
                  rows="2"
                  placeholder="Add a comment or response…"
                  value={commentForm.message}
                  onChange={(e) => setCommentForm((prev) => ({ ...prev, message: e.target.value }))}
                  maxLength={1000}
                  required
                />
                <div className="service-form-row">
                  <input
                    aria-label="Attachment label"
                    placeholder="Supporting attachment label (optional)"
                    value={commentForm.attachmentName}
                    onChange={(e) => setCommentForm((prev) => ({ ...prev, attachmentName: e.target.value }))}
                  />
                  <input
                    aria-label="Attachment URL"
                    placeholder="Attachment URL (optional)"
                    value={commentForm.attachmentUrl}
                    onChange={(e) => setCommentForm((prev) => ({ ...prev, attachmentUrl: e.target.value }))}
                  />
                </div>
                <button type="submit" className="secondary-btn small" disabled={postingComment || !commentForm.message.trim()}>
                  {postingComment ? 'Posting…' : 'Post Comment'}
                </button>
              </form>
            </div>

            {canModerateSelected && (
              <>
                {isAdmin && (
                  <form className="service-moderate-form" onSubmit={handleAssigneeUpdate}>
                    <h4>Assign to Faculty</h4>
                    <div className="service-form-row">
                      <select aria-label="Assign ticket to faculty" value={assigneeSelection} onChange={(event) => setAssigneeSelection(event.target.value)}>
                        <option value="">Unassigned</option>
                        {assignableFaculty.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.name} · {faculty.department}</option>)}
                      </select>
                      <button type="submit" className="secondary-btn small" disabled={updatingAssignee}>
                        {updatingAssignee ? 'Saving…' : 'Save Assignment'}
                      </button>
                    </div>
                  </form>
                )}
                <form className="service-moderate-form" onSubmit={handleStatusUpdate}>
                  <h4>Update Request Status</h4>
                  <div className="service-form-row">
                    <select
                      aria-label="New ticket status"
                      value={statusUpdate.status}
                      onChange={(e) => setStatusUpdate((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                    <input
                      aria-label="Resolution note"
                      placeholder="Optional staff note for the requester…"
                      value={statusUpdate.note}
                      onChange={(e) => setStatusUpdate((prev) => ({ ...prev, note: e.target.value }))}
                      maxLength={500}
                    />
                  </div>
                  <button type="submit" className="primary-btn small" disabled={updatingStatus}>
                    {updatingStatus ? 'Updating…' : 'Save Status Update'}
                  </button>
                </form>
              </>
            )}
          </div>
        )}
      </Modal>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </CampusAppFrame>
  );
}
