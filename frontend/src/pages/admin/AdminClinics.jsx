import { useEffect, useState } from 'react';
import {
  Building2,
  Copy,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  X,
} from 'lucide-react';
import api, { getApiError } from '../../api/client';
import PasswordInput from '../../components/PasswordInput';
import { COMMON_TIMEZONES } from '../../utils/date';

const ACTIVE_CLINIC_KEY = 'careslot_admin_active_clinic';

export function getActiveClinic() {
  try {
    const raw = localStorage.getItem(ACTIVE_CLINIC_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setActiveClinic(clinic) {
  if (clinic) {
    localStorage.setItem(ACTIVE_CLINIC_KEY, JSON.stringify(clinic));
  } else {
    localStorage.removeItem(ACTIVE_CLINIC_KEY);
  }
  window.dispatchEvent(new Event('careslot-clinic-changed'));
}

function generateClinicPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) rand += chars[Math.floor(Math.random() * chars.length)];
  return `Cln@${rand}9`;
}

export default function AdminClinics() {
  const [clinics, setClinics] = useState([]);
  const [activeClinic, setActiveClinicState] = useState(() => getActiveClinic());

  // Create form
  const [form, setForm] = useState({
    name: '',
    password: generateClinicPassword(),
    phone: '',
    email: '',
    address: '',
    timezone: 'Asia/Kolkata',
  });

  // Clinic login modal
  const [loginModal, setLoginModal] = useState(false);
  const [loginCode, setLoginCode] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Credentials popup
  const [credsPopup, setCredsPopup] = useState(null);
  const [copied, setCopied] = useState(false);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  // Edit active clinic settings
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadClinics = () => {
    api.get('/admin/clinics')
      .then((res) => setClinics(res.data))
      .catch((err) => setError(getApiError(err, 'Unable to load clinics.')));
  };

  useEffect(() => {
    loadClinics();
  }, []);

  useEffect(() => {
    if (activeClinic) {
      setEditForm({ ...activeClinic });
    } else {
      setEditForm(null);
    }
  }, [activeClinic]);

  const handleCreateClinic = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const submittedPwd = form.password;
      const res = await api.post('/admin/clinics', form);
      setCredsPopup({
        title: 'New Clinic Login Created',
        name: res.data.name,
        clinicCode: res.data.clinicCode,
        password: submittedPwd,
      });
      setForm({
        name: '',
        password: generateClinicPassword(),
        phone: '',
        email: '',
        address: '',
        timezone: 'Asia/Kolkata',
      });
      setSuccess(`Clinic "${res.data.name}" created with ID ${res.data.clinicCode}.`);
      loadClinics();
    } catch (err) {
      setError(getApiError(err, 'Failed to create clinic.'));
    }
  };

  const openLoginForClinic = (code = '') => {
    setError('');
    setLoginCode(code);
    setLoginPassword('');
    setLoginModal(true);
  };

  const handleClinicLogin = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.post('/admin/clinics/login', {
        clinicCode: loginCode.trim().toUpperCase(),
        password: loginPassword,
      });
      setActiveClinic(res.data);
      setActiveClinicState(res.data);
      setLoginModal(false);
      setLoginPassword('');
      setSuccess(`Signed in to ${res.data.name} (${res.data.clinicCode}).`);
    } catch (err) {
      setError(getApiError(err, 'Invalid Clinic ID or password.'));
    } finally {
      setLoggingIn(false);
    }
  };

  const handleExitClinic = () => {
    setActiveClinic(null);
    setActiveClinicState(null);
    setSuccess('Exited clinic session. Choose any clinic to sign in again.');
  };

  const handleSaveClinicSettings = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.put(`/admin/clinics/${editForm.id}`, {
        name: editForm.name,
        phone: editForm.phone,
        email: editForm.email,
        address: editForm.address,
        timezone: editForm.timezone,
        cancellationWindowHours: Number(editForm.cancellationWindowHours),
        slotIntervalMinutes: Number(editForm.slotIntervalMinutes),
        reminderEmailEnabled: Boolean(editForm.reminderEmailEnabled),
        active: Boolean(editForm.active),
      });
      setActiveClinic(res.data);
      setActiveClinicState(res.data);
      setSuccess(`Saved settings for ${res.data.name} (${res.data.clinicCode}).`);
      loadClinics();
    } catch (err) {
      setError(getApiError(err, 'Failed to save clinic settings.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.post(`/admin/clinics/${resetTarget.id}/reset-password`, { newPassword });
      setCredsPopup({
        title: 'Clinic Password Reset',
        name: resetTarget.name,
        clinicCode: resetTarget.clinicCode,
        password: newPassword,
      });
      setResetTarget(null);
      setNewPassword('');
      setSuccess(`Password updated for ${resetTarget.name}.`);
    } catch (err) {
      setError(getApiError(err, 'Could not reset password.'));
    }
  };

  const copyCreds = () => {
    if (!credsPopup) return;
    const text = `Clinic Access Credentials\nClinic: ${credsPopup.name}\nClinic ID: ${credsPopup.clinicCode}\nPassword: ${credsPopup.password}\nAdmin Path: ${window.location.origin}/admin.html`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Clinics &amp; Multi-Clinic Access</h1>
          <p>One admin login path — create separate Clinic IDs &amp; passwords to sign into and manage each clinic independently.</p>
        </div>
        <div className="actions-row">
          {activeClinic ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExitClinic}>
              <LogOut size={14} /> Exit {activeClinic.clinicCode}
            </button>
          ) : (
            <button type="button" className="btn btn-dark btn-sm" onClick={() => openLoginForClinic('')}>
              <LogIn size={14} /> Sign In with Clinic ID
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {/* Active Clinic Management Panel */}
      {activeClinic && editForm && (
        <div className="card" style={{ marginBottom: 22, borderColor: 'var(--primary)', background: 'linear-gradient(180deg, #edfcf9 0%, #ffffff 42%)' }}>
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Building2 size={20} color="#0d7a6f" />
              <h2 className="card-title" style={{ margin: 0 }}>Managing: {activeClinic.name}</h2>
              <span className="badge badge-confirmed mono">{activeClinic.clinicCode}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExitClinic}>
              <LogOut size={13} /> Switch / Exit Clinic
            </button>
          </div>

          <form onSubmit={handleSaveClinicSettings}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Clinic Name</label>
                <input className="input" required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Timezone</label>
                <select className="select" value={editForm.timezone} onChange={(e) => setEditForm({ ...editForm, timezone: e.target.value })}>
                  {COMMON_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="input" value={editForm.phone || ''} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" className="input" value={editForm.email || ''} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Address</label>
              <input className="input" value={editForm.address || ''} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Cancellation Cutoff (hours)</label>
                <input type="number" className="input" min={0} max={168} value={editForm.cancellationWindowHours} onChange={(e) => setEditForm({ ...editForm, cancellationWindowHours: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Slot Interval (minutes)</label>
                <input type="number" className="input" min={5} max={120} value={editForm.slotIntervalMinutes} onChange={(e) => setEditForm({ ...editForm, slotIntervalMinutes: e.target.value })} />
              </div>
            </div>

            <div className="actions-row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <div className="actions-row" style={{ gap: 18 }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.88rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean(editForm.reminderEmailEnabled)} onChange={(e) => setEditForm({ ...editForm, reminderEmailEnabled: e.target.checked })} />
                  Auto Reminders Enabled
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.88rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={Boolean(editForm.active)} onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })} />
                  Clinic Active
                </label>
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                <Save size={14} /> {savingEdit ? 'Saving...' : 'Save Clinic Settings'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Create New Clinic */}
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Add New Clinic</h3>
          <form onSubmit={handleCreateClinic}>
            <div className="form-group">
              <label className="form-label">Clinic Name</label>
              <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. City Care — Indiranagar" />
            </div>

            <div className="form-group">
              <label className="form-label">Clinic Login Password</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <div style={{ flex: 1 }}>
                  <PasswordInput className="input mono" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm({ ...form, password: generateClinicPassword() })} title="Generate Password">
                  <RefreshCw size={14} />
                </button>
              </div>
              <span className="muted" style={{ fontSize: '0.75rem' }}>
                A unique Clinic User ID (e.g. <span className="mono">CLN-1001</span>) is generated automatically.
              </span>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Phone (optional)</label>
                <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 ..." />
              </div>
              <div className="form-group">
                <label className="form-label">Email (optional)</label>
                <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="branch@clinic.com" />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Address / Branch Location (optional)</label>
              <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, City" />
            </div>

            <div className="form-group">
              <label className="form-label">Timezone</label>
              <select className="select" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
                {COMMON_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
              </select>
            </div>

            <button type="submit" className="btn btn-dark">
              <Plus size={15} /> Create Clinic &amp; Generate ID
            </button>
          </form>
        </div>

        {/* Clinics Directory */}
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>All Clinics ({clinics.length})</h3>
          {clinics.length === 0 ? (
            <div className="empty-state">No clinics added yet. Create your first clinic branch to get its dedicated Clinic ID &amp; password.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {clinics.map((c) => {
                const isCurrent = activeClinic?.id === c.id;
                return (
                  <div
                    key={c.id}
                    style={{
                      border: `1.5px solid ${isCurrent ? 'var(--primary)' : 'var(--border)'}`,
                      background: isCurrent ? 'var(--primary-soft)' : 'var(--surface)',
                      borderRadius: 12,
                      padding: 15,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {c.name}
                          <span className="badge badge-indigo mono">{c.clinicCode}</span>
                          <span className={`badge ${c.active ? 'badge-active' : 'badge-inactive'}`}>{c.active ? 'ACTIVE' : 'INACTIVE'}</span>
                        </div>
                        {c.address && <div className="muted">{c.address}</div>}
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {c.timezone} · {c.cancellationWindowHours}h cancel policy · {c.slotIntervalMinutes}m slots
                        </div>
                      </div>
                    </div>

                    <div className="actions-row">
                      {isCurrent ? (
                        <span className="badge badge-confirmed">Currently Active</span>
                      ) : (
                        <button type="button" className="btn btn-primary btn-sm" disabled={!c.active} onClick={() => openLoginForClinic(c.clinicCode)}>
                          <LogIn size={13} /> Sign In to Clinic
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => { setResetTarget(c); setNewPassword(generateClinicPassword()); }}
                      >
                        <KeyRound size={13} /> Reset Password
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Clinic Login Modal */}
      {loginModal && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Building2 size={18} color="#0d7a6f" /> Sign In to Clinic
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLoginModal(false)}><X size={15} /></button>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              Enter the dedicated Clinic ID and password assigned to that clinic branch.
            </p>
            <form onSubmit={handleClinicLogin}>
              <div className="form-group">
                <label className="form-label">Clinic User ID</label>
                <input
                  className="input mono"
                  required
                  value={loginCode}
                  onChange={(e) => setLoginCode(e.target.value.toUpperCase())}
                  placeholder="CLN-1001"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Clinic Password</label>
                <PasswordInput
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter clinic password"
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setLoginModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={loggingIn}>
                  <LogIn size={14} /> {loggingIn ? 'Verifying...' : 'Enter Clinic'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Credentials Created / Reset Modal */}
      {credsPopup && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <KeyRound size={18} color="#0d7a6f" /> {credsPopup.title}
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCredsPopup(null)}><X size={15} /></button>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              Use this separate ID &amp; password inside <strong>Admin Console → Clinics</strong> to sign in and manage <strong>{credsPopup.name}</strong>.
            </p>
            <div className="summary-list">
              <div className="summary-row"><span>Clinic Name</span><strong>{credsPopup.name}</strong></div>
              <div className="summary-row"><span>Clinic User ID</span><strong className="mono" style={{ color: 'var(--doctor)', fontSize: '0.96rem' }}>{credsPopup.clinicCode}</strong></div>
              <div className="summary-row"><span>Clinic Password</span><strong className="mono">{credsPopup.password}</strong></div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={copyCreds}>
                <Copy size={14} /> {copied ? 'Copied!' : 'Copy Credentials'}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setCredsPopup(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Clinic Password Modal */}
      {resetTarget && (
        <div className="modal-backdrop">
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Reset Password — {resetTarget.name}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResetTarget(null)}><X size={15} /></button>
            </div>
            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label className="form-label">New Password for <span className="mono">{resetTarget.clinicCode}</span></label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <PasswordInput className="input mono" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNewPassword(generateClinicPassword())}>Generate</button>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setResetTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-dark"><KeyRound size={14} /> Update Password</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
