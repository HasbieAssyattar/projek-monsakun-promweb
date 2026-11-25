import { useState, useRef } from 'react';
import { BrandIcon, AlertCircleIcon } from '../components/Icons';

const STEPS_GUIDE = (
  <ol className="steps-list">
    <li>
      <span className="step-num">1</span>
      <span>Baca target operasi hitung matematika di papan tulis.</span>
    </li>
    <li>
      <span className="step-num">2</span>
      <span>Susun 3 kartu kalimat (Awal, Perubahan, Pertanyaan) yang logis.</span>
    </li>
    <li>
      <span className="step-num">3</span>
      <span>Periksa susunanmu dan dapatkan umpan balik instan.</span>
    </li>
  </ol>
);

export function Home({ onLogin }) {
  const [username, setUsername] = useState('siswa1');
  const [password, setPassword] = useState('123456');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const usernameInputRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      await onLogin(username, password);
    } catch (err) {
      setError(err.message);
      usernameInputRef.current?.focus();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="login-layout">
      <section className="hero-panel">
        <div className="brand">
          <BrandIcon />
          <span>MONSAKUN</span>
        </div>
        <h1>Belajar Matematika dengan Menyusun Soal Cerita Sendiri</h1>
        <p className="hero-lead">
          Bukan sekadar menghitung hasil akhir. Di MONSAKUN, kamu merangkai
          tiga potongan kalimat menjadi soal cerita matematika yang utuh dan
          masuk akal.
        </p>
        {STEPS_GUIDE}
      </section>

      <section className="surface-card login-card" aria-labelledby="login-heading">
        <h2 id="login-heading">Mulai Belajar</h2>
        <p className="login-subtitle">Masuk dengan akun siswa untuk menyimpan progres levelmu.</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              ref={usernameInputRef}
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              spellCheck={false}
              placeholder="siswa1…"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Kata Sandi</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi…"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error ? (
            <div className="form-error" role="alert" aria-live="polite">
              <AlertCircleIcon />
              <span>{error}</span>
            </div>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Masuk…' : 'Masuk & Mulai Belajar'}
          </button>
        </form>

        <p className="demo-hint">
          Akun latihan siap pakai: <strong>siswa1</strong> / <strong>123456</strong>
        </p>
      </section>
    </div>
  );
}
