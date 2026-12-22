import React, { useState, useEffect } from 'react';
import { DEFAULT_USERS } from '../data/initialData';
import { loginViaApi } from '../services/tursoService';

const REMEMBER_USER_KEY = 'tmb_remembered_username';

const TOP_NAV_INFO = {
  about: {
    title: 'Tentang Kami',
    content:
      'TANI MAKMUR adalah sistem informasi distribusi pupuk bersubsidi terpadu untuk pengelolaan operasional Cabang Magetan dan Cabang Sragen secara akurat dan real-time.',
  },
  services: {
    title: 'Layanan Operasional',
    content:
      'Mencakup pencatatan Penebusan DO Supplier, Pengeluaran DO Gudang, Penyaluran ke Kios, Pelunasan Pembayaran Kios, Kas Angkutan, Kas Umum, serta pelaporan keuangan.',
  },
  contact: {
    title: 'Contact Us',
    content:
      'Untuk bantuan akses akun, sinkronisasi data, atau kendala operasional cabang Magetan & Sragen, silakan hubungi Admin Pusat / Operator Cabang masing-masing.',
  },
};

export default function LoginPage({ onLogin, usersList = DEFAULT_USERS, sessionMessage = '' }) {
  const [username, setUsername] = useState(() => localStorage.getItem(REMEMBER_USER_KEY) || '');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem(REMEMBER_USER_KEY)));
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeInfoKey, setActiveInfoKey] = useState(null);

  useEffect(() => {
    if (!rememberMe) {
      localStorage.removeItem(REMEMBER_USER_KEY);
    }
  }, [rememberMe]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const cleanUser = username.trim();
    if (rememberMe && cleanUser) {
      localStorage.setItem(REMEMBER_USER_KEY, cleanUser);
    } else {
      localStorage.removeItem(REMEMBER_USER_KEY);
    }

    try {
      const apiRes = await loginViaApi(cleanUser, password);
      if (!apiRes?.unavailable && apiRes?.user) {
        onLogin(apiRes.user);
        return;
      }

      // Fallback lokal saat berjalan di Vite dev tanpa Cloudflare Worker (/api/login)
      const user = usersList.find(
        (u) => u.username.toLowerCase() === cleanUser.toLowerCase() && u.password === password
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
    <div
      className="login-page-shell"
      style={{
        minHeight: '100vh',
        position: 'relative',
        backgroundImage: "url('/pexels-tomfisk-4726224.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      {/* Subtle dark overlay so white text & underlines stay crisp over the photo */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(6, 24, 14, 0.34)',
          pointerEvents: 'none',
        }}
      />

      {/* Top Navigation Bar */}
      <header
        className="login-header"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 2,
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: '16px',
          padding: '22px 44px',
        }}
      >
        <button
          type="button"
          onClick={() => setActiveInfoKey(null)}
          style={{
            justifySelf: 'start',
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            textAlign: 'left',
            display: 'flex',
            flexDirection: 'column',
            gap: '4px',
          }}
        >
          <span
            className="login-brand-title"
            style={{
              fontSize: '36px',
              fontWeight: 800,
              letterSpacing: '4px',
              lineHeight: 1.1,
              color: '#ffffff',
              textShadow: '0 2px 14px rgba(0, 0, 0, 0.5)',
            }}
          >
            TANI <span style={{ color: '#86efac' }}>MAKMUR</span>
          </span>
          <span
            className="login-brand-subtitle"
            style={{
              fontSize: '13px',
              fontWeight: 600,
              letterSpacing: '3.2px',
              color: 'rgba(220, 252, 231, 0.92)',
              textTransform: 'uppercase',
              textShadow: '0 1px 6px rgba(0, 0, 0, 0.5)',
            }}
          >
            Distributor Pupuk Bersubsidi
          </span>
        </button>

        <img
          src="/pupuk-indonesia-logo.png"
          alt="Pupuk Indonesia"
          style={{
            justifySelf: 'center',
            height: '58px',
            width: 'auto',
            display: 'block',
            objectFit: 'contain',
            filter: 'drop-shadow(0 2px 8px rgba(255, 255, 255, 0.45))',
          }}
        />

        <nav
          className="login-header-nav"
          style={{
            justifySelf: 'end',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            padding: '6px',
            borderRadius: '999px',
            background: 'linear-gradient(155deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.05) 100%)',
            border: '1px solid rgba(255, 255, 255, 0.28)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.28)',
          }}
        >
          {[
            { key: null, label: 'Home' },
            { key: 'about', label: 'About' },
            { key: 'services', label: 'Services' },
            { key: 'contact', label: 'Contact Us' },
          ].map((item) => {
            const isActive = activeInfoKey === item.key;
            return (
              <button
                key={item.label}
                type="button"
                className={`login-nav-btn ${isActive ? 'active' : ''}`}
                onClick={() => setActiveInfoKey(item.key)}
                style={{
                  background: isActive
                    ? 'linear-gradient(90deg, #0b3b20 0%, #15803d 100%)'
                    : 'transparent',
                  border: isActive
                    ? '1px solid rgba(134, 239, 172, 0.45)'
                    : '1px solid transparent',
                  borderRadius: '999px',
                  padding: '10px 26px',
                  cursor: 'pointer',
                  fontSize: '16.5px',
                  fontWeight: isActive ? 700 : 600,
                  letterSpacing: '0.6px',
                  color: isActive ? '#ffffff' : 'rgba(248, 250, 252, 0.95)',
                  textShadow: '0 1px 4px rgba(0, 0, 0, 0.35)',
                  boxShadow: isActive ? '0 4px 14px rgba(0, 0, 0, 0.3)' : 'none',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Centered Translucent Rounded Login Card (Sharp, No Blur) */}
      <div
        className="modal-content"
        style={{
          position: 'relative',
          zIndex: 1,
          width: '100%',
          maxWidth: '390px',
          minHeight: '450px',
          maxHeight: 'none',
          padding: '44px 36px',
          borderRadius: '34px',
          background: 'linear-gradient(155deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.05) 100%)',
          border: '1px solid rgba(255, 255, 255, 0.28)',
          boxShadow: '0 24px 55px rgba(0, 0, 0, 0.36)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        {activeInfoKey && TOP_NAV_INFO[activeInfoKey] ? (
          <div style={{ textAlign: 'center', color: '#ffffff' }}>
            <h1
              style={{
                fontSize: '24px',
                fontWeight: 600,
                color: '#ffffff',
                margin: '0 0 20px 0',
                letterSpacing: '0.8px',
                textShadow: '0 2px 10px rgba(0, 0, 0, 0.4)',
              }}
            >
              {TOP_NAV_INFO[activeInfoKey].title}
            </h1>
            <p
              style={{
                fontSize: '14px',
                lineHeight: 1.7,
                color: '#f1f5f9',
                margin: '0 0 32px 0',
                textShadow: '0 1px 4px rgba(0, 0, 0, 0.4)',
              }}
            >
              {TOP_NAV_INFO[activeInfoKey].content}
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setActiveInfoKey(null)}
              style={{
                width: '100%',
                padding: '12px 18px',
                fontSize: '13.5px',
                fontWeight: 700,
                letterSpacing: '1.2px',
                textTransform: 'uppercase',
                borderRadius: '10px',
                background: 'linear-gradient(90deg, #0b3b20 0%, #15803d 100%)',
                color: '#ffffff',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.32)',
              }}
            >
              Kembali ke Login
            </button>
          </div>
        ) : (
          <>
            <h1
              style={{
                fontSize: '26px',
                fontWeight: 600,
                color: '#ffffff',
                margin: '0 0 34px 0',
                textAlign: 'center',
                letterSpacing: '1px',
                textShadow: '0 2px 10px rgba(0, 0, 0, 0.4)',
              }}
            >
              User Login
            </h1>

        {sessionMessage && !error && (
          <div
            style={{
              backgroundColor: 'rgba(217, 119, 6, 0.9)',
              border: '1px solid rgba(253, 224, 71, 0.45)',
              borderRadius: '6px',
              padding: '9px 12px',
              marginBottom: '18px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: '#ffffff',
              textAlign: 'center',
              lineHeight: 1.4,
            }}
          >
            {sessionMessage}
          </div>
        )}

        {error && (
          <div
            style={{
              backgroundColor: 'rgba(220, 38, 38, 0.88)',
              borderRadius: '6px',
              padding: '9px 12px',
              marginBottom: '18px',
              fontSize: '12.5px',
              fontWeight: 600,
              color: '#ffffff',
              textAlign: 'center',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off">
          <div
            style={{
              borderBottom: '1.5px solid rgba(255, 255, 255, 0.85)',
              padding: '8px 2px',
              marginBottom: '22px',
            }}
          >
            <input
              type="text"
              name="tmb_login_username"
              autoComplete="off"
              className="login-transparent-input"
              placeholder="Username (contoh: admin)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
              required
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                fontSize: '15px',
                fontWeight: 500,
                color: '#ffffff',
                backgroundColor: 'transparent',
                padding: '2px 0',
                textShadow: '0 1px 4px rgba(0, 0, 0, 0.35)',
              }}
            />
          </div>

          <div
            style={{
              borderBottom: '1.5px solid rgba(255, 255, 255, 0.85)',
              padding: '8px 2px',
              marginBottom: '18px',
              position: 'relative',
            }}
          >
            <input
              type={showPassword ? 'text' : 'password'}
              name="tmb_login_password"
              autoComplete="new-password"
              className="login-transparent-input"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                fontSize: '15px',
                fontWeight: 500,
                color: '#ffffff',
                backgroundColor: 'transparent',
                padding: '2px 76px 2px 0',
                textShadow: '0 1px 4px rgba(0, 0, 0, 0.35)',
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: 'absolute',
                right: 0,
                bottom: '8px',
                background: 'rgba(255, 255, 255, 0.16)',
                border: '1px solid rgba(255, 255, 255, 0.35)',
                borderRadius: '4px',
                padding: '3px 8px',
                cursor: 'pointer',
                fontSize: '10.5px',
                color: '#ffffff',
                fontWeight: 600,
              }}
            >
              {showPassword ? 'Sembunyi' : 'Tampilkan'}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '26px', fontSize: '12.5px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#f8fafc', cursor: 'pointer', fontWeight: 500, textShadow: '0 1px 4px rgba(0,0,0,0.4)' }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{ accentColor: '#16a34a', cursor: 'pointer' }}
              />
              Ingat username
            </label>
          </div>

          <button
            type="submit"
            className="btn-primary"
            disabled={isLoading}
            style={{
              width: '100%',
              padding: '12px 18px',
              fontSize: '14px',
              fontWeight: 700,
              letterSpacing: '1.5px',
              textTransform: 'uppercase',
              borderRadius: '10px',
              background: 'linear-gradient(90deg, #0b3b20 0%, #15803d 100%)',
              color: '#ffffff',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.32)',
              opacity: isLoading ? 0.75 : 1,
            }}
          >
            {isLoading ? 'Memverifikasi...' : 'LOGIN'}
          </button>
        </form>
          </>
        )}
      </div>
    </div>
  );
}
