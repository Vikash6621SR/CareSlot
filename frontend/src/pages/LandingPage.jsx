import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Download,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Smartphone,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PREVIEW_SLOTS = ['09:30 am', '10:00 am', '10:30 am', '11:15 am', '02:30 pm', '04:00 pm'];

export default function LandingPage() {
  const { settings } = useAuth();
  const [previewSlot, setPreviewSlot] = useState('10:00 am');
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadModal, setDownloadModal] = useState(null); // 'patient' | 'doctor' | null
  const dropdownRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDownloadOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <>
      {/* Clean Header: bold CareSlot logo + How It Works, Portals, Download */}
      <header className="site-header">
        <div className="container site-header-inner">
          <a href="/" className="brand">
            <span className="brand-icon">
              <CalendarCheck size={20} />
            </span>
            <span>CareSlot</span>
          </a>

          <nav className="site-nav">
            <a href="#workflow" className="nav-link">How It Works</a>
            <a href="#portals" className="nav-link">Portals</a>

            <div className="nav-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="nav-link nav-dropdown-trigger"
                onClick={() => setDownloadOpen((v) => !v)}
              >
                <Download size={15} />
                Download
                <ChevronDown size={14} style={{ transform: downloadOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
              </button>

              {downloadOpen && (
                <div className="nav-dropdown-menu">
                  <button
                    type="button"
                    className="nav-dropdown-item"
                    onClick={() => { setDownloadOpen(false); setDownloadModal('patient'); }}
                  >
                    <span className="portal-icon-wrap patient" style={{ width: 34, height: 34, borderRadius: 9 }}>
                      <UserCheck size={16} />
                    </span>
                    <span>
                      <span className="nav-dropdown-title">Patient App</span>
                      <span className="nav-dropdown-sub">Android &amp; iOS · Coming Soon</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="nav-dropdown-item"
                    onClick={() => { setDownloadOpen(false); setDownloadModal('doctor'); }}
                  >
                    <span className="portal-icon-wrap doctor" style={{ width: 34, height: 34, borderRadius: 9 }}>
                      <Stethoscope size={16} />
                    </span>
                    <span>
                      <span className="nav-dropdown-title">Doctor App</span>
                      <span className="nav-dropdown-sub">Android &amp; iOS · Coming Soon</span>
                    </span>
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>
      </header>

      {/* Concept App Download Preview Modal */}
      {downloadModal && (
        <div className="modal-backdrop" onClick={() => setDownloadModal(null)}>
          <div className="modal" style={{ maxWidth: 440, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header" style={{ justifyContent: 'flex-end', marginBottom: 4 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDownloadModal(null)}>
                <X size={15} />
              </button>
            </div>
            <span
              className={`portal-icon-wrap ${downloadModal}`}
              style={{ width: 60, height: 60, borderRadius: 16, margin: '0 auto 14px' }}
            >
              <Smartphone size={28} />
            </span>
            <h3 style={{ margin: '0 0 8px' }}>
              CareSlot {downloadModal === 'patient' ? 'Patient' : 'Doctor'} App
            </h3>
            <span className="badge badge-pending" style={{ marginBottom: 14 }}>Concept Preview</span>
            <p className="muted" style={{ margin: '0 0 20px' }}>
              This download option is a product concept preview for future Android &amp; iOS mobile apps.
              Meanwhile, you can use the full {downloadModal === 'patient' ? 'Patient Portal' : 'Doctor Portal'} right in your browser.
            </p>
            <div className="actions-row" style={{ justifyContent: 'center' }}>
              <a
                href={downloadModal === 'patient' ? '/patient.html' : '/doctor.html'}
                className={`btn ${downloadModal === 'patient' ? 'btn-primary' : 'btn-doctor'}`}
              >
                Open Web Portal <ArrowRight size={15} />
              </a>
              <button type="button" className="btn btn-secondary" onClick={() => setDownloadModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Common Hero Page with 3-Role Button System */}
      <section className="landing-hero">
        <div className="container landing-hero-grid">
          <div>
            <div className="hero-eyebrow">
              <span className="live-dot" />
              Unified Clinic Access
            </div>
            <h1>
              Smart clinic booking, built for{' '}
              <span className="text-gradient">modern care teams.</span>
            </h1>
            <p className="hero-copy">
              Choose your role below to enter your dedicated workspace — book appointments as a patient,
              manage schedules &amp; payments as a doctor, or run the clinic as an admin.
            </p>

            {/* 3-User Portal Button System */}
            <div className="hero-actions">
              <a href="/patient.html" className="btn btn-primary btn-lg">
                <UserCheck size={18} />
                Patient
                <ArrowRight size={16} />
              </a>
              <a href="/doctor.html" className="btn btn-doctor btn-lg">
                <Stethoscope size={18} />
                Doctor
                <ArrowRight size={16} />
              </a>
              <a href="/admin.html" className="btn btn-dark btn-lg">
                <ShieldCheck size={18} />
                Admin
                <ArrowRight size={16} />
              </a>
            </div>
          </div>

          {/* Interactive Live Preview Mockup */}
          <div className="hero-mockup-wrap">
            <div className="mockup-float-badge top-right">
              <span style={{ width: 26, height: 26, borderRadius: 8, background: '#ecfdf5', color: '#047857', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle2 size={15} />
              </span>
              <div>
                <div style={{ fontSize: '0.78rem' }}>Slot Locked</div>
                <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 500 }}>Zero double-bookings</div>
              </div>
            </div>

            <div className="hero-mockup-card">
              <div className="mockup-chrome">
                <div className="mockup-dots"><span /><span /><span /></div>
                <span className="mono muted" style={{ fontSize: '0.7rem' }}>careslot / booking</span>
                <span className="badge badge-confirmed" style={{ fontSize: '0.66rem' }}>Live Slots</span>
              </div>

              <div className="mockup-body">
                <div className="mockup-doc-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="avatar doctor sm">SP</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Specialist Consultation</div>
                      <div className="muted" style={{ fontSize: '0.74rem' }}>30 mins · {settings.defaultTimezone}</div>
                    </div>
                  </div>
                  <span className="badge badge-indigo">Verified</span>
                </div>

                <div>
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#64748b', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Pick an open slot
                  </div>
                  <div className="mockup-slots">
                    {PREVIEW_SLOTS.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        className={`mockup-slot ${previewSlot === slot ? 'active' : ''}`}
                        onClick={() => setPreviewSlot(slot)}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderRadius: 12, background: '#f0fdfa', border: '1px solid #99f6e4' }}>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#0d7a6f', fontWeight: 600 }}>SELECTED APPOINTMENT</div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Tomorrow · {previewSlot}</div>
                  </div>
                  <a href="/patient.html" className="btn btn-primary btn-sm">
                    Proceed <ArrowRight size={13} />
                  </a>
                </div>
              </div>
            </div>

            <div className="mockup-float-badge bottom-left">
              <span style={{ width: 26, height: 26, borderRadius: 8, background: '#eef2ff', color: '#4338ca', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <Bell size={14} />
              </span>
              <div>
                <div style={{ fontSize: '0.78rem' }}>Reminders Queued</div>
                <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 500 }}>24h &amp; 1h before visit</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="section" id="workflow">
        <div className="container">
          <div className="section-head">
            <span className="section-kicker">How It Works</span>
            <h2>From online booking to confirmed consultation</h2>
            <p>Every appointment moves through a transparent, auditable lifecycle designed for real clinics.</p>
          </div>

          <div className="workflow-grid">
            <div className="workflow-card">
              <span className="workflow-step-num">STEP 01</span>
              <h3>Patient Selects Slot</h3>
              <p>Picks a service, chooses a doctor, and selects a live slot generated from working hours, breaks, and leave.</p>
            </div>
            <div className="workflow-card">
              <span className="workflow-step-num">STEP 02</span>
              <h3>Direct QR Payment</h3>
              <p>Pays directly via Scan &amp; Pay QR, UPI ID, Card, or NetBanking into the doctor&apos;s receiving account.</p>
            </div>
            <div className="workflow-card">
              <span className="workflow-step-num">STEP 03</span>
              <h3>Assistant Schedules</h3>
              <p>Doctor&apos;s front-desk assistant reviews incoming paid requests and clicks Confirm &amp; Schedule (or Refund).</p>
            </div>
            <div className="workflow-card">
              <span className="workflow-step-num">STEP 04</span>
              <h3>Auto Reminders Sent</h3>
              <p>System sends confirmation plus automatic 24-hour and 1-hour email reminders to minimize no-shows.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Portals */}
      <section className="section section-alt" id="portals">
        <div className="container">
          <div className="section-head">
            <span className="section-kicker">Portals</span>
            <h2>Dedicated pages for every role</h2>
            <p>Select your portal to sign in and access your own workspace.</p>
          </div>

          <div className="portal-cards">
            <div className="portal-card patient">
              <div className="portal-card-top">
                <div className="portal-icon-wrap patient"><UserCheck size={24} /></div>
                <span className="badge badge-confirmed">Patient</span>
              </div>
              <h3>Patient Portal</h3>
              <p className="muted" style={{ margin: 0 }}>
                Effortless self-service booking, QR checkout, and appointment tracking.
              </p>
              <ul className="portal-features">
                <li><CheckCircle2 size={15} color="#0d7a6f" /> 4-step live slot booking wizard</li>
                <li><CheckCircle2 size={15} color="#0d7a6f" /> UPI QR Scan &amp; Pay checkout</li>
                <li><CheckCircle2 size={15} color="#0d7a6f" /> Reschedule &amp; cancel ({settings.cancellationWindowHours}h policy)</li>
                <li><CheckCircle2 size={15} color="#0d7a6f" /> Reminder badges &amp; timezone prefs</li>
              </ul>
              <div className="portal-cta">
                <a href="/patient.html" className="btn btn-primary" style={{ width: '100%' }}>
                  Open Patient Portal <ArrowRight size={15} />
                </a>
              </div>
            </div>

            <div className="portal-card doctor">
              <div className="portal-card-top">
                <div className="portal-icon-wrap doctor"><Stethoscope size={24} /></div>
                <span className="badge badge-indigo">Doctor</span>
              </div>
              <h3>Doctor Portal</h3>
              <p className="muted" style={{ margin: 0 }}>
                Focused workspace for clinicians and their scheduling assistants.
              </p>
              <ul className="portal-features">
                <li><CheckCircle2 size={15} color="#4338ca" /> Confirm &amp; schedule paid requests</li>
                <li><CheckCircle2 size={15} color="#4338ca" /> Earnings ledger &amp; bank/UPI settings</li>
                <li><CheckCircle2 size={15} color="#4338ca" /> Private clinical consultation notes</li>
                <li><CheckCircle2 size={15} color="#4338ca" /> Visual weekly hours, breaks &amp; leave</li>
              </ul>
              <div className="portal-cta">
                <a href="/doctor.html" className="btn btn-doctor" style={{ width: '100%' }}>
                  Open Doctor Portal <ArrowRight size={15} />
                </a>
              </div>
            </div>

            <div className="portal-card admin">
              <div className="portal-card-top">
                <div className="portal-icon-wrap admin"><Users size={24} /></div>
                <span className="badge badge-active">Admin</span>
              </div>
              <h3>Admin Console</h3>
              <p className="muted" style={{ margin: 0 }}>
                Executive control room for clinic owners &amp; operations managers.
              </p>
              <ul className="portal-features">
                <li><CheckCircle2 size={15} color="#0b1220" /> Revenue analytics &amp; status charts</li>
                <li><CheckCircle2 size={15} color="#0b1220" /> Hire doctors, create &amp; reset logins</li>
                <li><CheckCircle2 size={15} color="#0b1220" /> Services catalog with doctor picker</li>
                <li><CheckCircle2 size={15} color="#0b1220" /> Patients CRM, CSV export &amp; reminders</li>
              </ul>
              <div className="portal-cta">
                <a href="/admin.html" className="btn btn-dark" style={{ width: '100%' }}>
                  Open Admin Console <ArrowRight size={15} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="site-footer" style={{ marginTop: 0 }}>
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand" style={{ color: 'white', marginBottom: 12 }}>
                <span className="brand-icon"><CalendarCheck size={18} /></span>
                <span>CareSlot</span>
              </div>
              <p style={{ fontSize: '0.86rem', color: '#94a3b8', maxWidth: 320, margin: 0 }}>
                Commercial appointment booking, QR payments &amp; automated reminder platform.
              </p>
            </div>
            <div>
              <h4>Portals</h4>
              <div className="footer-links">
                <a href="/patient.html">Patient Portal</a>
                <a href="/doctor.html">Doctor Portal</a>
                <a href="/admin.html">Admin Console</a>
              </div>
            </div>
            <div>
              <h4>Clinic Policy</h4>
              <div className="footer-links">
                <span>Timezone: {settings.defaultTimezone}</span>
                <span>Slot Interval: {settings.slotIntervalMinutes} mins</span>
                <span>Cancellation Cutoff: {settings.cancellationWindowHours} hours</span>
              </div>
            </div>
            <div>
              <h4>Contact</h4>
              <div className="footer-links">
                {settings.contactPhone && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Phone size={13} /> {settings.contactPhone}</span>}
                {settings.contactEmail && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Mail size={13} /> {settings.contactEmail}</span>}
                {settings.clinicAddress && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><MapPin size={13} /> {settings.clinicAddress}</span>}
                {!settings.contactPhone && !settings.contactEmail && !settings.clinicAddress && (
                  <span style={{ color: '#64748b' }}>Configure in Admin → Settings</span>
                )}
              </div>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} CareSlot. All rights reserved.</span>
            <span>Built with Spring Boot, MySQL (UTC), ShedLock &amp; React</span>
          </div>
        </div>
      </footer>
    </>
  );
}
