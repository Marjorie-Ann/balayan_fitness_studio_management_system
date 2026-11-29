import React, { useState } from 'react';
import WelcomePage from './pages/WelcomePage';
import SignInPage from './pages/SignInPage';
import ChangePassword from './pages/ChangePassword';
import DashboardPage from './pages/DashboardPage';
import AdminLayout from './components/AdminLayout';
import ClientDashboard from './pages/ClientDashboard';
import './style.css';

export default function App() {
  const [page, setPage] = useState('welcome');
  const [currentUser, setCurrentUser] = useState(null);

  const handleLogout = () => {
    setCurrentUser(null);
    setPage('welcome');
  };

  if (page === 'welcome') {
    return <WelcomePage onEnterLogin={() => setPage('signin')} />;
  }

  if (page === 'dashboard' && currentUser) {
    const userObj = currentUser.user || currentUser.data || currentUser;
    const role = (userObj.role || '').toLowerCase();

    // Admin Dashboard (CONNECTED)
    if (role === 'admin') {
      return <AdminLayout admin={userObj} onLogout={handleLogout} />;
    }

    // Client Dashboard Placeholder
    if (role === 'client') {
      return (
        <ClientDashboard
          client={userObj}
          onLogout={handleLogout}
          onGoToChangePassword={() => setPage('changepass')}
        />
      );
    }
    // Trainer Dashboard
    return <DashboardPage trainer={userObj} onLogout={handleLogout} />;
  }

  return (
    <div className="app-wrapper">
      {page === 'signin' ? (
        <SignInPage
          onBackToWelcome={() => setPage('welcome')}
          onGoToChangePassword={() => setPage('changepass')}
          onLoginSuccess={(loggedUser) => {
            setCurrentUser(loggedUser);
            setPage('dashboard');
          }}
        />
      ) : (
        <ChangePassword onBackToSignIn={() => setPage('signin')} />
      )}
    </div>
  );
}