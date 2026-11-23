import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Compass,
  MapPin,
  Navigation,
  Layers,
  Info,
  Clock,
  DoorOpen,
  CheckCircle2,
  BookOpen,
  Coffee,
  Cpu,
  GraduationCap
} from 'lucide-react';

const buildings = [
  {
    id: 'acad-a',
    name: 'Academic Block A',
    subtitle: 'Computer Science & Engineering',
    category: 'Academic',
    icon: GraduationCap,
    x: 180,
    y: 140,
    width: 140,
    height: 90,
    floors: 4,
    openRooms: 12,
    totalRooms: 16,
    departments: ['Computer Science', 'Data Analytics', 'Software Eng.'],
    status: 'Open · Classes in progress',
    color: '#7C8064'
  },
  {
    id: 'ai-lab',
    name: 'Advanced AI & Robotics Lab',
    subtitle: 'Innovation Wing · Level 2',
    category: 'Research',
    icon: Cpu,
    x: 360,
    y: 110,
    width: 130,
    height: 80,
    floors: 3,
    openRooms: 4,
    totalRooms: 6,
    departments: ['AI Research Group', 'Robotics & IoT'],
    status: 'Open · Active GPU Cluster',
    color: '#62684E'
  },
  {
    id: 'lib',
    name: 'Central University Library',
    subtitle: 'Knowledge & Digital Archives',
    category: 'Library',
    icon: BookOpen,
    x: 210,
    y: 280,
    width: 160,
    height: 100,
    floors: 5,
    openRooms: 8,
    totalRooms: 10,
    departments: ['Silent Study', 'Digital Archives', 'Discussion Pods'],
    status: 'Open till 10:00 PM',
    color: '#C58D70'
  },
  {
    id: 'aud',
    name: 'Main Campus Auditorium',
    subtitle: 'Events, Seminars & Convocation',
    category: 'Events',
    icon: Layers,
    x: 420,
    y: 260,
    width: 150,
    height: 95,
    floors: 2,
    openRooms: 2,
    totalRooms: 3,
    departments: ['College Cultural Council', 'Placement Seminars'],
    status: 'Scheduled rehearsal: 4 PM',
    color: '#A86F1A'
  },
  {
    id: 'cafe',
    name: 'Campus Dining & Commons',
    subtitle: 'Student Hub & Cafeteria',
    category: 'Amenities',
    icon: Coffee,
    x: 130,
    y: 430,
    width: 130,
    height: 80,
    floors: 2,
    openRooms: 3,
    totalRooms: 4,
    departments: ['Main Dining', 'Juice Bar', 'Outdoor Lawn'],
    status: 'Serving Lunch · 11:30 - 3:00',
    color: '#7C8064'
  },
  {
    id: 'sports',
    name: 'Sports & Wellness Arena',
    subtitle: 'Gymnasium & Indoor Courts',
    category: 'Athletics',
    icon: Compass,
    x: 330,
    y: 420,
    width: 180,
    height: 85,
    floors: 2,
    openRooms: 5,
    totalRooms: 6,
    departments: ['Badminton', 'Basketball Arena', 'Gymnasium'],
    status: 'Open · Student Access Active',
    color: '#4E7A58'
  }
];

