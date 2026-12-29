import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import SiteLayout from './components/SiteLayout';
import ProtectedRoute from './components/ProtectedRoute';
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
import Dashboard from './pages/Dashboard';
import Auth from './pages/Auth';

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
  '/dashboard': ['Operations Dashboard | Reliant India', 'Demo operating snapshot for the Reliant India tuition marketplace.'],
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
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/auth" element={<Auth />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SiteLayout>
  );
}
