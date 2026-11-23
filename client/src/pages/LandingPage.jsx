import { useState, useEffect } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  CalendarRange,
  ChevronDown,
  Compass,
  FileCheck2,
  GraduationCap,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
  Zap
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { fadeUp, staggerChildren, easing } from '../animations';
import AnimatedNumber from '../components/AnimatedNumber';
import TiltCard from '../components/TiltCard';
import AiOrb from '../components/AiOrb';
import CircularProgress from '../components/CircularProgress';
import Navbar from '../components/Navbar';
import InteractiveMap from '../components/InteractiveMap';

const stats = [
  { label: 'Active Scholar', value: '1', change: 'Shagun Singhal · 25MCAN0042' },
  { label: 'MCA Semester', value: 'III', change: 'School of Computer Applications' },
  { label: 'Registered Courses', value: '8', change: 'Semester III · 2026-27' },
  { label: 'Attendance Record', value: '89.25%', change: '151 of 175 classes' }
];

const features = [
  {
    icon: CalendarRange,
    title: 'Adaptive Timetable',
    category: 'Academics',
    text: 'Real-time schedule synchronization, classroom wayfinding, and visual conflict alerts.'
  },
  {
    icon: Bot,
    title: 'Campus AI Assistant',
    category: 'Intelligence',
    text: 'Ground-truth academic answers tailored to syllabus, attendance, and exam guidelines.'
  },
  {
    icon: ShieldCheck,
    title: 'Cryptographic Check-in',
    category: 'Security',
    text: 'Expiring QR attendance tokens bound to verified student enrollment rosters.'
  },
  {
    icon: Users,
    title: 'Student Success Radar',
    category: 'Advising',
    text: 'Calm early-warning radar signals empowering proactive, empathetic advising support.'
  }
];