export default function InteractiveMap({ className = '' }) {
  const [selectedBuilding, setSelectedBuilding] = useState(buildings[0]);
  const [hoveredBuilding, setHoveredBuilding] = useState(null);
  const [showRoute, setShowRoute] = useState(true);
  const [filterCategory, setFilterCategory] = useState('All');

  const categories = ['All', 'Academic', 'Research', 'Library', 'Amenities', 'Events'];

  const filteredBuildings = buildings.filter(
    (b) => filterCategory === 'All' || b.category === filterCategory
  );

  return (
    <div className={`campus-map-interactive glass-panel ${className}`}>
      {/* Map toolbar */}
      <div className="map-toolbar">
        <div className="map-title-row">
          <div className="map-title-wrap">
            <Compass size={20} className="map-icon" />
            <div>
              <h3>Interactive Campus Blueprint</h3>
              <p>Explore facilities, live room availability, and navigation routes.</p>
            </div>
          </div>
          <button
            type="button"
            className={`map-route-btn ${showRoute ? 'active' : ''}`}
            onClick={() => setShowRoute(!showRoute)}
            aria-pressed={showRoute}
          >
            <Navigation size={15} />
            {showRoute ? 'Hide Wayfinding' : 'Show Route'}
          </button>
        </div>

        {/* Category filters */}
        <div className="map-filters" role="tablist" aria-label="Campus zones">
          {categories.map((cat) => (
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

      <div className="map-body-grid">
        {/* SVG Map Canvas */}
        <div className="map-canvas-container">
          <svg
            viewBox="0 0 640 560"
            className="map-svg"
            role="region"
            aria-label="Campus map graphic"
          >
            {/* Campus Ground & Pathways */}
            <rect width="640" height="560" rx="20" fill="#EFE7DB" />
            <path
              d="M 50 200 L 590 200 M 50 380 L 590 380 M 270 50 L 270 510 M 440 50 L 440 510"
              stroke="#E3DACE"
              strokeWidth="14"
              strokeLinecap="round"
            />
            {/* Soft decorative green lawns */}
            <circle cx="90" cy="100" r="50" fill="#E8DDCC" opacity="0.6" />
            <circle cx="560" cy="460" r="60" fill="#E8DDCC" opacity="0.6" />
            <rect x="290" y="220" width="80" height="40" rx="8" fill="#E8DDCC" opacity="0.7" />

            {/* Walking Navigation Route */}
            {showRoute && (
              <motion.path
                d="M 250 230 L 250 330 L 435 330 L 435 370"
                fill="none"
                stroke="#C58D70"
                strokeWidth="4"
                strokeDasharray="6 6"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
              />
            )}

            {/* Buildings */}
            {filteredBuildings.map((b) => {
              const isSelected = selectedBuilding?.id === b.id;
              const isHovered = hoveredBuilding?.id === b.id;

              return (
                <g
                  key={b.id}
                  className="map-building-group"
                  onClick={() => setSelectedBuilding(b)}
                  onMouseEnter={() => setHoveredBuilding(b)}
                  onMouseLeave={() => setHoveredBuilding(null)}
                  style={{ cursor: 'pointer' }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${b.name}, ${b.subtitle}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBuilding(b);
                    }
                  }}
                >
                  {/* Shadow */}
                  <rect
                    x={b.x + 3}
                    y={b.y + 4}
                    width={b.width}
                    height={b.height}
                    rx="12"
                    fill="rgba(69, 57, 38, 0.08)"
                  />
                  {/* Building Block */}
                  <rect
                    x={b.x}
                    y={b.y}
                    width={b.width}
                    height={b.height}
                    rx="12"
                    fill={isSelected ? '#FFFFFF' : isHovered ? '#FCFAF7' : '#FFFFFF'}
                    stroke={isSelected ? b.color : isHovered ? '#C58D70' : '#E3DACE'}
                    strokeWidth={isSelected ? '2.5' : '1.5'}
                    className="map-building-rect"
                  />
                  {/* Building Accent Bar */}
                  <rect
                    x={b.x + 10}
                    y={b.y + 10}
                    width={24}
                    height={4}
                    rx="2"
                    fill={b.color}
                  />
                  {/* Building Label */}
                  <text
                    x={b.x + 10}
                    y={b.y + 32}
                    fontSize="11"
                    fontWeight="700"
                    fill="#302E2A"
                    fontFamily="inherit"
                  >
                    {b.name.length > 18 ? `${b.name.slice(0, 16)}…` : b.name}
                  </text>
                  <text
                    x={b.x + 10}
                    y={b.y + 48}
                    fontSize="9.5"
                    fill="#77736C"
                    fontFamily="inherit"
                  >
                    {b.category} · {b.floors} fl
                  </text>
                  <text
                    x={b.x + 10}
                    y={b.y + 64}
                    fontSize="9"
                    fontWeight="600"
                    fill={b.openRooms > 0 ? '#4E7A58' : '#A86F1A'}
                    fontFamily="inherit"
                  >
                    ● {b.openRooms}/{b.totalRooms} rooms open
                  </text>

                  {/* Pulsing Pin on Selected */}
                  {isSelected && (
                    <circle
                      cx={b.x + b.width - 16}
                      cy={b.y + 16}
                      r="5"
                      fill={b.color}
                      className="map-pulse-dot"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Building Details Panel */}
        <AnimatePresence mode="wait">
          {selectedBuilding && (
            <motion.aside
              key={selectedBuilding.id}
              className="map-detail-card"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.25 }}
            >
              <div className="map-detail-header">
                <span className="pill" style={{ color: selectedBuilding.color }}>
                  {selectedBuilding.category}
                </span>
                <span className="live-label">
                  <span className="live-dot" /> {selectedBuilding.status}
                </span>
              </div>

              <h3>{selectedBuilding.name}</h3>
              <p className="map-detail-subtitle">{selectedBuilding.subtitle}</p>

              <div className="map-stats-strip">
                <div className="map-stat-box">
                  <DoorOpen size={16} />
                  <div>
                    <strong>{selectedBuilding.openRooms}</strong>
                    <span>Vacant Rooms</span>
                  </div>
                </div>
                <div className="map-stat-box">
                  <Layers size={16} />
                  <div>
                    <strong>{selectedBuilding.floors}</strong>
                    <span>Total Levels</span>
                  </div>
                </div>
                <div className="map-stat-box">
                  <Clock size={16} />
                  <div>
                    <strong>8:30–20:00</strong>
                    <span>Access Hours</span>
                  </div>
                </div>
              </div>

              <div className="map-departments">
                <h4>Facilities & Departments</h4>
                <ul>
                  {selectedBuilding.departments.map((dept) => (
                    <li key={dept}>
                      <CheckCircle2 size={13} color="var(--primary)" />
                      <span>{dept}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="map-action-row">
                <button
                  type="button"
                  className="primary-btn small wide"
                  onClick={() => setShowRoute(true)}
                >
                  <Navigation size={14} /> Start Walking Directions
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
