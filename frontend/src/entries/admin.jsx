import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Bell,
  BriefcaseMedical,
  Building2,
  CalendarCheck,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from '../context/AuthContext';
import PortalShell from '../components/PortalShell';
import PortalLoginPage from '../pages/PortalLoginPage';
import {
  AdminAppointments,
  AdminDoctors,
  AdminHome,
  AdminPatients,
  AdminReminders,
  AdminServices,
  AdminSettings,
} from '../pages/admin/AdminPortal';
import AdminClinics, { getActiveClinic } from '../pages/admin/AdminClinics';
import AdminClinicGate from '../pages/admin/AdminClinicGate';
import AdminAuditLogs from '../pages/admin/AdminAuditLogs';
import '../styles.css';

const ADMIN_NAV = [
  { to: '/', label: 'Overview & Analytics', icon: LayoutDashboard, end: true },
  { to: '/clinics', label: 'Clinics', icon: Building2 },
  { to: '/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/services', label: 'Services Catalog', icon: BriefcaseMedical },
  { to: '/doctors', label: 'Doctors & Staff', icon: Stethoscope },
  { to: '/patients', label: 'Patients CRM', icon: Users },
  { to: '/reminders', label: 'Reminders Queue', icon: Bell },
  { to: '/audit-logs', label: 'Audit Log', icon: ShieldAlert },
  { to: '/settings', label: 'Clinic Settings', icon: Settings },
];

function AdminGuard({ children }) {
  const { user } = useAuth();
  const [activeClinic, setActiveClinicState] = useState(() => getActiveClinic());

  useEffect(() => {
    const sync = () => setActiveClinicState(getActiveClinic());
    window.addEventListener('careslot-clinic-changed', sync);
    return () => window.removeEventListener('careslot-clinic-changed', sync);
  }, []);

  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  // Step 2: After admin signs in, require creating or selecting a clinic before showing the dashboard
  if (!activeClinic) {
    return <AdminClinicGate onClinicReady={(clinic) => setActiveClinicState(clinic)} />;
  }

  return children;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<PortalLoginPage portal="admin" />} />
          <Route
            path="/"
            element={
              <AdminGuard>
                <PortalShell
                  portal="admin"
                  portalLabel="Admin Console"
                  portalIcon={ShieldCheck}
                  navItems={ADMIN_NAV}
                  loginRedirect="/login"
                />
              </AdminGuard>
            }
          >
            <Route index element={<AdminHome />} />
            <Route path="clinics" element={<AdminClinics />} />
            <Route path="appointments" element={<AdminAppointments />} />
            <Route path="services" element={<AdminServices />} />
            <Route path="doctors" element={<AdminDoctors />} />
            <Route path="patients" element={<AdminPatients />} />
            <Route path="reminders" element={<AdminReminders />} />
            <Route path="audit-logs" element={<AdminAuditLogs />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
);
