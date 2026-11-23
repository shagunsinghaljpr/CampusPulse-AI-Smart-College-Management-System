import { lazy, Suspense } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const EventsPage = lazy(() => import('./pages/EventsPage'));
const ComplaintsPage = lazy(() => import('./pages/ComplaintsPage'));
const LostFoundPage = lazy(() => import('./pages/LostFoundPage'));
const ChatbotPage = lazy(() => import('./pages/ChatbotPage'));
const NoticesPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.NoticesPage })));
const ResourcesPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.ResourcesPage })));
const NotificationsPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.NotificationsPage })));
const LibraryPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.LibraryPage })));
const AdmissionsPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.AdmissionsPage })));
const PlacementsPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.PlacementsPage })));
const ProfilePage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.ProfilePage })));
const TimetablePage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.TimetablePage })));
const AttendancePage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.AttendancePage })));
const AdminPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.AdminPage })));
const SupportPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.SupportPage })));
const DiningPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.DiningPage })));
const CertificatesPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.CertificatesPage })));
const CampusMapPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.CampusMapPage })));

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="loading-shell">Loading CampusPulse...</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname, message: 'Please sign in to continue.' }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

function PublicRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading-shell">Loading CampusPulse...</div>;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const location = useLocation();

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <motion.div
        id="main-content"
        className="page-transition-shell"
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        tabIndex={-1}
      >
        <Suspense fallback={<div className="loading-shell" role="status">Loading CampusPulse…</div>}>
          <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="/notices" element={<NoticesPage />} />
        <Route
          path="/resources"
          element={
            <ProtectedRoute>
              <ResourcesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/library"
          element={
            <ProtectedRoute>
              <LibraryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admissions"
          element={
            <ProtectedRoute>
              <AdmissionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/placements"
          element={
            <ProtectedRoute>
              <PlacementsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/timetable"
          element={
            <ProtectedRoute>
              <TimetablePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/attendance"
          element={
            <ProtectedRoute>
              <AttendancePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/complaints" element={<ComplaintsPage />} />
        <Route path="/lost-found" element={<LostFoundPage />} />
        <Route
          path="/assistant"
          element={
            <ProtectedRoute>
              <ChatbotPage />
            </ProtectedRoute>
          }
        />
        <Route path="/campus-map" element={<CampusMapPage />} />
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <SupportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dining"
          element={
            <ProtectedRoute>
              <DiningPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/certificates"
          element={
            <ProtectedRoute>
              <CertificatesPage />
            </ProtectedRoute>
          }
        />
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </motion.div>
    </MotionConfig>
  );
}
