import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Globe,
  RefreshCw,
  Save,
  Search,
  Stethoscope,
  X,
  XCircle,
} from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { COMMON_TIMEZONES, formatCurrency, formatInTimezone, getNextDays } from '../../utils/date';
import { getInitials, getRelativeCountdown } from '../../utils/format';
import { downloadBookingIcs } from '../../utils/ics';

const DAYS = getNextDays(14);

export function PatientHome() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/bookings/me')
      .then((res) => setBookings(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const upcoming = bookings
    .filter((b) => b.status === 'CONFIRMED' && new Date(b.startAt).getTime() > Date.now())
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;
  const cancelledCount = bookings.filter((b) => b.status === 'CANCELLED').length;
  const pendingReminders = bookings.reduce(
    (sum, b) => sum + (b.reminders?.filter((r) => r.status === 'PENDING' || r.status === 'RETRY').length || 0),
    0
  );
  const nextAppt = upcoming[0];

  return (
    <>
      <div className="banner patient">
        <div>
          <h2>Welcome back, {user?.name?.split(' ')[0]}!</h2>
          <p>Manage your appointments, view reminders, and book visits anytime in {tz}.</p>
        </div>
        <Link to="/book" className="btn btn-white">
          <CalendarPlus size={16} /> Book Appointment
        </Link>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Upcoming Visits</div>
          <div className="stat-value">{upcoming.length}</div>
          <div className="stat-sub">Confirmed &amp; scheduled</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Reminders</div>
          <div className="stat-value">{pendingReminders}</div>
          <div className="stat-sub">24h &amp; 1h email alerts</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Completed Visits</div>
          <div className="stat-value">{completedCount}</div>
          <div className="stat-sub">Past consultations</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Cancelled</div>
          <div className="stat-value">{cancelledCount}</div>
          <div className="stat-sub">Total cancelled</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Next Appointment</h3>
            <Link to="/appointments" className="muted" style={{ color: 'var(--primary)', fontWeight: 600 }}>
              View all →
            </Link>
          </div>
          {loading ? (
            <p className="muted">Loading...</p>
          ) : nextAppt ? (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="badge badge-confirmed">{getRelativeCountdown(nextAppt.startAt)}</span>
                <span className="mono muted">#{nextAppt.id}</span>
              </div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 4 }}>{nextAppt.serviceName}</div>
              <div className="muted" style={{ marginBottom: 12 }}>
                {nextAppt.providerName} · {nextAppt.providerSpecialty}
              </div>
              <div className="summary-list">
                <div className="summary-row"><span>When ({tz})</span><strong>{formatInTimezone(nextAppt.startAt, tz)}</strong></div>
                <div className="summary-row"><span>Duration</span><strong>{nextAppt.durationMinutes} min</strong></div>
                <div className="summary-row"><span>Fee</span><strong>{formatCurrency(nextAppt.totalPrice)}</strong></div>
              </div>
              <div className="actions-row">
                {nextAppt.reminders?.map((r) => (
                  <span key={r.id} className={`badge badge-${r.status.toLowerCase()}`}>
                    <Bell size={11} /> {r.type === 'REMINDER_24H' ? '24h' : '1h'}: {r.status}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <p>No upcoming appointments scheduled.</p>
              <Link to="/book" className="btn btn-primary btn-sm">Book Your Next Visit</Link>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Quick Actions</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link to="/book" className="choice-card" style={{ padding: 14 }}>
              <div className="choice-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <CalendarPlus size={18} color="#0f766e" /> Book a New Appointment
                </span>
                <span>→</span>
              </div>
              <p className="choice-desc">Browse treatments, pick a doctor, and reserve an open slot.</p>
            </Link>
            <Link to="/doctors" className="choice-card" style={{ padding: 14 }}>
              <div className="choice-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Stethoscope size={18} color="#0f766e" /> Browse Clinic Doctors
                </span>
                <span>→</span>
              </div>
              <p className="choice-desc">View specialties, consultation fees, and offered services.</p>
            </Link>
            <Link to="/profile" className="choice-card" style={{ padding: 14 }}>
              <div className="choice-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Globe size={18} color="#0f766e" /> Profile &amp; Timezone Preferences
                </span>
                <span>→</span>
              </div>
              <p className="choice-desc">Current display timezone: <strong>{tz}</strong></p>
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

export function PatientBook() {
  const { user, settings } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preServiceId = searchParams.get('serviceId');
  const preProviderId = searchParams.get('providerId');

  const [step, setStep] = useState(1);
  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [slots, setSlots] = useState([]);

  const [selectedService, setSelectedService] = useState(null);
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [selectedDate, setSelectedDate] = useState(DAYS[1]?.value || DAYS[0].value);
  const [timezone, setTimezone] = useState(user?.timezone || settings.defaultTimezone || 'Asia/Kolkata');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(true);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(null);

  useEffect(() => {
    api.get('/services')
      .then((res) => {
        setServices(res.data);
        if (preServiceId) {
          const match = res.data.find((s) => String(s.id) === String(preServiceId));
          if (match) {
            setSelectedService(match);
            setStep(2);
          }
        }
      })
      .finally(() => setLoading(false));
  }, [preServiceId]);

  useEffect(() => {
    if (!selectedService) return;
    setSelectedProvider(null);
    setSelectedSlot(null);
    api.get('/providers', { params: { serviceId: selectedService.id } })
      .then((res) => {
        setProviders(res.data);
        if (preProviderId) {
          const p = res.data.find((item) => String(item.id) === String(preProviderId));
          if (p) {
            setSelectedProvider(p);
            setStep(3);
          }
        }
      });
  }, [selectedService, preProviderId]);

  useEffect(() => {
    if (!selectedService || !selectedProvider || !selectedDate) return;
    setSlotsLoading(true);
    setSelectedSlot(null);
    setError('');
    api.get('/slots', {
      params: {
        providerId: selectedProvider.id,
        serviceId: selectedService.id,
        date: selectedDate,
        timezone,
      },
    })
      .then((res) => setSlots(res.data.slots || []))
      .catch((err) => {
        setSlots([]);
        setError(getApiError(err, 'Unable to load slots.'));
      })
      .finally(() => setSlotsLoading(false));
  }, [selectedService, selectedProvider, selectedDate, timezone]);

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post('/bookings', {
        providerId: selectedProvider.id,
        serviceId: selectedService.id,
        startAt: selectedSlot.startAt,
        notes,
      });
      // Immediately route patient to the payment checkout page so payment credits the doctor's account
      navigate(`/payment/${res.data.id}`);
    } catch (err) {
      setError(getApiError(err, 'Booking failed.'));
      if (err.response?.status === 409) {
        setSelectedSlot(null);
        setStep(3);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <div className="card" style={{ maxWidth: 640, margin: '20px auto', textAlign: 'center', padding: 34 }}>
        <CheckCircle2 size={50} color="#0f766e" style={{ marginBottom: 12 }} />
        <h2 style={{ margin: '0 0 6px' }}>Booking Confirmed!</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Appointment #{confirmed.id} is secured with automatic 24h &amp; 1h reminders.
        </p>
        <div className="summary-list" style={{ textAlign: 'left', marginTop: 20 }}>
          <div className="summary-row"><span>Service</span><strong>{confirmed.serviceName}</strong></div>
          <div className="summary-row"><span>Doctor</span><strong>{confirmed.providerName}</strong></div>
          <div className="summary-row"><span>Date &amp; Time ({timezone})</span><strong>{formatInTimezone(confirmed.startAt, timezone)}</strong></div>
          <div className="summary-row"><span>UTC Record</span><strong className="mono">{confirmed.startAt}</strong></div>
          <div className="summary-row"><span>Fee</span><strong>{formatCurrency(confirmed.totalPrice)}</strong></div>
        </div>
        <div className="actions-row" style={{ justifyContent: 'center' }}>
          <Link to="/appointments" className="btn btn-primary">Go to My Appointments</Link>
          <button type="button" className="btn btn-secondary" onClick={() => { setConfirmed(null); setSelectedService(null); setSelectedProvider(null); setSelectedSlot(null); setNotes(''); setStep(1); }}>
            Book Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Book an Appointment</h1>
          <p>Select a service, doctor, and live open time slot.</p>
        </div>
      </div>

      <div className="stepper">
        {[
          { num: 1, title: 'Service', sub: selectedService?.name || 'Choose care type' },
          { num: 2, title: 'Doctor', sub: selectedProvider?.name || 'Pick specialist' },
          { num: 3, title: 'Date & Time', sub: selectedSlot ? selectedSlot.displayStart : 'Pick slot' },
          { num: 4, title: 'Confirm', sub: 'Review & book' },
        ].map((item) => (
          <button
            key={item.num}
            type="button"
            disabled={(item.num === 2 && !selectedService) || (item.num === 3 && !selectedProvider) || (item.num === 4 && !selectedSlot)}
            className={`step-btn ${step === item.num ? 'active' : step > item.num ? 'done' : ''}`}
            onClick={() => setStep(item.num)}
          >
            <span className="step-num">{step > item.num ? '✓' : item.num}</span>
            <div>
              <div className="step-label">{item.title}</div>
              <div className="step-sub">{item.sub}</div>
            </div>
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {step === 1 && (
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 16 }}>Step 1: Choose a Service</h2>
          {loading ? <p className="muted">Loading services...</p> : (
            <div className="grid-3">
              {services.map((svc) => (
                <button key={svc.id} type="button" className={`choice-card ${selectedService?.id === svc.id ? 'selected' : ''}`} onClick={() => { setSelectedService(svc); setStep(2); }}>
                  <div className="choice-title">{svc.name}</div>
                  <p className="choice-desc">{svc.description}</p>
                  <div className="choice-footer">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={14} /> {svc.durationMinutes} min</span>
                    <span className="price-tag">{formatCurrency(svc.price)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {step === 2 && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Step 2: Choose a Doctor for {selectedService?.name}</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(1)}><ArrowLeft size={14} /> Change Service</button>
          </div>
          <div className="grid-3">
            {providers.map((prov) => (
              <button key={prov.id} type="button" className={`choice-card ${selectedProvider?.id === prov.id ? 'selected' : ''}`} onClick={() => { setSelectedProvider(prov); setStep(3); }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="avatar doctor sm">{getInitials(prov.name)}</span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{prov.name}</div>
                    <span className="badge badge-indigo">{prov.specialty}</span>
                  </div>
                </div>
                <p className="choice-desc">{prov.bio}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Step 3: Pick Date &amp; Time Slot</h2>
              <span className="muted">{selectedService?.name} ({selectedService?.durationMinutes} min) with {selectedProvider?.name}</span>
            </div>
            <div className="actions-row">
              <select className="select" style={{ width: 'auto', padding: '6px 10px' }} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                {COMMON_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
              </select>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(2)}><ArrowLeft size={14} /> Change Doctor</button>
            </div>
          </div>

          <div className="date-strip">
            {DAYS.map((d) => (
              <button key={d.value} type="button" className={`date-chip ${selectedDate === d.value ? 'selected' : ''}`} onClick={() => setSelectedDate(d.value)}>
                <span className="wd">{d.weekday}</span>
                <span className="dy">{d.day}</span>
                <span className="mo">{d.month}</span>
              </button>
            ))}
          </div>

          <div className="form-group" style={{ maxWidth: 220 }}>
            <label className="form-label">Or pick any date</label>
            <input type="date" className="input" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
          </div>

          <h3 style={{ fontSize: '0.94rem', margin: '18px 0 10px', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={16} color="#0f766e" /> Available slots ({slots.length})
          </h3>
          {slotsLoading ? <p className="muted">Generating live slots...</p> : slots.length === 0 ? (
            <div className="empty-state">No open slots on this date. Please select another day.</div>
          ) : (
            <div className="slot-grid">
              {slots.map((slot) => (
                <button key={slot.startAt} type="button" className={`slot-btn ${selectedSlot?.startAt === slot.startAt ? 'selected' : ''}`} title={`UTC: ${slot.startAt}`} onClick={() => { setSelectedSlot(slot); setStep(4); }}>
                  {slot.displayStart}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {step === 4 && selectedSlot && (
        <div className="card" style={{ maxWidth: 660, margin: '0 auto' }}>
          <div className="card-header">
            <h2 className="card-title">Step 4: Review &amp; Confirm</h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(3)}><ArrowLeft size={14} /> Change Slot</button>
          </div>
          <div className="summary-list">
            <div className="summary-row"><span>Service</span><strong>{selectedService.name} ({selectedService.durationMinutes}m)</strong></div>
            <div className="summary-row"><span>Doctor</span><strong>{selectedProvider.name} · {selectedProvider.specialty}</strong></div>
            <div className="summary-row"><span>Time ({timezone})</span><strong>{formatInTimezone(selectedSlot.startAt, timezone)}</strong></div>
            <div className="summary-row"><span>Stored in UTC</span><strong className="mono">{selectedSlot.startAt}</strong></div>
            <div className="summary-row"><span>Fee</span><strong className="price-tag">{formatCurrency(selectedService.price)}</strong></div>
          </div>
          <div className="form-group">
            <label className="form-label">Notes for the doctor (optional)</label>
            <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Describe symptoms or questions..." />
          </div>
          <div className="alert alert-info">
            <Clock size={16} /> Next step: Pay securely to <strong>{selectedProvider.name}&apos;s account</strong>. Their assistant will confirm &amp; schedule your requested slot.
          </div>
          <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setStep(3)}>Back</button>
            <button type="button" className="btn btn-primary" disabled={submitting} onClick={handleConfirm}>
              {submitting ? 'Holding Slot...' : `Proceed to Payment (${formatCurrency(selectedService.price)})`}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function PatientAppointments() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';

  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [reschedDate, setReschedDate] = useState(DAYS[1]?.value || DAYS[0].value);
  const [reschedSlots, setReschedSlots] = useState([]);
  const [reschedSlot, setReschedSlot] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    api.get('/bookings/me')
      .then((res) => setBookings(res.data))
      .catch((err) => setError(getApiError(err, 'Could not load appointments.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!rescheduleTarget || !reschedDate) return;
    setReschedSlot(null);
    api.get('/slots', {
      params: { providerId: rescheduleTarget.providerId, serviceId: rescheduleTarget.serviceId, date: reschedDate, timezone: tz },
    })
      .then((res) => setReschedSlots(res.data.slots || []))
      .catch(() => setReschedSlots([]));
  }, [rescheduleTarget, reschedDate, tz]);

  const filtered = bookings.filter((b) => {
    if (filter !== 'ALL' && b.status !== filter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return b.serviceName.toLowerCase().includes(q) || b.providerName.toLowerCase().includes(q) || String(b.id).includes(q);
    }
    return true;
  });

  const confirmCancel = async () => {
    setBusy(true); setError(''); setSuccess('');
    try {
      await api.post(`/bookings/${cancelTarget.id}/cancel`, { reason: cancelReason });
      setSuccess(`Booking #${cancelTarget.id} cancelled.`);
      setCancelTarget(null); setCancelReason('');
      load();
    } catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  };

  const confirmReschedule = async () => {
    setBusy(true); setError(''); setSuccess('');
    try {
      await api.put(`/bookings/${rescheduleTarget.id}/reschedule`, { newStartAt: reschedSlot.startAt });
      setSuccess(`Booking #${rescheduleTarget.id} rescheduled and reminders updated.`);
      setRescheduleTarget(null); setReschedSlot(null);
      load();
    } catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My Appointments</h1>
          <p>Times shown in <strong>{tz}</strong> · Changes allowed up to {settings.cancellationWindowHours}h before visit.</p>
        </div>
        <Link to="/book" className="btn btn-primary"><CalendarPlus size={16} /> Book New</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="toolbar">
        <div className="filter-pills">
          {['ALL', 'PENDING_PAYMENT', 'PENDING_SCHEDULE', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((f) => (
            <button key={f} type="button" className={`filter-pill ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
              {f.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="search-box">
          <Search size={15} />
          <input className="input" placeholder="Search service, doctor, or ID..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {loading ? <div className="card"><p className="muted">Loading appointments...</p></div> : filtered.length === 0 ? (
        <div className="card empty-state">No appointments match this filter.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map((b) => (
            <div key={b.id} className="card">
              <div className="card-header" style={{ marginBottom: 10 }}>
                <div>
                  <span className="muted mono" style={{ marginRight: 8 }}>#{b.id}</span>
                  <strong style={{ fontSize: '1.03rem' }}>{b.serviceName}</strong>
                  <span className="muted" style={{ marginLeft: 8 }}>with {b.providerName}</span>
                </div>
                <span className={`badge badge-${b.status.toLowerCase()}`}>{b.status.replace('_', ' ')}</span>
              </div>
              <div className="form-row" style={{ gap: 16 }}>
                <div>
                  <div className="muted">Date &amp; Time ({tz})</div>
                  <strong>{formatInTimezone(b.startAt, tz)}</strong>
                  <div className="muted mono">UTC: {b.startAt}</div>
                </div>
                <div>
                  <div className="muted">Duration &amp; Payment</div>
                  <strong>{b.durationMinutes} min · {formatCurrency(b.totalPrice)}</strong>
                  <div>
                    <span className={`badge badge-${(b.paymentStatus || 'UNPAID').toLowerCase()}`} style={{ marginTop: 4 }}>
                      {b.paymentStatus || 'UNPAID'}
                    </span>
                    {b.transactionRef && <span className="muted mono" style={{ marginLeft: 6 }}>{b.transactionRef}</span>}
                  </div>
                </div>
                <div>
                  <div className="muted">Email Reminders</div>
                  <div className="actions-row" style={{ marginTop: 4 }}>
                    {b.reminders?.length ? b.reminders.map((r) => (
                      <span key={r.id} className={`badge badge-${r.status.toLowerCase()}`}>
                        {r.type === 'REMINDER_24H' ? '24h' : '1h'}: {r.status}
                      </span>
                    )) : <span className="muted">{b.status === 'PENDING_SCHEDULE' ? 'Scheduled after confirmation' : 'None'}</span>}
                  </div>
                </div>
              </div>
              {(b.status === 'PENDING_PAYMENT') && (
                <div className="actions-row" style={{ justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <span className="muted">Payment pending — slot held temporarily.</span>
                  <div className="actions-row">
                    <Link to={`/payment/${b.id}`} className="btn btn-primary btn-sm">Pay {formatCurrency(b.totalPrice)} Now</Link>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => setCancelTarget(b)}><XCircle size={13} /> Cancel</button>
                  </div>
                </div>
              )}
              {(b.status === 'PENDING_SCHEDULE') && (
                <div className="actions-row" style={{ justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <span className="muted">Paid to <strong>{b.doctorReceivingAccount}</strong>. Waiting for <strong>{b.assistantName || 'assistant'}</strong> to confirm your slot.</span>
                  <div className="actions-row">
                    <button type="button" className="btn btn-secondary btn-sm" disabled={!b.canModify} onClick={() => setRescheduleTarget(b)}><RefreshCw size={13} /> Change Time</button>
                  </div>
                </div>
              )}
              {b.status === 'CONFIRMED' && (
                <div className="actions-row" style={{ justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                  <span className="muted">{b.canModify ? 'Free reschedule / cancel available.' : `Locked within ${settings.cancellationWindowHours}h cutoff.`}</span>
                  <div className="actions-row">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => downloadBookingIcs(b, settings.clinicName)}
                    >
                      <Calendar size={13} /> Add to Calendar (.ics)
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={!b.canModify} onClick={() => setRescheduleTarget(b)}><RefreshCw size={13} /> Reschedule</button>
                    <button type="button" className="btn btn-danger btn-sm" disabled={!b.canModify} onClick={() => setCancelTarget(b)}><XCircle size={13} /> Cancel</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {cancelTarget && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Cancel Appointment #{cancelTarget.id}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCancelTarget(null)}><X size={15} /></button>
            </div>
            <p className="muted">Cancelling <strong>{cancelTarget.serviceName}</strong> on {formatInTimezone(cancelTarget.startAt, tz)} also cancels pending reminders.</p>
            <div className="form-group">
              <label className="form-label">Reason (optional)</label>
              <textarea className="textarea" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setCancelTarget(null)}>Keep</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={confirmCancel}>{busy ? 'Cancelling...' : 'Confirm Cancel'}</button>
            </div>
          </div>
        </div>
      )}

      {rescheduleTarget && (
        <div className="modal-backdrop">
          <div className="modal">
            <div className="modal-header">
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><CalendarClock size={18} color="#0f766e" /> Reschedule #{rescheduleTarget.id}</h3>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRescheduleTarget(null)}><X size={15} /></button>
            </div>
            <div className="form-group">
              <label className="form-label">New Date</label>
              <input type="date" className="input" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} />
            </div>
            <div className="slot-grid">
              {reschedSlots.map((slot) => (
                <button key={slot.startAt} type="button" className={`slot-btn ${reschedSlot?.startAt === slot.startAt ? 'selected' : ''}`} onClick={() => setReschedSlot(slot)}>
                  {slot.displayStart}
                </button>
              ))}
            </div>
            {reschedSlots.length === 0 && <p className="muted">No slots available on this date.</p>}
            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setRescheduleTarget(null)}>Close</button>
              <button type="button" className="btn btn-primary" disabled={!reschedSlot || busy} onClick={confirmReschedule}>{busy ? 'Saving...' : 'Save New Time'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function PatientDoctors() {
  const [providers, setProviders] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/providers').then((res) => setProviders(res.data));
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Our Doctors</h1>
          <p>Choose a specialist to view their services and book directly.</p>
        </div>
      </div>
      <div className="grid-3">
        {providers.map((doc) => (
          <div key={doc.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="avatar doctor">{getInitials(doc.name)}</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>{doc.name}</div>
                <span className="badge badge-indigo">{doc.specialty}</span>
              </div>
            </div>
            <p className="muted" style={{ margin: 0 }}>{doc.bio}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {doc.services?.map((s) => (
                <span key={s.id} className="badge badge-confirmed" style={{ background: 'var(--surface-muted)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}>
                  {s.name} · {formatCurrency(s.price)}
                </span>
              ))}
            </div>
            <div style={{ marginTop: 'auto', paddingTop: 10 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ width: '100%' }}
                onClick={() => navigate(`/book?serviceId=${doc.services?.[0]?.id || ''}&providerId=${doc.id}`)}
              >
                Book with {doc.name}
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export function PatientProfile() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '', timezone: user?.timezone || 'Asia/Kolkata' });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true); setMsg(''); setErr('');
    try {
      await updateProfile(form);
      setMsg('Profile & timezone preferences saved.');
    } catch (ex) {
      setErr(getApiError(ex, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Profile &amp; Preferences</h1>
          <p>Keep your contact details and display timezone up to date.</p>
        </div>
      </div>
      <div className="card" style={{ maxWidth: 560 }}>
        {msg && <div className="alert alert-success">{msg}</div>}
        {err && <div className="alert alert-error">{err}</div>}
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Email (login ID)</label>
            <input className="input" disabled value={user?.email || ''} />
          </div>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98200 00000" />
          </div>
          <div className="form-group">
            <label className="form-label">Preferred Timezone</label>
            <select className="select" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })}>
              {COMMON_TIMEZONES.map((z) => <option key={z.value} value={z.value}>{z.label}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Save size={15} /> {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      </div>
    </>
  );
}
