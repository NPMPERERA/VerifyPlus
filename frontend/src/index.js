import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css'; // We will create this file later for global styles
import RegistrationPage from './RegistrationPage'; // Import the RegistrationPage component
import LoginPage from './LoginPage';
import Dashboard from './Dashboard';
import OverviewPage from './OverviewPage';
import PaymentsPage from './PaymentsPage';
import ProfilePage from './ProfilePage';
import AdminLogin from './AdminLogin';
import AdminUsers from './AdminUsers';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    console.error('[VerifyPlus] Unhandled promise rejection:', event.reason);
    if (event.reason && event.reason.stack) {
      console.error('[VerifyPlus] Stack:', event.reason.stack);
    }
  });
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/register" element={<RegistrationPage />} />
        <Route path="/dashboard" element={<Dashboard />}>
          <Route index element={<OverviewPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/users" element={<AdminUsers />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
); 