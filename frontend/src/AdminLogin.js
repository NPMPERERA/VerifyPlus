import React, { useState } from 'react';
import './LoginPage.css';
import { useNavigate, Link } from 'react-router-dom';

function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState({});
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const navigate = useNavigate();

  const validateForm = () => {
    const newErrors = {};
    if (!email) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Email is invalid';
    if (!password) newErrors.password = 'Password is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateOtp = () => {
    const newErrors = {};
    if (!otp) newErrors.otp = 'OTP is required';
    else if (!/^\d{6}$/.test(otp)) newErrors.otp = 'OTP must be 6 digits';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    if (!validateForm()) return;

    setLoading(true);
    try {
      const response = await fetch('/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();

      if (response.ok && data.otp_sent) {
        setShowOtpInput(true);
        setMessage('OTP sent to your email. Please enter it below.');
      } else {
        setMessage(data.message || 'Admin sign-in failed.');
      }
    } catch (error) {
      console.error('Error during admin login:', error);
      setMessage('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    if (!validateOtp()) return;

    setOtpLoading(true);
    try {
      const response = await fetch('/admin/verify_otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });
      const data = await response.json();

      if (response.ok) {
        if (data.token) localStorage.setItem('token', data.token);
        if (data.user) localStorage.setItem('user', JSON.stringify(data.user));
        navigate('/admin/users');
      } else {
        setMessage(data.message || 'Invalid OTP. Please try again.');
      }
    } catch (error) {
      console.error('Error during admin OTP verification:', error);
      setMessage('Network error. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-brand">
        <div className="auth-brand__mark" aria-hidden="true">V+</div>
        <div>
          <div className="auth-brand__name">Verify<span>Plus</span></div>
          <span className="auth-brand__tagline">Admin portal</span>
        </div>
      </div>

      <div className="login-container">
        <h1>{showOtpInput ? 'Enter your OTP' : 'Admin sign-in'}</h1>
        <p className="auth-subtitle">
          {showOtpInput
            ? 'We just emailed you a 6-digit code. It expires in 5 minutes.'
            : 'Sign in with your administrator email and password.'}
        </p>

        {!showOtpInput ? (
          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                placeholder="admin@verifyplus.local"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors({ ...errors, email: '' });
                }}
                className={errors.email ? 'error' : ''}
              />
              {errors.email && <span className="error-message">{errors.email}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrors({ ...errors, password: '' });
                }}
                className={errors.password ? 'error' : ''}
              />
              {errors.password && <span className="error-message">{errors.password}</span>}
            </div>

            <button type="submit" disabled={loading}>
              {loading ? 'Sending OTP…' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} className="otp-form">
            <div className="form-group">
              <label htmlFor="otp">6-digit code</label>
              <input
                type="text"
                id="otp"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setErrors({ ...errors, otp: '' });
                }}
                maxLength="6"
                inputMode="numeric"
                placeholder="••••••"
                className={errors.otp ? 'error' : ''}
                style={{ letterSpacing: 6, fontSize: '1.4rem', textAlign: 'center' }}
              />
              {errors.otp && <span className="error-message">{errors.otp}</span>}
            </div>
            <button type="submit" disabled={otpLoading}>
              {otpLoading ? 'Verifying…' : 'Verify OTP'}
            </button>
          </form>
        )}

        {message && (
          <p
            className={`message ${
              message.toLowerCase().includes('fail') ||
              message.toLowerCase().includes('invalid') ||
              message.toLowerCase().includes('error')
                ? 'error'
                : ''
            }`}
          >
            {message}
          </p>
        )}

        <div className="auth-footer">
          <Link to="/">Back to customer sign-in</Link>
        </div>
      </div>
    </div>
  );
}

export default AdminLogin;
