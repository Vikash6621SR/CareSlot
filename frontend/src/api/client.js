import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export function getPortalName() {
  const path = window.location.pathname.toLowerCase();
  if (path.includes('admin.html') || path.startsWith('/admin')) return 'admin';
  if (path.includes('doctor.html') || path.startsWith('/doctor')) return 'doctor';
  if (path.includes('patient.html') || path.startsWith('/patient')) return 'patient';
  return 'public';
}

export function getPortalStoragePrefix() {
  return `careslot_${getPortalName()}`;
}

export function getUserKey() {
  return `${getPortalStoragePrefix()}_user`;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Sends portal-isolated httpOnly auth cookie automatically
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  config.headers['X-Portal'] = getPortalName();
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      err.response?.status === 401 &&
      !err.config?.url?.includes('/auth/login') &&
      !err.config?.url?.includes('/auth/doctor-login')
    ) {
      localStorage.removeItem(getUserKey());
    }
    return Promise.reject(err);
  }
);

export function getApiError(err, fallback = 'Something went wrong. Please try again.') {
  const data = err?.response?.data;
  if (data?.fieldErrors) {
    return Object.entries(data.fieldErrors)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');
  }
  return data?.message || err?.message || fallback;
}

export default api;
