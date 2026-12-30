import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Copy,
  Download,
  Edit3,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import api, { getApiError } from '../../api/client';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';
import { COMMON_TIMEZONES, formatCurrency, formatInTimezone } from '../../utils/date';
import { exportToCsv, getInitials } from '../../utils/format';

export function AdminHome() {
  const { settings } = useAuth();
  const tz = settings.defaultTimezone || 'Asia/Kolkata';
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/admin/stats'),
      api.get('/admin/analytics'),
      api.get('/bookings'),
    ]).then(([st, an, bk]) => {
      setStats(st.data);
      setAnalytics(an.data);
      setRecent(bk.data.slice(0, 5));
    });
  }, []);

  const maxRev = Math.max(...(analytics?.revenueByService?.map((r) => Number(r.revenue)) || [1]), 1);
  const totalBk = Math.max(analytics?.totalBookings || 1, 1);

  return (
    <>
      <div className="banner admin">
        <div>
          <h2>Executive Overview</h2>
          <p>Live clinic performance, revenue metrics, and automated reminder health ({tz}).</p>
        </div>
        <div className="actions-row">
          <Link to="/reminders" className="btn btn-outline-white btn-sm">
            <Bell size={15} /> Reminders Queue
          </Link>
          <Link to="/appointments" className="btn btn-white btn-sm" style={{ color: '#0f172a' }}>
            All Appointments →
          </Link>
        </div>
      </div>

      {stats && analytics && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Projected Revenue</div>
            <div className="stat-value" style={{ color: '#0f766e' }}>{formatCurrency(analytics.totalRevenue)}</div>
            <div className="stat-sub">Confirmed + Completed</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Confirmed Bookings</div>
            <div className="stat-value">{stats.confirmedBookings}</div>
            <div className="stat-sub">{stats.completedBookings} completed total</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Active Doctors</div>
            <div className="stat-value">{stats.activeProviders}</div>
            <div className="stat-sub">{stats.totalServices} catalog services</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Registered Patients</div>
            <div className="stat-value">{stats.totalCustomers}</div>
            <div className="stat-sub">Active clinic CRM</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Pending Reminders</div>
            <div className="stat-value">{stats.pendingReminders}</div>
            <div className="stat-sub">Delivery rate: {analytics.reminderDeliveryRate}%</div>
          </div>
        </div>
      )}

      {analytics && (
        <div className="grid-2" style={{ marginBottom: 22 }}>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 16 }}>Revenue by Service</h3>
            {analytics.revenueByService.length === 0 ? (
              <p className="muted">No booking revenue yet.</p>
            ) : (
              <div className="bar-list">
                {analytics.revenueByService.map((item) => (
                  <div key={item.serviceName} className="bar-row">
                    <div className="bar-label-row">
                      <span><strong>{item.serviceName}</strong> <span className="muted">({item.bookingCount})</span></span>
                      <strong>{formatCurrency(item.revenue)}</strong>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.max(6, (Number(item.revenue) / maxRev) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 16 }}>Bookings by Status</h3>
            <div className="bar-list">
              {[
                { label: 'Confirmed', count: analytics.confirmedCount, cls: '' },
                { label: 'Completed', count: analytics.completedCount, cls: 'indigo' },
                { label: 'Cancelled', count: analytics.cancelledCount, cls: 'red' },
                { label: 'No Show', count: analytics.noShowCount, cls: 'amber' },
              ].map((row) => (
                <div key={row.label} className="bar-row">
                  <div className="bar-label-row">
                    <span>{row.label}</span>
                    <strong>{row.count}</strong>
                  </div>
                  <div className="bar-track">
                    <div className={`bar-fill ${row.cls}`} style={{ width: `${row.count === 0 ? 0 : Math.max(5, (row.count / totalBk) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Recent Bookings</h3>
            <Link to="/appointments" className="muted" style={{ color: 'var(--primary)', fontWeight: 600 }}>Manage all →</Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Patient</th><th>Service</th><th>When ({tz})</th><th>Status</th></tr></thead>
              <tbody>
                {recent.map((b) => (
                  <tr key={b.id}>
                    <td><strong>{b.customerName}</strong><div className="muted">{b.providerName}</div></td>
                    <td>{b.serviceName}</td>
                    <td className="muted">{formatInTimezone(b.startAt, tz)}</td>
                    <td><span className={`badge badge-${b.status.toLowerCase()}`}>{b.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={18} color="#0f766e" /> Platform Reliability
            </h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            <div style={{ padding: 12, background: 'var(--surface-muted)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <strong style={{ color: 'var(--text)' }}>UTC Storage &amp; Timezone Conversion</strong>
              <div>All booking timestamps stored strictly in UTC <code>DATETIME(6)</code>; displayed in <code>{tz}</code>.</div>
            </div>
            <div style={{ padding: 12, background: 'var(--surface-muted)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <strong style={{ color: 'var(--text)' }}>Pessimistic Concurrency Lock</strong>
              <div>Transactions lock provider row via <code>SELECT ... FOR UPDATE</code> + unique DB safety net.</div>
            </div>
            <div style={{ padding: 12, background: 'var(--surface-muted)', borderRadius: 10, border: '1px solid var(--border)' }}>
              <strong style={{ color: 'var(--text)' }}>Idempotent Reminders + ShedLock</strong>
              <div>Scheduled job runs every 60s, tracks retry attempts, and prevents duplicate emails.</div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export function AdminAppointments() {
  const { settings } = useAuth();
  const tz = settings.defaultTimezone || 'Asia/Kolkata';
  const [bookings, setBookings] = useState([]);
  const [providers, setProviders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => {
    Promise.all([api.get('/bookings'), api.get('/providers', { params: { includeInactive: true } })])
      .then(([b, p]) => { setBookings(b.data); setProviders(p.data); })
      .catch((err) => setError(getApiError(err)));
  };

  useEffect(() => { load(); }, []);

  const filtered = bookings.filter((b) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (providerFilter !== 'ALL' && String(b.providerId) !== providerFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return b.customerName.toLowerCase().includes(q) || b.customerEmail.toLowerCase().includes(q) || b.serviceName.toLowerCase().includes(q) || String(b.id).includes(q);
    }
    return true;
  });

  const cancelAsAdmin = async (id) => {
    setError(''); setSuccess('');
    try {
      await api.post(`/bookings/${id}/cancel`, { reason: 'Cancelled by clinic admin' });
      setSuccess(`Booking #${id} cancelled.`);
      load();
    } catch (err) { setError(getApiError(err)); }
  };

  const handleExport = () => {
    exportToCsv(
      'careslot-appointments.csv',
      ['ID', 'Patient', 'Email', 'Doctor', 'Service', 'Start (UTC)', `Start (${tz})`, 'Status', 'Fee (INR)'],
      filtered.map((b) => [b.id, b.customerName, b.customerEmail, b.providerName, b.serviceName, b.startAt, formatInTimezone(b.startAt, tz), b.status, b.totalPrice])
    );
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>All Clinic Appointments</h1>
          <p>Filter, search, manage cancellations, and export CSV reports.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleExport}>
          <Download size={14} /> Export CSV ({filtered.length})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="toolbar">
        <div className="filter-pills">
          {['ALL', 'PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((s) => (
            <button key={s} type="button" className={`filter-pill ${statusFilter === s ? 'active' : ''}`} onClick={() => setStatusFilter(s)}>
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="actions-row">
          <select className="select" style={{ width: 'auto' }} value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)}>
            <option value="ALL">All Doctors</option>
            {providers.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
          </select>
          <div className="search-box">
            <Search size={15} />
            <input className="input" placeholder="Search patient, service, ID..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>ID</th><th>Patient</th><th>Doctor</th><th>Service</th><th>When ({tz})</th><th>Payment</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id}>
                  <td className="mono">#{b.id}</td>
                  <td><strong>{b.customerName}</strong><div className="muted">{b.customerEmail}</div></td>
                  <td>{b.providerName}</td>
                  <td>{b.serviceName}</td>
                  <td>{formatInTimezone(b.startAt, tz)}<div className="muted mono">{b.startAt}</div></td>
                  <td>
                    <strong>{formatCurrency(b.totalPrice)}</strong>
                    <div><span className={`badge badge-${(b.paymentStatus || 'UNPAID').toLowerCase()}`}>{b.paymentStatus || 'UNPAID'}</span></div>
                    {b.transactionRef && <div className="muted mono">{b.transactionRef}</div>}
                  </td>
                  <td><span className={`badge badge-${b.status.toLowerCase()}`}>{b.status.replace('_', ' ')}</span></td>
                  <td>
                    {b.status === 'CONFIRMED' && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => cancelAsAdmin(b.id)}>Cancel</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function AdminServices() {
  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [form, setForm] = useState({ name: '', description: '', durationMinutes: 30, price: 500, providerIds: [] });
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => {
    Promise.all([
      api.get('/services', { params: { includeInactive: true } }),
      api.get('/providers', { params: { includeInactive: false } }),
    ]).then(([sv, pr]) => {
      setServices(sv.data);
      setProviders(pr.data);
    });
  };
  useEffect(() => { load(); }, []);

  const addProviderToList = (setter, rawId) => {
    const id = Number(rawId);
    if (!id) return;
    setter((prev) => (
      prev.providerIds.includes(id)
        ? prev
        : { ...prev, providerIds: [...prev.providerIds, id] }
    ));
  };

  const removeProviderFromList = (setter, id) => {
    setter((prev) => ({
      ...prev,
      providerIds: prev.providerIds.filter((pid) => pid !== id),
    }));
  };

  const create = async (e) => {
    e.preventDefault(); setError(''); setSuccess('');
    try {
      await api.post('/services', {
        name: form.name,
        description: form.description,
        durationMinutes: Number(form.durationMinutes),
        price: Number(form.price),
        active: true,
        providerIds: form.providerIds,
      });
      setForm({ name: '', description: '', durationMinutes: 30, price: 500, providerIds: [] });
      setSuccess('Service created and assigned doctors saved.');
      load();
    } catch (err) { setError(getApiError(err)); }
  };

  const saveEdit = async () => {
    setError(''); setSuccess('');
    try {
      await api.put(`/services/${editing.id}`, {
        name: editing.name,
        description: editing.description,
        durationMinutes: Number(editing.durationMinutes),
        price: Number(editing.price),
        active: editing.active,
        providerIds: editing.providerIds,
      });
      setSuccess('Service and assigned doctors updated.');
      setEditing(null);
      load();
    } catch (err) { setError(getApiError(err)); }
  };

  const deactivate = async (id) => {
    await api.delete(`/services/${id}`);
    load();
  };

  const renderDoctorPicker = (selectedIds, setter) => {
    const available = providers.filter((p) => !selectedIds.includes(p.id));
    return (
      <div className="form-group">
        <label className="form-label">Assign Doctor(s) for This Service</label>
        <select
          className="select"
          value=""
          onChange={(e) => addProviderToList(setter, e.target.value)}
        >
          <option value="">
            {providers.length === 0
              ? 'No active doctors yet — add doctors in Doctors & Staff'
              : available.length === 0
                ? 'All doctors assigned'
                : 'Select a doctor to assign...'}
          </option>
          {available.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — {p.specialty}
            </option>
          ))}
        </select>
        {selectedIds.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
            {selectedIds.map((pid) => {
              const doc = providers.find((p) => p.id === pid);
              if (!doc) return null;
              return (
                <span
                  key={pid}
                  className="badge badge-indigo"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px' }}
                >
                  {doc.name} ({doc.specialty})
                  <button
                    type="button"
                    onClick={() => removeProviderFromList(setter, pid)}
                    style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                    aria-label={`Remove ${doc.name}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="page-header">
        <div><h1>Services Catalog</h1><p>Add, edit pricing/durations, assign doctors, and manage clinic treatments.</p></div>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Add New Service</h3>
          <form onSubmit={create}>
            <div className="form-group"><label className="form-label">Name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Pediatric Consultation" /></div>
            <div className="form-group"><label className="form-label">Description</label><textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Duration (min)</label><input type="number" className="input" min={5} max={480} required value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Price (INR)</label><input type="number" className="input" min={0} step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
            </div>
            {renderDoctorPicker(form.providerIds, setForm)}
            <button type="submit" className="btn btn-primary"><Plus size={15} /> Create Service</button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Catalog ({services.length})</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Service</th><th>Doctors</th><th>Duration</th><th>Price</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong><div className="muted">{s.description}</div></td>
                    <td>
                      {s.providers?.length ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {s.providers.map((p) => (
                            <span key={p.id} className="badge badge-indigo">{p.name}</span>
                          ))}
                        </div>
                      ) : (
                        <span className="muted">Unassigned</span>
                      )}
                    </td>
                    <td>{s.durationMinutes}m</td>
                    <td>{formatCurrency(s.price)}</td>
                    <td><span className={`badge ${s.active ? 'badge-active' : 'badge-inactive'}`}>{s.active ? 'ACTIVE' : 'INACTIVE'}</span></td>
                    <td>
                      <div className="actions-row">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditing({ ...s, providerIds: (s.providers || []).map((p) => p.id) })}
                        >
                          <Edit3 size={13} />
                        </button>
                        {s.active && <button type="button" className="btn btn-danger btn-sm" onClick={() => deactivate(s.id)}><Trash2 size={13} /></button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {editing && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Edit Service</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(null)}><X size={15} /></button>
            </div>
            <div className="form-group"><label className="form-label">Name</label><input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Description</label><textarea className="textarea" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Duration (min)</label><input type="number" className="input" value={editing.durationMinutes} onChange={(e) => setEditing({ ...editing, durationMinutes: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Price (INR)</label><input type="number" className="input" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} /></div>
            </div>
            {renderDoctorPicker(editing.providerIds, setEditing)}
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
              <input type="checkbox" checked={Boolean(editing.active)} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} /> Active &amp; visible to patients
            </label>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={saveEdit}><Save size={14} /> Save Changes</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) rand += chars[Math.floor(Math.random() * chars.length)];
  return `Doc@${rand}9`;
}

export function AdminDoctors() {
  const [providers, setProviders] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: generateTempPassword(), phone: '', specialty: '', bio: '', serviceIds: [] });
  const [editing, setEditing] = useState(null);
  const [createdCreds, setCreatedCreds] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => {
    Promise.all([
      api.get('/providers', { params: { includeInactive: true } }),
      api.get('/services', { params: { includeInactive: true } }),
    ]).then(([p, s]) => { setProviders(p.data); setServices(s.data); });
  };
  useEffect(() => { load(); }, []);

  const toggleSvc = (targetSetter, id) => {
    targetSetter((prev) => ({
      ...prev,
      serviceIds: prev.serviceIds.includes(id) ? prev.serviceIds.filter((x) => x !== id) : [...prev.serviceIds, id],
    }));
  };

  const create = async (e) => {
    e.preventDefault(); setError(''); setSuccess('');
    try {
      const submittedEmail = form.email.trim().toLowerCase();
      const submittedPassword = form.password;
      const submittedName = form.name.trim();
      const res = await api.post('/providers', form);
      setCreatedCreds({
        doctorCode: res.data.doctorCode,
        name: res.data.name || submittedName,
        email: submittedEmail,
        password: submittedPassword,
        loginUrl: `${window.location.origin}/doctor.html`,
        title: 'New Doctor Login Created',
      });
      setForm({ name: '', email: '', password: generateTempPassword(), phone: '', specialty: '', bio: '', serviceIds: [] });
      setSuccess(`Doctor login ${res.data.doctorCode} created for ${submittedName}!`);
      load();
    } catch (err) { setError(getApiError(err)); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault(); setError(''); setSuccess('');
    try {
      await api.post(`/providers/${resetTarget.id}/reset-password`, { newPassword });
      setCreatedCreds({
        doctorCode: resetTarget.doctorCode,
        name: resetTarget.name,
        email: resetTarget.email,
        password: newPassword,
        loginUrl: `${window.location.origin}/doctor.html`,
        title: 'Doctor Password Reset',
      });
      setResetTarget(null);
      setNewPassword('');
      setSuccess(`Password reset for ${resetTarget.name}.`);
    } catch (err) { setError(getApiError(err)); }
  };

  const copyCreds = () => {
    if (!createdCreds) return;
    const text = `Doctor Portal Login (${createdCreds.name})\nURL: ${createdCreds.loginUrl}\nDoctor ID: ${createdCreds.doctorCode}\nPassword: ${createdCreds.password}\n(Notification Email: ${createdCreds.email})`;
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const saveEdit = async () => {
    setError(''); setSuccess('');
    try {
      await api.put(`/providers/${editing.id}`, {
        specialty: editing.specialty,
        bio: editing.bio,
        active: editing.active,
        serviceIds: editing.serviceIds,
      });
      setSuccess('Doctor profile updated.');
      setEditing(null);
      load();
    } catch (err) { setError(getApiError(err)); }
  };

  return (
    <>
      <div className="page-header">
        <div><h1>Doctors &amp; Staff</h1><p>Create logins for newly hired doctors, assign services, and manage passwords.</p></div>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Create New Doctor Login</h3>
          <form onSubmit={create}>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Full Name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Dr. Full Name" /></div>
              <div className="form-group"><label className="form-label">Specialty</label><input className="input" required value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} placeholder="e.g. Cardiologist" /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Login Email</label><input type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="doctor@yourclinic.com" /></div>
              <div className="form-group">
                <label className="form-label">Temporary Password</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <div style={{ flex: 1 }}>
                    <PasswordInput className="input mono" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setForm({ ...form, password: generateTempPassword() })} title="Generate Password">
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>
            </div>
            <div className="form-group"><label className="form-label">Phone (optional)</label><input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 ..." /></div>
            <div className="form-group"><label className="form-label">Bio</label><textarea className="textarea" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Qualifications & experience..." /></div>
            <div className="form-group">
              <label className="form-label">Assign Services</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {services.filter((s) => s.active).length === 0 ? (
                  <span className="muted">No active services yet — add them in Services Catalog first (or assign later).</span>
                ) : services.filter((s) => s.active).map((s) => (
                  <label key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={form.serviceIds.includes(s.id)} onChange={() => toggleSvc(setForm, s.id)} /> {s.name}
                  </label>
                ))}
              </div>
            </div>
            <button type="submit" className="btn btn-dark"><Plus size={15} /> Create Doctor Login</button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Clinic Doctors ({providers.length})</h3>
          {providers.length === 0 ? (
            <div className="empty-state">No doctors hired yet. Create the first doctor login using the form.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {providers.map((p) => (
                <div key={p.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <span className="avatar doctor sm">{getInitials(p.name)}</span>
                    <div>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {p.name}
                        {p.doctorCode && <span className="badge badge-indigo mono">{p.doctorCode}</span>}
                        <span className={`badge ${p.active ? 'badge-active' : 'badge-inactive'}`}>{p.active ? 'ACTIVE' : 'INACTIVE'}</span>
                      </div>
                      <div className="muted">{p.specialty} · {p.email}</div>
                      <div className="muted" style={{ marginTop: 4 }}>{p.services.map((s) => s.name).join(', ') || 'No services assigned'}</div>
                    </div>
                  </div>
                  <div className="actions-row">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => { setResetTarget(p); setNewPassword(generateTempPassword()); }}
                    >
                      <KeyRound size={13} /> Reset Password
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setEditing({ ...p, serviceIds: p.services.map((s) => s.id) })}
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Credentials Modal */}
      {createdCreds && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <KeyRound size={18} color="#0f766e" /> {createdCreds.title}
              </h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreatedCreds(null)}><X size={15} /></button>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              Share these login details with <strong>{createdCreds.name}</strong>. They can change their password after signing in.
            </p>
            <div className="summary-list">
              <div className="summary-row"><span>Doctor Portal URL</span><strong className="mono">{createdCreds.loginUrl}</strong></div>
              <div className="summary-row"><span>Doctor Staff ID</span><strong className="mono" style={{ color: 'var(--doctor)', fontSize: '0.96rem' }}>{createdCreds.doctorCode}</strong></div>
              <div className="summary-row"><span>Password</span><strong className="mono">{createdCreds.password}</strong></div>
              <div className="summary-row"><span>Email (notifications)</span><strong className="mono">{createdCreds.email}</strong></div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={copyCreds}>
                <Copy size={14} /> {copied ? 'Copied!' : 'Copy All Credentials'}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setCreatedCreds(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Reset Password — {resetTarget.name}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setResetTarget(null)}><X size={15} /></button>
            </div>
            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label className="form-label">New Temporary Password</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <PasswordInput className="input mono" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNewPassword(generateTempPassword())}>Generate</button>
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

      {editing && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Edit Doctor — {editing.name}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(null)}><X size={15} /></button>
            </div>
            <div className="form-group"><label className="form-label">Specialty</label><input className="input" value={editing.specialty} onChange={(e) => setEditing({ ...editing, specialty: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Bio</label><textarea className="textarea" value={editing.bio || ''} onChange={(e) => setEditing({ ...editing, bio: e.target.value })} /></div>
            <div className="form-group">
              <label className="form-label">Assigned Services</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {services.filter((s) => s.active).map((s) => (
                  <label key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: '0.82rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={editing.serviceIds.includes(s.id)} onChange={() => toggleSvc(setEditing, s.id)} /> {s.name}
                  </label>
                ))}
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
              <input type="checkbox" checked={Boolean(editing.active)} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} /> Active &amp; accepting appointments
            </label>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={saveEdit}><Save size={14} /> Save Doctor</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function AdminPatients() {
  const { settings } = useAuth();
  const tz = settings.defaultTimezone || 'Asia/Kolkata';
  const [patients, setPatients] = useState([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    api.get('/admin/patients').then((res) => setPatients(res.data));
  }, []);

  const filtered = patients.filter((p) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q) || (p.phone || '').includes(q);
  });

  return (
    <>
      <div className="page-header">
        <div><h1>Patients Directory (CRM)</h1><p>Registered patients, visit counts, and lifetime clinic value.</p></div>
        <div className="search-box">
          <Search size={15} />
          <input className="input" placeholder="Search patient name, email, phone..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Patient</th><th>Phone</th><th>Timezone</th><th>Total Visits</th><th>Completed</th><th>Total Spent</th><th>Joined ({tz})</th></tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="avatar sm">{getInitials(p.name)}</span>
                      <div><strong>{p.name}</strong><div className="muted">{p.email}</div></div>
                    </div>
                  </td>
                  <td>{p.phone || '—'}</td>
                  <td className="mono">{p.timezone}</td>
                  <td>{p.totalBookings}</td>
                  <td>{p.completedBookings}</td>
                  <td><strong>{formatCurrency(p.totalSpent)}</strong></td>
                  <td className="muted">{formatInTimezone(p.joinedAt, tz)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function AdminReminders() {
  const { settings } = useAuth();
  const tz = settings.defaultTimezone || 'Asia/Kolkata';
  const [reminders, setReminders] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = () => {
    api.get('/admin/reminders').then((res) => setReminders(res.data));
  };
  useEffect(() => { load(); }, []);

  const filtered = reminders.filter((r) => filter === 'ALL' || r.status === filter);

  const runNow = async () => {
    setRunning(true); setError(''); setSuccess('');
    try {
      const res = await api.post('/admin/reminders/run');
      setSuccess(`Job complete: processed=${res.data.processed}, sent=${res.data.sent}, failed=${res.data.failed}, skipped=${res.data.skipped}`);
      load();
    } catch (err) { setError(getApiError(err)); }
    finally { setRunning(false); }
  };

  const retry = async (id) => {
    setError(''); setSuccess('');
    try {
      await api.post(`/admin/reminders/${id}/retry`);
      setSuccess(`Retry triggered for reminder #${id}.`);
      load();
    } catch (err) { setError(getApiError(err)); }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Scheduled Reminders Queue</h1>
          <p>Runs automatically every 60s under ShedLock. Trigger manually during demos.</p>
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-secondary btn-sm" onClick={load}><RefreshCw size={14} /> Refresh</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={running} onClick={runNow}>
            <Play size={14} /> {running ? 'Running...' : 'Run Due Reminders Now'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="toolbar">
        <div className="filter-pills">
          {['ALL', 'PENDING', 'SENT', 'RETRY', 'FAILED', 'CANCELLED'].map((s) => (
            <button key={s} type="button" className={`filter-pill ${filter === s ? 'active' : ''}`} onClick={() => setFilter(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Booking</th><th>Patient</th><th>Type</th><th>Scheduled ({tz})</th><th>Sent At</th><th>Attempts</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td className="mono">#{r.bookingId}</td>
                  <td><strong>{r.customerName}</strong><div className="muted">{r.customerEmail}</div></td>
                  <td><span className="badge badge-indigo">{r.type === 'REMINDER_24H' ? '24h Before' : '1h Before'}</span></td>
                  <td>{formatInTimezone(r.scheduledFor, tz)}<div className="muted mono">{r.scheduledFor}</div></td>
                  <td className="muted">{r.sentAt ? formatInTimezone(r.sentAt, tz) : '—'}</td>
                  <td>{r.attempts}/{r.maxAttempts}</td>
                  <td>
                    <span className={`badge badge-${r.status.toLowerCase()}`}>{r.status}</span>
                    {r.lastError && <div className="muted" style={{ maxWidth: 200 }}>{r.lastError}</div>}
                  </td>
                  <td>
                    {r.status !== 'SENT' && r.status !== 'CANCELLED' && (
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => retry(r.id)}>Retry</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export function AdminSettings() {
  const { settings, refreshSettings } = useAuth();
  const [form, setForm] = useState({ ...settings });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => { setForm({ ...settings }); }, [settings]);

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setMsg(''); setErr('');
    try {
      await api.put('/admin/settings', {
        clinicName: form.clinicName,
        defaultTimezone: form.defaultTimezone,
        cancellationWindowHours: Number(form.cancellationWindowHours),
        slotIntervalMinutes: Number(form.slotIntervalMinutes),
        reminderEmailEnabled: Boolean(form.reminderEmailEnabled),
        contactPhone: form.contactPhone,
        contactEmail: form.contactEmail,
        clinicAddress: form.clinicAddress,
      });
      await refreshSettings();
      setMsg('Clinic settings updated across all portals and storefront!');
    } catch (ex) { setErr(getApiError(ex)); }
    finally { setSaving(false); }
  };

  return (
    <>
      <div className="page-header">
        <div><h1>Clinic Settings</h1><p>Customize clinic branding, contact details, scheduling rules, and reminders.</p></div>
      </div>
      <div className="card" style={{ maxWidth: 640 }}>
        {msg && <div className="alert alert-success">{msg}</div>}
        {err && <div className="alert alert-error">{err}</div>}
        <form onSubmit={save}>
          <div className="form-group"><label className="form-label">Clinic Name</label><input className="input" required value={form.clinicName || ''} onChange={(e) => setForm({ ...form, clinicName: e.target.value })} /></div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Contact Phone</label><input className="input" value={form.contactPhone || ''} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Contact Email</label><input type="email" className="input" value={form.contactEmail || ''} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} /></div>
          </div>
          <div className="form-group"><label className="form-label">Clinic Address</label><input className="input" value={form.clinicAddress || ''} onChange={(e) => setForm({ ...form, clinicAddress: e.target.value })} /></div>
          <div className="form-group">
            <label className="form-label">Default Clinic Timezone</label>
            <select className="select" value={form.defaultTimezone || 'Asia/Kolkata'} onChange={(e) => setForm({ ...form, defaultTimezone: e.target.value })}>
              {COMMON_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
            </select>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Cancellation Cutoff (hours)</label><input type="number" className="input" min={0} max={168} required value={form.cancellationWindowHours ?? 2} onChange={(e) => setForm({ ...form, cancellationWindowHours: e.target.value })} /></div>
            <div className="form-group"><label className="form-label">Slot Interval (minutes)</label><input type="number" className="input" min={5} max={120} required value={form.slotIntervalMinutes ?? 15} onChange={(e) => setForm({ ...form, slotIntervalMinutes: e.target.value })} /></div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18, fontSize: '0.9rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={Boolean(form.reminderEmailEnabled)} onChange={(e) => setForm({ ...form, reminderEmailEnabled: e.target.checked })} />
            Enable automated 24h &amp; 1h email reminders
          </label>
          <button type="submit" className="btn btn-dark" disabled={saving}><Save size={15} /> {saving ? 'Saving...' : 'Save Settings'}</button>
        </form>
      </div>
    </>
  );
}
