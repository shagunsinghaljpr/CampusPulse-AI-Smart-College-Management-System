import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  CAMPUS_LOCATION_CATEGORIES,
  parseCampusLocationInput
} from '../campus-map-utils.js';

export function createCampusLocationsRouter({
  requireAuth,
  requireRole,
  requireApprovedFaculty = (_req, _res, next) => next(),
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem,
  findUserById
}) {
  const router = express.Router();

  router.get('/', (req, res) => {
    const locations = (appState.campusLocations || [])
      .filter((loc) => loc.isActive !== false)
      .map((loc) => ({
        ...loc,
        routes: Array.isArray(loc.routes) ? loc.routes : []
      }));
    return res.json({
      data: locations,
      categories: CAMPUS_LOCATION_CATEGORIES
    });
  });

  router.get('/all', requireAuth, requireRole('admin'), (req, res) => {
    return res.json({
      data: appState.campusLocations || [],
      categories: CAMPUS_LOCATION_CATEGORIES
    });
  });

  router.post('/', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
    const parsed = parseCampusLocationInput(req.body);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    const now = new Date().toISOString();
    const location = {
      id: uuidv4(),
      ...parsed.value,
      createdAt: now,
      updatedAt: now
    };

    appState.campusLocations.push(location);
    await persistItem('campusLocations', location);

    return res.status(201).json({
      message: 'Campus location added.',
      location
    });
  }));

  router.patch('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
    const index = appState.campusLocations.findIndex((loc) => loc.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ message: 'Campus location not found.' });
    }

    const existing = appState.campusLocations[index];
    const merged = {
      ...existing,
      ...req.body,
      routes: req.body?.routes !== undefined ? req.body.routes : existing.routes
    };
    const parsed = parseCampusLocationInput(merged);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }

    const updated = {
      ...existing,
      ...parsed.value,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString()
    };

    appState.campusLocations[index] = updated;
    await persistItem('campusLocations', updated);

    return res.json({
      message: 'Campus location updated.',
      location: updated
    });
  }));

  router.delete('/:id', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
    const existing = appState.campusLocations.find((loc) => loc.id === req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Campus location not found.' });
    }

    appState.campusLocations = appState.campusLocations.filter((loc) => loc.id !== req.params.id);
    await deletePersistedItem('campusLocations', req.params.id);

    for (const loc of appState.campusLocations) {
      if (Array.isArray(loc.routes) && loc.routes.some((route) => route.toLocationId === req.params.id)) {
        loc.routes = loc.routes.filter((route) => route.toLocationId !== req.params.id);
        await persistItem('campusLocations', loc);
      }
    }

    return res.json({ message: 'Campus location removed.' });
  }));

  router.get('/requests', requireAuth, requireRole('admin', 'faculty'), requireApprovedFaculty, (req, res) => {
    const requests = Array.isArray(appState.locationRequests) ? appState.locationRequests : [];
    const visible = req.user.role === 'admin'
      ? requests
      : requests.filter((item) => item.requestedBy === req.user.id);
    return res.json({
      data: [...visible].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    });
  });

  router.post('/requests', requireAuth, requireRole('faculty'), requireApprovedFaculty, asyncHandler(async (req, res) => {
    const { locationId, name, subtitle = '', category = 'Academic', description = '', lat, lng, reason } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
      return res.status(400).json({ message: 'Location name is required (up to 120 characters).' });
    }
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 1000) {
      return res.status(400).json({ message: 'Reason for correction or update is required.' });
    }
    if (!CAMPUS_LOCATION_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Select a valid campus location category.' });
    }
    const existingLoc = locationId ? (appState.campusLocations || []).find((loc) => loc.id === locationId) : null;
    if (locationId && !existingLoc) {
      return res.status(404).json({ message: 'Target campus location not found.' });
    }
    const parsedLat = lat !== undefined && lat !== '' && lat !== null ? Number(lat) : existingLoc?.lat ?? null;
    const parsedLng = lng !== undefined && lng !== '' && lng !== null ? Number(lng) : existingLoc?.lng ?? null;
    if ((parsedLat !== null && !Number.isFinite(parsedLat)) || (parsedLng !== null && !Number.isFinite(parsedLng))) {
      return res.status(400).json({ message: 'Provide valid numeric coordinates.' });
    }

    const requester = typeof findUserById === 'function' ? findUserById(req.user.id) : null;
    const requestItem = {
      id: uuidv4(),
      locationId: existingLoc?.id || null,
      name: name.trim(),
      subtitle: typeof subtitle === 'string' ? subtitle.trim().slice(0, 160) : '',
      category,
      description: typeof description === 'string' ? description.trim().slice(0, 600) : '',
      lat: parsedLat,
      lng: parsedLng,
      reason: reason.trim(),
      requestedBy: req.user.id,
      requestedByName: requester?.name || 'Faculty Member',
      status: 'pending',
      reviewNote: '',
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date().toISOString()
    };

    appState.locationRequests = appState.locationRequests || [];
    appState.locationRequests.unshift(requestItem);
    await persistItem('locationRequests', requestItem);
    return res.status(201).json({ message: 'Location update request submitted for admin review.', request: requestItem });
  }));

  router.patch('/requests/:id/review', requireAuth, requireRole('admin'), asyncHandler(async (req, res) => {
    const requests = appState.locationRequests || [];
    const requestItem = requests.find((item) => item.id === req.params.id);
    if (!requestItem) {
      return res.status(404).json({ message: 'Location request not found.' });
    }
    const { status, reviewNote = '' } = req.body || {};
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected.' });
    }

    requestItem.status = status;
    requestItem.reviewNote = typeof reviewNote === 'string' ? reviewNote.trim().slice(0, 500) : '';
    requestItem.reviewedBy = req.user.id;
    requestItem.reviewedAt = new Date().toISOString();

    if (status === 'approved') {
      if (requestItem.locationId) {
        const locIndex = appState.campusLocations.findIndex((loc) => loc.id === requestItem.locationId);
        if (locIndex !== -1) {
          const existing = appState.campusLocations[locIndex];
          const updated = {
            ...existing,
            name: requestItem.name || existing.name,
            subtitle: requestItem.subtitle || existing.subtitle,
            category: requestItem.category || existing.category,
            description: requestItem.description || existing.description,
            lat: requestItem.lat ?? existing.lat,
            lng: requestItem.lng ?? existing.lng,
            updatedAt: new Date().toISOString()
          };
          appState.campusLocations[locIndex] = updated;
          await persistItem('campusLocations', updated);
        }
      } else if (requestItem.lat !== null && requestItem.lng !== null) {
        const parsed = parseCampusLocationInput({
          name: requestItem.name,
          subtitle: requestItem.subtitle,
          category: requestItem.category,
          description: requestItem.description,
          lat: requestItem.lat,
          lng: requestItem.lng
        });
        if (!parsed.error) {
          const now = new Date().toISOString();
          const newLoc = { id: uuidv4(), ...parsed.value, createdAt: now, updatedAt: now };
          appState.campusLocations.push(newLoc);
          await persistItem('campusLocations', newLoc);
        }
      }
    }

    await persistItem('locationRequests', requestItem);
    return res.json({ message: `Location request ${status}.`, request: requestItem });
  }));

  return router;
}
