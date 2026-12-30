import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarOff,
  CheckCircle2,
  Clock,
  FileText,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import api, { getApiError } from '../../api/client';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatInTimezone, toUtcIsoFromLocalInput } from '../../utils/date';
import { getInitials, getRelativeCountdown, isSameDayInTimezone } from '../../utils/format';

const WEEKDAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

function useDoctorData() {
  const { user } = useAuth();
  const [providerId, setProviderId] = useState(user?.providerId || null);
  const [bookings, setBookings] = useState([]);
  const [timeOffs, setTimeOffs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role === 'ADMIN' && !providerId) {
      api.get('/providers').then((res) => {
        if (res.data.length) setProviderId(res.data[0].id);
      });
    } else if (user?.providerId) {
      setProviderId(user.providerId);
    }
  }, [user, providerId]);

  const reload = () => {
    if (user?.role === 'ADMIN') {
      api.get('/bookings')
        .then((res) => setBookings(providerId ? res.data.filter((b) => b.providerId === Number(providerId)) : res.data))
        .catch((err) => setError(getApiError(err)));
    } else {
      api.get('/bookings/provider')
        .then((res) => setBookings(res.data))
        .catch((err) => setError(getApiError(err)));
    }
    if (providerId) {
      api.get(`/providers/${providerId}/time-off`)
        .then((res) => setTimeOffs(res.data))
        .catch(() => {});
    }
  };

  useEffect(() => { reload(); }, [providerId]);

  return { providerId, bookings, timeOffs, error, setError, reload };
}

export function DoctorHome() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';
  const { bookings, timeOffs, reload } = useDoctorData();

  const awaitingSchedule = bookings.filter((b) => b.status === 'PENDING_SCHEDULE');
  const todayList = bookings.filter((b) => isSameDayInTimezone(b.startAt, tz) && b.status === 'CONFIRMED');
  const upcoming = bookings
    .filter((b) => b.status === 'CONFIRMED' && new Date(b.startAt).getTime() > Date.now())
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const completed = bookings.filter((b) => b.status === 'COMPLETED').length;
  const uniquePatients = new Set(bookings.map((b) => b.customerId)).size;
  const nextPatient = upcoming[0];

  const markStatus = async (id, status) => {
    await api.patch(`/bookings/${id}/status`, { status });
    reload();
  };

  return (
    <>
      <div className="banner doctor">
        <div>
          {user?.doctorCode && (
            <span className="mono" style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', fontSize: '0.75rem', fontWeight: 600, marginBottom: 8 }}>
              Staff ID: {user.doctorCode}
            </span>
          )}
          <h2>Good day, {user?.name}</h2>
          <p>Review your upcoming patient queue, clinical notes, and schedule rules ({tz}).</p>
        </div>
        <Link to="/schedule" className="btn btn-outline-white">
          <Clock size={16} /> Manage Hours &amp; Breaks
        </Link>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Awaiting Assistant Schedule</div>
          <div className="stat-value" style={{ color: '#b45309' }}>{awaitingSchedule.length}</div>
          <div className="stat-sub">Paid &amp; ready to confirm</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Today&apos;s Queue</div>
          <div className="stat-value">{todayList.length}</div>
          <div className="stat-sub">Confirmed today</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Upcoming Confirmed</div>
          <div className="stat-value">{upcoming.length}</div>
          <div className="stat-sub">Future appointments</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed Visits</div>
          <div className="stat-value">{completed}</div>
          <div className="stat-sub">Across {uniquePatients} patients</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Time-Off Blocks</div>
          <div className="stat-value">{timeOffs.length}</div>
          <div className="stat-sub">Upcoming leaves</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Next Scheduled Patient</h3>
            <Link to="/appointments" className="muted" style={{ color: 'var(--doctor)', fontWeight: 600 }}>
              Full queue →
            </Link>
          </div>
          {nextPatient ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="badge badge-indigo">{getRelativeCountdown(nextPatient.startAt)}</span>
                <span className="mono muted">#{nextPatient.id}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <span className="avatar">{getInitials(nextPatient.customerName)}</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{nextPatient.customerName}</div>
                  <div className="muted">{nextPatient.customerEmail}</div>
                </div>
              </div>
              <div className="summary-list">
                <div className="summary-row"><span>Treatment</span><strong>{nextPatient.serviceName} ({nextPatient.durationMinutes}m)</strong></div>
                <div className="summary-row"><span>Time ({tz})</span><strong>{formatInTimezone(nextPatient.startAt, tz)}</strong></div>
                {nextPatient.notes && <div className="summary-row"><span>Patient Note</span><strong>{nextPatient.notes}</strong></div>}
              </div>
              <div className="actions-row">
                <button type="button" className="btn btn-doctor btn-sm" onClick={() => markStatus(nextPatient.id, 'COMPLETED')}>
                  <CheckCircle2 size={14} /> Mark Completed
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => markStatus(nextPatient.id, 'NO_SHOW')}>
                  No Show
                </button>
              </div>
            </div>
          ) : (
            <div className="empty-state">No upcoming appointments in your queue.</div>
          )}
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Clinical Shortcuts</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link to="/appointments" className="choice-card" style={{ padding: 14 }}>
              <div className="choice-title"><span>Patient Queue &amp; Visit Notes</span><span>→</span></div>
              <p className="choice-desc">Update appointment statuses and save clinical consultation notes.</p>
            </Link>
            <Link to="/schedule" className="choice-card" style={{ padding: 14 }}>
              <div className="choice-title"><span>Weekly Hours &amp; Lunch Breaks</span><span>→</span></div>
              <p className="choice-desc">Toggle working days and adjust shift hours dynamically.</p>
            </Link>
            <Link to="/leave" className="choice-card" style={{ padding: 14 }}>
              <div className="choice-title"><span>Block Leave / Time Off</span><span>→</span></div>
              <p className="choice-desc">Prevent patients from booking during holidays or conferences.</p>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

