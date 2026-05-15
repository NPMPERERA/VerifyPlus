import React, { useState, useRef, useEffect } from 'react';
import './LoginPage.css'; // We will create this file for styling
import { useNavigate, Link } from 'react-router-dom';

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState(''); // State to hold messages from backend
  const [loading, setLoading] = useState(false); // Loading state for login
  const [otpLoading, setOtpLoading] = useState(false); // Loading state for OTP
  const [showOtpInput, setShowOtpInput] = useState(false); // New state to control OTP input visibility
  const [otp, setOtp] = useState(''); // New state for OTP input
  const [errors, setErrors] = useState({});
  const videoRef = useRef(null); // Ref for the video element
  const photoRef = useRef(null); // Ref for the canvas element
  const [hasPhoto, setHasPhoto] = useState(false); // State to track if a photo is captured
  const navigate = useNavigate();

  const validateForm = () => {
    const newErrors = {};
    if (!email) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Email is invalid';
    if (!password) newErrors.password = 'Password is required';
    if (!hasPhoto) newErrors.photo = 'Please take a photo';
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

  const getVideo = () => {
    if (!videoRef.current || videoRef.current.srcObject) return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setMessage('Camera API not available. Please use a modern browser over HTTPS.');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { width: 300, height: 225 } })
      .then(stream => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        if (video.paused || video.ended) {
          try {
            const p = video.play();
            if (p && typeof p.then === 'function') p.catch(() => {});
          } catch (e) { /* noop */ }
        }
      })
      .catch(err => {
        console.error('Error accessing camera:', err);
        setMessage('Could not access camera. Please ensure you have a webcam and grant permissions.');
      });
  };

  // Function to take a photo
  const takePhoto = () => {
    const width = 300;
    const height = 225;

    let video = videoRef.current;
    let photo = photoRef.current;

    photo.width = width;
    photo.height = height;

    let ctx = photo.getContext('2d');
    ctx.drawImage(video, 0, 0, width, height);
    setHasPhoto(true);
    setErrors({...errors, photo: ''});
  };

  // Function to close the photo (retake)
  const closePhoto = () => {
    let photo = photoRef.current;
    let ctx = photo.getContext('2d');

    ctx.clearRect(0, 0, photo.width, photo.height);
    setHasPhoto(false);
  };

  // Function to handle initial login submission (email, password, face image)
  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    
    if (!validateForm()) return;
    
    setLoading(true);
    const photo = photoRef.current;
    const imageDataUrl = photo.toDataURL('image/jpeg');

    try {
      const response = await fetch('/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password, faceImage: imageDataUrl }),
      });

      const data = await response.json();
      
      if (response.ok) {
        if (data.otp_sent) {
          setShowOtpInput(true);
          setMessage('OTP sent to your email. Please enter it below.');
        } else {
          // Update only the email in localStorage if name exists
          const storedUser = JSON.parse(localStorage.getItem('user'));
          if (storedUser && storedUser.name) {
            localStorage.setItem('user', JSON.stringify({ name: storedUser.name, email }));
          } else {
            localStorage.setItem('user', JSON.stringify({ name: '', email }));
          }
          navigate('/dashboard');
        }
      } else {
        setMessage(data.message || 'Login failed. Please check your credentials.');
      }
    } catch (error) {
      console.error('Error during login:', error);
      setMessage('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Function to handle OTP verification submission
  const handleOtpSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    
    if (!validateOtp()) return;
    
    setOtpLoading(true);

    try {
      const response = await fetch('/verify_otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, otp }),
      });

      const data = await response.json();
      
      if (response.ok) {
        if (data.token) {
          localStorage.setItem('token', data.token);
        }
        if (data.user) {
          localStorage.setItem('user', JSON.stringify(data.user));
        } else {
          const storedUser = JSON.parse(localStorage.getItem('user'));
          if (storedUser && storedUser.name) {
            localStorage.setItem('user', JSON.stringify({ name: storedUser.name, email }));
          } else {
            localStorage.setItem('user', JSON.stringify({ name: '', email }));
          }
        }
        navigate('/dashboard');
      } else {
        setMessage(data.message || 'Invalid OTP. Please try again.');
      }
    } catch (error) {
      console.error('Error during OTP verification:', error);
      setMessage('Network error. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  useEffect(() => {
    getVideo();
    return () => {
      // Clean up video stream
      const video = videoRef.current;
      if (video && video.srcObject) {
        video.srcObject.getTracks().forEach(track => track.stop());
        video.srcObject = null;
      }
    };
  }, []);

  return (
    <div className="auth-shell">
      <div className="auth-brand">
        <div className="auth-brand__mark" aria-hidden="true">V+</div>
        <div>
          <div className="auth-brand__name">Verify<span>Plus</span></div>
          <span className="auth-brand__tagline">Secure banking, made simple</span>
        </div>
      </div>

      <div className="login-container">
        <h1>{showOtpInput ? 'Enter your OTP' : 'Welcome back'}</h1>
        <p className="auth-subtitle">
          {showOtpInput
            ? 'We just emailed you a 6-digit code. It expires in 5 minutes.'
            : 'Sign in with your password and a quick face check.'}
        </p>

        {!showOtpInput ? (
          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                type="email"
                id="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors({...errors, email: ''});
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
                  setErrors({...errors, password: ''});
                }}
                className={errors.password ? 'error' : ''}
              />
              {errors.password && <span className="error-message">{errors.password}</span>}
            </div>

            <div className="form-group">
              <label>Face check</label>
              <div className="camera-container">
                <video ref={videoRef} playsInline></video>
                {!hasPhoto && (
                  <button type="button" onClick={takePhoto} disabled={loading}>Take photo</button>
                )}
                {errors.photo && <span className="error-message">{errors.photo}</span>}
              </div>
              <div className={'result-container ' + (hasPhoto ? 'hasPhoto' : '')}>
                <canvas ref={photoRef}></canvas>
                {hasPhoto && (
                  <button type="button" onClick={closePhoto} disabled={loading}>Retake photo</button>
                )}
              </div>
            </div>

            <button type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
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
                  setErrors({...errors, otp: ''});
                }}
                maxLength="6"
                inputMode="numeric"
                placeholder="••••••"
                className={errors.otp ? 'error' : ''}
                style={{ letterSpacing: 6, fontSize: '1.4rem', textAlign: 'center' }}
              />
              {errors.otp && <span className="error-message">{errors.otp}</span>}
            </div>
            <button type="submit" disabled={otpLoading}>{otpLoading ? 'Verifying…' : 'Verify OTP'}</button>
          </form>
        )}

        {message && (
          <p className={`message ${message.toLowerCase().includes('fail') || message.toLowerCase().includes('invalid') || message.toLowerCase().includes('error') ? 'error' : ''}`}>
            {message}
          </p>
        )}

        <div className="auth-footer">
          {!showOtpInput ? (
            <>New to VerifyPlus?<Link to="/register">Create an account</Link></>
          ) : (
            <>Wrong account?<Link to="/">Back to sign in</Link></>
          )}
        </div>
      </div>
    </div>
  );
}

export default LoginPage; 