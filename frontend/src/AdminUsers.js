import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const API_BASE = '';

function AdminUsers() {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [pendingId, setPendingId] = useState(null);

  const token = localStorage.getItem('token');
  const me = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch (_e) {
      return null;
    }
  })();

  useEffect(() => {
    if (!token || !me || me.role !== 'admin') {
      navigate('/admin');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/admin/users`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.message || 'Failed to load users.');
        } else {
          setUsers(Array.isArray(data) ? data : []);
        }
      } catch (e) {
        if (!cancelled) setError('Network error while loading users.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate, token]);

  const showToast = (kind, text) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 3000);
  };

  const handleToggleRole = async (user) => {
    if (!token) return;
    const newRole = user.role === 'bank_staff' ? 'customer' : 'bank_staff';
    setPendingId(user.id);
    try {
      const res = await fetch(`${API_BASE}/admin/users/${user.id}/role`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('error', data.message || 'Update failed.');
        return;
      }
      setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, ...data } : u)));
      showToast(
        'success',
        newRole === 'bank_staff'
          ? `${user.name || user.email} is now Bank Staff.`
          : `${user.name || user.email} is now a Customer.`,
      );
    } catch (e) {
      showToast('error', 'Network error while updating role.');
    } finally {
      setPendingId(null);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/admin');
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(120deg, #e0e7ff 0%, #f0f4f8 100%)',
      paddingBottom: 40,
    }}>
      <div style={{
        background: 'linear-gradient(90deg, #4a90e2 0%, #357ab8 100%)',
        color: '#fff',
        padding: '24px',
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        boxShadow: '0 4px 24px rgba(60,80,120,0.10)',
        marginBottom: 24,
      }}>
        <div style={{
          maxWidth: 1100,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
        }}>
          <div style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'rgba(255,255,255,0.18)',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 800,
            fontSize: '1.15rem',
          }}>V+</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>Manage users</div>
            <div style={{ fontSize: '0.92rem', opacity: 0.9 }}>
              VerifyPlus · Admin portal
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              background: 'rgba(255,255,255,0.18)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.35)',
              borderRadius: 10,
              padding: '10px 16px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Logout
          </button>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 16px' }}>
        <div style={{
          background: '#fff',
          borderRadius: 16,
          padding: 18,
          boxShadow: '0 8px 32px rgba(60,80,120,0.10)',
          animation: 'vp-fade-up 0.35s ease-out both',
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
            gap: 12,
            flexWrap: 'wrap',
          }}>
            <div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#2a3b5d' }}>
                All registered users
              </div>
              <div style={{ fontSize: '0.9rem', color: '#6b7a99' }}>
                Promote a customer to Bank Staff or demote them back to Customer.
              </div>
            </div>
            <div style={{ fontSize: '0.85rem', color: '#6b7a99' }}>
              {users.length} {users.length === 1 ? 'user' : 'users'}
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 24, color: '#6b7a99' }}>Loading users…</div>
          ) : error ? (
            <div style={{
              padding: 14,
              background: '#fef2f2',
              color: '#b91c1c',
              borderRadius: 10,
              fontWeight: 600,
            }}>
              {error}
            </div>
          ) : users.length === 0 ? (
            <div style={{ padding: 24, color: '#6b7a99' }}>No users to manage yet.</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.95rem',
              }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: '#6b7a99' }}>
                    <th style={th}>Name</th>
                    <th style={th}>Email</th>
                    <th style={th}>Phone</th>
                    <th style={th}>Account</th>
                    <th style={th}>Role</th>
                    <th style={{ ...th, textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} style={{ borderTop: '1px solid #eef2f7' }}>
                      <td style={td}>{u.name || '—'}</td>
                      <td style={td}>{u.email}</td>
                      <td style={td}>{u.phone || '—'}</td>
                      <td style={td}>{u.account_number || '—'}</td>
                      <td style={td}>
                        <RolePill role={u.role} />
                      </td>
                      <td style={{ ...td, textAlign: 'right' }}>
                        <button
                          type="button"
                          disabled={pendingId === u.id}
                          onClick={() => handleToggleRole(u)}
                          style={{
                            background: u.role === 'bank_staff' ? '#fff7ed' : '#eaf6ff',
                            color: u.role === 'bank_staff' ? '#b45309' : '#1d4ed8',
                            border: '1px solid',
                            borderColor: u.role === 'bank_staff' ? '#fed7aa' : '#bfdbfe',
                            borderRadius: 999,
                            padding: '8px 14px',
                            fontWeight: 600,
                            cursor: pendingId === u.id ? 'wait' : 'pointer',
                            fontSize: '0.85rem',
                            opacity: pendingId === u.id ? 0.6 : 1,
                          }}
                        >
                          {pendingId === u.id
                            ? 'Saving…'
                            : u.role === 'bank_staff'
                              ? 'Demote to Customer'
                              : 'Promote to Bank Staff'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          background: toast.kind === 'error' ? '#b91c1c' : '#15803d',
          color: '#fff',
          padding: '12px 18px',
          borderRadius: 10,
          fontWeight: 600,
          boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
          zIndex: 50,
        }}>
          {toast.text}
        </div>
      )}
    </div>
  );
}

const th = { padding: '10px 12px', fontWeight: 600, fontSize: '0.85rem', letterSpacing: 0.3, textTransform: 'uppercase' };
const td = { padding: '14px 12px', color: '#2a3b5d' };

function RolePill({ role }) {
  const isStaff = role === 'bank_staff';
  return (
    <span style={{
      display: 'inline-block',
      padding: '4px 10px',
      borderRadius: 999,
      fontSize: '0.78rem',
      fontWeight: 700,
      letterSpacing: 0.4,
      textTransform: 'uppercase',
      background: isStaff ? '#fff7ed' : '#eaf6ff',
      color: isStaff ? '#b45309' : '#1d4ed8',
      border: '1px solid',
      borderColor: isStaff ? '#fed7aa' : '#bfdbfe',
    }}>
      {isStaff ? 'Bank Staff' : 'Customer'}
    </span>
  );
}

export default AdminUsers;
