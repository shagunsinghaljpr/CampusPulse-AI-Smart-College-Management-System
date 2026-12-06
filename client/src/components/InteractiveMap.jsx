import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  DoorOpen,
  Edit,
  Layers,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  Settings,
  Trash2,
  User,
  X
} from 'lucide-react';
import { api, createAuthenticatedApi } from '../api';
import { useAuth } from '../context/AuthContext';
import { fadeUp, slideUp, cardHover, modalVariants, backdropVariants, buttonHover, drawerVariants } from '../animations';

const DEFAULT_CATEGORIES = ['All', 'Academic', 'Research', 'Library', 'Amenities', 'Events'];
const ADMIN_CATEGORIES = ['Academic', 'Research', 'Library', 'Events', 'Amenities', 'Athletics', 'Administration', 'Hostel', 'Medical'];

function isValidCoordPair(pair) {
  return (
    Array.isArray(pair) &&
    pair.length === 2 &&
    Number.isFinite(Number(pair[0])) &&
    Number.isFinite(Number(pair[1])) &&
    Number(pair[0]) >= -90 &&
    Number(pair[0]) <= 90 &&
    Number(pair[1]) >= -180 &&
    Number(pair[1]) <= 180
  );
}

function hasValidCoordinates(loc) {
  return (
    loc &&
    loc.lat !== null &&
    loc.lng !== null &&
    loc.lat !== '' &&
    loc.lng !== '' &&
    Number.isFinite(Number(loc.lat)) &&
    Number.isFinite(Number(loc.lng)) &&
    Number(loc.lat) >= -90 &&
    Number(loc.lat) <= 90 &&
    Number(loc.lng) >= -180 &&
    Number(loc.lng) <= 180
  );
}

function getValidRoutes(loc) {
  if (!hasValidCoordinates(loc) || !Array.isArray(loc.routes)) return [];
  return loc.routes.filter(
    (route) =>
      route &&
      Array.isArray(route.coordinates) &&
      route.coordinates.length >= 2 &&
      route.coordinates.every(isValidCoordPair)
  );
}

