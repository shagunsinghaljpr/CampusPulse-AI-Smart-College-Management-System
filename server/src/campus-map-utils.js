export const CAMPUS_LOCATION_CATEGORIES = [
  'Academic',
  'Research',
  'Library',
  'Events',
  'Amenities',
  'Athletics',
  'Administration',
  'Hostel',
  'Medical'
];

export function isValidCoordinatePair(pair) {
  if (!Array.isArray(pair) || pair.length !== 2) return false;
  const lat = Number(pair[0]);
  const lng = Number(pair[1]);
  return Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180;
}

export function sanitizeRoutes(rawRoutes) {
  if (!Array.isArray(rawRoutes)) return [];
  const validRoutes = [];
  for (const route of rawRoutes) {
    if (!route || typeof route !== 'object') continue;
    const label = typeof route.label === 'string' ? route.label.trim().slice(0, 120) : '';
    const toLocationId = typeof route.toLocationId === 'string' ? route.toLocationId.trim().slice(0, 80) : '';
    const rawCoords = Array.isArray(route.coordinates) ? route.coordinates : [];
    const coordinates = rawCoords
      .filter(isValidCoordinatePair)
      .map(([lat, lng]) => [Number(lat), Number(lng)]);
    if (coordinates.length < 2) continue;

    const distanceMeters = Number(route.distanceMeters);
    const durationMinutes = Number(route.durationMinutes);
    validRoutes.push({
      id: typeof route.id === 'string' && route.id.trim() ? route.id.trim() : `route-${validRoutes.length + 1}`,
      toLocationId,
      label: label || 'Walking Route',
      distanceMeters: Number.isFinite(distanceMeters) && distanceMeters > 0 ? Math.round(distanceMeters) : null,
      durationMinutes: Number.isFinite(durationMinutes) && durationMinutes > 0 ? Math.round(durationMinutes) : null,
      coordinates
    });
  }
  return validRoutes;
}

export function parseCampusLocationInput(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const subtitle = typeof body?.subtitle === 'string' ? body.subtitle.trim() : '';
  const category = typeof body?.category === 'string' ? body.category.trim() : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  const accessHours = typeof body?.accessHours === 'string' ? body.accessHours.trim().slice(0, 80) : '';
  const status = typeof body?.status === 'string' && body.status.trim()
    ? body.status.trim().slice(0, 80)
    : 'Configured';
  const color = typeof body?.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(body.color.trim())
    ? body.color.trim()
    : '#70a5ff';

  const hasLat = body?.lat !== undefined && body?.lat !== null && body?.lat !== '';
  const hasLng = body?.lng !== undefined && body?.lng !== null && body?.lng !== '';
  if (hasLat !== hasLng) {
    return { error: 'Provide both latitude and longitude coordinates, or leave both empty.' };
  }

  let lat = null;
  let lng = null;
  if (hasLat && hasLng) {
    lat = Number(body.lat);
    lng = Number(body.lng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return { error: 'Provide valid latitude (-90 to 90) and longitude (-180 to 180) coordinates.' };
    }
    lat = Number(lat.toFixed(6));
    lng = Number(lng.toFixed(6));
  }

  const floors = body?.floors === undefined || body?.floors === null || body?.floors === ''
    ? null
    : Number(body.floors);
  if (floors !== null && (!Number.isInteger(floors) || floors < 1 || floors > 50)) {
    return { error: 'Floors must be a whole number between 1 and 50.' };
  }

  const totalRooms = body?.totalRooms === undefined || body?.totalRooms === null || body?.totalRooms === ''
    ? null
    : Number(body.totalRooms);
  const openRooms = body?.openRooms === undefined || body?.openRooms === null || body?.openRooms === ''
    ? null
    : Number(body.openRooms);

  if (totalRooms !== null && (!Number.isInteger(totalRooms) || totalRooms < 0)) {
    return { error: 'Total rooms must be a non-negative whole number.' };
  }
  if (openRooms !== null && (!Number.isInteger(openRooms) || openRooms < 0)) {
    return { error: 'Open rooms must be a non-negative whole number.' };
  }
  if (openRooms !== null && totalRooms !== null && openRooms > totalRooms) {
    return { error: 'Open rooms cannot exceed total rooms.' };
  }

  if (!name || name.length > 120) {
    return { error: 'Location name is required (max 120 characters).' };
  }
  if (!CAMPUS_LOCATION_CATEGORIES.includes(category)) {
    return { error: 'Select a valid campus location category.' };
  }

  let facilities = [];
  if (Array.isArray(body?.facilities)) {
    facilities = body.facilities
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .slice(0, 20);
  } else if (typeof body?.facilities === 'string') {
    facilities = body.facilities
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 20);
  }

  const routes = lat !== null && lng !== null ? sanitizeRoutes(body?.routes) : [];

  return {
    value: {
      name,
      subtitle: subtitle.slice(0, 160),
      category,
      description: description.slice(0, 1000),
      lat,
      lng,
      floors,
      openRooms,
      totalRooms,
      accessHours,
      status,
      facilities,
      routes,
      color,
      isActive: body?.isActive !== false
    }
  };
}
