import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
import CampusHeroScene from '../components/CampusHeroScene';
import campusStudentsPhoto from '../assets/images/campus/campus-students.webp';

const stats = [
  { label: 'Campus roles', value: '3', change: 'Student, faculty, administrator' },
  { label: 'Game modes', value: '20', change: 'Learning and campus challenges' },
  { label: 'News topics', value: '2', change: 'World and India headlines' },
  { label: 'Attendance tools', value: '1', change: 'QR check-in and attendance summaries' }
];

const features = [
  {
    icon: CalendarRange,
    title: 'Adaptive Timetable',
    category: 'Academics',
    text: 'View course schedules, classroom locations, and campus wayfinding details.'
  },
  {
    icon: Bot,
    title: 'Campus AI Assistant',
    category: 'Intelligence',
    text: 'Ground-truth academic answers tailored to syllabus, attendance, and exam guidelines.'
  },
  {
    icon: ShieldCheck,
    title: 'QR Attendance Check-in',
    category: 'Security',
    text: 'Expiring QR sessions checked against enrolled courses.'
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
  const campusFeatureRef = useRef(null);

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

  useEffect(() => {
    if (!campusFeatureRef.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      gsap.fromTo(
        '.campus-life-photo',
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: campusFeatureRef.current,
            start: 'top 82%',
            toggleActions: 'play none none reverse'
          }
        }
      );
    }, campusFeatureRef);

    return () => context.revert();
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
                  <span>CampusPulse Workspace Preview</span>
                </div>
                <span className="pill tiny muted">Feature preview</span>
              </div>

              <div className="hero-learning-artwork">
                <CampusHeroScene />
                <span className="hero-artwork-credit">
                  Cap by <a href="https://poly.pizza/m/4v0sRFH6PN9" target="_blank" rel="noreferrer">Poly by Google · CC BY 3.0</a>
                </span>
              </div>

              {/* Central preview grid */}
              <div className="metric-grid">
                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Attendance insights</span>
                    <span className="pill tiny success">Present / absent</span>
                  </div>
                  <strong>Visual</strong>
                  <span className="metric-sub">View your records after sign-in</span>
                </div>

                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Campus tools</span>
                    <span className="pill tiny">Workspace</span>
                  </div>
                  <strong>Unified</strong>
                  <span className="metric-sub">Academics and campus services</span>
                </div>

                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Campus events</span>
                    <span className="pill tiny">Explore</span>
                  </div>
                  <strong>Discover</strong>
                  <span className="metric-sub">Dates, venues, and details</span>
                </div>

                <div className="metric-box">
                  <div className="metric-box-top">
                    <span>Campus AI</span>
                    <span className="pill tiny">Context-aware</span>
                  </div>
                  <strong>Grounded</strong>
                  <span className="metric-sub">Answers use available campus information</span>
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
                  <strong>Your timetable</strong>
                  <span>See class times and rooms after sign-in</span>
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
                  <strong>Campus AI</strong>
                  <span>Ask about your campus information</span>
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
            <h2>Explore campus facilities.</h2>
            <p>This interactive preview demonstrates how building details and wayfinding can be presented.</p>
          </div>
          <InteractiveMap />
        </section>

        <section className="campus-life-feature container" ref={campusFeatureRef}>
          <div className="campus-life-photo">
            <img
              src={campusStudentsPhoto}
              alt="University students walking together across campus"
              loading="lazy"
              decoding="async"
            />
            <div className="campus-photo-caption">Campus life, connected</div>
          </div>
          <div className="campus-life-copy">
            <span className="eyebrow alt">Beyond the classroom</span>
            <h2>One campus, closer to everything.</h2>
            <p>
              Keep academic tools, campus services, events, and people within reach on the devices you use every day.
            </p>
            <div className="campus-life-points" aria-label="CampusPulse works across devices">
              <span>Phone</span>
              <span>Tablet</span>
              <span>Desktop</span>
            </div>
          </div>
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
                Hello! What campus information can I help you find?
              </div>
              <div className="bubble user">How can I check my attendance?</div>
              <div className="bubble bot">
                Sign in to view your recorded attendance and present/absent totals.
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
            <div className="brand-mark" aria-hidden="true">CP</div>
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
              <Link to="/food-hub">Food Hub</Link>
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
