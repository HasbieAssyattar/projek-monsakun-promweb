// Root router dan pengelola sesi aplikasi MONSAKUN
import { useState, useEffect, useCallback } from 'react';
import './App.css';
import LoginView from './components/LoginView';
import StudentLevelsView from './components/StudentLevelsView';
import GameWorkspace from './components/GameWorkspace';
import StaffDashboard from './components/StaffDashboard';

// Base URL API dari .env frontend tanpa slash di akhir
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
// Cek apakah role termasuk staff (guru atau admin) untuk akses dashboard manajemen
const isStaffRole = (role) => role === 'admin' || role === 'teacher';

// Ambil token JWT tersimpan di localStorage agar sesi bertahan saat refresh
const readSavedToken = () => {
  try {
    return localStorage.getItem('monsakun_token') || '';
  } catch {
    return '';
  }
};

// Ambil data user tersimpan hanya jika token masih ada
const readSavedUser = () => {
  try {
    const token = localStorage.getItem('monsakun_token');
    const raw = localStorage.getItem('monsakun_user');
    return token && raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export default function App() {
  const [token, setToken] = useState(readSavedToken);
  const [user, setUser] = useState(readSavedUser);
  // Tentukan layar awal berdasarkan sesi tersimpan dan peran pengguna
  const [view, setView] = useState(() => {
    const saved = readSavedUser();
    if (!saved) return 'login';
    return isStaffRole(saved.role) ? 'admin' : 'levels';
  });
  const [sessionError, setSessionError] = useState('');

  const [levels, setLevels] = useState([]);
  const [studentClasses, setStudentClasses] = useState([]);
  // Simpan level dan daftar soal aktif saat masuk ke layar permainan
  const [activeGame, setActiveGame] = useState(null);

  // Bangun header Authorization Bearer untuk setiap request API terproteksi
  const authHeaders = useCallback(
    (extra = {}, tokenOverride = null) => {
      const activeToken = tokenOverride ?? token;
      return {
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        ...extra,
      };
    },
    [token]
  );

  // Hapus sesi saat logout atau token kadaluarsa (401) lalu kembalikan ke layar login
  const clearSession = useCallback((message = '') => {
    localStorage.removeItem('monsakun_token');
    localStorage.removeItem('monsakun_user');
    setToken('');
    setUser(null);
    setActiveGame(null);
    setSessionError(message);
    setView('login');
  }, []);

  // Ambil daftar level dan daftar kelas siswa secara paralel dari backend
  const loadStudentData = useCallback(
    async (roleOverride = null, tokenOverride = null) => {
      const activeRole = roleOverride ?? user?.role;
      const headers = authHeaders({}, tokenOverride);
      const requests = [fetch(`${API_URL}/levels`, { headers })];
      if (activeRole === 'student') {
        requests.push(fetch(`${API_URL}/student/classes`, { headers }));
      }
      const responses = await Promise.all(requests);
      if (responses[0].status === 401) return { unauthorized: true };
      const lvlData = await responses[0].json();
      const clsData = responses[1]?.ok ? await responses[1].json() : [];
      return {
        unauthorized: false,
        levels: Array.isArray(lvlData) ? lvlData : [],
        classes: Array.isArray(clsData) ? clsData : [],
      };
    },
    [user?.role, authHeaders]
  );

  // Muat ulang level dan kelas siswa ke state React dengan proteksi sesi 401
  const fetchLevels = useCallback(
    async (roleOverride = null, tokenOverride = null) => {
      const result = await loadStudentData(roleOverride, tokenOverride);
      if (result.unauthorized) {
        clearSession('Sesi berakhir. Silakan login kembali.');
        return;
      }
      setLevels(result.levels);
      setStudentClasses(result.classes);
    },
    [loadStudentData, clearSession]
  );

  // Sinkronkan data siswa otomatis saat reload halaman dengan token student yang sudah tersimpan
  useEffect(() => {
    if (!user?.id || !token || isStaffRole(user.role)) return;
    let cancelled = false;
    loadStudentData(user.role, token)
      .then((result) => {
        if (cancelled) return;
        if (result.unauthorized) {
          clearSession('Sesi berakhir. Silakan login kembali.');
          return;
        }
        setLevels(result.levels);
        setStudentClasses(result.classes);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role, token, loadStudentData, clearSession]);

  // Simpan token baru setelah login/registrasi berhasil dan arahkan ke panel sesuai role
  const handleAuthSuccess = async (nextToken, nextUser) => {
    setSessionError('');
    setToken(nextToken);
    setUser(nextUser);
    localStorage.setItem('monsakun_token', nextToken);
    localStorage.setItem('monsakun_user', JSON.stringify(nextUser));

    if (isStaffRole(nextUser.role)) {
      setView('admin');
    } else {
      await fetchLevels(nextUser.role, nextToken);
      setView('levels');
    }
  };

  // Ambil detail soal level sebelum membuka GameWorkspace dan kembalikan status error untuk toast
  const handleStartLevel = async (levelId) => {
    try {
      const res = await fetch(`${API_URL}/levels/${levelId}`, {
        headers: authHeaders(),
      });
      if (res.status === 401) {
        clearSession('Sesi berakhir. Silakan login kembali.');
        return { ok: false, silent: true };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          message: data.message || data.error || 'Gagal memuat soal level. Coba lagi.',
        };
      }
      setActiveGame({ level: data.level, questions: data.questions ?? [] });
      setView('game');
      return { ok: true };
    } catch {
      return {
        ok: false,
        message: 'Gagal terhubung ke server API. Periksa koneksi lalu coba lagi.',
      };
    }
  };

  // Render halaman sesuai view aktif: login, panel staff, arena main, atau beranda level siswa
  if (view === 'login' || !user) {
    return (
      <LoginView
        apiUrl={API_URL}
        externalError={sessionError}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  if (view === 'admin' && isStaffRole(user.role)) {
    return (
      <StaffDashboard
        apiUrl={API_URL}
        user={user}
        authHeaders={authHeaders}
        onUnauthorized={() => clearSession('Sesi berakhir. Silakan login kembali.')}
        onOpenStudentPanel={async () => {
          await fetchLevels();
          setView('levels');
        }}
        onLogout={() => clearSession()}
      />
    );
  }

  if (view === 'game' && activeGame) {
    return (
      <GameWorkspace
        key={activeGame.level.id}
        apiUrl={API_URL}
        user={user}
        level={activeGame.level}
        initialQuestions={activeGame.questions}
        authHeaders={authHeaders}
        onUnauthorized={() => clearSession('Sesi berakhir. Silakan login kembali.')}
        onBackToLevels={() => setView('levels')}
        onOpenStaffPanel={() => setView('admin')}
        onQuestionCompleted={() => fetchLevels()}
      />
    );
  }

  return (
    <StudentLevelsView
      apiUrl={API_URL}
      user={user}
      levels={levels}
      studentClasses={studentClasses}
      authHeaders={authHeaders}
      onStartLevel={handleStartLevel}
      onRefreshLevels={() => fetchLevels()}
      onOpenStaffPanel={() => setView('admin')}
      onLogout={() => clearSession()}
    />
  );
}
