import { lazy, Suspense } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import CampusBackgroundVideo from './components/CampusBackgroundVideo';
import PwaExperience from './components/PwaExperience';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const UserHomePage = lazy(() => import('./pages/UserHomePage'));
const AssignmentsPage = lazy(() => import('./pages/AssignmentsPage'));
const DemoPaymentsPage = lazy(() => import('./pages/DemoPaymentsPage'));
const NewsPage = lazy(() => import('./pages/NewsPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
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
const AcademicResultsPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.AcademicResultsPage })));
const AttendancePage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.AttendancePage })));
const AdminPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.AdminPage })));
const FacultyPortalPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.FacultyPortalPage })));
const GamesPage = lazy(() => import('./pages/GamesPage'));
const FoodAdminPage = lazy(() => import('./pages/FoodAdminPage'));
const SupportPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.SupportPage })));
const FoodHubPage = lazy(() => import('./pages/FoodHubPage'));
const CertificatesPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.CertificatesPage })));
const CampusMapPage = lazy(() => import('./pages/PortalModules').then((module) => ({ default: module.CampusMapPage })));
const ProductivityPage = lazy(() => import('./pages/ProductivityPage'));
const PromptAssistantPage = lazy(() => import('./pages/PromptAssistantPage'));
const AITrainerPage = lazy(() => import('./pages/AITrainerPage'));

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
  const location = useLocation();

  if (loading) return <div className="loading-shell">Loading CampusPulse...</div>;
  if (user) {
    const requestedPath = location.state?.from;
    const destination =
      typeof requestedPath === 'string' &&
      requestedPath.startsWith('/') &&
      !requestedPath.startsWith('//') &&
      requestedPath !== '/dashboard'
        ? requestedPath
        : user.role === 'admin' ? '/admin' : user.role === 'faculty' ? '/faculty' : '/home';
    return <Navigate to={destination} replace />;
  }
  return children;
}

function HomeRoute() {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading-shell">Loading CampusPulse...</div>;
  if (!user) return <LandingPage />;
  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  return <UserHomePage />;
}

export default function App() {
  const location = useLocation();

  return (
    <MotionConfig reducedMotion="user">
      <CampusBackgroundVideo />
      <PwaExperience />
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          id="main-content"
          className="page-transition-shell"
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          tabIndex={-1}
        >
          <Suspense fallback={<div className="loading-shell" role="status">Loading CampusPulse…</div>}>
            <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route
            path="/home"
            element={
              <ProtectedRoute>
                <HomeRoute />
              </ProtectedRoute>
            }
          />
          <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
          <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/dashboard" element={<Navigate to="/home" replace />} />
        <Route path="/notices" element={<ProtectedRoute><NoticesPage /></ProtectedRoute>} />
        <Route path="/news" element={<ProtectedRoute><NewsPage /></ProtectedRoute>} />
        <Route path="/payments" element={<ProtectedRoute><DemoPaymentsPage /></ProtectedRoute>} />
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
            <ProtectedRoute roles={['student']}>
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
          path="/academics"
          element={
            <ProtectedRoute roles={['student']}>
              <AcademicResultsPage />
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
          path="/assignments"
          element={
            <ProtectedRoute roles={['faculty']}>
              <AssignmentsPage />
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
        <Route
          path="/faculty"
          element={
            <ProtectedRoute roles={['faculty']}>
              <FacultyPortalPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/games"
          element={
            <ProtectedRoute>
              <GamesPage />
            </ProtectedRoute>
          }
        />
        <Route path="/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
        <Route path="/complaints" element={<ProtectedRoute><ComplaintsPage /></ProtectedRoute>} />
        <Route path="/lost-found" element={<ProtectedRoute><LostFoundPage /></ProtectedRoute>} />
        <Route
          path="/assistant"
          element={
            <ProtectedRoute>
              <ChatbotPage />
            </ProtectedRoute>
          }
        />
        <Route path="/prompt-assistant" element={<ProtectedRoute><PromptAssistantPage /></ProtectedRoute>} />
        <Route path="/ai-trainer" element={<ProtectedRoute roles={['student', 'faculty']}><AITrainerPage /></ProtectedRoute>} />
        <Route path="/campus-map" element={<ProtectedRoute><CampusMapPage /></ProtectedRoute>} />
        <Route path="/productivity" element={<ProtectedRoute roles={['student', 'faculty']}><ProductivityPage /></ProtectedRoute>} />
        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <SupportPage />
            </ProtectedRoute>
          }
        />
        <Route path="/food-hub/admin" element={<ProtectedRoute roles={['admin']}><FoodAdminPage /></ProtectedRoute>} />
        <Route path="/food-hub/*" element={<ProtectedRoute><FoodHubPage /></ProtectedRoute>} />
        <Route path="/dining" element={<Navigate to="/food-hub" replace />} />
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
      </AnimatePresence>
    </MotionConfig>
  );
}
