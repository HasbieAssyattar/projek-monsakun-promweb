// Layar autentikasi (Masuk & Daftar Siswa) dengan maskot MONI reaktif dan proteksi Turnstile
import { useState, useEffect, useRef } from 'react';
import { SvgArt, MoniMascot, MonsakunLogo, UIIcons, useToasts, ToastRegion } from './MonsakunAssets';

// Site key Cloudflare Turnstile (fallback ke dummy test key saat mode pengembangan lokal)
const TURNSTILE_SITE_KEY =
  import.meta.env.VITE_TURNSTILE_SITE_KEY ||
  (import.meta.env.DEV ? '1x00000000000000000000AA' : '');

// Preset akun demo cepat khusus mode development agar mudah menguji peran berbeda
const DEMO_ACCOUNTS = {
  student: { username: 'siswa1', password: '123456', label: 'Siswa (siswa1)' },
  teacher: { username: 'guru1', password: 'guru123', label: 'Guru (guru1)' },
  admin: { username: 'admin', password: 'admin123', label: 'Admin (admin)' },
};

export default function LoginView({ apiUrl, onAuthSuccess, externalError = '' }) {
  // State form login/registrasi serta status fokus password untuk ekspresi maskot
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [selectedDemo, setSelectedDemo] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef(null);
  const turnstileWidgetIdRef = useRef(null);
  const { toasts, pushToast } = useToasts();

  // Render widget Turnstile hanya saat tab Daftar Siswa aktif dan bersihkan saat berpindah tab
  useEffect(() => {
    if (mode !== 'register' || !TURNSTILE_SITE_KEY) return undefined;
    let cancelled = false;
    let pollId = null;

    const mountWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return false;
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        language: 'id',
        callback: (token) => setTurnstileToken(token),
        'expired-callback': () => setTurnstileToken(''),
        'error-callback': () => setTurnstileToken(''),
      });
      return true;
    };

    // Tunggu skrip eksternal Turnstile selesai dimuat jika belum siap saat mount
    if (!mountWidget()) {
      pollId = setInterval(() => {
        if (mountWidget()) clearInterval(pollId);
      }, 200);
    }

    return () => {
      cancelled = true;
      if (pollId) clearInterval(pollId);
      if (turnstileWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
      setTurnstileToken('');
    };
  }, [mode]);

  // Reset seluruh input dan error saat berganti antara mode Masuk dan Daftar Siswa
  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSelectedDemo('');
    setUsername('');
    setPassword('');
    setConfirmPassword('');
    setTurnstileToken('');
  };

  // Isi otomatis kolom login dari tombol akun demo (hanya muncul di mode dev)
  const handleFillDemo = (roleKey) => {
    const preset = DEMO_ACCOUNTS[roleKey];
    if (!preset) return;
    setMode('login');
    setError('');
    setSelectedDemo(roleKey);
    setUsername(preset.username);
    setPassword(preset.password);
    pushToast(`Akun demo ${preset.label} siap digunakan`);
  };

  // Validasi form lokal lalu kirim permintaan ke POST /login atau POST /register
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register' && password !== confirmPassword) {
      setError('Konfirmasi password belum cocok dengan password pertama.');
      return;
    }
    if (mode === 'register' && !turnstileToken) {
      setError('Selesaikan verifikasi "Saya bukan robot" terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'register' ? '/register' : '/login';
      const payload =
        mode === 'register' ? { username, password, turnstileToken } : { username, password };
      const res = await fetch(`${apiUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || 'Gagal memproses autentikasi.');
        if (mode === 'register' && turnstileWidgetIdRef.current !== null && window.turnstile) {
          window.turnstile.reset(turnstileWidgetIdRef.current);
          setTurnstileToken('');
        }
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
  const isRegister = mode === 'register';
  // Pilih pose MONI sesuai konteks: error, fokus password (tutup mata), daftar, atau sambutan
  const loginMascotPose = displayError
    ? 'moni_13_confused'
    : passwordFocused
    ? 'moni_14_peek_password'
    : isRegister
    ? 'moni_07_cheerful'
    : 'moni_01_welcome';

  return (
    <div className="auth-layout">
      {/* Panel ilustrasi kiri untuk desktop */}
      <aside className="auth-hero">
        <SvgArt name="scene_login_bg" className="auth-hero-bg" />
        <div className="auth-hero-top">
          <MonsakunLogo variant="horizontal" size="md" />
        </div>

        <div className="auth-hero-center">
          <div className="auth-mascot-stage">
            <MoniMascot name={loginMascotPose} className="moni-float" />
          </div>
          <h1 className="auth-hero-title">Susun Cerita, Kuasai Matematika</h1>
          <p className="auth-hero-desc">
            Latihan soal cerita matematika interaktif bersama MONI lewat tiga langkah susun kalimat
            yang seru.
          </p>
        </div>

        <div style={{ height: 12 }} />
      </aside>

      {/* Panel form autentikasi di kanan (atau layar penuh pada perangkat mobile) */}
      <main className="auth-panel-wrap view-animate">
        <div className="auth-form-box">
          <div className="auth-mobile-header">
            <MonsakunLogo variant="horizontal" size="md" style={{ marginBottom: 12 }} />
            <MoniMascot name={loginMascotPose} style={{ width: 112, height: 112 }} />
          </div>

          {/* Tab pemilih mode Masuk dan Daftar Siswa */}
          <div className="seg-tabs" data-idx={isRegister ? '1' : '0'} role="tablist" aria-label="Mode autentikasi">
            <div className="seg-pill" />
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              className={`seg-tab-btn ${!isRegister ? 'active' : ''}`}
              onClick={() => switchMode('login')}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              className={`seg-tab-btn ${isRegister ? 'active' : ''}`}
              onClick={() => switchMode('register')}
            >
              Daftar Siswa
            </button>
          </div>

          <h2 className="auth-heading">
            {isRegister ? 'Daftar Akun Siswa' : 'Selamat Datang Kembali'}
          </h2>
          <p className="auth-subheading">
            {isRegister
              ? 'Buat akun baru untuk mulai menyusun cerita matematika.'
              : 'Masuk dengan akun siswa, guru, atau admin kamu.'}
          </p>

          <form onSubmit={handleSubmit} autoComplete="off">
            <div className="mk-field-group">
              <label className="mk-field-label" htmlFor="auth-username">
                Username
              </label>
              <div className="mk-input-wrap">
                <input
                  id="auth-username"
                  className="mk-text-input"
                  type="text"
                  placeholder={isRegister ? 'Minimal 3 karakter (contoh: dina_5a)' : 'Ketik username kamu'}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="mk-field-group">
              <label className="mk-field-label" htmlFor="auth-password">
                Password
              </label>
              <div className="mk-input-wrap">
                <input
                  id="auth-password"
                  className="mk-text-input"
                  style={{ paddingRight: 48 }}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={isRegister ? 'Minimal 4 karakter' : 'Masukkan password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  required
                />
                <button
                  type="button"
                  className="pwd-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Tampilkan atau sembunyikan password"
                >
                  {showPassword ? UIIcons.eyeOff : UIIcons.eye}
                </button>
              </div>
            </div>

            {/* Kolom konfirmasi password dan Turnstile hanya tampil saat mendaftar */}
            {isRegister && (
              <>
                <div className="mk-field-group">
                  <label className="mk-field-label" htmlFor="auth-confirm">
                    Ulangi Password
                  </label>
                  <div className="mk-input-wrap">
                    <input
                      id="auth-confirm"
                      className="mk-text-input"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Ketik ulang password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </div>
                {TURNSTILE_SITE_KEY ? (
                  <div className="turnstile-wrap" ref={turnstileRef} />
                ) : (
                  <div className="feedback-box wrong" style={{ margin: '12px 0 16px' }}>
                    Verifikasi keamanan (Cloudflare Turnstile) belum dikonfigurasi oleh admin.
                  </div>
                )}
              </>
            )}

            {displayError && (
              <div className="feedback-box wrong" style={{ marginBottom: 16, marginTop: 0 }}>
                {displayError}
              </div>
            )}

            <button
              type="submit"
              className="btn-gold-3d btn-full"
              style={{ marginTop: 6 }}
              disabled={submitting}
            >
              {submitting
                ? 'Memproses...'
                : isRegister
                ? 'Daftar & Mulai Belajar'
                : 'Masuk ke MONIMATH'}
            </button>
          </form>

          {/* Tombol isi akun demo otomatis khusus environment dev */}
          {!isRegister && import.meta.env.DEV && (
            <>
              <div className="demo-divider">Isi Akun Demo</div>
              <div className="demo-btn-grid">
                <button
                  type="button"
                  className={`demo-role-btn ${selectedDemo === 'student' ? 'active' : ''}`}
                  onClick={() => handleFillDemo('student')}
                >
                  Siswa
                </button>
                <button
                  type="button"
                  className={`demo-role-btn ${selectedDemo === 'teacher' ? 'active' : ''}`}
                  onClick={() => handleFillDemo('teacher')}
                >
                  Guru
                </button>
                <button
                  type="button"
                  className={`demo-role-btn ${selectedDemo === 'admin' ? 'active' : ''}`}
                  onClick={() => handleFillDemo('admin')}
                >
                  Admin
                </button>
              </div>
            </>
          )}

          <p className="auth-switch-foot">
            {isRegister ? 'Sudah punya akun?' : 'Siswa baru di MONIMATH?'}
            <button
              type="button"
              className="link-btn"
              onClick={() => switchMode(isRegister ? 'login' : 'register')}
            >
              {isRegister ? 'Masuk di sini' : 'Daftar sekarang'}
            </button>
          </p>
        </div>
      </main>

      <ToastRegion toasts={toasts} />
    </div>
  );
}
