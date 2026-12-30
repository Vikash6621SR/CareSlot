import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  LogIn,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import api, { getApiError, getUserKey } from '../api/client';
import PasswordInput from '../components/PasswordInput';
import { useAuth } from '../context/AuthContext';
import { COMMON_TIMEZONES } from '../utils/date';

const PORTAL_META = {
  patient: {
    icon: UserCheck,
    badge: 'Patient Portal',
    headline: 'Your health visits, effortlessly managed.',
    sub: 'Book appointments online, pay securely to your doctor’s account, and receive automatic 24h & 1h email reminders.',
    bullets: [
      'Real-time available slots with zero double-booking',
      'UPI QR Scan & Pay directly to doctor’s account',
      'Easy online rescheduling & cancellation',
      'Timezone-aware display (IST, UTC & more)',
    ],
    btnClass: 'btn-primary',
    allowRegister: true,
    registerLabel: 'New Patient',
  },
  doctor: {
    icon: Stethoscope,
    badge: 'Doctor Portal',
    headline: 'Focus on patient care, not spreadsheets.',
    sub: 'Confirm paid patient requests with your assistant, track incoming payments, record clinical notes, and manage weekly shifts.',
    bullets: [
      'Scheduling queue for paid patient requests',
      'Incoming payments ledger & bank/UPI settings',
      'Private clinical consultation notes per visit',
      'Visual weekly working hours, breaks & leave',
    ],
    btnClass: 'btn-doctor',
    allowRegister: false,
  },
  admin: {
    icon: ShieldCheck,
    badge: 'Admin Console',
    headline: 'Complete command over your clinics.',
    sub: 'Sign in with your Admin credentials, then create or select a clinic to manage doctors, services, bookings, and reminders.',
    bullets: [
      'Create & manage multiple clinic branches',
      'Separate Clinic ID & password per branch',
      'Services catalog, doctors & patient CRM',
      'Analytics, CSV export & reminder queue',
    ],
    btnClass: 'btn-dark',
    allowRegister: false,
  },
};

