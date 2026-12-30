import { useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatInTimezone } from '../../utils/date';

export default function AdminAuditLogs() {
  const { settings } = useAuth();
  const tz = settings.defaultTimezone || 'Asia/Kolkata';
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');

  const load = () => {
    api.get('/admin/audit-logs')
      .then((res) => setLogs(res.data))
      .catch((err) => setError(getApiError(err, 'Unable to load audit logs.')));
  };

  useEffect(() => { load(); }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Security &amp; Compliance Audit Log</h1>
          <p>Immutable trail of payment verifications, refunds, clinical note edits, and booking changes.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={load}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {logs.length === 0 ? (
          <div className="empty-state">
            <ShieldAlert size={28} style={{ marginBottom: 8, opacity: 0.6 }} />
            <div>No audit events recorded yet.</div>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>When ({tz})</th><th>Actor</th><th>Role</th><th>Action</th><th>Entity</th><th>Details</th></tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="muted mono">{formatInTimezone(l.createdAt, tz)}</td>
                    <td><strong>{l.actorEmail || 'SYSTEM'}</strong></td>
                    <td><span className="badge badge-indigo">{l.actorRole || 'SYSTEM'}</span></td>
                    <td><span className="badge badge-active mono">{l.action}</span></td>
                    <td className="mono">{l.entityType}#{l.entityId || '—'}</td>
                    <td className="muted">{l.details || '—'}</td>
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
