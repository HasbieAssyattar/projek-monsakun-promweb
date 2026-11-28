import { useState } from 'react';

export default function LoginView({ apiUrl, onAuthSuccess, externalError = '' }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('siswa1');
  const [password, setPassword] = useState('123456');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    if (nextMode === 'register') {
      setUsername('');
      setPassword('');
      setConfirmPassword('');
    } else {
      setUsername('siswa1');
      setPassword('123456');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && password !== confirmPassword) {
      setError('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/register' : '/login';
      const res = await fetch(`${apiUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || 'Gagal memproses autentikasi.');
        return;
      }
      await onAuthSuccess(data.token, data.user);
    } catch {
      setError('Gagal terhubung ke server API.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = error || externalError;

  return (
    <div className="center-box">
      <div className="card-box login-box">
        <div className="brand-mark">
          <span className="brand-triplet" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <h1>MONSAKUN</h1>
        </div>
        <p className="subtitle">Latihan menyusun soal cerita matematika</p>

        <div className="auth-mode-tabs" role="tablist" aria-label="Mode autentikasi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-mode-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => switchMode('login')}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-mode-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => switchMode('register')}
          >
            Daftar Siswa
          </button>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="auth-username">Username</label>
            <input
              id="auth-username"
              type="text"
              placeholder={mode === 'register' ? 'Minimal 3 karakter' : ''}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              placeholder={mode === 'register' ? 'Minimal 4 karakter' : ''}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
            />
          </div>
          {mode === 'register' && (
            <div className="form-field">
              <label htmlFor="auth-confirm">Ulangi Password</label>
              <input
                id="auth-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
          )}
          {displayError && <p className="error-text">{displayError}</p>}
          <button type="submit" className="btn-primary btn-full" disabled={submitting}>
            {submitting
              ? 'Memproses...'
              : mode === 'register'
              ? 'Buat Akun Siswa'
              : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
