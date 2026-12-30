import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatInTimezone } from '../../utils/date';

export default function PatientNotifications() {
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/notifications')
      .then((res) => setItems(res.data))
      .catch((err) => setError(getApiError(err, 'Unable to load notifications.')))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    load();
  };

  const unread = items.filter((n) => !n.read).length;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p>Confirmations, payment updates, reminders, and schedule changes in one place.</p>
        </div>
        {unread > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
            <CheckCheck size={14} /> Mark All Read ({unread})
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <p className="muted">Loading notifications...</p>
        ) : items.length === 0 ? (
          <div className="empty-state">No notifications yet. Booking confirmations and reminders will appear here.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: 15,
                  borderRadius: 12,
                  border: `1px solid ${n.read ? 'var(--border)' : 'var(--primary-border)'}`,
                  background: n.read ? 'var(--surface)' : 'var(--primary-soft)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <span className="bento-icon" style={{ width: 36, height: 36, borderRadius: 10 }}>
                    <Bell size={16} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                      {n.title}
                      {!n.read && <span className="badge badge-confirmed">NEW</span>}
                    </div>
                    <div className="muted" style={{ color: 'var(--text-muted)', marginTop: 2 }}>{n.message}</div>
                    <div className="muted mono" style={{ fontSize: '0.73rem', marginTop: 4 }}>{formatInTimezone(n.createdAt, tz)}</div>
                  </div>
                </div>
                {!n.read && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => markRead(n.id)}>
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
