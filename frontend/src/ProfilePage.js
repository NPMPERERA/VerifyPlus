import React, { useEffect, useRef, useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Html5Qrcode } from 'html5-qrcode';

const API = '';

const cardStyle = {
  background: '#fff',
  borderRadius: 16,
  padding: 28,
  boxShadow: '0 2px 12px rgba(60,80,120,0.06)',
  minWidth: 0,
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

function formatCountdown(ms) {
  if (ms <= 0) return '0:00';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function CustomerQR({ user }) {
  const [token, setToken] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const generate = async () => {
    setError('');
    setLoading(true);
    const auth = localStorage.getItem('token');
    try {
      const res = await fetch(`${API}/qr/generate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Could not generate code.');
        return;
      }
      setToken(data.token);
      setExpiresAt(new Date(data.expires_at).getTime());
    } catch (e) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const remaining = expiresAt ? expiresAt - now : 0;
  const expired = expiresAt !== null && remaining <= 0;

  return (
    <div className="vp-card" style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span style={{
          width: 40, height: 40, borderRadius: 12,
          background: 'linear-gradient(135deg, #eaf6ff 0%, #f7fafd 100%)',
          display: 'grid', placeItems: 'center', fontSize: '1.3rem',
          flexShrink: 0,
        }} aria-hidden="true">🪪</span>
        <h2 style={{ margin: 0, color: '#2a3b5d', fontWeight: 700, fontSize: '1.15rem' }}>Verification QR</h2>
      </div>
      <p style={{ color: '#6b7a99', marginTop: 0, marginBottom: 18 }}>
        At the bank, generate a one-time QR and show it to the staff. The code is single-use and expires in 5 minutes.
      </p>

      {!token && (
        <button type="button" style={primaryButton} onClick={generate} disabled={loading}>
          {loading ? 'Generating…' : 'Generate verification QR'}
        </button>
      )}

      {token && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, maxWidth: '100%' }}>
          <div style={{ background: '#fff', padding: 16, borderRadius: 12, border: '1px solid #e9eef6', maxWidth: '100%' }}>
            <QRCodeSVG value={token} size={220} includeMargin style={{ width: '100%', height: 'auto', maxWidth: 220 }} />
          </div>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            background: expired ? '#ffe6e6' : '#eaf6ff',
            color: expired ? '#b00020' : '#2a3b5d',
            padding: '6px 12px',
            borderRadius: 999,
            fontWeight: 600,
            fontSize: '0.95rem',
          }}>
            {expired ? 'Expired · regenerate to use again' : `Single-use · expires in ${formatCountdown(remaining)}`}
          </div>
          <div style={{ color: '#6b7a99', fontSize: '0.9rem' }}>
            Account: <strong>{user.account_number}</strong>
          </div>
          <button type="button" style={primaryButton} onClick={generate} disabled={loading}>
            {loading ? 'Generating…' : 'Generate new code'}
          </button>
        </div>
      )}

      {error && <p style={{ color: '#ff4d4f' }}>{error}</p>}
    </div>
  );
}

function StaffScanner() {
  const elementId = 'verifyplus-qr-scanner';
  const scannerRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        const inst = scannerRef.current;
        scannerRef.current = null;
        Promise.resolve()
          .then(() => inst.stop())
          .catch(() => {})
          .then(() => {
            try { inst.clear(); } catch (e) { /* noop */ }
          });
      }
    };
  }, []);

  const verifyToken = async (token) => {
    setBusy(true);
    setError('');
    try {
      const auth = localStorage.getItem('token');
      const res = await fetch(`${API}/qr/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Verification failed.');
        return;
      }
      setVerified(data);
    } catch (e) {
      setError('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const startScan = async () => {
    setError('');
    setVerified(null);
    setScanning(true);
    let alreadyHandled = false;
    try {
      const html5 = new Html5Qrcode(elementId);
      scannerRef.current = html5;
      await html5.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (alreadyHandled) return;
          alreadyHandled = true;
          (async () => {
            try {
              try { await html5.stop(); } catch (e) { /* noop */ }
              try { html5.clear(); } catch (e) { /* noop */ }
              scannerRef.current = null;
              setScanning(false);
              await verifyToken(decodedText);
            } catch (err) {
              console.error('QR scan handler crashed:', err);
              setScanning(false);
              setError('Something went wrong after scanning. Please try again.');
            }
          })();
        },
        () => { /* per-frame failures are noisy; ignore */ }
      );
    } catch (e) {
      console.error('Could not start scanner:', e);
      setError('Could not access camera. Check permissions and try again.');
      setScanning(false);
    }
  };

  const stopScan = async () => {
    if (scannerRef.current) {
      const inst = scannerRef.current;
      scannerRef.current = null;
      try { await inst.stop(); } catch (e) { /* noop */ }
      try { inst.clear(); } catch (e) { /* noop */ }
    }
    setScanning(false);
  };

  const reset = () => {
    setVerified(null);
    setError('');
  };

  return (
    <div className="vp-card" style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span style={{
          width: 40, height: 40, borderRadius: 12,
          background: 'linear-gradient(135deg, #eaf6ff 0%, #f7fafd 100%)',
          display: 'grid', placeItems: 'center', fontSize: '1.3rem',
          flexShrink: 0,
        }} aria-hidden="true">🛡️</span>
        <h2 style={{ margin: 0, color: '#2a3b5d', fontWeight: 700, fontSize: '1.15rem' }}>Scan customer QR</h2>
      </div>
      <p style={{ color: '#6b7a99', marginTop: 0, marginBottom: 14 }}>
        Ask the customer to open their VerifyPlus profile and generate a verification QR. Scan it here to confirm their identity.
      </p>

      <div id={elementId} style={{ width: '100%', maxWidth: 360, margin: '12px 0', borderRadius: 12, overflow: 'hidden' }} />

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {!scanning && !verified && (
          <button type="button" style={primaryButton} onClick={startScan} disabled={busy}>
            {busy ? 'Verifying…' : 'Start scan'}
          </button>
        )}
        {scanning && (
          <button type="button" style={{ ...primaryButton, background: '#e9eef6', color: '#2a3b5d' }} onClick={stopScan}>
            Stop
          </button>
        )}
        {(verified || error) && (
          <button type="button" style={primaryButton} onClick={reset}>
            Scan another
          </button>
        )}
      </div>

      {error && (
        <div style={{
          marginTop: 16,
          background: '#ffe6e6',
          color: '#b00020',
          borderRadius: 12,
          padding: 16,
          fontWeight: 600,
        }}>
          {error}
        </div>
      )}

      {verified && verified.customer && (
        <div style={{
          marginTop: 16,
          background: '#e9f9ee',
          borderRadius: 12,
          padding: 20,
          border: '1px solid #b9e6c5',
        }}>
          <div style={{
            display: 'inline-block',
            background: '#28a745',
            color: '#fff',
            padding: '4px 10px',
            borderRadius: 999,
            fontSize: '0.85rem',
            fontWeight: 700,
            marginBottom: 8,
          }}>
            Identity Verified
          </div>
          <h3 className="vp-break" style={{ margin: '4px 0', color: '#2a3b5d' }}>{verified.customer.name}</h3>
          <div className="vp-break" style={{ color: '#2a3b5d', lineHeight: 1.7 }}>
            <div><strong>Email:</strong> {verified.customer.email}</div>
            <div><strong>Phone:</strong> {verified.customer.phone}</div>
            <div><strong>Account:</strong> {verified.customer.account_number}</div>
            <div><strong>Balance:</strong> Rs. {Number(verified.customer.balance).toFixed(2)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProfilePage() {
  const navigate = useNavigate();
  const { user } = useOutletContext();

  useEffect(() => {
    if (!localStorage.getItem('token')) navigate('/');
  }, [navigate]);

  const initials = (user.name || user.email || 'U').slice(0, 2).toUpperCase();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0, animation: 'vp-fade-up 0.35s ease-out both' }}>
      <div className="vp-card" style={cardStyle}>
        <div className="vp-row-wrap" style={{ display: 'flex', alignItems: 'center', gap: 16, minWidth: 0 }}>
          <div style={{
            width: 64,
            height: 64,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #4a90e2 0%, #357ab8 100%)',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 800,
            fontSize: '1.4rem',
            letterSpacing: 0.5,
            boxShadow: '0 6px 18px rgba(60,80,120,0.18)',
            flexShrink: 0,
          }} aria-hidden="true">{initials}</div>
          <div className="vp-row-grow vp-break" style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: '#2a3b5d', fontSize: '1.2rem', fontWeight: 700 }}>{user.name || '—'}</div>
            <div style={{ color: '#6b7a99', fontSize: '0.9rem' }}>{user.email || '—'}</div>
          </div>
          <span style={{
            background: user.role === 'bank_staff' ? '#fff5e0' : '#eaf6ff',
            color: user.role === 'bank_staff' ? '#a76e00' : '#2a3b5d',
            border: `1px solid ${user.role === 'bank_staff' ? '#f0d28a' : '#c8e2f5'}`,
            padding: '5px 10px',
            borderRadius: 999,
            fontSize: '0.78rem',
            fontWeight: 700,
            letterSpacing: 0.4,
            textTransform: 'uppercase',
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}>
            {user.role === 'bank_staff' ? 'Bank Staff' : 'Customer'}
          </span>
        </div>

        <div style={{
          marginTop: 20,
          paddingTop: 16,
          borderTop: '1px solid #f0f4f8',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          color: '#2a3b5d',
          fontSize: '0.92rem',
        }}>
          <div>
            <div style={{ color: '#6b7a99', fontSize: '0.78rem', fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase' }}>Phone</div>
            <div style={{ marginTop: 2 }}>{user.phone || '—'}</div>
          </div>
          <div>
            <div style={{ color: '#6b7a99', fontSize: '0.78rem', fontWeight: 600, letterSpacing: 0.4, textTransform: 'uppercase' }}>Account</div>
            <div style={{ marginTop: 2, letterSpacing: 1, fontWeight: 600 }}>{user.account_number || '—'}</div>
          </div>
        </div>
      </div>

      {user.role === 'bank_staff' ? <StaffScanner /> : <CustomerQR user={user} />}
    </div>
  );
}

export default ProfilePage;
