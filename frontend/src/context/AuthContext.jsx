import { createContext, useContext, useEffect, useState } from 'react';
import api, { getUserKey } from '../api/client';

const AuthContext = createContext(null);

/**
 * Stores ONLY non-sensitive UI user metadata in localStorage.
 * The signed JWT itself lives strictly in a portal-isolated httpOnly cookie
 * set by the backend (protected from XSS theft).
 */
export function AuthProvider({ children }) {
  const userKey = getUserKey();

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(userKey);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [settings, setSettings] = useState({
    clinicName: 'CareSlot Clinic',
    defaultTimezone: 'Asia/Kolkata',
    cancellationWindowHours: 2,
    slotIntervalMinutes: 15,
    reminderEmailEnabled: true,
    contactPhone: '',
    contactEmail: '',
    clinicAddress: '',
  });

  useEffect(() => {
    api.get('/settings/public')
      .then((res) => setSettings((prev) => ({ ...prev, ...res.data })))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    api.get('/auth/me')
      .then((res) => {
        setUser(res.data);
        localStorage.setItem(userKey, JSON.stringify(res.data));
      })
      .catch(() => {
        setUser(null);
        localStorage.removeItem(userKey);
      });
  }, []);

  const saveUser = (userData) => {
    localStorage.setItem(userKey, JSON.stringify(userData));
    setUser(userData);
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    saveUser(res.data.user);
    return res.data.user;
  };

  const loginDoctor = async (doctorCode, password) => {
    const res = await api.post('/auth/doctor-login', { doctorCode, password });
    saveUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    saveUser(res.data.user);
    return res.data.user;
  };

  const updateProfile = async (payload) => {
    const res = await api.put('/auth/me', payload);
    saveUser(res.data);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Clear local session regardless
    }
    localStorage.removeItem(userKey);
    setUser(null);
  };

  const refreshSettings = async () => {
    const res = await api.get('/settings/public');
    setSettings((prev) => ({ ...prev, ...res.data }));
  };

  return (
    <AuthContext.Provider value={{ user, settings, login, loginDoctor, register, updateProfile, logout, refreshSettings }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
