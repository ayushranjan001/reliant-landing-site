import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import SiteLayout from './components/SiteLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';
import { getHomePathForRole } from './lib/auth';
import Home from './pages/Home';
import About from './pages/About';
import Courses from './pages/Courses';
import Faculty from './pages/Faculty';
import Results from './pages/Results';
import Testimonials from './pages/Testimonials';
import Contact from './pages/Contact';
import FindTutor from './pages/FindTutor';
import FindStudents from './pages/FindStudents';
import Checkout from './pages/Checkout';
import Auth from './pages/Auth';
import ParentPortal from './pages/portals/ParentPortal';
import TeacherPortal from './pages/portals/TeacherPortal';
import AdminPortal from './pages/portals/AdminPortal';
import OperationsPortal from './pages/portals/OperationsPortal';

const meta = {
  '/': ['Reliant India Home Tuition | Managed Home Tuition in Patna', 'Personalised home tuition in Patna with tutor matching, flexible schedules and managed academic support from Reliant India.'],
  '/about': ['About Reliant India Home Tuition', 'Learn about Reliant India Home Tuition\'s mission, values and learning approach.'],
  '/courses': ['Home Tuition Courses | Reliant India', 'Explore personalised academic support for Classes 6–8, 9–10, 11–12 and competitive exams.'],
  '/faculty': ['Faculty & Tutors | Reliant India', 'Connect with Reliant India teaching faculty for home and online tuition availability.'],
  '/results': ['Results & Achievements | Reliant India', 'Verified student results and academic achievements published with permission.'],
  '/testimonials': ['Parent & Student Testimonials | Reliant India', 'Approved parent and student stories from Reliant India Home Tuition.'],
  '/contact': ['Book a Free Demo Class | Reliant India', 'Contact Reliant India Home Tuition to discuss a personalised learning plan in Patna.'],
  '/find-tutor': ['Find a Tutor | Reliant India', 'Browse verified tutors or request a personalised home tuition match in Patna.'],
  '/find-students': ['Teach with Reliant | Reliant India', 'Discover open student tuition requirements or apply to teach with Reliant India.'],
  '/checkout': ['Request Demo or Checkout | Reliant India', 'Request a free demo session or complete your Reliant India booking.'],
  '/dashboard': ['Portal | Reliant India', 'Open your role-specific Reliant India marketplace portal.'],
  '/portal/parent': ['Parent / Student Portal | Reliant India', 'Manage students, tuition requirements, demos, bookings, payments and support.'],
  '/portal/teacher': ['Teacher Portal | Reliant India', 'Manage your teaching profile, verification documents, assignments, classes and payouts.'],
  '/portal/admin': ['Admin Portal | Reliant India', 'Central marketplace control for verifications, matching, bookings, finance and audits.'],
  '/portal/operations': ['Operations Portal | Reliant India', 'Daily parent follow-ups, teacher coordination, class monitoring and support tickets.'],
  '/auth': ['Account | Reliant India', 'Sign in or create a Reliant India account for parents, students and teachers.'],
};

function MetaController() {
  const { pathname } = useLocation();
  useEffect(() => {
    const [title, description] = meta[pathname] || meta['/'];
    document.title = title;
    const tag = document.querySelector('meta[name="description"]');
    if (tag) tag.setAttribute('content', description);
  }, [pathname]);
  return null;
}

function DashboardRedirect() {
  const { role } = useAuth();
  return <Navigate to={getHomePathForRole(role)} replace />;
}

export default function App() {
  return (
    <SiteLayout>
      <MetaController />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/faculty" element={<Faculty />} />
        <Route path="/results" element={<Results />} />
        <Route path="/testimonials" element={<Testimonials />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/find-tutor" element={<FindTutor />} />
        <Route path="/find-students" element={<FindStudents />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/auth" element={<Auth />} />

        <Route path="/dashboard" element={<ProtectedRoute><DashboardRedirect /></ProtectedRoute>} />
        <Route
          path="/portal/parent"
          element={<ProtectedRoute allowedRoles={['parent', 'student', 'admin']}><ParentPortal /></ProtectedRoute>}
        />
        <Route
          path="/portal/teacher"
          element={<ProtectedRoute allowedRoles={['teacher', 'admin']}><TeacherPortal /></ProtectedRoute>}
        />
        <Route
          path="/portal/admin"
          element={<ProtectedRoute allowedRoles={['admin']}><AdminPortal /></ProtectedRoute>}
        />
        <Route
          path="/portal/operations"
          element={<ProtectedRoute allowedRoles={['operations', 'admin']}><OperationsPortal /></ProtectedRoute>}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SiteLayout>
  );
}