function escapeHtml(value) {
  return String(value || '').replace(/[<>&"']/g, (ch) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));
}

export default function InteractiveMap({ className = '', refreshTrigger = 0 }) {
  const prefersReducedMotion = useReducedMotion();
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');
  const [mapTheme, setMapTheme] = useState('blueprint'); // 'blueprint' | 'street'
  const [directionsActive, setDirectionsActive] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminMode, setAdminMode] = useState('list'); // 'list' | 'add' | 'edit'
  const [editingLocation, setEditingLocation] = useState(null);
  const [locationForm, setLocationForm] = useState({
    name: '', subtitle: '', category: 'Academic', description: '',
    lat: '', lng: '', floors: '', totalRooms: '', openRooms: '',
    accessHours: '', status: 'Open', facilities: '', color: '#70a5ff'
  });
  const [formErrors, setFormErrors] = useState({});
  const [saveMessage, setSaveMessage] = useState('');

  const { user } = useAuth();
  const authToken = user ? localStorage.getItem('campuspulse-token') : null;
  const authApi = useMemo(() => (authToken ? createAuthenticatedApi(authToken) : null), [authToken]);

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const routeLayerRef = useRef(null);

  const loadLocations = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/campus-locations');
      const data = Array.isArray(response.data?.data) ? response.data.data : [];
      setLocations(data);
      setError('');
      setSelectedId((prev) => {
        if (prev && data.some((item) => item.id === prev)) return prev;
        return data[0]?.id || '';
      });
    } catch {
      setError('Could not load configured campus locations from the server.');
      setLocations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLocations();
  }, [loadLocations, refreshTrigger]);

  const categories = useMemo(() => {
    const extra = locations.map((loc) => loc.category).filter(Boolean);
    return Array.from(new Set([...DEFAULT_CATEGORIES, ...extra]));
  }, [locations]);

  const filteredLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((loc) => {
      const matchCategory = filterCategory === 'All' || loc.category === filterCategory;
      const matchSearch =
        !q ||
        loc.name?.toLowerCase().includes(q) ||
        loc.subtitle?.toLowerCase().includes(q) ||
        loc.category?.toLowerCase().includes(q) ||
        loc.description?.toLowerCase().includes(q) ||
        (loc.facilities || []).some((facility) => facility.toLowerCase().includes(q));
      return matchCategory && matchSearch;
    });
  }, [locations, filterCategory, searchQuery]);

  const selectedLocation = useMemo(() => {
    return (
      filteredLocations.find((loc) => loc.id === selectedId) ||
      locations.find((loc) => loc.id === selectedId) ||
      filteredLocations[0] ||
      null
    );
  }, [filteredLocations, locations, selectedId]);

  const validRoutes = useMemo(() => getValidRoutes(selectedLocation), [selectedLocation]);

  useEffect(() => {
    if (!validRoutes.length) {
      setSelectedRouteId('');
      setDirectionsActive(false);
      return;
    }
    setSelectedRouteId((prev) =>
      validRoutes.some((route) => route.id === prev) ? prev : validRoutes[0].id
    );
  }, [validRoutes]);

  const activeRoute = useMemo(() => {
    if (!directionsActive || !validRoutes.length) return null;
    return validRoutes.find((route) => route.id === selectedRouteId) || validRoutes[0];
  }, [directionsActive, validRoutes, selectedRouteId]);

  const routeDestinationLocation = useMemo(() => {
    if (!activeRoute?.toLocationId) return null;
    return locations.find((loc) => loc.id === activeRoute.toLocationId) || null;
  }, [activeRoute, locations]);

  // Initialize Leaflet map once container mounts
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return undefined;

    const map = L.map(container, {
      center: [26.7755, 75.877],
      zoom: 17,
      minZoom: 3,
      maxZoom: 19,
      zoomControl: false,
      scrollWheelZoom: false,
      dragging: true,
      touchZoom: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(container);

    return () => {
      observer.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // Sync markers onto Leaflet map
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();
    const validMarkers = filteredLocations.filter(hasValidCoordinates);

    validMarkers.forEach((loc) => {
      const isSelected = selectedLocation?.id === loc.id;
      const accent = loc.color || '#70a5ff';
      const hasRooms = loc.totalRooms !== null && loc.totalRooms !== undefined && Number(loc.totalRooms) > 0;
      const roomLine = hasRooms
        ? `${loc.openRooms !== null && loc.openRooms !== undefined ? `${loc.openRooms}/` : ''}${loc.totalRooms} rooms`
        : loc.category;

      const icon = L.divIcon({
        className: 'campus-leaflet-pin-wrap',
        html: `<div class="campus-leaflet-pin ${isSelected ? 'is-selected' : ''}" style="--pin-accent: ${escapeHtml(accent)}">
          <span class="campus-leaflet-pin-bar"></span>
          <span class="campus-leaflet-pin-copy">
            <strong>${escapeHtml(loc.name)}</strong>
            <small>${escapeHtml(roomLine)}</small>
          </span>
          ${isSelected ? '<span class="campus-leaflet-pin-pulse"></span>' : ''}
        </div>`,
        iconSize: [164, 42],
        iconAnchor: [24, 21]
      });

      const marker = L.marker([Number(loc.lat), Number(loc.lng)], {
        icon,
        keyboard: true,
        title: loc.name
      });

      marker.on('click', () => {
        setSelectedId(loc.id);
      });

      marker.addTo(markersLayer);
    });

    if (!activeRoute) {
      if (selectedLocation && hasValidCoordinates(selectedLocation)) {
        map.panTo([Number(selectedLocation.lat), Number(selectedLocation.lng)], {
          animate: !prefersReducedMotion
        });
      } else if (validMarkers.length > 0) {
        const bounds = L.latLngBounds(validMarkers.map((loc) => [Number(loc.lat), Number(loc.lng)]));
        map.fitBounds(bounds.pad(0.25));
      }
    }
  }, [filteredLocations, selectedLocation, activeRoute, prefersReducedMotion]);

  // Sync active route polyline onto Leaflet map
  useEffect(() => {
    const map = mapInstanceRef.current;
    const routeLayer = routeLayerRef.current;
    if (!map || !routeLayer) return;

    routeLayer.clearLayers();
    if (!activeRoute) return;

    const latLngs = activeRoute.coordinates.map(([lat, lng]) => [Number(lat), Number(lng)]);
    const polyline = L.polyline(latLngs, {
      color: '#5425a8',
      weight: 5,
      opacity: 0.92,
      dashArray: '10 8',
      className: prefersReducedMotion ? 'campus-route-line' : 'campus-route-line is-animated'
    });
    polyline.addTo(routeLayer);

    L.circleMarker(latLngs[0], {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: '#70a5ff',
      fillOpacity: 1
    }).addTo(routeLayer);

    L.circleMarker(latLngs[latLngs.length - 1], {
      radius: 8,
      color: '#ffffff',
      weight: 2,
      fillColor: '#7bd49b',
      fillOpacity: 1
    }).addTo(routeLayer);

    const routeBounds = L.latLngBounds(latLngs);
    map.fitBounds(routeBounds.pad(0.32), { animate: !prefersReducedMotion });
  }, [activeRoute, prefersReducedMotion]);

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();

  const handleFitCampus = () => {
    const map = mapInstanceRef.current;
    const validMarkers = filteredLocations.filter(hasValidCoordinates);
    if (!map || !validMarkers.length) return;
    const bounds = L.latLngBounds(validMarkers.map((loc) => [Number(loc.lat), Number(loc.lng)]));
    map.fitBounds(bounds.pad(0.25), { animate: !prefersReducedMotion });
  };

  const handleStartDirections = () => {
    if (!validRoutes.length) return;
    if (!selectedRouteId && validRoutes[0]) {
      setSelectedRouteId(validRoutes[0].id);
    }
    setDirectionsActive(true);
  };

  const handleClearRoute = () => {
    setDirectionsActive(false);
    if (selectedLocation && hasValidCoordinates(selectedLocation)) {
      mapInstanceRef.current?.panTo(
        [Number(selectedLocation.lat), Number(selectedLocation.lng)],
        { animate: !prefersReducedMotion }
      );
    }
  };

  const selectedHasCoords = hasValidCoordinates(selectedLocation);
  const selectedHasRooms =
    selectedLocation &&
    selectedLocation.totalRooms !== null &&
    selectedLocation.totalRooms !== undefined &&
    Number(selectedLocation.totalRooms) > 0;
  const selectedIsClosed = /closed/i.test(selectedLocation?.status || '');

  const isAdminUser = user && user.role === 'admin';

  const validateLocationForm = () => {
    const errors = {};
    const { name, category, lat, lng, floors, totalRooms, openRooms } = locationForm;

    if (!name || !name.trim()) errors.name = 'Location name is required.';
    else if (name.trim().length > 120) errors.name = 'Name must be 120 characters or less.';

    if (!ADMIN_CATEGORIES.includes(category)) errors.category = 'Select a valid category.';

    const hasLat = lat !== undefined && lat !== null && lat !== '';
    const hasLng = lng !== undefined && lng !== null && lng !== '';
    if (hasLat !== hasLng) {
      errors.coords = 'Provide both latitude and longitude, or leave both empty.';
    } else if (hasLat && hasLng) {
      const latNum = Number(lat);
      const lngNum = Number(lng);
      if (!Number.isFinite(latNum) || latNum < -90 || latNum > 90) errors.lat = 'Valid latitude (-90 to 90) required.';
      if (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) errors.lng = 'Valid longitude (-180 to 180) required.';
    }

    if (floors !== '') {
      const f = Number(floors);
      if (!Number.isInteger(f) || f < 1 || f > 50) errors.floors = 'Floors must be 1-50.';
    }
    if (totalRooms !== '') {
      const t = Number(totalRooms);
      if (!Number.isInteger(t) || t < 0) errors.totalRooms = 'Total rooms must be non-negative.';
    }
    if (openRooms !== '') {
      const o = Number(openRooms);
      if (!Number.isInteger(o) || o < 0) errors.openRooms = 'Open rooms must be non-negative.';
    }
    if (totalRooms !== '' && openRooms !== '') {
      if (Number(openRooms) > Number(totalRooms)) errors.openRooms = 'Open rooms cannot exceed total rooms.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    if (!authApi) {
      setSaveMessage('Authentication required. Please sign in as administrator.');
      return;
    }
    if (!validateLocationForm()) return;

    const { name, subtitle, category, description, lat, lng, floors, totalRooms, openRooms, accessHours, status, facilities, color } = locationForm;
    const facilitiesList = facilities ? facilities.split(',').map(f => f.trim()).filter(Boolean) : [];

    const payload = {
      name: name.trim(),
      subtitle: subtitle.trim(),
      category,
      description: description.trim(),
      lat: lat !== '' ? Number(lat) : null,
      lng: lng !== '' ? Number(lng) : null,
      floors: floors !== '' ? Number(floors) : null,
      totalRooms: totalRooms !== '' ? Number(totalRooms) : null,
      openRooms: openRooms !== '' ? Number(openRooms) : null,
      accessHours: accessHours.trim(),
      status: status.trim() || 'Open',
      facilities: facilitiesList,
      color
    };

    try {
      if (adminMode === 'add') {
        const response = await authApi.post('/campus-locations', payload);
        setLocations(prev => [...prev, response.data.location]);
        setSaveMessage('Campus location added successfully.');
        setAdminMode('list');
        setSelectedId(response.data.location.id);
      } else if (adminMode === 'edit' && editingLocation) {
        const response = await authApi.patch(`/campus-locations/${editingLocation.id}`, payload);
        setLocations(prev => prev.map(loc => loc.id === editingLocation.id ? response.data.location : loc));
        setSaveMessage('Campus location updated successfully.');
        setAdminMode('list');
        setEditingLocation(null);
      }
    } catch (err) {
      setSaveMessage(err.response?.data?.message || 'Failed to save campus location.');
    }
  };

  const handleAddLocation = () => {
    setLocationForm({
      name: '', subtitle: '', category: 'Academic', description: '',
      lat: '', lng: '', floors: '', totalRooms: '', openRooms: '',
      accessHours: '', status: 'Open', facilities: '', color: '#70a5ff'
    });
    setFormErrors({});
    setSaveMessage('');
    setEditingLocation(null);
    setAdminMode('add');
  };

  const handleEditLocation = (loc) => {
    setEditingLocation(loc);
    setLocationForm({
      name: loc.name || '',
      subtitle: loc.subtitle || '',
      category: loc.category || 'Academic',
      description: loc.description || '',
      lat: loc.lat !== null ? String(loc.lat) : '',
      lng: loc.lng !== null ? String(loc.lng) : '',
      floors: loc.floors !== null ? String(loc.floors) : '',
      totalRooms: loc.totalRooms !== null ? String(loc.totalRooms) : '',
      openRooms: loc.openRooms !== null ? String(loc.openRooms) : '',
      accessHours: loc.accessHours || '',
      status: loc.status || 'Open',
      facilities: Array.isArray(loc.facilities) ? loc.facilities.join(', ') : '',
      color: loc.color || '#70a5ff'
    });
    setFormErrors({});
    setSaveMessage('');
    setAdminMode('edit');
  };

  const handleDeleteLocation = async (id) => {
    if (!authApi) {
      setSaveMessage('Authentication required. Please sign in as administrator.');
      return;
    }
    if (!window.confirm('Are you sure you want to remove this campus location?')) return;
    try {
      await authApi.delete(`/campus-locations/${id}`);
      setLocations(prev => prev.filter(loc => loc.id !== id));
      setSaveMessage('Campus location removed.');
      if (selectedId === id) setSelectedId(locations[0]?.id || '');
    } catch (err) {
      setSaveMessage(err.response?.data?.message || 'Failed to delete location.');
    }
  };

  const handleCancelAdmin = () => {
    setAdminMode('list');
    setEditingLocation(null);
    setFormErrors({});
    setSaveMessage('');
  };

  return (
    <motion.div
      className={`campus-map-interactive glass-panel ${className}`}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Map toolbar */}
      <div className="map-toolbar">
        <div className="map-title-row">
          <div className="map-title-wrap">
            <Compass size={22} className="map-icon" />
            <div>
              <h3>Interactive Campus Blueprint</h3>
              <p>Search buildings, inspect configured room capacity, and follow verified campus routes.</p>
            </div>
          </div>

          <div className="map-toolbar-actions">
            {isAdminUser && (
              <>
                <button
                  type="button"
                  className="secondary-btn small admin-btn"
                  onClick={handleAddLocation}
                  title="Add campus location"
                >
                  <Plus size={14} /> Add Location
                </button>
                <button
                  type="button"
                  className="secondary-btn small"
                  onClick={() => setShowAdminPanel(true)}
                  title="Manage campus locations"
                >
                  <Settings size={14} />
                </button>
              </>
            )}
            <div className="map-theme-toggle" role="group" aria-label="Map visual style">
              <button
                type="button"
                className={`filter-pill ${mapTheme === 'blueprint' ? 'active' : ''}`}
                onClick={() => setMapTheme('blueprint')}
              >
                Blueprint View
              </button>
              <button
                type="button"
                className={`filter-pill ${mapTheme === 'street' ? 'active' : ''}`}
                onClick={() => setMapTheme('street')}
              >
                Street Map
              </button>
            </div>
            {directionsActive && (
              <button
                type="button"
                className="secondary-btn small"
                onClick={handleClearRoute}
              >
                <RotateCcw size={14} /> Clear Route
              </button>
            )}
          </div>
        </div>

        {/* Search + Category filters */}
        <div className="map-search-filter-row">
          <div className="search-input-wrap map-search-input">
            <Search size={15} />
            <input
              type="search"
              placeholder="Search buildings, labs, library, or facilities…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search campus buildings by name or facility"
            />
          </div>

          <div className="map-filters" role="tablist" aria-label="Campus building categories">
            {categories.map((cat) => {
              const isActive = filterCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`filter-pill map-filter-btn ${isActive ? 'active' : ''}`}
                  onClick={() => setFilterCategory(cat)}
                >
                  {isActive && !prefersReducedMotion && (
                    <motion.span
                      layoutId="map-category-pill"
                      className="map-filter-active-bg"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="map-filter-label">{cat}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Clickable quick location cards */}
        {filteredLocations.length > 0 && (
          <div className="map-quick-list" aria-label="Matching campus buildings">
            {filteredLocations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                className={`map-quick-chip ${selectedLocation?.id === loc.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedId(loc.id);
                  setDirectionsActive(false);
                }}
              >
                <MapPin size={12} />
                <span>{loc.name}</span>
                {!hasValidCoordinates(loc) && (
                  <small className="map-chip-warn" title="Coordinates not configured">No GPS</small>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="error-banner map-error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="secondary-btn tiny" onClick={loadLocations}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      )}

      <div className="map-body-grid">
        {/* Left: Interactive Leaflet OpenStreetMap Canvas */}
        <div className={`map-canvas-container leaflet-map-shell ${mapTheme === 'blueprint' ? 'is-blueprint' : ''}`}>
          <div
            ref={mapContainerRef}
            className="leaflet-map-canvas"
            role="region"
            aria-label="Interactive OpenStreetMap campus map"
          />

          {/* Floating Zoom & Fit Controls */}
          <div className="map-zoom-controls" role="group" aria-label="Map zoom and framing controls">
            <button type="button" onClick={handleZoomIn} aria-label="Zoom in" title="Zoom in">
              <Plus size={16} />
            </button>
            <button type="button" onClick={handleZoomOut} aria-label="Zoom out" title="Zoom out">
              <Minus size={16} />
            </button>
            <button
              type="button"
              onClick={handleFitCampus}
              disabled={!filteredLocations.some(hasValidCoordinates)}
              aria-label="Reset map view to fit campus"
              title="Fit campus"
            >
              <Compass size={16} />
            </button>
          </div>

          {/* Active route indicator pill */}
          {activeRoute && (
            <div className="map-active-route-banner" role="status">
              <Route size={14} />
              <span>
                <strong>From:</strong> {selectedLocation?.name}
                {' → '}
                <strong>To:</strong> {routeDestinationLocation?.name || activeRoute.label}
              </span>
              <button type="button" onClick={handleClearRoute} aria-label="Clear active route">
                Clear
              </button>
            </div>
          )}

          {loading && (
            <div className="map-loading-overlay">
              <div className="loading-spinner" />
              <span>Loading campus map…</span>
            </div>
          )}

          {!loading && !filteredLocations.length && (
            <div className="map-empty-overlay">
              <MapPin size={28} color="var(--primary-light)" />
              <h4>No campus location found</h4>
              <p>Try a different building name or reset your active category filter.</p>
              <button
                type="button"
                className="secondary-btn small"
                onClick={() => {
                  setSearchQuery('');
                  setFilterCategory('All');
                }}
              >
                Reset Search & Filters
              </button>
            </div>
          )}
        </div>

        {/* Right: Selected Building Information Panel */}
        <AnimatePresence mode="wait">
          {selectedLocation ? (
            <motion.aside
              key={selectedLocation.id}
              className="map-detail-card"
              initial={prefersReducedMotion ? false : { opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: -10 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="map-detail-header">
                <span className="pill" style={{ color: selectedLocation.color || 'var(--primary-strong)' }}>
                  {selectedLocation.category}
                </span>
                <span className={`live-label ${selectedIsClosed ? 'is-closed' : ''}`}>
                  <span className="live-dot" /> {selectedLocation.status || 'Status not configured'}
                </span>
                {isAdminUser && (
                  <div className="admin-actions">
                    <button
                      type="button"
                      className="icon-button small"
                      onClick={() => handleEditLocation(selectedLocation)}
                      title="Edit building"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-button small danger"
                      onClick={() => handleDeleteLocation(selectedLocation.id)}
                      title="Delete building"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>

              <div>
                <h3>{selectedLocation.name}</h3>
                {selectedLocation.subtitle && (
                  <p className="map-detail-subtitle">{selectedLocation.subtitle}</p>
                )}
              </div>

              {selectedLocation.description && (
                <p className="map-detail-desc">{selectedLocation.description}</p>
              )}

              {selectedHasCoords ? (
                <div className="map-coords-chip">
                  <MapPin size={13} />
                  <span>
                    {Number(selectedLocation.lat).toFixed(5)}, {Number(selectedLocation.lng).toFixed(5)}
                  </span>
                </div>
              ) : (
                <div className="map-config-alert" role="status">
                  <AlertTriangle size={14} />
                  <span>Coordinates need administrator configuration before this marker can appear on the map.</span>
                </div>
              )}

              <div className="map-stats-strip">
                <div className="map-stat-box">
                  <DoorOpen size={16} />
                  <div>
                    <strong>
                      {selectedHasRooms
                        ? (selectedLocation.openRooms !== null && selectedLocation.openRooms !== undefined
                            ? `${selectedLocation.openRooms}/${selectedLocation.totalRooms}`
                            : `${selectedLocation.totalRooms}`)
                        : 'Not set'}
                    </strong>
                    <span>{selectedHasRooms ? 'Configured Rooms' : 'Room Data'}</span>
                  </div>
                </div>
                <div className="map-stat-box">
                  <Layers size={16} />
                  <div>
                    <strong>{selectedLocation.floors ?? '—'}</strong>
                    <span>Total Floors</span>
                  </div>
                </div>
                <div className="map-stat-box">
                  <Clock size={16} />
                  <div>
                    <strong>{selectedLocation.accessHours || 'Not set'}</strong>
                    <span>Access Hours</span>
                  </div>
                </div>
              </div>

              <div className="map-departments">
                <h4>Facilities & Departments</h4>
                {selectedLocation.facilities?.length > 0 ? (
                  <ul>
                    {selectedLocation.facilities.map((facility) => (
                      <li key={facility}>
                        <CheckCircle2 size={13} color="var(--primary-strong)" />
                        <span>{facility}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="map-no-route-note">No facilities listed yet for this building.</p>
                )}
              </div>

              {/* Walking Directions & Verified Routes */}
              <div className="map-routes-section">
                <h4><Route size={13} /> Walking Directions</h4>

                {validRoutes.length > 0 ? (
                  <>
                    <div className="map-route-list">
                      {validRoutes.map((route) => {
                        const isSelectedRoute = (selectedRouteId || validRoutes[0]?.id) === route.id;
                        const dest = locations.find((loc) => loc.id === route.toLocationId);
                        return (
                          <button
                            key={route.id}
                            type="button"
                            className={`map-route-option ${isSelectedRoute && directionsActive ? 'active' : ''}`}
                            onClick={() => {
                              setSelectedRouteId(route.id);
                              setDirectionsActive(true);
                            }}
                          >
                            <strong>{route.label}</strong>
                            <span>
                              From {selectedLocation.name} → {dest?.name || 'Destination'}
                              {route.distanceMeters ? ` · ${route.distanceMeters} m` : ''}
                              {route.durationMinutes ? ` · ${route.durationMinutes} min walk` : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="map-action-row">
                      {!directionsActive ? (
                        <button
                          type="button"
                          className="primary-btn small wide"
                          onClick={handleStartDirections}
                        >
                          <Navigation size={14} /> Start Walking Directions
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="secondary-btn small wide"
                          onClick={handleClearRoute}
                        >
                          <RotateCcw size={14} /> Clear Active Route
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="map-config-alert" role="status">
                    <AlertTriangle size={14} />
                    <span>
                      {selectedHasCoords
                        ? 'No verified walking route waypoints configured for this location yet.'
                        : 'Configure valid coordinates and route waypoints in Admin before enabling directions.'}
                    </span>
                  </div>
                )}
              </div>
            </motion.aside>
          ) : (
            <aside className="map-detail-card">
              <h3>No Building Selected</h3>
              <p className="map-detail-subtitle">
                Select a building marker on the map or adjust your search/category filter to view details.
              </p>
            </aside>
          )}
        </AnimatePresence>
      </div>

      {/* Admin Management Panel (Drawer) */}
      {showAdminPanel && isAdminUser && (
        <>
          <motion.div
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={backdropVariants}
            className="admin-backdrop"
            onClick={() => setShowAdminPanel(false)}
          />
          <motion.div
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={drawerVariants}
            className="admin-drawer glass-panel"
          >
            <div className="admin-drawer-header">
              <h3>{adminMode === 'add' ? 'Add Campus Location' : adminMode === 'edit' ? 'Edit Campus Location' : 'Manage Campus Locations'}</h3>
              <button type="button" className="admin-close" onClick={() => setShowAdminPanel(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="admin-drawer-content">
              {adminMode === 'list' && (
                <>
                  <div className="admin-list-toolbar">
                    <span className="admin-list-count">{locations.length} configured location(s)</span>
                    <button
                      type="button"
                      className="primary-btn small"
                      onClick={handleAddLocation}
                    >
                      <Plus size={14} /> Add New Location
                    </button>
                  </div>

                  <div className="admin-locations-list">
                    {locations.length === 0 ? (
                      <div className="admin-empty">
                        <MapPin size={32} />
                        <p>No campus locations configured yet.</p>
                        <button type="button" className="secondary-btn small" onClick={handleAddLocation}>
                          Add Your First Location
                        </button>
                      </div>
                    ) : (
                      locations.map((loc) => (
                        <article key={loc.id} className="admin-location-card">
                          <div className="admin-location-info">
                            <MapPin size={16} style={{ color: loc.color || '#70a5ff' }} />
                            <div>
                              <strong>{loc.name}</strong>
                              <span>{loc.category} • {loc.status || 'Configured'}</span>
                              {loc.lat !== null && loc.lng !== null ? (
                                <span className="admin-coords">{loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}</span>
                              ) : (
                                <span className="admin-coords warn">No coordinates</span>
                              )}
                            </div>
                          </div>
                          <div className="admin-location-actions">
                            <button
                              type="button"
                              className="secondary-btn small"
                              onClick={() => handleEditLocation(loc)}
                              title="Edit"
                            >
                              <Edit size={14} />
                            </button>
                            <button
                              type="button"
                              className="secondary-btn small danger"
                              onClick={() => handleDeleteLocation(loc.id)}
                              title="Delete"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </>
              )}

              {(adminMode === 'add' || adminMode === 'edit') && (
                <form className="admin-location-form" onSubmit={handleSaveLocation}>
                  <div className="form-row">
                    <label>Building Name</label>
                    <input
                      type="text"
                      value={locationForm.name}
                      onChange={e => setLocationForm({ ...locationForm, name: e.target.value })}
                      placeholder="e.g. Academic Block A"
                      className={formErrors.name ? 'error' : ''}
                    />
                    {formErrors.name && <span className="form-error">{formErrors.name}</span>}
                  </div>

                  <div className="form-row">
                    <label>Subtitle</label>
                    <input
                      type="text"
                      value={locationForm.subtitle}
                      onChange={e => setLocationForm({ ...locationForm, subtitle: e.target.value })}
                      placeholder="e.g. Computer Science & Engineering Wing"
                    />
                  </div>

                  <div className="form-row">
                    <label>Category</label>
                    <select
                      value={locationForm.category}
                      onChange={e => setLocationForm({ ...locationForm, category: e.target.value })}
                    >
                      {ADMIN_CATEGORIES.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-row">
                    <label>Description</label>
                    <textarea
                      value={locationForm.description}
                      onChange={e => setLocationForm({ ...locationForm, description: e.target.value })}
                      rows={3}
                      placeholder="Brief description of the building and its purpose"
                    />
                  </div>

                  <div className="form-row two-col">
                    <div className="form-field">
                      <label>Latitude</label>
                      <input
                        type="number"
                        step="any"
                        value={locationForm.lat}
                        onChange={e => setLocationForm({ ...locationForm, lat: e.target.value })}
                        placeholder="e.g. 26.7758"
                        className={formErrors.lat ? 'error' : ''}
                      />
                      {formErrors.lat && <span className="form-error">{formErrors.lat}</span>}
                    </div>
                    <div className="form-field">
                      <label>Longitude</label>
                      <input
                        type="number"
                        step="any"
                        value={locationForm.lng}
                        onChange={e => setLocationForm({ ...locationForm, lng: e.target.value })}
                        placeholder="e.g. 75.8766"
                        className={formErrors.lng ? 'error' : ''}
                      />
                      {formErrors.lng && <span className="form-error">{formErrors.lng}</span>}
                    </div>
                  </div>

                  <div className="form-row three-col">
                    <div className="form-field">
                      <label>Floors</label>
                      <input
                        type="number"
                        value={locationForm.floors}
                        onChange={e => setLocationForm({ ...locationForm, floors: e.target.value })}
                        placeholder="e.g. 4"
                        className={formErrors.floors ? 'error' : ''}
                      />
                      {formErrors.floors && <span className="form-error">{formErrors.floors}</span>}
                    </div>
                    <div className="form-field">
                      <label>Total Rooms</label>
                      <input
                        type="number"
                        value={locationForm.totalRooms}
                        onChange={e => setLocationForm({ ...locationForm, totalRooms: e.target.value })}
                        placeholder="e.g. 16"
                        className={formErrors.totalRooms ? 'error' : ''}
                      />
                      {formErrors.totalRooms && <span className="form-error">{formErrors.totalRooms}</span>}
                    </div>
                    <div className="form-field">
                      <label>Open Rooms</label>
                      <input
                        type="number"
                        value={locationForm.openRooms}
                        onChange={e => setLocationForm({ ...locationForm, openRooms: e.target.value })}
                        placeholder="e.g. 12"
                        className={formErrors.openRooms ? 'error' : ''}
                      />
                      {formErrors.openRooms && <span className="form-error">{formErrors.openRooms}</span>}
                    </div>
                  </div>

                  <div className="form-row two-col">
                    <div className="form-field">
                      <label>Access Hours</label>
                      <input
                        type="text"
                        value={locationForm.accessHours}
                        onChange={e => setLocationForm({ ...locationForm, accessHours: e.target.value })}
                        placeholder="e.g. 08:00 - 20:00"
                      />
                    </div>
                    <div className="form-field">
                      <label>Status</label>
                      <select
                        value={locationForm.status}
                        onChange={e => setLocationForm({ ...locationForm, status: e.target.value })}
                      >
                        <option>Open</option>
                        <option>Closed</option>
                        <option>Maintenance</option>
                        <option>Pending Coordinate Survey</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-row">
                    <label>Facilities & Departments</label>
                    <input
                      type="text"
                      value={locationForm.facilities}
                      onChange={e => setLocationForm({ ...locationForm, facilities: e.target.value })}
                      placeholder="e.g. Computer Science, Data Analytics Lab, Software Engineering"
                      title="Comma-separated list"
                    />
                    <span className="form-hint">Comma-separated list of facilities and departments.</span>
                  </div>

                  <div className="form-row">
                    <label>Marker Color</label>
                    <input
                      type="color"
                      value={locationForm.color}
                      onChange={e => setLocationForm({ ...locationForm, color: e.target.value })}
                    />
                  </div>

                  {formErrors.coords && (
                    <div className="form-row">
                      <span className="form-error">{formErrors.coords}</span>
                    </div>
                  )}

                  {saveMessage && (
                    <div className={`form-message ${saveMessage.includes('Failed') ? 'error' : 'success'}`}>
                      {saveMessage}
                    </div>
                  )}

                  <div className="form-actions">
                    <button type="button" className="secondary-btn small" onClick={handleCancelAdmin}>
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="primary-btn small wide"
                      disabled={Object.keys(formErrors).length > 0}
                    >
                      {adminMode === 'add' ? 'Create Location' : 'Update Location'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </>
      )}

      {/* Non-admin admin hint */}
      {!isAdminUser && (
        <div className="admin-hint">
          <User size={14} />
          <span>Sign in as administrator to manage campus locations and routes.</span>
        </div>
      )}
    </motion.div>
  );
}
