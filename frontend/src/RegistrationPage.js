import React, { useState, useRef, useEffect } from 'react';
import './LoginPage.css';
import './RegistrationPage.css';
import { useNavigate, Link } from 'react-router-dom';

function RegistrationPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState(''); // New state for phone number
  const [message, setMessage] = useState(''); // State to hold messages from backend
  const [loading, setLoading] = useState(false); // Add loading state
  const videoRef = useRef(null); // Ref for the video element
  const photoRef = useRef(null); // Ref for the canvas element
  const [hasPhoto, setHasPhoto] = useState(false); // State to track if a photo is captured
  const navigate = useNavigate(); // Add navigation
  const [messageType, setMessageType] = useState(''); // 'error' or 'success'
  const messageRef = useRef(null); // For scrolling to message

  const handleInputChange = (setter) => (e) => {
    setter(e.target.value);
    setMessage('');
    setMessageType('');
  };

  const getVideo = () => {
    if (!videoRef.current || videoRef.current.srcObject) return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setMessage('Camera API not available. Please use a modern browser over HTTPS.');
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        },
      })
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
    const width = 640;  // Reduced resolution
    const height = 480;  // Reduced resolution

    let video = videoRef.current;
    let photo = photoRef.current;

    photo.width = width;
    photo.height = height;

    let ctx = photo.getContext('2d');
    // Draw with better quality
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(video, 0, 0, width, height);
    
    // Ensure we're getting a good quality image
    const imageDataUrl = photo.toDataURL('image/jpeg', 0.95); // Slightly reduced quality for better performance
    
    // Verify the image data
    console.log('Captured image size:', imageDataUrl.length);
    console.log('Image data prefix:', imageDataUrl.substring(0, 50));
    
    setHasPhoto(true);
    setMessage('');
    setMessageType('');
  };

  // Function to close the photo (retake)
  const closePhoto = () => {
    let photo = photoRef.current;
    let ctx = photo.getContext('2d');

    ctx.clearRect(0, 0, photo.width, photo.height);
    setHasPhoto(false);
    setMessage('');
    setMessageType('');
  };

  // Function to handle registration submission
  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage('');
    setMessageType('');
    setLoading(true);

    if (!hasPhoto) {
        setMessage('Please take a photo for face registration.');
        setMessageType('error');
        setLoading(false);
        return;
    }

    try {
        const photo = photoRef.current;
        // Use the same quality as in takePhoto
        const imageDataUrl = photo.toDataURL('image/jpeg', 0.95);

        // Validate image size
        if (imageDataUrl.length > 1000000) { // 1MB limit
            setMessage('Image is too large. Please try again with a clearer photo.');
            setMessageType('error');
            setLoading(false);
            return;
        }

        // Log the request data
        const requestData = {
            name,
            email,
            password,
            phoneNumber,
            faceImage: imageDataUrl
        };

        console.log('Sending registration request...');
        const response = await fetch('/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData),
        });

        const data = await response.json();
        console.log('Registration response:', data);
        
        if (!response.ok) {
            throw new Error(data.message || 'Registration failed');
        }

        setMessage(data.message || 'Registration successful!');
        setMessageType('success');

        // Clear form and navigate
        setName('');
        setEmail('');
        setPassword('');
        setPhoneNumber('');
        closePhoto();
        localStorage.setItem('user', JSON.stringify({ name: data.user.name, email: data.user.email }));
        setTimeout(() => navigate('/'), 2000);

    } catch (error) {
        console.error('Error during registration:', error);
        setMessage(error.message || 'A network error occurred during registration.');
        setMessageType('error');
    } finally {
        setLoading(false);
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

  useEffect(() => {
    if (message && messageRef.current) {
      messageRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [message]);

  return (
    <div className="auth-shell">
      <div className="auth-brand">
        <div className="auth-brand__mark" aria-hidden="true">V+</div>
        <div>
          <div className="auth-brand__name">Verify<span>Plus</span></div>
          <span className="auth-brand__tagline">Secure banking, made simple</span>
        </div>
      </div>

      <div className="registration-container">
        <h1>Create your account</h1>
        <p className="auth-subtitle">
          A face check is required at sign-in, so make sure your photo is clear.
        </p>

        <form onSubmit={handleSubmit} className="registration-form">
          <div className="form-group">
            <label htmlFor="name">Full name</label>
            <input
              type="text"
              id="name"
              placeholder="Jane Doe"
              value={name}
              onChange={handleInputChange(setName)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              placeholder="you@example.com"
              value={email}
              onChange={handleInputChange(setEmail)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              placeholder="At least 8 characters"
              value={password}
              onChange={handleInputChange(setPassword)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="phoneNumber">Phone number</label>
            <input
              type="tel"
              id="phoneNumber"
              placeholder="+94 ..."
              value={phoneNumber}
              onChange={handleInputChange(setPhoneNumber)}
              required
            />
          </div>

          <div className="form-group">
            <label>Face capture</label>
            <div className="camera-container">
              <video ref={videoRef} playsInline></video>
              {!hasPhoto && <button type="button" onClick={takePhoto}>Take photo</button>}
              {hasPhoto && <button type="button" onClick={closePhoto}>Retake photo</button>}
            </div>
            <div className={'result-container ' + (hasPhoto ? 'hasPhoto' : '')}>
              <canvas ref={photoRef}></canvas>
            </div>
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        {message && (
          <p ref={messageRef} className={`message ${messageType}`}>{message}</p>
        )}

        <div className="auth-footer">
          Already have an account?<Link to="/">Sign in</Link>
        </div>
      </div>
    </div>
  );
}

export default RegistrationPage; 