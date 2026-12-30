import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Copy, Lock, Printer, ShieldCheck, UserCheck } from 'lucide-react';
import api, { getApiError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatInTimezone } from '../../utils/date';

const RAZORPAY_SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

/** Loads Razorpay's checkout script once, and only when the patient starts paying. */
function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
    document.body.appendChild(script);
  });
}

export default function PatientPaymentPage() {
  const { bookingId } = useParams();
  const { user, settings } = useAuth();
  const tz = user?.timezone || settings.defaultTimezone || 'Asia/Kolkata';

  const [booking, setBooking] = useState(null);
  const [payee, setPayee] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [copied, setCopied] = useState(false);

  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api.get(`/bookings/${bookingId}`)
      .then(async (res) => {
        setBooking(res.data);
        // Payee details are optional for display; checkout still works without them.
        try {
          const info = await api.get(`/payments/bookings/${bookingId}/payment-info`);
          setPayee(info.data);
        } catch {
          setPayee(null);
        }
      })
      .catch((err) => setError(getApiError(err, 'Unable to load booking checkout details.')))
      .finally(() => setLoading(false));
  }, [bookingId]);

  const copyUpi = () => {
    if (!payee?.upiId) return;
    navigator.clipboard?.writeText(payee.upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePay = async () => {
    setPaying(true);
    setError('');
    try {
      await loadRazorpayScript();

      // The server creates the order and sets the amount. The browser never chooses it.
      const orderRes = await api.post(`/payments/bookings/${bookingId}/order`);
      const { orderId, amountPaise, currency, keyId } = orderRes.data;

      const checkout = new window.Razorpay({
        key: keyId,
        amount: amountPaise,
        currency,
        name: settings.clinicName || 'CareSlot Clinic',
        description: `Appointment #${bookingId}`,
        order_id: orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: { color: '#0f766e' },
        handler: async (response) => {
          // Razorpay says the payment succeeded. The server must still verify the signature.
          try {
            const res = await api.post(`/payments/bookings/${bookingId}/verify`, {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setReceipt(res.data);
          } catch (err) {
            setError(getApiError(
              err,
              'Your payment was received but could not be confirmed yet. Please contact the clinic with your payment reference.'
            ));
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false),
        },
      });

      checkout.on('payment.failed', (failure) => {
        setError(failure?.error?.description || 'Payment failed. Please try again.');
        setPaying(false);
      });
      checkout.open();
    } catch (err) {
      setError(getApiError(err, 'Payment could not be started. Please try again.'));
      setPaying(false);
    }
  };

  if (loading) {
    return <div className="card"><p className="muted">Preparing secure checkout...</p></div>;
  }

  if (error && !booking) {
    return (
      <div className="card" style={{ maxWidth: 560, margin: '20px auto' }}>
        <div className="alert alert-error">{error}</div>
        <Link to="/appointments" className="btn btn-secondary">Back to My Appointments</Link>
      </div>
    );
  }

  if (receipt || booking?.paymentStatus === 'PAID') {
    const txRef = receipt?.transactionRef || booking?.transactionRef;
    const credited = receipt?.creditedAccount || booking?.doctorReceivingAccount;
    const assistant = booking?.assistantName || `${booking?.providerName}'s Assistant`;

    const totalAmt = Number(booking?.totalPrice || 0);
    const baseAmt = Math.round((totalAmt / 1.18) * 100) / 100;
    const gstHalf = Math.round(((totalAmt - baseAmt) / 2) * 100) / 100;

    return (
      <div className="card printable-invoice" style={{ maxWidth: 680, margin: '10px auto', padding: 36, textAlign: 'center' }}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
          <CheckCircle2 size={36} />
        </div>
        <h2 style={{ margin: '0 0 6px', fontSize: '1.5rem' }}>Payment Receipt &amp; Tax Invoice</h2>
        <p className="muted" style={{ marginTop: 0, maxWidth: 460, marginInline: 'auto' }}>
          Your payment has been received for <strong>{booking?.providerName}</strong>.
          <strong> {assistant}</strong> will now schedule and confirm your requested time slot.
        </p>

        <div className="summary-list" style={{ textAlign: 'left', marginTop: 22 }}>
          <div className="summary-row"><span>Clinic</span><strong>{settings.clinicName}</strong></div>
          <div className="summary-row"><span>Payment Reference</span><strong className="mono">{txRef}</strong></div>
          <div className="summary-row"><span>Base Fee (excl. GST)</span><strong>{formatCurrency(baseAmt)}</strong></div>
          <div className="summary-row"><span>CGST (9%) + SGST (9%)</span><strong>{formatCurrency(gstHalf)} + {formatCurrency(gstHalf)}</strong></div>
          <div className="summary-row"><span>Total Amount Paid</span><strong className="price-tag">{formatCurrency(totalAmt)}</strong></div>
          <div className="summary-row"><span>Paid Via</span><strong>Razorpay</strong></div>
          {credited && <div className="summary-row"><span>Doctor Receiving Account</span><strong>{credited}</strong></div>}
          <div className="summary-row"><span>Requested Slot ({tz})</span><strong>{formatInTimezone(booking?.startAt, tz)}</strong></div>
          <div className="summary-row">
            <span>Status</span>
            <strong><span className="badge badge-pending_schedule">AWAITING ASSISTANT CONFIRMATION</span></strong>
          </div>
        </div>

        <div className="alert alert-info no-print" style={{ textAlign: 'left' }}>
          <UserCheck size={16} />
          Once confirmed by the assistant, you&apos;ll receive a confirmation email along with 24-hour and 1-hour appointment reminders.
        </div>

        <div className="actions-row no-print" style={{ justifyContent: 'center' }}>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={15} /> Print / Save PDF Receipt
          </button>
          <Link to="/appointments" className="btn btn-primary">Track in My Appointments</Link>
          <Link to="/" className="btn btn-secondary">Back to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Secure Payment Checkout</h1>
          <p>Booking #{booking.id} slot is temporarily held while you complete payment.</p>
        </div>
        <span className="badge badge-confirmed" style={{ padding: '7px 14px', fontSize: '0.78rem' }}>
          <Lock size={13} /> Secured by Razorpay
        </span>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="payment-grid">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>Pay Securely</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Card, UPI, net banking and wallet payments are handled in Razorpay&apos;s secure window.
            CareSlot never sees or stores your card details.
          </p>

          <div style={{ fontWeight: 700, fontSize: '1.15rem', margin: '18px 0' }}>
            Amount to Pay: <span className="price-tag" style={{ fontSize: '1.2rem' }}>{formatCurrency(booking.totalPrice)}</span>
          </div>

          <div className="alert alert-warning" style={{ fontSize: '0.82rem' }}>
            <ShieldCheck size={16} />
            Your payment goes directly to the doctor&apos;s account. Your assistant confirms the slot after payment.
          </div>

          <button
            type="button"
            className="btn btn-primary btn-lg"
            style={{ width: '100%', marginTop: 18 }}
            disabled={paying}
            onClick={handlePay}
          >
            <Lock size={16} />
            {paying ? 'Opening secure payment...' : `Pay ${formatCurrency(booking.totalPrice)} Securely`}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 14 }}>Booking Summary</h3>
            <div className="summary-list">
              <div className="summary-row"><span>Booking ID</span><strong className="mono">#{booking.id}</strong></div>
              <div className="summary-row"><span>Service</span><strong>{booking.serviceName} ({booking.durationMinutes}m)</strong></div>
              <div className="summary-row"><span>Doctor</span><strong>{booking.providerName}</strong></div>
              <div className="summary-row"><span>Requested Slot ({tz})</span><strong>{formatInTimezone(booking.startAt, tz)}</strong></div>
              <div className="summary-row" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <span style={{ fontWeight: 600, color: 'var(--text)' }}>Total Payable</span>
                <strong className="price-tag" style={{ fontSize: '1.15rem' }}>{formatCurrency(booking.totalPrice)}</strong>
              </div>
            </div>
          </div>

          <div className="card" style={{ borderColor: 'var(--doctor-border)', background: 'linear-gradient(180deg, #eef2ff 0%, #ffffff 100%)' }}>
            <h3 className="card-title" style={{ marginBottom: 12, color: 'var(--doctor)' }}>Doctor Receiving Account</h3>
            <div style={{ fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div><strong>Account Holder:</strong> {payee?.accountHolderName || booking.providerName}</div>
              {payee?.upiId && (
                <div className="upi-copy-pill">
                  <span className="mono">{payee.upiId}</span>
                  <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '4px 9px' }} onClick={copyUpi}>
                    <Copy size={13} /> {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