export default function PortalLoginPage({ portal = 'patient' }) {
  const meta = PORTAL_META[portal];
  const Icon = meta.icon;
  const { settings, login, loginDoctor, register, logout } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'create-admin'
  const [canCreateAdmin, setCanCreateAdmin] = useState(false);

  const [doctorCode, setDoctorCode] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [timezone, setTimezone] = useState(settings.defaultTimezone || 'Asia/Kolkata');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (portal === 'admin') {
      api.get('/auth/setup-status')
        .then((res) => {
          if (!res.data.hasAdmin) {
            setCanCreateAdmin(true);
            setMode('create-admin');
          }
        })
        .catch(() => {});
    }
  }, [portal]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'create-admin') {
        const res = await api.post('/auth/setup-admin', {
          name,
          email,
          password,
          phone,
          timezone,
        });
        localStorage.setItem(getUserKey(), JSON.stringify(res.data.user));
        localStorage.removeItem('careslot_admin_active_clinic');
        window.location.hash = '#/';
        window.location.reload();
        return;
      }

      if (mode === 'register' && !consentAccepted) {
        setError('Please accept the Privacy Policy & health data consent to continue.');
        return;
      }

      let user;
      if (portal === 'doctor') {
        user = await loginDoctor(doctorCode.trim().toUpperCase(), password);
      } else {
        user = mode === 'login'
          ? await login(email, password)
          : await register({ name, email, password, phone, timezone, consentAccepted: true });
      }

      if (portal === 'doctor' && user.role !== 'PROVIDER' && user.role !== 'ADMIN') {
        logout();
        setError('This portal is reserved for clinic doctors & assistants. Please use the Patient Portal.');
        return;
      }
      if (portal === 'admin' && user.role !== 'ADMIN') {
        logout();
        setError('This console is restricted to Clinic Administrators.');
        return;
      }
      navigate('/');
    } catch (err) {
      setError(getApiError(err, 'Unable to sign in. Please verify your credentials.'));
    } finally {
      setLoading(false);
    }
  };

  const showAdminTabs = portal === 'admin' && canCreateAdmin;
  const isRegistering = mode === 'register' || mode === 'create-admin';

  return (
    <div className="auth-split">
      <div className={`auth-panel-left ${portal}`}>
        <div>
          <a href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'rgba(255,255,255,0.88)', fontSize: '0.88rem' }}>
            <ArrowLeft size={16} /> Back to CareSlot
          </a>
        </div>

        <div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 999, background: 'rgba(255,255,255,0.14)', fontSize: '0.8rem', fontWeight: 600 }}>
            <Icon size={15} /> {meta.badge}
          </span>
          <h1>{meta.headline}</h1>
          <p>{meta.sub}</p>
          <ul className="auth-bullets">
            {meta.bullets.map((b) => (
              <li key={b}><CheckCircle2 size={16} /> {b}</li>
            ))}
          </ul>
        </div>

        <div style={{ fontSize: '0.82rem', color: 'rgba(255,255,255,0.68)' }}>
          © {new Date().getFullYear()} CareSlot
        </div>
      </div>

      <div className="auth-panel-right">
        <div style={{ width: '100%', maxWidth: 450 }}>
          <div className="auth-card">
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <span className={`brand-icon ${portal}`} style={{ width: 36, height: 36 }}>
                  <Icon size={18} />
                </span>
                <h2 style={{ margin: 0, fontSize: '1.25rem' }}>
                  {mode === 'create-admin' ? 'Create Admin Login' : `${meta.badge} Sign In`}
                </h2>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                {mode === 'create-admin'
                  ? 'Create your admin credentials. You will add your clinic details on the next screen.'
                  : meta.allowRegister
                    ? 'Sign in or register a new patient account to book appointments.'
                    : portal === 'doctor'
                      ? 'Authorized doctors only. Enter your Clinic Doctor Staff ID.'
                      : 'Sign in with your administrator email and password.'}
              </p>
            </div>

            {meta.allowRegister && (
              <div className="tabs" style={{ marginBottom: 18 }}>
                <button type="button" className={`tab-btn ${mode === 'login' ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => { setMode('login'); setError(''); }}>
                  Sign In
                </button>
                <button type="button" className={`tab-btn ${mode === 'register' ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => { setMode('register'); setError(''); }}>
                  {meta.registerLabel}
                </button>
              </div>
            )}

            {showAdminTabs && (
              <div className="tabs" style={{ marginBottom: 18 }}>
                <button type="button" className={`tab-btn ${mode === 'login' ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => { setMode('login'); setError(''); }}>
                  Sign In
                </button>
                <button type="button" className={`tab-btn ${mode === 'create-admin' ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => { setMode('create-admin'); setError(''); }}>
                  Create Admin Login
                </button>
              </div>
            )}

            {error && <div className="alert alert-error">{error}</div>}

            <form onSubmit={handleSubmit}>
              {isRegistering && (
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
                </div>
              )}

              {portal === 'doctor' ? (
                <div className="form-group">
                  <label className="form-label">Doctor Staff ID</label>
                  <input
                    type="text"
                    className="input mono"
                    required
                    value={doctorCode}
                    onChange={(e) => setDoctorCode(e.target.value.toUpperCase())}
                    placeholder="DOC-1001"
                    autoComplete="username"
                  />
                  <span className="muted" style={{ fontSize: '0.75rem' }}>
                    Issued by your clinic admin (patients cannot sign in here).
                  </span>
                </div>
              ) : (
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@clinic.com" />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Password</label>
                <PasswordInput required minLength={isRegistering ? 8 : 6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={isRegistering ? 'Minimum 8 characters' : 'Enter password'} />
              </div>

              {mode === 'register' && (
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 14, cursor: 'pointer' }}>
                  <input type="checkbox" checked={consentAccepted} onChange={(e) => setConsentAccepted(e.target.checked)} style={{ marginTop: 2 }} />
                  <span>
                    I consent to processing my health &amp; booking data in accordance with the{' '}
                    <button type="button" onClick={() => setShowPrivacy(true)} style={{ border: 'none', background: 'none', color: 'var(--primary)', fontWeight: 600, padding: 0, cursor: 'pointer', textDecoration: 'underline' }}>
                      Privacy Policy (DPDP Act)
                    </button>.
                  </span>
                </label>
              )}

              {isRegistering && (
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Phone</label>
                    <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Timezone</label>
                    <select className="select" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                      {COMMON_TIMEZONES.map((tz) => (
                        <option key={tz.value} value={tz.value}>{tz.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <button type="submit" className={`btn ${meta.btnClass}`} style={{ width: '100%', marginTop: 6 }} disabled={loading}>
                {mode === 'login' ? <LogIn size={16} /> : <UserPlus size={16} />}
                {loading
                  ? 'Please wait...'
                  : mode === 'create-admin'
                    ? 'Create Admin Login & Continue'
                    : mode === 'login'
                      ? `Sign In to ${meta.badge}`
                      : 'Create Patient Account'}
              </button>
            </form>
          </div>

          <div className="auth-switch-links">
            {portal !== 'patient' && <a href="/patient.html">Patient Portal</a>}
            {portal !== 'doctor' && <a href="/doctor.html">Doctor Portal</a>}
            {portal !== 'admin' && <a href="/admin.html">Admin Console</a>}
          </div>
        </div>
      </div>

      {showPrivacy && (
        <div className="modal-backdrop" onClick={() => setShowPrivacy(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Privacy Policy &amp; Health Data Consent</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowPrivacy(false)}>Close</button>
            </div>
            <p className="muted" style={{ fontSize: '0.86rem' }}>
              CareSlot processes appointment, contact, and clinical notes solely to schedule consultations,
              send reminders (24h &amp; 1h prior), and verify payments via Razorpay. Sensitive clinical notes
              are encrypted at rest (AES-256-GCM when configured) and protected by role-based access control
              and immutable audit logs in alignment with India&apos;s Digital Personal Data Protection (DPDP) Act.
            </p>
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              You may request correction or deletion of your personal data through your clinic administrator.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
