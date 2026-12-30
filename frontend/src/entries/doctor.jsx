import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarClock,
  CalendarOff,
  KeyRound,
  LayoutDashboard,
  Stethoscope,
  Users,
  Wallet,
} from 'lucide-react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import PortalShell from '../components/PortalShell';
import PortalLoginPage from '../pages/PortalLoginPage';
import {
  DoctorAppointments,
  DoctorHome,
  DoctorLeave,
  DoctorPatients,
  DoctorSchedule,
  DoctorSecurity,
} from '../pages/doctor/DoctorPortal';
import DoctorEarnings from '../pages/doctor/DoctorEarnings';
import '../styles.css';

const DOCTOR_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/appointments', label: 'Scheduling Queue', icon: CalendarCheck },
  { to: '/earnings', label: 'Payments & Account', icon: Wallet },
  { to: '/schedule', label: 'Hours & Breaks', icon: CalendarClock },
  { to: '/leave', label: 'Time Off / Leave', icon: CalendarOff },
  { to: '/patients', label: 'My Patients', icon: Users },
  { to: '/security', label: 'Account & Password', icon: KeyRound },
];

function DoctorGuard({ children }) {
  const { user } = useAuth();
  if (!user || (user.role !== 'PROVIDER' && user.role !== 'ADMIN')) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PortalLoginPage portal="doctor" />} />
          <Route
            path="/"
            element={
              <DoctorGuard>
                <PortalShell
                  portal="doctor"
                  portalLabel="Doctor Portal"
                  portalIcon={Stethoscope}
                  navItems={DOCTOR_NAV}
                  loginRedirect="/login"
                />
              </DoctorGuard>
            }
          >
            <Route index element={<DoctorHome />} />
            <Route path="appointments" element={<DoctorAppointments />} />
            <Route path="earnings" element={<DoctorEarnings />} />
            <Route path="schedule" element={<DoctorSchedule />} />
            <Route path="leave" element={<DoctorLeave />} />
            <Route path="patients" element={<DoctorPatients />} />
            <Route path="security" element={<DoctorSecurity />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
);
