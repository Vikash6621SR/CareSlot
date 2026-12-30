import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IndianRupee, Save, Wallet } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatInTimezone } from '../../utils/date';

export default function DoctorEarnings() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';

  const [providerId, setProviderId] = useState(user?.providerId || null);
  const [data, setData] = useState(null);
  const [form, setForm] = useState({
    upiId: '',
    accountHolderName: '',
    bankName: '',
    accountLast4: '',
    ifscCode: '',
    assistantName: '',
    assistantEmail: '',
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (user?.role === 'ADMIN' && !providerId) {
      api.get('/providers').then((res) => {
        if (res.data.length) setProviderId(res.data[0].id);
      });
    } else if (user?.providerId) {
      setProviderId(user.providerId);
    }
  }, [user, providerId]);

  const load = (pid) => {
    if (!pid) return;
    api.get(`/providers/${pid}/earnings`)
      .then((res) => {
        setData(res.data);
        const a = res.data.payoutAccount;
        setForm({
          upiId: a.upiId || '',
          accountHolderName: a.accountHolderName || '',
          bankName: a.bankName || '',
          accountLast4: a.accountLast4 || '',
          ifscCode: a.ifscCode || '',
          assistantName: a.assistantName || '',
          assistantEmail: a.assistantEmail || '',
        });
      })
      .catch((ex) => setErr(getApiError(ex, 'Unable to load earnings.')));
  };

  useEffect(() => { load(providerId); }, [providerId]);

  const saveAccount = async (e) => {
    e.preventDefault();
    setSaving(true); setMsg(''); setErr('');
    try {
      await api.put(`/providers/${providerId}/payout-account`, form);
      setMsg('Receiving bank/UPI account & assistant details updated!');
      load(providerId);
    } catch (ex) {
      setErr(getApiError(ex));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Payments &amp; Receiving Account</h1>
          <p>View incoming patient payments and configure where funds settle + who schedules appointments.</p>
        </div>
        <Link to="/appointments" className="btn btn-doctor btn-sm">
          Open Scheduling Queue →
        </Link>
      </div>

      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {data && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total Received</div>
            <div className="stat-value" style={{ color: '#0f766e' }}>{formatCurrency(data.totalReceived)}</div>
            <div className="stat-sub">{data.paidPaymentsCount} settled payments</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Awaiting Assistant Schedule</div>
            <div className="stat-value" style={{ color: '#b45309' }}>{data.awaitingScheduleCount}</div>
            <div className="stat-sub">Paid &amp; waiting confirmation</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Confirmed &amp; Paid</div>
            <div className="stat-value">{data.confirmedPaidCount}</div>
            <div className="stat-sub">Scheduled visits</div>
          </div>
        </div>
      )}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Receiving Account Settings */}
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Wallet size={18} color="#4338ca" />
            Receiving Account &amp; Assistant
          </h3>
          <form onSubmit={saveAccount}>
            <div className="form-group">
              <label className="form-label">Doctor UPI ID (shown to patients at checkout)</label>
              <input className="input mono" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="dr.priya@okhdfcbank" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Account Holder Name</label>
                <input className="input" value={form.accountHolderName} onChange={(e) => setForm({ ...form, accountHolderName: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Bank Name</label>
                <input className="input" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} placeholder="HDFC Bank" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Account Last 4 Digits</label>
                <input className="input mono" maxLength={10} value={form.accountLast4} onChange={(e) => setForm({ ...form, accountLast4: e.target.value })} placeholder="4821" />
              </div>
              <div className="form-group">
                <label className="form-label">IFSC Code</label>
                <input className="input mono" value={form.ifscCode} onChange={(e) => setForm({ ...form, ifscCode: e.target.value })} placeholder="HDFC0001234" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Scheduling Assistant Name</label>
                <input className="input" value={form.assistantName} onChange={(e) => setForm({ ...form, assistantName: e.target.value })} placeholder="Meera Nair (Assistant)" />
              </div>
              <div className="form-group">
                <label className="form-label">Assistant Email</label>
                <input type="email" className="input" value={form.assistantEmail} onChange={(e) => setForm({ ...form, assistantEmail: e.target.value })} placeholder="assistant@clinic.in" />
              </div>
            </div>
            <button type="submit" className="btn btn-doctor" disabled={saving}>
              <Save size={14} /> {saving ? 'Saving...' : 'Save Account Details'}
            </button>
          </form>
        </div>

        {/* Payments Ledger */}
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <IndianRupee size={18} color="#0f766e" />
            Incoming Payments Ledger
          </h3>
          {!data || data.payments.length === 0 ? (
            <div className="empty-state">No payments received yet.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Txn Ref</th><th>Patient</th><th>Method</th><th>Amount</th><th>Status</th><th>Date ({tz})</th></tr>
                </thead>
                <tbody>
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td><strong className="mono">{p.transactionRef}</strong><div className="muted">Booking #{p.bookingId}</div></td>
                      <td><strong>{p.customerName}</strong><div className="muted">{p.serviceName}</div></td>
                      <td>{p.paymentMethod}</td>
                      <td><strong>{formatCurrency(p.amount)}</strong></td>
                      <td><span className={`badge badge-${p.status.toLowerCase()}`}>{p.status}</span></td>
                      <td className="muted">{formatInTimezone(p.paidAt, tz)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
