import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  CAMPUS_LOCATION_CATEGORIES,
  parseCampusLocationInput
} from '../campus-map-utils.js';

export function createCampusLocationsRouter({
  requireAuth,
  requireRole,
  asyncHandler,
  appState,
  persistItem,
  deletePersistedItem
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

  return router;
}