export default function LandingPage() {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const pointerCanHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (!pointerCanHover.matches) return undefined;

    const handleMouseMove = (e) => {
      setMousePos({
        x: (e.clientX / window.innerWidth - 0.5) * 30,
        y: (e.clientY / window.innerHeight - 0.5) * 30
      });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const headlineWords = ['Intelligent,', 'unified,', 'and', 'human-centered', 'campus', 'life.'];

  return (
    <div className="landing-shell">
      {/* Background ambient lighting blobs */}
      <div className="ambient-background" aria-hidden="true">
        <motion.div
          className="ambient-blob blob-1"
          animate={{
            x: [0, 40, -20, 0],
            y: [0, -30, 20, 0],
            scale: [1, 1.08, 0.95, 1]
          }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="ambient-blob blob-2"
          animate={{
            x: [0, -35, 25, 0],
            y: [0, 40, -25, 0],
            scale: [0.95, 1.06, 1, 0.95]
          }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div
          className="ambient-cursor-light"
          style={{
            transform: `translate(${mousePos.x}px, ${mousePos.y}px)`
          }}
        />
      </div>

      {/* Shared Navbar */}
      <Navbar />

      <main>
        {/* HERO SECTION */}
        <section className="hero container">
          {/* Floating abstract decorative shapes */}
          <motion.div
            className="hero-orbit hero-orbit-one"
            aria-hidden="true"
            animate={{
              y: [-10, 10, -10],
              rotate: [0, 12, 0]
            }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="hero-orbit hero-orbit-two"
            aria-hidden="true"
            animate={{
              y: [12, -12, 12],
              rotate: [0, -15, 0]
            }}
            transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          />

          <motion.div
            className="hero-copy"
            variants={staggerChildren}
            initial="hidden"
            animate="visible"
          >
            <motion.div className="eyebrow-container" variants={fadeUp}>
              <span className="eyebrow">
                <Sparkles size={13} className="eyebrow-sparkle" /> One Campus · Next-Gen Intelligence
              </span>
            </motion.div>

            {/* Staggered headline reveal */}
            <h1 className="hero-editorial-headline">
              {headlineWords.map((word, i) => (
                <motion.span
                  key={i}
                  className="headline-word"
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.55,
                    delay: 0.12 + i * 0.07,
                    ease: easing.standard
                  }}
                >
                  {word}{' '}
                </motion.span>
              ))}
            </h1>

            <motion.p variants={fadeUp} className="hero-subtext">
              CampusPulse AI seamlessly synchronizes students, faculty, and administration into a unified, blue-toned platform for attendance verification, live timetables, digital archives, and college-aware guidance.
            </motion.p>

            <motion.div className="cta-row" variants={fadeUp}>
              <motion.div whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                <Link className="primary-btn" to="/register">
                  Get Started Free <ArrowRight size={17} />
                </Link>
              </motion.div>
              <motion.div whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.97 }}>
                <Link className="secondary-btn" to="/login">
                  Enter Portal
                </Link>
              </motion.div>
            </motion.div>

            <motion.div className="mini-badges" variants={fadeUp}>
              <span>
                <Sparkles size={15} color="var(--primary)" /> Context-aware AI Copilot
              </span>
              <span>
                <Zap size={15} color="var(--terracotta)" /> Live QR Attendance Check-in
              </span>
              <span>
                <ShieldCheck size={15} color="var(--success)" /> Role-based Academic Security
              </span>
            </motion.div>
          </motion.div>

          {/* Refined Dashboard Preview with Floating UI Cards */}
          <motion.div
            className="hero-panel"
            initial={{ opacity: 0, scale: 0.93, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.2, ease: easing.standard }}
          >
            <div className="panel-card glass-panel hero-preview-card">
              <div className="panel-header">
                <div className="panel-header-badge">
                  <span className="live-dot" />
                  <span>CampusPulse Executive Hub</span>
                </div>
                <span className="pill tiny muted">Real-time Feed</span>
              </div>

              {/* Central preview grid */}
              <div className="metric-grid">
                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Attendance Rate</span>
                    <span className="pill tiny success">89.25%</span>
                  </div>
                  <strong>89.25%</strong>
                  <div className="metric-trend text-success">
                    <span className="trend-arrow">↑</span> +3.2% vs last term
                  </div>
                </div>

                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Active Modules</span>
                    <span className="pill tiny">Online</span>
                  </div>
                  <strong>14</strong>
                  <span className="metric-sub">All systems nominal</span>
                </div>

                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Upcoming Events</span>
                    <span className="pill tiny">7 days</span>
                  </div>
                  <strong>12</strong>
                  <span className="metric-sub">Hackathon & Seminars</span>
                </div>

                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Avg AI Response</span>
                    <span className="pill tiny">Gemini</span>
                  </div>
                  <strong>1.2s</strong>
                  <span className="metric-sub">Grounded campus FAQ</span>
                </div>
              </div>

              {/* Floating UI Card: Upcoming Class */}
              <motion.div
                className="floating-ui-card card-schedule glass-panel"
                animate={{
                  y: [-4, 4, -4]
                }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <div className="floating-ui-icon">
                  <GraduationCap size={18} />
                </div>
                <div>
                  <strong>Next: Advanced Front-End Frameworks</strong>
                  <span>Lab 204 · Begins in 15 mins</span>
                </div>
              </motion.div>

              {/* Floating UI Card: AI Status */}
              <motion.div
                className="floating-ui-card card-ai glass-panel"
                animate={{
                  y: [4, -4, 4]
                }}
                transition={{ duration: 6, delay: 0.5, repeat: Infinity, ease: 'easeInOut' }}
              >
                <AiOrb state="responding" size={34} />
                <div>
                  <strong>AI </strong>
                  <span>Attendance record validated for MCA310A</span>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* Scroll Indicator */}
        <motion.div
          className="scroll-indicator"
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          aria-hidden="true"
        >
          <span>Scroll to explore</span>
          <ChevronDown size={18} />
        </motion.div>

        {/* STATS SECTION WITH ANIMATED NUMBERS */}
        <motion.section
          className="stats container"
          variants={staggerChildren}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
        >
          {stats.map((stat) => (
            <motion.div variants={fadeUp} key={stat.label} className="stat-card glass-panel">
              <strong>
                <AnimatedNumber value={stat.value} />
              </strong>
              <span className="stat-label">{stat.label}</span>
              <span className="stat-change">{stat.change}</span>
            </motion.div>
          ))}
        </motion.section>

        {/* FEATURES GRID WITH 3D TILT */}
        <motion.section
          className="features container"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerChildren}
        >
          <motion.div className="section-heading" variants={fadeUp}>
            <span className="eyebrow alt">Architected for Higher Education</span>
            <h2>Complete institutional ecosystem.</h2>
            <p>
              Engineered with a calm blue palette, accessible contrast, and zero visual clutter.
            </p>
          </motion.div>

          <div className="feature-grid">
            {features.map(({ icon: Icon, title, category, text }) => (
              <TiltCard key={title} className="feature-card glass-panel" maxTilt={7}>
                <div className="icon-wrap">
                  <Icon size={22} />
                </div>
                <span className="pill tiny muted">{category}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </TiltCard>
            ))}
          </div>
        </motion.section>

        {/* INTERACTIVE CAMPUS MAP PREVIEW */}
        <section className="campus-map-section container">
          <div className="section-heading">
            <span className="eyebrow alt">Wayfinding & Facilities</span>
            <h2>Explore the campus in real-time.</h2>
            <p>Click any university building below to view live vacancies, departments, and walking paths.</p>
          </div>
          <InteractiveMap />
        </section>

        {/* AI & STUDENT SUCCESS SHOWCASE */}
        <motion.section
          className="showcase container"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.15 }}
          variants={staggerChildren}
        >
          <motion.div className="feature-panel glass-panel" variants={fadeUp}>
            <div className="feature-panel-top">
              <AiOrb state="idle" size={42} />
              <div>
                <span className="eyebrow alt">Interactive AI Assistant</span>
                <h3>Instant answers grounded in college policy.</h3>
              </div>
            </div>
            <div className="chat-preview">
              <div className="bubble bot">
                Hello Shagun! How can I assist you with your academic schedule today?
              </div>
              <div className="bubble user">What is my current attendance for Semester III?</div>
              <div className="bubble bot">
                Your attendance is <strong>89.25%</strong> (151 of 175 classes). You are above the 75% examination threshold.
              </div>
            </div>
            <Link to="/assistant" className="primary-btn small">
              Launch AI Assistant <ArrowRight size={15} />
            </Link>
          </motion.div>

          <motion.div className="feature-panel accent glass-panel" variants={fadeUp}>
            <span className="eyebrow alt">Universal Student Portal</span>
            <h3>Everything accessible under one unified sign-on.</h3>
            <ul className="showcase-bullet-list">
              <li>
                <div className="bullet-check">✓</div>
                <div>
                  <strong>Synchronized Timetable & Class Locations</strong>
                  <span>Automatic schedule updates when rooms or times change.</span>
                </div>
              </li>
              <li>
                <div className="bullet-check">✓</div>
                <div>
                  <strong>Digital Library & HD Lecture Archives</strong>
                  <span>High quality video recordings with attendance-based catch-up alerts.</span>
                </div>
              </li>
              <li>
                <div className="bullet-check">✓</div>
                <div>
                  <strong>Confidential Advising & Support</strong>
                  <span>Private consultation booking with dedicated student counseling staff.</span>
                </div>
              </li>
              <li>
                <div className="bullet-check">✓</div>
                <div>
                  <strong>Verified Academic Credentials</strong>
                  <span>Cryptographically signed certificates and verifiable credentials.</span>
                </div>
              </li>
            </ul>
          </motion.div>
        </motion.section>
      </main>

      {/* Footer */}
      <footer className="landing-footer container">
        <div className="footer-top">
          <div className="brand-wrap">
            <div className="brand-mark">CP</div>
            <div>
              <span className="brand-title">CampusPulse AI</span>
              <p className="footer-motto">Smart University Management & Academic Intelligence System</p>
            </div>
          </div>
          <div className="footer-links-grid">
            <div>
              <strong>Academic</strong>
              <Link to="/timetable">Timetable</Link>
              <Link to="/attendance">Attendance</Link>
              <Link to="/library">Library</Link>
            </div>
            <div>
              <strong>Campus Life</strong>
              <Link to="/events">Events</Link>
              <Link to="/dining">Dining Hub</Link>
              <Link to="/campus-map">Campus Map</Link>
            </div>
            <div>
              <strong>Support</strong>
              <Link to="/support">Advising</Link>
              <Link to="/complaints">Service Desk</Link>
              <Link to="/lost-found">Lost & Found</Link>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 CampusPulse AI · Capstone Demonstration Edition</span>
          <span className="footer-badge">Luna Blue · Accessible Contrast · 60fps Motion</span>
        </div>
      </footer>
    </div>
  );
}
