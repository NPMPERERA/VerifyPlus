import React, { useEffect, useState } from 'react';
import './LoginPage.css';
import { useNavigate, NavLink, Outlet } from 'react-router-dom';
import bankingImg from './assets/banking-illustration.svg';

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState({ name: '', email: '', role: 'customer' });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/');
      return;
    }
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
    if (storedUser) setUser({ role: 'customer', ...storedUser });
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    navigate('/');
  };

  const navItemStyle = ({ isActive }) => ({
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '11px 14px',
    borderRadius: 10,
    marginBottom: 6,
    fontWeight: 600,
    fontSize: '0.95rem',
    color: isActive ? '#fff' : '#2a3b5d',
    background: isActive ? 'linear-gradient(90deg, #4a90e2 0%, #357ab8 100%)' : 'transparent',
    textDecoration: 'none',
    transition: 'background 0.2s, color 0.2s',
    boxShadow: isActive ? '0 2px 8px rgba(60,80,120,0.10)' : 'none',
  });
  const navIcon = { fontSize: '1.05rem', width: 20, textAlign: 'center' };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(120deg, #e0e7ff 0%, #f0f4f8 100%)',
      position: 'relative',
      overflow: 'hidden',
    }}>
      <div style={{
        position: 'absolute',
        top: '-120px',
        left: '-120px',
        width: '350px',
        height: '350px',
        background: 'radial-gradient(circle at 60% 40%, #4a90e2 0%, #e0e7ff 80%)',
        opacity: 0.18,
        borderRadius: '50%',
        zIndex: 0,
      }} />
      <div style={{
        position: 'absolute',
        bottom: '-100px',
        right: '-100px',
        width: '300px',
        height: '300px',
        background: 'radial-gradient(circle at 40% 60%, #357ab8 0%, #f0f4f8 80%)',
        opacity: 0.15,
        borderRadius: '50%',
        zIndex: 0,
      }} />

      <div className="vp-app-header" style={{
        background: 'linear-gradient(90deg, #4a90e2 0%, #357ab8 100%)',
        color: '#fff',
        padding: '24px 24px 22px',
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        boxShadow: '0 4px 24px rgba(60,80,120,0.10)',
        marginBottom: 24,
        position: 'relative',
        zIndex: 1,
      }}>
        <div style={{
          maxWidth: 1100,
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          minWidth: 0,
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
            letterSpacing: 0.5,
            flexShrink: 0,
          }}>V+</div>
          <div className="vp-break" style={{ flex: 1, minWidth: 0 }}>
            <div className="vp-welcome" style={{ fontSize: '1.5rem', fontWeight: 700, letterSpacing: -0.2 }}>
              Welcome, {user.name || user.email || 'User'}
            </div>
            <div style={{ fontSize: '0.92rem', opacity: 0.9 }}>
              VerifyPlus {user.role === 'bank_staff' ? '· Bank Staff Portal' : '· Personal Banking'}
            </div>
          </div>
          {user.role && (
            <span style={{
              background: 'rgba(255,255,255,0.18)',
              padding: '6px 12px',
              borderRadius: 999,
              fontSize: '0.78rem',
              fontWeight: 700,
              letterSpacing: 0.6,
              textTransform: 'uppercase',
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}>
              {user.role === 'bank_staff' ? 'Staff' : 'Customer'}
            </span>
          )}
        </div>
      </div>

      <div className="vp-dashboard-grid" style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: '0 16px',
        display: 'grid',
        gridTemplateColumns: '220px 1fr',
        gap: 24,
        position: 'relative',
        zIndex: 2,
      }}>
        <aside style={{
          background: '#fff',
          borderRadius: 16,
          padding: 14,
          boxShadow: '0 8px 32px rgba(60,80,120,0.10)',
          alignSelf: 'start',
          animation: 'vp-fade-up 0.35s ease-out both',
        }}>
          <img
            src={bankingImg}
            alt="Banking Illustration"
            style={{ width: '100%', borderRadius: 12, marginBottom: 14 }}
          />
          <NavLink to="/dashboard" end style={navItemStyle}>
            <span style={navIcon} aria-hidden="true">🏠</span>Overview
          </NavLink>
          <NavLink to="/dashboard/payments" style={navItemStyle}>
            <span style={navIcon} aria-hidden="true">💸</span>Payments
          </NavLink>
          <NavLink to="/dashboard/profile" style={navItemStyle}>
            <span style={navIcon} aria-hidden="true">{user.role === 'bank_staff' ? '🛡️' : '👤'}</span>
            {user.role === 'bank_staff' ? 'Verify' : 'Profile'}
          </NavLink>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              marginTop: 10,
              width: '100%',
              background: '#ffffff',
              color: '#2a3b5d',
              fontWeight: 600,
              fontSize: '0.95rem',
              border: '1px solid #e9eef6',
              borderRadius: 10,
              padding: '10px 14px',
              cursor: 'pointer',
              transition: 'background 0.15s, border-color 0.15s',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = '#f7fafd'; e.currentTarget.style.borderColor = '#cfd8e3'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#e9eef6'; }}
          >
            <span aria-hidden="true">🚪</span>Logout
          </button>
        </aside>

        <main>
          <Outlet context={{ user, setUser }} />
        </main>
      </div>

      <style>{`
        @media (max-width: 760px) {
          .vp-dashboard-grid {
            grid-template-columns: 1fr !important;
          }
        }
        @media (max-width: 600px) {
          .vp-app-header {
            padding: 18px 14px 18px !important;
            border-bottom-left-radius: 22px !important;
            border-bottom-right-radius: 22px !important;
            margin-bottom: 16px !important;
          }
          .vp-welcome {
            font-size: 1.15rem !important;
          }
        }
      `}</style>
    </div>
  );
}

export default Dashboard;
