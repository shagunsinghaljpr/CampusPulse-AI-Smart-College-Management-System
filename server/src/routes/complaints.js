import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  STUDENT_SERVICE_CATEGORIES,
  FACULTY_SERVICE_CATEGORIES,
  SERVICE_PRIORITIES,
  SERVICE_STATUSES,
  parseServiceRequestInput,
  canUserViewServiceRequest,
  canUserUpdateServiceRequestStatus
} from '../complaint-utils.js';

export function createComplaintsRouter({
  requireAuth,
  requireRole,
  requireApprovedFaculty,
  asyncHandler,
  appState,
  persistItem,
  findUserById,
  generateComplaintReference,
  sendEmail
}) {
  const router = express.Router();

  function enrichComplaint(complaint) {
    const requesterId = complaint.requesterId || complaint.studentId;
    const requester = requesterId ? findUserById(requesterId) : null;
    const requesterRole = complaint.requesterRole || requester?.role || (complaint.studentId ? 'student' : '');
    return {
      ...complaint,
      requesterId,
      requesterRole,
      requesterName: complaint.requesterName || requester?.name || 'Campus User',
      department: complaint.department || requester?.department || '',
      priority: complaint.priority || 'Normal',
      workflowDetails: complaint.workflowDetails || {},
      requester: requester ? {
        id: requester.id,
        name: requester.name,
        role: requester.role,
        department: requester.department,
        studentId: requester.studentId || null,
        facultyEmployeeId: requester.facultyEmployeeId || null
      } : {
        id: requesterId || '',
        name: complaint.requesterName || 'Campus User',
        role: requesterRole,
        department: complaint.department || ''
      }
    };
  }

  router.get('/meta', requireAuth, (req, res) => {
    const user = findUserById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    return res.json({
      data: {
        role: user.role,
        categories: user.role === 'faculty' ? FACULTY_SERVICE_CATEGORIES : STUDENT_SERVICE_CATEGORIES,
        studentCategories: STUDENT_SERVICE_CATEGORIES,
        facultyCategories: FACULTY_SERVICE_CATEGORIES,
        statuses: SERVICE_STATUSES,
        priorities: SERVICE_PRIORITIES
      }
    });
  });

  router.get('/', requireAuth, (req, res) => {
    const user = findUserById(req.user.id);
    if (!user) return res.status(401).json({ message: 'Authentication required.' });

    if (user.role === 'faculty' && user.facultyStatus !== 'approved') {
      return res.status(403).json({ message: 'Your faculty account is awaiting administrator approval.' });
    }
    if (!['student', 'faculty', 'admin'].includes(user.role)) {
      return res.status(403).json({ message: 'You cannot access service requests.' });
    }

    const visible = appState.complaints
      .filter((item) => canUserViewServiceRequest(user, item))
      .map(enrichComplaint)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return res.json({ data: visible });
  });

  router.get('/:id', requireAuth, (req, res) => {
    const complaint = appState.complaints.find((item) => item.id === req.params.id);
    if (!complaint) return res.status(404).json({ message: 'Service request not found.' });
    const user = findUserById(req.user.id);
    if (!user) return res.status(401).json({ message: 'Authentication required.' });

    if (user.role === 'faculty' && user.facultyStatus !== 'approved') {
      return res.status(403).json({ message: 'Your faculty account is awaiting administrator approval.' });
    }
    if (!canUserViewServiceRequest(user, complaint)) {
      return res.status(403).json({ message: 'You cannot view this service request.' });
    }

    return res.json({ complaint: enrichComplaint(complaint) });
  });

  router.post('/', requireAuth, requireRole('student', 'faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
    const requester = findUserById(req.user.id);
    if (!requester) return res.status(401).json({ message: 'Authentication required.' });

    const parsed = parseServiceRequestInput(req.body, requester.role);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    const now = new Date().toISOString();
    const complaint = {
      id: uuidv4(),
      reference: generateComplaintReference(),
      requesterId: requester.id,
      requesterRole: requester.role,
      requesterName: requester.name,
      studentId: requester.role === 'student' ? requester.id : null,
      department: requester.department || '',
      title: parsed.value.title,
      category: parsed.value.category,
      priority: parsed.value.priority,
      workflowDetails: parsed.value.workflowDetails,
      description: parsed.value.description,
      location: parsed.value.location,
      status: 'Submitted',
      createdAt: now,
      updatedAt: now,
      history: [{
        status: 'Submitted',
        changedAt: now,
        changedBy: requester.name,
        changedByRole: requester.role,
        note: requester.role === 'faculty'
          ? 'Faculty service request submitted.'
          : 'Student service request submitted.'
      }]
    };

    appState.complaints.unshift(complaint);
    await persistItem('complaints', complaint);

    if (typeof sendEmail === 'function') {
      await sendEmail({
        to: requester.email,
        subject: `Service request ${complaint.reference} submitted`,
        text: `Your service request (${complaint.category}) has been submitted successfully. Reference: ${complaint.reference}`
      });
    }

    return res.status(201).json({
      message: 'Service request submitted successfully.',
      complaint: enrichComplaint(complaint)
    });
  }));

  router.patch('/:id/status', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
    const complaint = appState.complaints.find((item) => item.id === req.params.id);
    if (!complaint) {
      return res.status(404).json({ message: 'Service request not found.' });
    }

    const actor = findUserById(req.user.id);
    if (!canUserUpdateServiceRequestStatus(actor, complaint, findUserById)) {
      return res.status(403).json({ message: 'You do not have permission to update this service request.' });
    }

    const { status, note } = req.body || {};
    if (!SERVICE_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid service request status.' });
    }

    const cleanNote = typeof note === 'string' && note.trim()
      ? note.trim().slice(0, 500)
      : `Status updated by ${actor.role === 'admin' ? 'administrator' : 'faculty'}.`;
    const now = new Date().toISOString();

    complaint.status = status;
    complaint.updatedAt = now;
    complaint.history = [
      ...(complaint.history || []),
      {
        status,
        changedAt: now,
        changedBy: actor.name,
        changedByRole: actor.role,
        note: cleanNote
      }
    ];
    await persistItem('complaints', complaint);

    const requester = findUserById(complaint.requesterId || complaint.studentId);
    if (requester) {
      const notification = {
        id: uuidv4(),
        type: 'complaint',
        title: `Service ticket ${complaint.reference} · ${status}`,
        message: `${complaint.title} is now marked as ${status}. ${cleanNote}`,
        audience: requester.role === 'faculty' ? 'faculty' : 'students',
        recipientUserId: requester.id,
        read: false,
        createdAt: now
      };
      if (Array.isArray(appState.notifications)) {
        appState.notifications.unshift(notification);
        await persistItem('notifications', notification);
      }
      if (typeof sendEmail === 'function') {
        await sendEmail({
          to: requester.email,
          subject: `Service request ${complaint.reference} updated to ${status}`,
          text: `Your service request status is now: ${status}. Note: ${cleanNote}`
        });
      }
    }

    return res.json({
      message: 'Service request status updated.',
      complaint: enrichComplaint(complaint)
    });
  }));

  return router;
}
