import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';

function ExternalRedirect({ to }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return null;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/patient/*" element={<ExternalRedirect to="/patient.html" />} />
      <Route path="/doctor/*" element={<ExternalRedirect to="/doctor.html" />} />
      <Route path="/admin/*" element={<ExternalRedirect to="/admin.html" />} />
      <Route path="/auth" element={<ExternalRedirect to="/patient.html" />} />
      <Route path="*" element={<LandingPage />} />
    </Routes>
  );
}
