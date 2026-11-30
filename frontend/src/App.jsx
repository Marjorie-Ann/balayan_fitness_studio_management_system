import React, { useState } from 'react';
import WelcomePage from './pages/WelcomePage';
import SignInPage from './pages/SignInPage';
import ChangePassword from './pages/ChangePassword';
import DashboardPage from './pages/TrainerDashboard';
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

  const resolvedUser = currentUser
    ? currentUser.trainer ||
      currentUser.client ||
      currentUser.user ||
      currentUser.data ||
      currentUser
    : null;

  if (page === 'welcome') {
    return <WelcomePage onEnterLogin={() => setPage('signin')} />;
  }

  if (page === 'dashboard' && resolvedUser) {
    const role = (
      resolvedUser.role ||
      (currentUser.trainer ? 'trainer' : currentUser.client ? 'client' : '')
    ).toLowerCase();

    // Admin Dashboard (CONNECTED)
    if (role === 'admin') {
      return <AdminLayout admin={resolvedUser} onLogout={handleLogout} />;
    }

    // Client Dashboard
    if (role === 'client') {
      return (
        <ClientDashboard
          client={resolvedUser}
          onLogout={handleLogout}
          onGoToChangePassword={() => setPage('changepass')}
        />
      );
    }

    // Trainer Dashboard
    return (
      <DashboardPage
        trainer={resolvedUser}
        onLogout={handleLogout}
        onGoToChangePassword={() => setPage('changepass')}
      />
    );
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
        <ChangePassword
          currentUser={resolvedUser}
          onBackToSignIn={() => setPage(resolvedUser ? 'dashboard' : 'signin')}
        />
      )}
    </div>
  );
}