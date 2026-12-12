import React, { useState } from 'react';
import { DEFAULT_USERS } from '../data/initialData';
import { loginViaApi } from '../services/tursoService';

export default function LoginPage({ onLogin, usersList = DEFAULT_USERS, settings = {} }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const apiRes = await loginViaApi(username.trim(), password);
      if (!apiRes?.unavailable && apiRes?.user) {
        onLogin(apiRes.user);
        return;
      }

      // Fallback lokal saat berjalan di Vite dev tanpa Cloudflare Worker (/api/login)
      const user = usersList.find(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password
      );
      if (user) {
        const { password: _pwd, ...safeUser } = user;
        onLogin(safeUser);
      } else {
        setError('Username atau password salah. Silakan coba lagi.');
      }
    } catch (err) {
      setError(err.message || 'Username atau password salah. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f3f4f6',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
    }}>
      {/* Login Card */}
      <div style={{
        width: '100%',
        maxWidth: '420px',
        backgroundColor: '#ffffff',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          backgroundColor: '#0f3d21',
          padding: '24px 28px',
          textAlign: 'center',
        }}>
          <h1 style={{ color: '#ffffff', fontSize: '20px', fontWeight: 800, margin: 0 }}>
            {settings?.companyName || 'PT TANI MAKMUR TUNAS MUDA'}
          </h1>
          <p style={{ color: '#bbf7d0', fontSize: '12px', margin: '4px 0 0 0' }}>
            {settings?.appSubtitle || 'Sistem Informasi Distribusi Pupuk Bersubsidi'}
          </p>
        </div>

        {/* Form */}
        <div style={{ padding: '28px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '20px', color: '#111827' }}>
            Masuk ke Akun Anda
          </h2>

          {error && (
            <div style={{
              backgroundColor: '#fef2f2',
              border: '1px solid #fca5a5',
              borderRadius: '4px',
              padding: '10px 14px',
              marginBottom: '16px',
              fontSize: '13px',
              color: '#dc2626',
            }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Username:</label>
              <input
                type="text"
                className="form-input"
                placeholder="Masukkan username Anda"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password:</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Masukkan password Anda"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{ paddingRight: '70px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '11px',
                    color: '#6b7280',
                    fontWeight: 600,
                  }}
                >
                  {showPassword ? 'Sembunyikan' : 'Tampilkan'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={isLoading}
              style={{ width: '100%', padding: '9px', fontSize: '14px', marginTop: '8px', opacity: isLoading ? 0.7 : 1 }}
            >
              {isLoading ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </form>


        </div>
      </div>
    </div>
  );
}
