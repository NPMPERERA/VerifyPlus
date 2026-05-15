import React, { useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';

const API = '';

const cardStyle = {
  background: '#fff',
  borderRadius: 16,
  padding: 28,
  boxShadow: '0 2px 12px rgba(60,80,120,0.06)',
  minWidth: 0,
};

const labelStyle = { display: 'block', marginBottom: 6, color: '#2a3b5d', fontWeight: 600 };
const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid #cfd8e3',
  fontSize: '1rem',
  marginBottom: 14,
  boxSizing: 'border-box',
};
const primaryButton = {
  background: 'linear-gradient(90deg, #4a90e2 0%, #357ab8 100%)',
  color: '#fff',
  fontWeight: 600,
  fontSize: '1rem',
  border: 'none',
  borderRadius: 10,
  padding: '12px 18px',
  cursor: 'pointer',
};

const tabStyle = (active) => ({
  flex: 1,
  padding: '11px 14px',
  borderRadius: 10,
  border: 'none',
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: '0.95rem',
  background: active ? 'linear-gradient(90deg, #4a90e2 0%, #357ab8 100%)' : 'transparent',
  color: active ? '#fff' : '#2a3b5d',
  boxShadow: active ? '0 2px 8px rgba(60,80,120,0.12)' : 'none',
  transition: 'background 0.15s, color 0.15s, box-shadow 0.15s',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  fontFamily: 'inherit',
});

const QUICK_AMOUNTS = [100, 200, 500, 1000];
const CARRIERS = ['Dialog', 'Mobitel', 'Hutch', 'Airtel'];

