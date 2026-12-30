import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Building2, ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/format';

export default function PortalShell({
  portal, // 'patient' | 'doctor' | 'admin'
  portalLabel,
  portalIcon: PortalIcon,
  navItems,
  loginRedirect = '/login',
}) {
  const { user, settings, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeClinic, setActiveClinic] = useState(() => {
    if (portal !== 'admin') return null;
    try {
      const raw = localStorage.getItem('careslot_admin_active_clinic');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (portal !== 'admin') return;
    const sync = () => {
      try {
        const raw = localStorage.getItem('careslot_admin_active_clinic');
        setActiveClinic(raw ? JSON.parse(raw) : null);
      } catch {
        setActiveClinic(null);
      }
    };
    window.addEventListener('careslot-clinic-changed', sync);
    return () => window.removeEventListener('careslot-clinic-changed', sync);
  }, [portal]);

  const handleLogout = () => {
    if (portal === 'admin') {
      localStorage.removeItem('careslot_admin_active_clinic');
    }
    logout();
    navigate(loginRedirect);
  };

  return (
    <div className="portal-shell">
      <aside className={`sidebar ${portal} ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className={`brand-icon ${portal}`}>
            <PortalIcon size={20} />
          </span>
          <div>
            <span className="sidebar-brand-title">CareSlot</span>
            <span className="sidebar-brand-sub">{portalLabel}</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Workspace</div>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `sidebar-link ${portal} ${isActive ? 'active' : ''}`}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <div className="sidebar-section-label" style={{ marginTop: 14 }}>Portals</div>
          <a href="/" className="sidebar-link">
            <ExternalLink size={16} />
            <span>Clinic Home</span>
          </a>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className={`avatar sm ${portal}`}>{getInitials(user?.name)}</span>
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-email">{user?.email}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={handleLogout}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="portal-main">
        <header className="portal-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle Menu"
            >
              {sidebarOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <h2 className="portal-topbar-title">
                {portal === 'admin' && activeClinic ? activeClinic.name : settings.clinicName}
              </h2>
            </div>
          </div>
          <div className="actions-row">
            {portal === 'admin' && activeClinic && (
              <>
                <span className="badge badge-indigo mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Building2 size={12} /> {activeClinic.clinicCode}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    localStorage.removeItem('careslot_admin_active_clinic');
                    window.dispatchEvent(new Event('careslot-clinic-changed'));
                  }}
                >
                  Switch Clinic
                </button>
              </>
            )}
            <span className={`badge ${portal === 'doctor' ? 'badge-indigo' : portal === 'admin' ? 'badge-active' : 'badge-confirmed'}`}>
              {portalLabel}
            </span>
          </div>
        </header>

        <main className="portal-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
