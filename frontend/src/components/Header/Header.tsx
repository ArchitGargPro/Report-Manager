import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import './Header.css';

export function Header() {
  const { user, isAuthenticated, logout } = useAuthStore();
  const navigate = useNavigate();
  
  const handleLogout = () => {
    logout();
    navigate('/login');
  };
  
  return (
    <header className="app-header">
      <div className="container">
        <div className="header-content">
          <Link to="/" className="logo">
            <h1>GGPanel</h1>
          </Link>
          
          <nav className="nav">
            {isAuthenticated && (
              <>
                <Link to="/" className="nav-link">Reports</Link>
                <Link to="/about" className="nav-link">About</Link>
              </>
            )}
          </nav>
          
          <div className="header-actions">
            {isAuthenticated ? (
              <>
                <div className="user-profile">
                  <div className="user-avatar">
                    {user?.name?.charAt(0).toUpperCase()}
                  </div>
                  <span className="user-info">
                    {user?.name}
                  </span>
                </div>
                <button className="btn btn-sm btn-logout" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm">
                Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

