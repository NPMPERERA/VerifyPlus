import React, { useEffect, useState } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';

const API = '';

function formatAmount(value, kind) {
  const sign = kind === 'topup' || kind === 'transfer' ? '-' : '+';
  return `${sign}Rs. ${Number(value).toFixed(2)}`;
}

function describe(tx) {
  if (tx.kind === 'transfer') return `Transfer to ${tx.counterparty}`;
  if (tx.kind === 'topup') return `Mobile recharge ${tx.counterparty}`;
  if (tx.kind === 'received') return `Received from ${tx.counterparty}`;
  return tx.note || tx.kind;
}

function txIcon(kind) {
  if (kind === 'transfer') return '💸';
  if (kind === 'topup') return '📱';
  if (kind === 'received') return '💰';
  return '🔁';
}

function OverviewPage() {
  const navigate = useNavigate();
  const { user, setUser } = useOutletContext();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/');
      return;
    }
    const headers = { Authorization: `Bearer ${token}` };

    async function load() {
      setLoading(true);
      setError('');
      try {
        const [userRes, txRes] = await Promise.all([
          fetch(`${API}/user`, { headers }),
          fetch(`${API}/transactions`, { headers }),
        ]);
        if (userRes.status === 401 || txRes.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/');
          return;
        }
        if (!userRes.ok) throw new Error('Failed to load user');
        if (!txRes.ok) throw new Error('Failed to load transactions');
        const userData = await userRes.json();
        const txData = await txRes.json();
        setUser(userData);
        localStorage.setItem('user', JSON.stringify(userData));
        setTransactions(txData);
      } catch (e) {
        setError(e.message || 'Failed to load overview');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [navigate, setUser]);

  const isStaff = user.role === 'bank_staff';
  const quickActions = isStaff
    ? [
        { label: 'Verify customer', icon: '🛡️', to: '/dashboard/profile' },
        { label: 'Make a transfer', icon: '💸', to: '/dashboard/payments' },
        { label: 'Recharge a SIM', icon: '📱', to: '/dashboard/payments' },
      ]
    : [
        { label: 'Send money', icon: '💸', to: '/dashboard/payments' },
        { label: 'Recharge SIM', icon: '📱', to: '/dashboard/payments' },
        { label: 'Show my QR', icon: '🪪', to: '/dashboard/profile' },
      ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0, animation: 'vp-fade-up 0.35s ease-out both' }}>
      <div className="vp-balance-card" style={{
        background: 'linear-gradient(120deg, #4a90e2 0%, #357ab8 100%)',
        borderRadius: 18,
        padding: 28,
        color: '#fff',
        boxShadow: '0 8px 32px rgba(60,80,120,0.16)',
        position: 'relative',
        overflow: 'hidden',
        minWidth: 0,
      }}>
        <div style={{
          position: 'absolute', right: -60, top: -60, width: 220, height: 220, borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 70%)',
        }} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, position: 'relative', minWidth: 0 }}>
          <div className="vp-break" style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.85rem', opacity: 0.85, letterSpacing: 0.5, textTransform: 'uppercase', fontWeight: 600 }}>
              Available balance
            </div>
            <div className="vp-balance-amount" style={{ fontSize: '2.4rem', fontWeight: 800, marginTop: 4, letterSpacing: -0.5 }}>
              {loading ? '…' : `Rs. ${Number(user.balance || 0).toFixed(2)}`}
            </div>
            <div style={{ fontSize: '0.9rem', opacity: 0.9, marginTop: 6 }}>
              Account · <span style={{ fontWeight: 700, letterSpacing: 1 }}>{user.account_number || '—'}</span>
            </div>
          </div>
          <div style={{ fontSize: '2rem', opacity: 0.95, flexShrink: 0 }}>💳</div>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
        gap: 12,
      }}>
        {quickActions.map((qa) => (
          <button
            key={qa.label}
            type="button"
            onClick={() => navigate(qa.to)}
            style={{
              background: '#fff',
              border: '1px solid #e9eef6',
              borderRadius: 14,
              padding: '16px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(60,80,120,0.06)',
              transition: 'transform 0.05s, box-shadow 0.15s, border-color 0.15s',
              fontFamily: 'inherit',
              fontSize: '0.95rem',
              fontWeight: 600,
              color: '#2a3b5d',
              textAlign: 'left',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#cfd8e3'; e.currentTarget.style.boxShadow = '0 6px 18px rgba(60,80,120,0.10)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e9eef6'; e.currentTarget.style.boxShadow = '0 2px 8px rgba(60,80,120,0.06)'; }}
            onMouseDown={(e) => { e.currentTarget.style.transform = 'translateY(1px)'; }}
            onMouseUp={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            <span style={{
              fontSize: '1.4rem',
              width: 42,
              height: 42,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 12,
              background: 'linear-gradient(135deg, #eaf6ff 0%, #f7fafd 100%)',
            }} aria-hidden="true">{qa.icon}</span>
            {qa.label}
          </button>
        ))}
      </div>

      <div className="vp-card" style={{
        background: '#fff',
        borderRadius: 16,
        padding: 24,
        boxShadow: '0 2px 12px rgba(60,80,120,0.06)',
        minWidth: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 style={{ color: '#2a3b5d', fontWeight: 700, fontSize: '1.1rem' }}>Recent Transactions</h2>
          <span style={{ color: '#6b7a99', fontSize: '0.85rem' }}>{transactions.length} item{transactions.length === 1 ? '' : 's'}</span>
        </div>
        {error && <p style={{ color: '#ff4d4f' }}>{error}</p>}
        {loading ? (
          <p style={{ color: '#6b7a99' }}>Loading…</p>
        ) : transactions.length === 0 ? (
          <div style={{
            background: '#f7fafd',
            borderRadius: 12,
            padding: 22,
            textAlign: 'center',
            color: '#6b7a99',
            border: '1px dashed #cfd8e3',
          }}>
            <div style={{ fontSize: '1.8rem', marginBottom: 6 }}>📭</div>
            No transactions yet. Make a payment to see it here.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {transactions.map((tx) => (
              <div key={tx.id} style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '12px 8px',
                borderBottom: '1px solid #f0f4f8',
              }}>
                <div style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #eaf6ff 0%, #f7fafd 100%)',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: '1.2rem',
                  flexShrink: 0,
                }} aria-hidden="true">{txIcon(tx.kind)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: '#2a3b5d', fontWeight: 600, fontSize: '0.95rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {describe(tx)}
                  </div>
                  <div style={{ color: '#6b7a99', fontSize: '0.82rem' }}>
                    {tx.created_at ? new Date(tx.created_at).toLocaleString() : ''}{tx.note ? ` · ${tx.note}` : ''}
                  </div>
                </div>
                <div style={{ color: '#ff4d4f', fontWeight: 700, fontSize: '0.95rem' }}>
                  {formatAmount(tx.amount, tx.kind)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default OverviewPage;
