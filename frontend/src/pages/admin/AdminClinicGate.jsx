import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Copy,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
} from 'lucide-react';
import api, { getApiError } from '../../api/client';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';
import { COMMON_TIMEZONES } from '../../utils/date';
import { setActiveClinic } from './AdminClinics';

function generateClinicPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) rand += chars[Math.floor(Math.random() * chars.length)];
  return `Cln@${rand}9`;
}

export default function AdminClinicGate({ onClinicReady }) {
  const { user, logout, refreshSettings } = useAuth();
  const [clinics, setClinics] = useState([]);
  const [tab, setTab] = useState('create'); // 'create' | 'select'

  // Create clinic form
  const [form, setForm] = useState({
    name: '',
    password: generateClinicPassword(),
    phone: '',
    email: '',
    address: '',
    timezone: 'Asia/Kolkata',
  });
  const [createdInfo, setCreatedInfo] = useState(null);
  const [copied, setCopied] = useState(false);

  // Existing clinic login
  const [loginCode, setLoginCode] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/clinics')
      .then((res) => {
        setClinics(res.data || []);
        if (res.data?.length > 0) setTab('select');
      })
      .catch(() => {});
  }, []);

  const enterClinic = async (clinic) => {
    setActiveClinic(clinic);
    try {
      await api.put('/admin/settings', {
        clinicName: clinic.name,
        defaultTimezone: clinic.timezone || 'Asia/Kolkata',
        cancellationWindowHours: clinic.cancellationWindowHours ?? 2,
        slotIntervalMinutes: clinic.slotIntervalMinutes ?? 15,
        reminderEmailEnabled: clinic.reminderEmailEnabled ?? true,
        contactPhone: clinic.phone || '',
        contactEmail: clinic.email || '',
        clinicAddress: clinic.address || '',
      });
      await refreshSettings();
    } catch {
      // Proceed even if settings sync is skipped
    }
    onClinicReady(clinic);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const submittedPwd = form.password;
      const res = await api.post('/admin/clinics', form);
      setCreatedInfo({ clinic: res.data, password: submittedPwd });
    } catch (err) {
      setError(getApiError(err, 'Could not create clinic.'));
    } finally {
      setBusy(false);
    }
  };

  const handleLoginClinic = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/admin/clinics/login', {
        clinicCode: loginCode.trim().toUpperCase(),
        password: loginPassword,
      });
      await enterClinic(res.data);
    } catch (err) {
      setError(getApiError(err, 'Invalid Clinic ID or password.'));
    } finally {
      setBusy(false);
    }
  };

  const copyCreds = () => {
    if (!createdInfo) return;
    const text = `Clinic: ${createdInfo.clinic.name}\nClinic ID: ${createdInfo.clinic.clinicCode}\nPassword: ${createdInfo.password}`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleLogout = () => {
    localStorage.removeItem('careslot_admin_active_clinic');
    logout();
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Clean top bar */}
      <header className="site-header">
        <div className="container site-header-inner">
          <a href="/" className="brand">
            <span className="brand-icon"><CalendarCheck size={20} /></span>
            <span>CareSlot</span>
          </a>
          <div className="actions-row">
            <span className="muted" style={{ fontWeight: 500 }}>Signed in as <strong>{user?.name}</strong></span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="container" style={{ maxWidth: 680, padding: '44px 24px 64px' }}>
        {createdInfo ? (
          <div className="card" style={{ padding: 34, textAlign: 'center' }}>
            <div style={{ width: 62, height: 62, borderRadius: '50%', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              <CheckCircle2 size={34} />
            </div>
            <h1 style={{ margin: '0 0 8px', fontSize: '1.6rem' }}>Clinic Created!</h1>
            <p className="muted" style={{ marginTop: 0 }}>
              Save your dedicated Clinic ID &amp; Password below. You&apos;ll use them anytime to access <strong>{createdInfo.clinic.name}</strong>.
            </p>
            <div className="summary-list" style={{ textAlign: 'left', marginTop: 20 }}>
              <div className="summary-row"><span>Clinic Name</span><strong>{createdInfo.clinic.name}</strong></div>
              <div className="summary-row"><span>Clinic User ID</span><strong className="mono" style={{ color: 'var(--doctor)', fontSize: '0.96rem' }}>{createdInfo.clinic.clinicCode}</strong></div>
              <div className="summary-row"><span>Clinic Password</span><strong className="mono">{createdInfo.password}</strong></div>
            </div>
            <div className="actions-row" style={{ justifyContent: 'center', marginTop: 20 }}>
              <button type="button" className="btn btn-secondary" onClick={copyCreds}>
                <Copy size={14} /> {copied ? 'Copied!' : 'Copy Credentials'}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => enterClinic(createdInfo.clinic)}>
                Open Admin Dashboard <ArrowRight size={15} />
              </button>
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: 30 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <span className="brand-icon admin"><Building2 size={20} /></span>
              <div>
                <h1 style={{ margin: 0, fontSize: '1.4rem' }}>
                  {tab === 'create' ? 'Create Your Clinic' : 'Open a Clinic'}
                </h1>
                <p className="muted" style={{ margin: 0 }}>
                  {tab === 'create'
                    ? 'Enter your clinic details and set a separate password to launch your dashboard.'
                    : 'Sign in with a Clinic ID & password, or create a new clinic branch.'}
                </p>
              </div>
            </div>

            {clinics.length > 0 && (
              <div className="tabs" style={{ margin: '18px 0 20px' }}>
                <button type="button" className={`tab-btn ${tab === 'select' ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => { setTab('select'); setError(''); }}>
                  Existing Clinics ({clinics.length})
                </button>
                <button type="button" className={`tab-btn ${tab === 'create' ? 'active' : ''}`} style={{ flex: 1 }} onClick={() => { setTab('create'); setError(''); }}>
                  + Create New Clinic
                </button>
              </div>
            )}

            {error && <div className="alert alert-error">{error}</div>}

            {tab === 'create' ? (
              <form onSubmit={handleCreate} style={{ marginTop: clinics.length === 0 ? 18 : 0 }}>
                <div className="form-group">
                  <label className="form-label">Clinic Name</label>
                  <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. City Care Clinic" />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Contact Phone</label>
                    <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 ..." />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Clinic Email</label>
                    <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="clinic@domain.com" />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Address / Location</label>
                  <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, City, PIN" />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Clinic Timezone</label>
                    <select className="select" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
                      {COMMON_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Clinic Password</label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <div style={{ flex: 1 }}>
                        <PasswordInput className="input mono" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                      </div>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm({ ...form, password: generateClinicPassword() })} title="Generate Password">
                        <RefreshCw size={14} />
                      </button>
                    </div>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%', marginTop: 8 }} disabled={busy}>
                  <Plus size={16} /> {busy ? 'Creating Clinic...' : 'Create Clinic & Open Dashboard'}
                </button>
              </form>
            ) : (
              <div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
                  {clinics.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        border: '1px solid var(--border-strong)',
                        borderRadius: 12,
                        padding: 14,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                          {c.name} <span className="badge badge-indigo mono">{c.clinicCode}</span>
                        </div>
                        {c.address && <div className="muted" style={{ fontSize: '0.8rem' }}>{c.address}</div>}
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => { setLoginCode(c.clinicCode); setLoginPassword(''); }}
                      >
                        Select
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleLoginClinic} style={{ paddingTop: 18, borderTop: '1px solid var(--border)' }}>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Clinic User ID</label>
                      <input className="input mono" required value={loginCode} onChange={(e) => setLoginCode(e.target.value.toUpperCase())} placeholder="CLN-1001" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Clinic Password</label>
                      <PasswordInput required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="Enter clinic password" />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-dark" style={{ width: '100%' }} disabled={busy}>
                    <LogIn size={15} /> {busy ? 'Signing In...' : 'Enter Clinic Dashboard'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