export function DoctorAppointments() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';
  const { bookings, error, setError, reload } = useDoctorData();

  const [filter, setFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'calendar'
  const [query, setQuery] = useState('');
  const [success, setSuccess] = useState('');
  const [notesTarget, setNotesTarget] = useState(null);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = bookings.filter((b) => {
    if (filter === 'TODAY' && !isSameDayInTimezone(b.startAt, tz)) return false;
    if (filter !== 'ALL' && filter !== 'TODAY' && b.status !== filter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return b.customerName.toLowerCase().includes(q) || b.customerEmail.toLowerCase().includes(q) || b.serviceName.toLowerCase().includes(q);
    }
    return true;
  });

  const updateStatus = async (id, status) => {
    setError(''); setSuccess('');
    try {
      await api.patch(`/bookings/${id}/status`, { status });
      setSuccess(`Appointment #${id} updated to ${status}.`);
      reload();
    } catch (err) { setError(getApiError(err)); }
  };

  const confirmSchedule = async (id) => {
    setError(''); setSuccess('');
    try {
      await api.post(`/bookings/${id}/confirm-schedule`, {});
      setSuccess(`Appointment #${id} confirmed & scheduled! 24h & 1h reminders are now active.`);
      reload();
    } catch (err) { setError(getApiError(err)); }
  };

  const declineAndRefund = async (id) => {
    setError(''); setSuccess('');
    try {
      await api.post(`/bookings/${id}/refund`, { reason: 'Requested slot unavailable; refunded by assistant.' });
      setSuccess(`Appointment #${id} declined & payment marked REFUNDED.`);
      reload();
    } catch (err) { setError(getApiError(err)); }
  };

  const saveClinicalNotes = async () => {
    setSaving(true); setError(''); setSuccess('');
    try {
      await api.patch(`/bookings/${notesTarget.id}/clinical-notes`, { clinicalNotes });
      setSuccess(`Clinical notes saved for appointment #${notesTarget.id}.`);
      setNotesTarget(null);
      reload();
    } catch (err) { setError(getApiError(err)); }
    finally { setSaving(false); }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Appointments &amp; Patient Queue</h1>
          <p>Times in <strong>{tz}</strong> · Click Notes to record private consultation summaries.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="toolbar">
        <div className="filter-pills">
          {['ALL', 'PENDING_SCHEDULE', 'TODAY', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((f) => (
            <button key={f} type="button" className={`filter-pill ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
              {f.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="actions-row">
          <div className="filter-pills">
            <button type="button" className={`filter-pill ${viewMode === 'table' ? 'active' : ''}`} onClick={() => setViewMode('table')}>
              Table
            </button>
            <button type="button" className={`filter-pill ${viewMode === 'calendar' ? 'active' : ''}`} onClick={() => setViewMode('calendar')}>
              Calendar
            </button>
          </div>
          <div className="search-box">
            <Search size={15} />
            <input className="input" placeholder="Search patient or service..." value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <div className="card">
          <div className="calendar-week-grid">
            {Array.from({ length: 7 }, (_, offset) => {
              const d = new Date();
              d.setDate(d.getDate() + offset);
              const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(d);
              const dayEvents = filtered
                .filter((b) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(b.startAt)) === dateKey)
                .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
              return (
                <div key={dateKey} className="calendar-day-col">
                  <div className="calendar-day-head">
                    {d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </div>
                  {dayEvents.length === 0 ? (
                    <span className="muted" style={{ fontSize: '0.74rem' }}>No visits</span>
                  ) : dayEvents.map((ev) => (
                    <div key={ev.id} className={`calendar-event ${ev.status.toLowerCase()}`}>
                      <div style={{ fontWeight: 700 }}>{ev.customerName}</div>
                      <div className="muted" style={{ fontSize: '0.72rem' }}>{ev.serviceName}</div>
                      <div className="mono" style={{ fontSize: '0.7rem', marginTop: 3 }}>
                        {new Intl.DateTimeFormat('en-IN', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(ev.startAt))}
                      </div>
                      <span className={`badge badge-${ev.status.toLowerCase()}`} style={{ marginTop: 4, fontSize: '0.62rem' }}>
                        {ev.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
      <div className="card">
        {filtered.length === 0 ? (
          <div className="empty-state">No appointments match your filter.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>ID</th><th>Patient</th><th>Service</th><th>When ({tz})</th><th>Status</th><th>Clinical Notes</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td className="mono">#{b.id}</td>
                    <td>
                      <strong>{b.customerName}</strong>
                      <div className="muted">{b.customerEmail}</div>
                    </td>
                    <td>{b.serviceName}<div className="muted">{b.durationMinutes}m · {formatCurrency(b.totalPrice)}</div></td>
                    <td>{formatInTimezone(b.startAt, tz)}<div className="muted mono">{b.startAt}</div></td>
                    <td>
                      <span className={`badge badge-${b.status.toLowerCase()}`}>{b.status.replace('_', ' ')}</span>
                      <div style={{ marginTop: 4 }}>
                        <span className={`badge badge-${(b.paymentStatus || 'UNPAID').toLowerCase()}`}>{b.paymentStatus || 'UNPAID'}</span>
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => { setNotesTarget(b); setClinicalNotes(b.clinicalNotes || ''); }}
                      >
                        <FileText size={13} /> {b.clinicalNotes ? 'Edit Notes' : 'Add Notes'}
                      </button>
                    </td>
                    <td>
                      {b.status === 'PENDING_SCHEDULE' && b.paymentStatus === 'PAID' && (
                        <div className="actions-row">
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => confirmSchedule(b.id)}>
                            Confirm &amp; Schedule
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => declineAndRefund(b.id)}>
                            Decline &amp; Refund
                          </button>
                        </div>
                      )}
                      {b.status === 'CONFIRMED' && (
                        <div className="actions-row">
                          <button type="button" className="btn btn-doctor btn-sm" onClick={() => updateStatus(b.id, 'COMPLETED')}>Complete</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateStatus(b.id, 'NO_SHOW')}>No Show</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {notesTarget && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Clinical Notes — #{notesTarget.id} ({notesTarget.customerName})</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNotesTarget(null)}><X size={15} /></button>
            </div>
            {notesTarget.notes && (
              <div className="alert alert-info">
                <strong>Patient Note:</strong> {notesTarget.notes}
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Doctor&apos;s Consultation Summary / Prescription Notes</label>
              <textarea
                className="textarea"
                style={{ minHeight: 130 }}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Observations, vitals, prescribed medication, follow-up date..."
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setNotesTarget(null)}>Cancel</button>
              <button type="button" className="btn btn-doctor" disabled={saving} onClick={saveClinicalNotes}>
                <Save size={14} /> {saving ? 'Saving...' : 'Save Notes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function DoctorSchedule() {
  const { settings } = useAuth();
  const { providerId, error, setError } = useDoctorData();

  const [days, setDays] = useState(
    WEEKDAYS.map((day) => ({
      dayOfWeek: day,
      enabled: day !== 'SUNDAY',
      workStart: '09:00',
      workEnd: '18:00',
      hasBreak: day !== 'SUNDAY',
      breakStart: '13:00',
      breakEnd: '14:00',
    }))
  );
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!providerId) return;
    api.get(`/providers/${providerId}/availability`).then((res) => {
      const rules = res.data || [];
      setDays(WEEKDAYS.map((day) => {
        const work = rules.find((r) => r.dayOfWeek === day && r.ruleType === 'WORKING');
        const brk = rules.find((r) => r.dayOfWeek === day && r.ruleType === 'BREAK');
        return {
          dayOfWeek: day,
          enabled: Boolean(work),
          workStart: work ? work.startTime.slice(0, 5) : '09:00',
          workEnd: work ? work.endTime.slice(0, 5) : '18:00',
          hasBreak: Boolean(brk),
          breakStart: brk ? brk.startTime.slice(0, 5) : '13:00',
          breakEnd: brk ? brk.endTime.slice(0, 5) : '14:00',
        };
      }));
    });
  }, [providerId]);

  const updateDay = (idx, field, value) => {
    setDays((prev) => prev.map((d, i) => (i === idx ? { ...d, [field]: value } : d)));
  };

  const saveSchedule = async () => {
    setSaving(true); setError(''); setSuccess('');
    try {
      const rules = [];
      for (const d of days) {
        if (!d.enabled) continue;
        rules.push({ dayOfWeek: d.dayOfWeek, startTime: d.workStart, endTime: d.workEnd, ruleType: 'WORKING' });
        if (d.hasBreak) {
          rules.push({ dayOfWeek: d.dayOfWeek, startTime: d.breakStart, endTime: d.breakEnd, ruleType: 'BREAK' });
        }
      }
      await api.put(`/providers/${providerId}/availability`, { rules });
      setSuccess('Weekly working hours & lunch breaks saved! Booking slots updated immediately.');
    } catch (err) {
      setError(getApiError(err, 'Failed to save schedule.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Weekly Working Hours &amp; Breaks</h1>
          <p>Hours interpreted in clinic timezone (<strong>{settings.defaultTimezone}</strong>). Slots regenerate instantly after saving.</p>
        </div>
        <button type="button" className="btn btn-doctor" disabled={saving || !providerId} onClick={saveSchedule}>
          <Save size={15} /> {saving ? 'Saving...' : 'Save Weekly Schedule'}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {days.map((d, idx) => (
          <div key={d.dayOfWeek} className={`day-card ${d.enabled ? '' : 'off'}`}>
            <label className="toggle">
              <input type="checkbox" checked={d.enabled} onChange={(e) => updateDay(idx, 'enabled', e.target.checked)} />
              <span>{d.dayOfWeek.charAt(0) + d.dayOfWeek.slice(1).toLowerCase()}</span>
            </label>

            {d.enabled ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="muted">Shift:</span>
                  <input type="time" className="input" style={{ width: 125 }} value={d.workStart} onChange={(e) => updateDay(idx, 'workStart', e.target.value)} />
                  <span>–</span>
                  <input type="time" className="input" style={{ width: 125 }} value={d.workEnd} onChange={(e) => updateDay(idx, 'workEnd', e.target.value)} />
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <input type="checkbox" checked={d.hasBreak} onChange={(e) => updateDay(idx, 'hasBreak', e.target.checked)} />
                  Break
                </label>

                {d.hasBreak && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="time" className="input" style={{ width: 125 }} value={d.breakStart} onChange={(e) => updateDay(idx, 'breakStart', e.target.value)} />
                    <span>–</span>
                    <input type="time" className="input" style={{ width: 125 }} value={d.breakEnd} onChange={(e) => updateDay(idx, 'breakEnd', e.target.value)} />
                  </div>
                )}
              </div>
            ) : (
              <span className="muted">Closed / Day Off</span>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

export function DoctorLeave() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';
  const { providerId, timeOffs, error, setError, reload } = useDoctorData();

  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [success, setSuccess] = useState('');

  const addLeave = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    try {
      await api.post(`/providers/${providerId}/time-off`, {
        startAt: toUtcIsoFromLocalInput(start),
        endAt: toUtcIsoFromLocalInput(end),
        reason,
      });
      setStart(''); setEnd(''); setReason('');
      setSuccess('Time off blocked (stored in UTC).');
      reload();
    } catch (err) { setError(getApiError(err)); }
  };

  const removeLeave = async (id) => {
    setError('');
    try {
      await api.delete(`/providers/${providerId}/time-off/${id}`);
      reload();
    } catch (err) { setError(getApiError(err)); }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Time Off &amp; Leave Management</h1>
          <p>Block dates when you are unavailable for appointments.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Schedule Leave Block</h3>
          <form onSubmit={addLeave}>
            <div className="form-group">
              <label className="form-label">Start Date &amp; Time</label>
              <input type="datetime-local" className="input" required value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">End Date &amp; Time</label>
              <input type="datetime-local" className="input" required value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Reason</label>
              <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Medical conference, personal leave..." />
            </div>
            <button type="submit" className="btn btn-doctor"><Plus size={15} /> Block Time Off</button>
          </form>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Upcoming Time Off ({timeOffs.length})</h3>
          {timeOffs.length === 0 ? (
            <div className="empty-state">No leave blocks scheduled.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {timeOffs.map((t) => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 14, border: '1px solid var(--border)', borderRadius: 10 }}>
                  <div>
                    <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <CalendarOff size={15} color="#4338ca" /> {t.reason || 'Unavailable'}
                    </div>
                    <div className="muted">{formatInTimezone(t.startAt, tz)} → {formatInTimezone(t.endAt, tz)}</div>
                    <div className="muted mono">UTC: {t.startAt}</div>
                  </div>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => removeLeave(t.id)}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export function DoctorPatients() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';
  const { bookings } = useDoctorData();

  const map = new Map();
  bookings.forEach((b) => {
    const existing = map.get(b.customerId) || {
      id: b.customerId,
      name: b.customerName,
      email: b.customerEmail,
      visits: 0,
      completed: 0,
      lastVisit: b.startAt,
      lastService: b.serviceName,
    };
    existing.visits += 1;
    if (b.status === 'COMPLETED') existing.completed += 1;
    if (new Date(b.startAt) > new Date(existing.lastVisit)) {
      existing.lastVisit = b.startAt;
      existing.lastService = b.serviceName;
    }
    map.set(b.customerId, existing);
  });
  const patients = Array.from(map.values());

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My Patients</h1>
          <p>Patients who have booked consultations with you.</p>
        </div>
      </div>

      <div className="card">
        {patients.length === 0 ? (
          <div className="empty-state">No patient records yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Patient</th><th>Total Bookings</th><th>Completed</th><th>Latest Service</th><th>Latest Date ({tz})</th></tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="avatar sm">{getInitials(p.name)}</span>
                        <div><strong>{p.name}</strong><div className="muted">{p.email}</div></div>
                      </div>
                    </td>
                    <td>{p.visits}</td>
                    <td>{p.completed}</td>
                    <td>{p.lastService}</td>
                    <td>{formatInTimezone(p.lastVisit, tz)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

export function DoctorSecurity() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg(''); setErr('');
    if (newPassword !== confirmPassword) {
      setErr('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await api.put('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMsg('Password updated successfully!');
    } catch (ex) {
      setErr(getApiError(ex, 'Could not change password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Account &amp; Security</h1>
          <p>
            {user?.doctorCode && <>Doctor ID: <strong className="mono">{user.doctorCode}</strong> · </>}
            Email: <strong>{user?.email}</strong>
          </p>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 520 }}>
        {msg && <div className="alert alert-success">{msg}</div>}
        {err && <div className="alert alert-error">{err}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Current / Temporary Password</label>
            <PasswordInput required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label">New Password</label>
            <PasswordInput required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Minimum 8 characters" />
          </div>
          <div className="form-group">
            <label className="form-label">Confirm New Password</label>
            <PasswordInput required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-doctor" disabled={saving}>
            <Save size={14} /> {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </>
  );
}
