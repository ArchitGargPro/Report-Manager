import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authAPI } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import './Login.css';

export function Login() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setAuth, isAuthenticated } = useAuthStore();
  const [uid, setUid] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  
  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated || localStorage.getItem('access_token')) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);
  
  const loginMutation = useMutation({
    mutationFn: () => authAPI.login(uid, password),
    onSuccess: (data) => {
      // Ensure token is saved synchronously
      setAuth(data.user, data.access_token);
      
      // Clear any cached queries
      queryClient.clear();
      
      // Navigate after ensuring token is saved
      setTimeout(() => {
        navigate('/', { replace: true });
      }, 100);
    },
    onError: (err: any) => {
      setError(err.response?.data?.detail || 'Login failed');
    },
  });
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    loginMutation.mutate();
  };
  
  return (
    <div className="login-container">
      <div className="login-card">
        <h2>Login to GGPanel</h2>
        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="login-error">
              {error}
            </div>
          )}
          
          <div className="form-group">
            <label htmlFor="uid">User ID</label>
            <input
              id="uid"
              type="text"
              className="input"
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              required
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={loginMutation.isPending}
            style={{ width: '100%' }}
          >
            {loginMutation.isPending ? 'Logging in...' : 'Login'}
          </button>
        </form>
        
        <div className="login-hint">
          <p className="text-sm text-muted">
            Default credentials: admin/admin123 or user/user123
          </p>
        </div>
      </div>
    </div>
  );
}

