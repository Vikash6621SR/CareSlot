import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  CalendarPlus,
  LayoutDashboard,
  Stethoscope,
  User,
  UserCheck,
} from 'lucide-react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import PortalShell from '../components/PortalShell';
import PortalLoginPage from '../pages/PortalLoginPage';
import {
  PatientAppointments,
  PatientBook,
  PatientDoctors,
  PatientHome,
  PatientProfile,
} from '../pages/patient/PatientPortal';
import PatientPaymentPage from '../pages/patient/PatientPaymentPage';
import PatientNotifications from '../pages/patient/PatientNotifications';
import '../styles.css';

const PATIENT_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/book', label: 'Book Appointment', icon: CalendarPlus },
  { to: '/appointments', label: 'My Appointments', icon: CalendarCheck },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/doctors', label: 'Our Doctors', icon: Stethoscope },
  { to: '/profile', label: 'Profile & Settings', icon: User },
];

function PatientGuard({ children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PortalLoginPage portal="patient" />} />
          <Route
            path="/"
            element={
              <PatientGuard>
                <PortalShell
                  portal="patient"
                  portalLabel="Patient Portal"
                  portalIcon={UserCheck}
                  navItems={PATIENT_NAV}
                  loginRedirect="/login"
                />
              </PatientGuard>
            }
          >
            <Route index element={<PatientHome />} />
            <Route path="book" element={<PatientBook />} />
            <Route path="appointments" element={<PatientAppointments />} />
            <Route path="notifications" element={<PatientNotifications />} />
            <Route path="payment/:bookingId" element={<PatientPaymentPage />} />
            <Route path="doctors" element={<PatientDoctors />} />
            <Route path="profile" element={<PatientProfile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
);