function PaymentsPage() {
  const navigate = useNavigate();
  const { user, setUser } = useOutletContext();
  const [tab, setTab] = useState('transfer');
  const [step, setStep] = useState('form'); // 'form' | 'otp' | 'success'

  const [recipient, setRecipient] = useState('');
  const [phone, setPhone] = useState('');
  const [carrier, setCarrier] = useState(CARRIERS[0]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const [otp, setOtp] = useState('');
  const [otpId, setOtpId] = useState(null);
  const [maskedEmail, setMaskedEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);

  const resetForm = () => {
    setRecipient('');
    setPhone('');
    setAmount('');
    setNote('');
    setOtp('');
    setOtpId(null);
    setMaskedEmail('');
    setError('');
    setStep('form');
    setSuccessInfo(null);
  };

  const switchTab = (next) => {
    setTab(next);
    resetForm();
  };

  const authHeaders = () => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/');
      return null;
    }
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  };

  const requestOtp = async (event) => {
    event.preventDefault();
    setError('');

    const counterparty = tab === 'transfer' ? recipient.trim() : phone.trim();
    if (!counterparty) {
      setError(tab === 'transfer' ? 'Recipient account number is required.' : 'Phone number is required.');
      return;
    }
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      setError('Enter a valid amount.');
      return;
    }

    const headers = authHeaders();
    if (!headers) return;

    setSubmitting(true);
    try {
      const body = {
        kind: tab,
        counterparty,
        amount: numericAmount,
        note: tab === 'topup' ? `Recharge · ${carrier}` : (note.trim() || null),
      };
      const res = await fetch(`${API}/payments/request_otp`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not start payment.');
        return;
      }
      setOtpId(data.otp_id);
      setMaskedEmail(data.masked_email || user.email || '');
      setStep('otp');
    } catch (e) {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmOtp = async (event) => {
    event.preventDefault();
    setError('');
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    const headers = authHeaders();
    if (!headers) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${API}/payments/confirm`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ otp_id: otpId, code: otp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not confirm payment.');
        return;
      }
      const updatedUser = { ...user, balance: data.balance };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setSuccessInfo(data.transaction);
      setStep('success');
    } catch (e) {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, animation: 'vp-fade-up 0.35s ease-out both' }}>
      <div style={{ ...cardStyle, padding: 6, background: '#eaf6ff' }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" style={tabStyle(tab === 'transfer')} onClick={() => switchTab('transfer')}>
            <span aria-hidden="true">💸</span>Transfer
          </button>
          <button type="button" style={tabStyle(tab === 'topup')} onClick={() => switchTab('topup')}>
            <span aria-hidden="true">📱</span>Mobile Recharge
          </button>
        </div>
      </div>

      <div className="vp-card" style={cardStyle}>
        {step === 'form' && (
          <form onSubmit={requestOtp}>
            <h2 style={{ marginTop: 0, marginBottom: 16, color: '#2a3b5d', fontWeight: 600 }}>
              {tab === 'transfer' ? 'Send money to another account' : 'Recharge a mobile SIM'}
            </h2>

            {tab === 'transfer' ? (
              <>
                <label style={labelStyle} htmlFor="recipient">Recipient account number</label>
                <input
                  id="recipient"
                  style={inputStyle}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="12-digit account number"
                />
                <label style={labelStyle} htmlFor="note">Note (optional)</label>
                <input
                  id="note"
                  style={inputStyle}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Rent, lunch, etc."
                />
              </>
            ) : (
              <>
                <label style={labelStyle} htmlFor="phone">Mobile number</label>
                <input
                  id="phone"
                  style={inputStyle}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 90000 00000"
                />
                <label style={labelStyle} htmlFor="carrier">Carrier</label>
                <select
                  id="carrier"
                  style={inputStyle}
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                >
                  {CARRIERS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                  {QUICK_AMOUNTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setAmount(String(q))}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 999,
                        border: '1px solid #cfd8e3',
                        background: amount === String(q) ? '#4a90e2' : '#fff',
                        color: amount === String(q) ? '#fff' : '#2a3b5d',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Rs. {q}
                    </button>
                  ))}
                </div>
              </>
            )}

            <label style={labelStyle} htmlFor="amount">Amount</label>
            <input
              id="amount"
              type="number"
              step="0.01"
              min="0"
              style={inputStyle}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />

            <div style={{ color: '#6b7a99', fontSize: '0.9rem', marginBottom: 14 }}>
              Available balance: <strong>Rs. {Number(user.balance || 0).toFixed(2)}</strong>
            </div>

            {error && <p style={{ color: '#ff4d4f', marginTop: 0 }}>{error}</p>}

            <button type="submit" style={primaryButton} disabled={submitting}>
              {submitting ? 'Sending OTP…' : 'Continue'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={confirmOtp}>
            <h2 style={{ marginTop: 0, marginBottom: 8, color: '#2a3b5d', fontWeight: 600 }}>
              Confirm with OTP
            </h2>
            <p style={{ color: '#6b7a99', marginTop: 0 }}>
              We emailed a 6-digit code to <strong>{maskedEmail}</strong>. Enter it below to complete the payment.
            </p>
            <label style={labelStyle} htmlFor="otp">OTP</label>
            <input
              id="otp"
              style={{ ...inputStyle, letterSpacing: 6, fontSize: '1.4rem', textAlign: 'center' }}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              maxLength={6}
              inputMode="numeric"
              placeholder="••••••"
            />
            {error && <p style={{ color: '#ff4d4f' }}>{error}</p>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" style={primaryButton} disabled={submitting}>
                {submitting ? 'Confirming…' : 'Confirm payment'}
              </button>
              <button
                type="button"
                onClick={() => { setStep('form'); setOtp(''); setError(''); }}
                style={{ ...primaryButton, background: '#e9eef6', color: '#2a3b5d' }}
                disabled={submitting}
              >
                Back
              </button>
            </div>
          </form>
        )}

        {step === 'success' && successInfo && (
          <div style={{ textAlign: 'center', padding: '12px 0' }}>
            <div style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: '#e9f9ee',
              border: '3px solid #b9e6c5',
              margin: '0 auto 14px',
              display: 'grid',
              placeItems: 'center',
              fontSize: '2rem',
            }} aria-hidden="true">✓</div>
            <h2 style={{ margin: 0, color: '#28a745', fontWeight: 700, fontSize: '1.3rem' }}>
              {successInfo.kind === 'topup' ? 'Recharge complete' : 'Payment complete'}
            </h2>
            <p style={{ color: '#2a3b5d', marginTop: 8 }}>
              {successInfo.kind === 'topup'
                ? `Recharged ${successInfo.counterparty} for Rs. ${Number(successInfo.amount).toFixed(2)}.`
                : `Sent Rs. ${Number(successInfo.amount).toFixed(2)} to ${successInfo.counterparty}.`}
            </p>
            <p style={{ color: '#6b7a99', marginBottom: 20 }}>
              New balance: <strong style={{ color: '#2a3b5d' }}>Rs. {Number(user.balance || 0).toFixed(2)}</strong>
            </p>
            <button type="button" style={primaryButton} onClick={resetForm}>
              Make another payment
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default PaymentsPage;
