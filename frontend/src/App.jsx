import { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL;
const DRAG_THRESHOLD_PX = 6;
const CLICK_FLIGHT_MS = 260;
const DROP_GLIDE_MS = 170;
const SWAP_FLIGHT_MS = 220;
const SPRING_BACK_MS = 240;

const createDefaultQuestionCards = () => [
  { sentence_text: '', card_role: 'INITIAL', object_name: '', quantity: '' },
  { sentence_text: '', card_role: 'CHANGE', object_name: '', quantity: '' },
  { sentence_text: '', card_role: 'QUESTION', object_name: '', quantity: '' },
];

const CARD_ROLE_LABELS = {
  INITIAL: 'Keadaan Awal',
  CHANGE: 'Perubahan',
  QUESTION: 'Pertanyaan',
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const readSavedToken = () => {
  try {
    return localStorage.getItem('monsakun_token') || '';
  } catch {
    return '';
  }
};

const readSavedUser = () => {
  try {
    const token = localStorage.getItem('monsakun_token');
    const raw = localStorage.getItem('monsakun_user');
    return token && raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const isStaffRole = (role) => role === 'admin' || role === 'teacher';

export default function App() {
  // Navigasi halaman: 'login' | 'levels' | 'game' | 'admin'
  const [token, setToken] = useState(readSavedToken);
  const [user, setUser] = useState(readSavedUser);
  const [view, setView] = useState(() => {
    const saved = readSavedUser();
    if (!saved) return 'login';
    return isStaffRole(saved.role) ? 'admin' : 'levels';
  });

  // State Login
  const [username, setUsername] = useState('siswa1');
  const [password, setPassword] = useState('123456');
  const [loginError, setLoginError] = useState('');

  // State Dashboard Admin / Guru
  const [adminTab, setAdminTab] = useState('overview'); // 'overview' | 'classes' | 'questions' | 'analytics' | 'users'
  const [adminData, setAdminData] = useState(null);
  const [adminLevels, setAdminLevels] = useState([]);
  const [adminClasses, setAdminClasses] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [studentFilter, setStudentFilter] = useState('ALL');

  // State Kelas (Guru & Siswa)
  const [newClassName, setNewClassName] = useState('');
  const [classNotice, setClassNotice] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [studentClasses, setStudentClasses] = useState([]);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinNotice, setJoinNotice] = useState(null);

  // State Kelola User (Khusus Admin)
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('student');
  const [userNotice, setUserNotice] = useState(null);

  // State Form Tambah / Edit Soal Admin
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [isQuestionFormOpen, setIsQuestionFormOpen] = useState(true);
  const [collapsedLevelIds, setCollapsedLevelIds] = useState({});
  const [targetLevelId, setTargetLevelId] = useState('NEW');
  const [newLevelClassId, setNewLevelClassId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newEquation, setNewEquation] = useState('');
  const [newInstruction, setNewInstruction] = useState(
    'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.'
  );
  const [newCards, setNewCards] = useState(createDefaultQuestionCards);
  const [questionSaving, setQuestionSaving] = useState(false);
  const [questionNotice, setQuestionNotice] = useState(null);

  // State Daftar Level
  const [levels, setLevels] = useState([]);

  // State Game Level (10 soal per level)
  const [currentLevel, setCurrentLevel] = useState(null);
  const [levelQuestions, setLevelQuestions] = useState([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [slots, setSlots] = useState([null, null, null]); // 3 slot MONSAKUN
  const [feedback, setFeedback] = useState(null);
  const [cardCoords, setCardCoords] = useState({}); // Posisi bebas kartu di luar slot

  // State & Refs untuk Drag-and-Drop + Animasi Kartu
  const [isPointerTracking, setIsPointerTracking] = useState(false);
  const [dragVisual, setDragVisual] = useState(null);
  const [flyingCards, setFlyingCards] = useState([]);
  const [slotDropKeys, setSlotDropKeys] = useState([0, 0, 0]);
  const [returningDeckIds, setReturningDeckIds] = useState([]);
  const [slotsFullPulse, setSlotsFullPulse] = useState(false);

  const gameContainerRef = useRef(null);
  const freeZIndexRef = useRef(20);

  const slotRefs = useRef([null, null, null]);
  const deckCardRefs = useRef({});
  const slotsRef = useRef(slots);
  const dragSessionRef = useRef(null);
  const suppressClickRef = useRef(false);
  const flightUidRef = useRef(0);
  const timersRef = useRef(new Set());

  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);

  const scheduleTimer = useCallback((fn, delay) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, delay);
    timersRef.current.add(id);
    return id;
  }, []);

  const clearTransientAnimations = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current.clear();
    dragSessionRef.current = null;
    suppressClickRef.current = false;
    setIsPointerTracking(false);
    setDragVisual(null);
    setFlyingCards([]);
    setReturningDeckIds([]);
    setSlotsFullPulse(false);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, []);

  const markDeckReturnAnimation = useCallback(
    (cardId) => {
      if (!cardId || prefersReducedMotion()) return;
      setReturningDeckIds((prev) =>
        prev.includes(cardId) ? prev : [...prev, cardId]
      );
      scheduleTimer(() => {
        setReturningDeckIds((prev) => prev.filter((id) => id !== cardId));
      }, 280);
    },
    [scheduleTimer]
  );

  const bumpSlotDropKey = useCallback((slotIndex) => {
    setSlotDropKeys((prev) => {
      const next = [...prev];
      next[slotIndex] = next[slotIndex] + 1;
      return next;
    });
  }, []);

  const launchFlight = useCallback(
    ({ card, fromRect, toRect, targetSlotIndex, variant, durationMs }) => {
      if (!fromRect || !toRect || prefersReducedMotion()) {
        bumpSlotDropKey(targetSlotIndex);
        return;
      }

      const uid = ++flightUidRef.current;
      const entry = {
        uid,
        cardId: card.id,
        text: card.sentence_text,
        fromRect: {
          left: fromRect.left,
          top: fromRect.top,
          width: fromRect.width,
          height: fromRect.height,
        },
        toRect: {
          left: toRect.left,
          top: toRect.top,
          width: toRect.width,
          height: toRect.height,
        },
        targetSlotIndex,
        variant,
        active: false,
        durationMs,
      };

      setFlyingCards((prev) => [...prev, entry]);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlyingCards((prev) =>
            prev.map((item) =>
              item.uid === uid ? { ...item, active: true } : item
            )
          );
        });
      });

      scheduleTimer(() => {
        setFlyingCards((prev) => prev.filter((item) => item.uid !== uid));
        bumpSlotDropKey(targetSlotIndex);
      }, durationMs);
    },
    [bumpSlotDropKey, scheduleTimer]
  );

  const findHoveredSlot = useCallback((clientX, clientY) => {
    const pad = 4;
    for (let i = 0; i < 3; i += 1) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad &&
        clientY <= rect.bottom + pad
      ) {
        return i;
      }
    }
    return null;
  }, []);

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

  const staffHeaders = authHeaders;

  // 2. Ambil Daftar Level & Kelas Siswa
  const fetchLevels = useCallback(
    async (roleOverride = null, tokenOverride = null) => {
      const activeRole = roleOverride ?? user?.role;
      const headers = authHeaders({}, tokenOverride);
      const requests = [fetch(`${API_URL}/levels`, { headers })];
      if (activeRole === 'student') {
        requests.push(fetch(`${API_URL}/student/classes`, { headers }));
      }
      const responses = await Promise.all(requests);
      if (responses[0].status === 401) {
        localStorage.removeItem('monsakun_token');
        localStorage.removeItem('monsakun_user');
        setToken('');
        setUser(null);
        setView('login');
        return;
      }
      const lvlData = await responses[0].json();
      if (Array.isArray(lvlData)) setLevels(lvlData);
      if (responses[1]?.ok) {
        const clsData = await responses[1].json();
        if (Array.isArray(clsData)) setStudentClasses(clsData);
      } else {
        setStudentClasses([]);
      }
    },
    [user?.role, authHeaders]
  );

  // Ambil Data Dashboard Admin/Guru + Daftar Soal + Kelas (+ User jika admin)
  const fetchAdminDashboard = useCallback(
    async (actorOverride = null, classIdOverride = undefined, tokenOverride = null) => {
      const actor = actorOverride || user;
      const activeToken = tokenOverride ?? token;
      if (!actor?.id || !isStaffRole(actor.role) || !activeToken) return;
      const activeClassId = classIdOverride !== undefined ? classIdOverride : selectedClassId;
      const headers = authHeaders({}, activeToken);
      const dashQuery = activeClassId ? `?classId=${encodeURIComponent(activeClassId)}` : '';

      setAdminLoading(true);
      setAdminError('');
      try {
        const requests = [
          fetch(`${API_URL}/admin/dashboard${dashQuery}`, { headers }),
          fetch(`${API_URL}/admin/levels`, { headers }),
          fetch(`${API_URL}/classes`, { headers }),
        ];
        if (actor.role === 'admin') {
          requests.push(fetch(`${API_URL}/admin/users`, { headers }));
        }

        const responses = await Promise.all(requests);
        if (responses.some((r) => r.status === 401)) {
          localStorage.removeItem('monsakun_token');
          localStorage.removeItem('monsakun_user');
          setToken('');
          setUser(null);
          setView('login');
          setLoginError('Sesi berakhir. Silakan login kembali.');
          return;
        }
        const payloads = await Promise.all(responses.map((r) => r.json()));

        if (!responses[0].ok) {
          throw new Error(payloads[0].error || payloads[0].message || 'Gagal memuat dashboard.');
        }
        if (!responses[1].ok) {
          throw new Error(payloads[1].error || payloads[1].message || 'Gagal memuat daftar soal.');
        }
        if (!responses[2].ok) {
          throw new Error(payloads[2].error || payloads[2].message || 'Gagal memuat daftar kelas.');
        }

        setAdminData(payloads[0]);
        setAdminLevels(payloads[1]);
        setAdminClasses(payloads[2]);
        if (actor.role === 'teacher' && payloads[2].length > 0) {
          setNewLevelClassId((prev) => prev || String(payloads[2][0].id));
        }
        if (actor.role === 'admin' && responses[3]?.ok) {
          setAdminUsers(payloads[3]);
        }
      } catch (err) {
        setAdminError(err.message || 'Gagal terhubung ke server API.');
      } finally {
        setAdminLoading(false);
      }
    },
    [user, token, selectedClassId, authHeaders]
  );

  const handleDownloadCsv = async () => {
    try {
      const query = selectedClassId ? `?classId=${encodeURIComponent(selectedClassId)}` : '';
      const res = await fetch(`${API_URL}/admin/export-csv${query}`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal mengunduh CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nilai-monsakun.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setAdminError(err.message || 'Gagal mengunduh CSV.');
    }
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setClassNotice(null);
    try {
      const res = await fetch(`${API_URL}/classes`, {
        method: 'POST',
        headers: staffHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name: newClassName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal membuat kelas.');
      setNewClassName('');
      setClassNotice({
        type: 'correct',
        text: `Kelas "${data.name}" dibuat dengan kode ${data.join_code}.`,
      });
      await fetchAdminDashboard();
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message || 'Gagal membuat kelas.' });
    }
  };

  const handleDeleteClass = async (cls) => {
    if (!window.confirm(`Hapus kelas "${cls.name}" (${cls.join_code})?`)) return;
    try {
      const res = await fetch(`${API_URL}/classes/${cls.id}`, {
        method: 'DELETE',
        headers: staffHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menghapus kelas.');
      if (String(cls.id) === selectedClassId) setSelectedClassId('');
      setClassNotice({ type: 'correct', text: `Kelas "${cls.name}" berhasil dihapus.` });
      await fetchAdminDashboard(null, String(cls.id) === selectedClassId ? '' : undefined);
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message || 'Gagal menghapus kelas.' });
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? '' : prev)), 1600);
    } catch {
      // Abaikan jika clipboard tidak tersedia
    }
  };

  const handleJoinClass = async (e) => {
    e.preventDefault();
    setJoinNotice(null);
    try {
      const res = await fetch(`${API_URL}/student/join-class`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ joinCode: joinCodeInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal bergabung ke kelas.');
      setJoinCodeInput('');
      setJoinNotice({ type: 'correct', text: data.message });
      await fetchLevels();
    } catch (err) {
      setJoinNotice({ type: 'wrong', text: err.message || 'Gagal bergabung ke kelas.' });
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setUserNotice(null);
    try {
      const res = await fetch(`${API_URL}/admin/users`, {
        method: 'POST',
        headers: staffHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          username: newUserUsername,
          password: newUserPassword,
          role: newUserRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menambah user.');
      setNewUserUsername('');
      setNewUserPassword('');
      setNewUserRole('student');
      setUserNotice({
        type: 'correct',
        text: `Akun "${data.username}" (${data.role}) berhasil ditambahkan.`,
      });
      await fetchAdminDashboard();
    } catch (err) {
      setUserNotice({ type: 'wrong', text: err.message || 'Gagal menambah user.' });
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Hapus akun "${u.username}" (${u.role})?`)) return;
    try {
      const res = await fetch(`${API_URL}/admin/users/${u.id}`, {
        method: 'DELETE',
        headers: staffHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menghapus user.');
      setUserNotice({ type: 'correct', text: `Akun "${u.username}" dihapus.` });
      await fetchAdminDashboard();
    } catch (err) {
      setUserNotice({ type: 'wrong', text: err.message || 'Gagal menghapus user.' });
    }
  };

  const handleCardFieldChange = (index, field, value) => {
    setNewCards((prev) =>
      prev.map((card, i) => (i === index ? { ...card, [field]: value } : card))
    );
  };

  const handleAddCardRow = () => {
    setNewCards((prev) => [
      ...prev,
      { sentence_text: '', card_role: 'INITIAL', object_name: '', quantity: '' },
    ]);
  };

  const handleRemoveCardRow = (index) => {
    setNewCards((prev) => (prev.length <= 3 ? prev : prev.filter((_, i) => i !== index)));
  };

  const handleStartEditQuestion = (lvl, q) => {
    setIsQuestionFormOpen(true);
    setEditingQuestion({
      id: q.id,
      levelNumber: lvl.level_number,
      levelTitle: lvl.title,
      questionNumber: q.question_number,
    });
    setNewEquation(q.target_equation || '');
    setNewInstruction(q.instruction || '');
    setNewCards(
      (q.cards && q.cards.length >= 3
        ? q.cards.map((c) => ({
            sentence_text: c.sentence_text || '',
            card_role: c.card_role || 'INITIAL',
            object_name: c.object_name || '',
            quantity: c.quantity === null || c.quantity === undefined ? '' : String(c.quantity),
          }))
        : createDefaultQuestionCards())
    );
    setQuestionNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEditQuestion = () => {
    setEditingQuestion(null);
    setNewTitle('');
    setNewEquation('');
    setNewInstruction(
      'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.'
    );
    setNewCards(createDefaultQuestionCards());
    setQuestionNotice(null);
  };

  const handleRenameLevel = async (lvl) => {
    const nextTitle = window.prompt(`Ubah judul Level ${lvl.level_number}:`, lvl.title);
    if (!nextTitle || nextTitle.trim() === '' || nextTitle.trim() === lvl.title) return;
    try {
      const res = await fetch(`${API_URL}/admin/levels/${lvl.id}`, {
        method: 'PUT',
        headers: staffHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ title: nextTitle.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal mengubah judul level.');
      setQuestionNotice({
        type: 'correct',
        text: `Judul Level ${lvl.level_number} diperbarui menjadi "${data.title}".`,
      });
      await fetchAdminDashboard();
    } catch (err) {
      setQuestionNotice({
        type: 'wrong',
        text: err.message || 'Gagal mengubah judul level.',
      });
    }
  };

  const handleCreateQuestion = async (e) => {
    e.preventDefault();
    setQuestionSaving(true);
    setQuestionNotice(null);
    try {
      const isEditing = Boolean(editingQuestion);
      const isNewLevel = !isEditing && targetLevelId === 'NEW';
      const url = isEditing
        ? `${API_URL}/admin/questions/${editingQuestion.id}`
        : isNewLevel
        ? `${API_URL}/admin/levels`
        : `${API_URL}/admin/levels/${targetLevelId}/questions`;
      const method = isEditing ? 'PUT' : 'POST';
      const payload = isNewLevel
        ? {
            title: newTitle,
            instruction: newInstruction,
            target_equation: newEquation,
            class_id: newLevelClassId ? Number(newLevelClassId) : null,
            cards: newCards,
          }
        : {
            instruction: newInstruction,
            target_equation: newEquation,
            cards: newCards,
          };

      const res = await fetch(url, {
        method,
        headers: staffHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menyimpan soal.');

      setEditingQuestion(null);
      setNewTitle('');
      setNewEquation('');
      setNewCards(createDefaultQuestionCards());
      setQuestionNotice({
        type: 'correct',
        text: isEditing
          ? `Soal ${data.question_number} (${data.target_equation}) berhasil diperbarui.`
          : isNewLevel
          ? `Level ${data.level_number} (${data.title}) berhasil dibuat dengan Soal 1.`
          : `Soal ${data.question_number} (${data.target_equation}) berhasil ditambahkan.`,
      });
      await fetchAdminDashboard();
    } catch (err) {
      setQuestionNotice({
        type: 'wrong',
        text: err.message || 'Gagal menyimpan soal.',
      });
    } finally {
      setQuestionSaving(false);
    }
  };

  const handleDeleteQuestion = async (q) => {
    if (!window.confirm(`Hapus Soal ${q.question_number} (${q.target_equation})?`)) return;
    try {
      const res = await fetch(`${API_URL}/admin/questions/${q.id}`, {
        method: 'DELETE',
        headers: staffHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menghapus soal.');
      setQuestionNotice({
        type: 'correct',
        text: `Soal ${q.question_number} berhasil dihapus.`,
      });
      await fetchAdminDashboard();
    } catch (err) {
      setQuestionNotice({
        type: 'wrong',
        text: err.message || 'Gagal menghapus soal.',
      });
    }
  };

  const handleDeleteLevel = async (lvl) => {
    if (!window.confirm(`Hapus Level ${lvl.level_number}: "${lvl.title}" beserta semua kartunya?`)) {
      return;
    }
    try {
      const res = await fetch(`${API_URL}/admin/levels/${lvl.id}`, {
        method: 'DELETE',
        headers: staffHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menghapus soal.');
      setQuestionNotice({
        type: 'correct',
        text: `Level ${lvl.level_number} berhasil dihapus.`,
      });
      await fetchAdminDashboard();
    } catch (err) {
      setQuestionNotice({
        type: 'wrong',
        text: err.message || 'Gagal menghapus soal.',
      });
    }
  };

  // Muat data awal jika sesi login tersimpan
  useEffect(() => {
    if (!user?.id || !token) return;
    if (isStaffRole(user.role)) {
      fetchAdminDashboard(user, undefined, token);
      return;
    }
    fetchLevels(user.role, token).catch(() => {});
  }, [user?.id, user?.role, token, fetchAdminDashboard, fetchLevels]);

  // 1. Fungsi Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) return setLoginError(data.message || data.error || 'Gagal login.');

      setToken(data.token);
      setUser(data.user);
      setSelectedClassId('');
      setAdminTab('overview');
      localStorage.setItem('monsakun_token', data.token);
      localStorage.setItem('monsakun_user', JSON.stringify(data.user));
      if (isStaffRole(data.user.role)) {
        await fetchAdminDashboard(data.user, '', data.token);
        setView('admin');
      } else {
        await fetchLevels(data.user.role, data.token);
        setView('levels');
      }
    } catch {
      setLoginError('Gagal terhubung ke server API.');
    }
  };

  const handleLogout = () => {
    clearTransientAnimations();
    localStorage.removeItem('monsakun_token');
    localStorage.removeItem('monsakun_user');
    setToken('');
    setUser(null);
    setView('login');
  };

  // 3. Mulai Level Game (muat semua soal 1..10 di level)
  const startLevel = async (levelId) => {
    clearTransientAnimations();
    const res = await fetch(`${API_URL}/levels/${levelId}`, {
      headers: authHeaders(),
    });
    if (!res.ok) return;
    const data = await res.json();
    const questions = data.questions ?? [];
    const firstIncomplete = questions.findIndex((q) => !q.isCompleted);
    setCurrentLevel(data.level);
    setLevelQuestions(questions);
    setCurrentQuestionIdx(firstIncomplete >= 0 ? firstIncomplete : 0);
    setSlots([null, null, null]);
    setSlotDropKeys([0, 0, 0]);
    setCardCoords({});
    setFeedback(null);
    setView('game');
  };

  const selectQuestion = (idx) => {
    if (idx < 0 || idx >= levelQuestions.length) return;
    clearTransientAnimations();
    setCurrentQuestionIdx(idx);
    setSlots([null, null, null]);
    setSlotDropKeys([0, 0, 0]);
    setCardCoords({});
    setFeedback(null);
  };

  const placeCardFreely = useCallback((cardId, rect) => {
    const containerRect = gameContainerRef.current?.getBoundingClientRect();
    if (!containerRect) return;
    const width = Math.min(rect.width, Math.max(220, window.innerWidth - 16));
    const minX = -containerRect.left + 8;
    const maxX = window.innerWidth - containerRect.left - width - 8;
    const minY = -containerRect.top + 8;
    const x = Math.min(Math.max(rect.left - containerRect.left, minX), Math.max(minX, maxX));
    const y = Math.max(rect.top - containerRect.top, minY);
    const zIndex = ++freeZIndexRef.current;
    setCardCoords((prev) => ({
      ...prev,
      [cardId]: { x, y, width, zIndex },
    }));
  }, []);

  // Mulai pelacakan geser (drag) dari dek atau slot
  const startPointerTracking = (e, sourceType, card, sourceSlotIndex = null) => {
    if (!card) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const rect = e.currentTarget.getBoundingClientRect();
    setDragVisual(null);
    dragSessionRef.current = {
      sourceType,
      card,
      sourceSlotIndex,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      isDragging: false,
    };
    setIsPointerTracking(true);
  };

  useEffect(() => {
    if (!isPointerTracking) return;

    const handlePointerMove = (e) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;

      if (!session.isDragging) {
        if (Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) return;
        session.isDragging = true;
      }

      const hoveredSlotIndex = findHoveredSlot(e.clientX, e.clientY);
      setDragVisual({
        sourceType: session.sourceType,
        card: session.card,
        sourceSlotIndex: session.sourceSlotIndex,
        originRect: session.originRect,
        dx,
        dy,
        hoveredSlotIndex,
        phase: 'dragging',
      });
    };

    const finishPointerTracking = (e) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      dragSessionRef.current = null;
      setIsPointerTracking(false);

      if (!session.isDragging) return;

      suppressClickRef.current = true;
      scheduleTimer(() => {
        suppressClickRef.current = false;
      }, 80);

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      const currentRect = {
        left: session.originRect.left + dx,
        top: session.originRect.top + dy,
        width: session.originRect.width,
        height: session.originRect.height,
      };

      if (e.type === 'pointercancel') {
        setDragVisual(null);
        return;
      }

      const targetIndex = findHoveredSlot(e.clientX, e.clientY);

      const currentSlots = slotsRef.current;

      // Kasus 1: Geser dari dek ke salah satu slot jawaban
      if (session.sourceType === 'deck' && targetIndex !== null) {
        const displacedCard = currentSlots[targetIndex];
        const updatedSlots = [...currentSlots];
        updatedSlots[targetIndex] = session.card;
        setSlots(updatedSlots);
        setFeedback(null);
        setDragVisual(null);

        if (displacedCard && displacedCard.id !== session.card.id) {
          markDeckReturnAnimation(displacedCard.id);
        }

        const targetRect = slotRefs.current[targetIndex]?.getBoundingClientRect();
        launchFlight({
          card: session.card,
          fromRect: currentRect,
          toRect: targetRect,
          targetSlotIndex: targetIndex,
          variant: 'deck',
          durationMs: DROP_GLIDE_MS,
        });
        return;
      }

      // Kasus 2: Geser dari slot ke slot lain (pindah atau tukar posisi)
      if (
        session.sourceType === 'slot' &&
        targetIndex !== null &&
        targetIndex !== session.sourceSlotIndex
      ) {
        const sourceIdx = session.sourceSlotIndex;
        const displacedCard = currentSlots[targetIndex];
        const updatedSlots = [...currentSlots];
        updatedSlots[targetIndex] = session.card;
        updatedSlots[sourceIdx] = displacedCard;
        setSlots(updatedSlots);
        setFeedback(null);
        setDragVisual(null);

        const targetRect = slotRefs.current[targetIndex]?.getBoundingClientRect();
        const sourceRect = slotRefs.current[sourceIdx]?.getBoundingClientRect();

        launchFlight({
          card: session.card,
          fromRect: currentRect,
          toRect: targetRect,
          targetSlotIndex: targetIndex,
          variant: 'slot',
          durationMs: DROP_GLIDE_MS,
        });

        if (displacedCard && targetRect && sourceRect) {
          launchFlight({
            card: displacedCard,
            fromRect: targetRect,
            toRect: sourceRect,
            targetSlotIndex: sourceIdx,
            variant: 'slot',
            durationMs: SWAP_FLIGHT_MS,
          });
        }
        return;
      }

      // Kasus 3: Lepas kartu di luar area slot -> taruh bebas di titik lepas
      if (targetIndex === null) {
        if (session.sourceType === 'slot') {
          const updatedSlots = [...currentSlots];
          updatedSlots[session.sourceSlotIndex] = null;
          setSlots(updatedSlots);
          setFeedback(null);
        }
        placeCardFreely(session.card.id, currentRect);
        setDragVisual(null);
        return;
      }

      // Kasus 4: Lepas di slot asal -> animasi membal kembali
      if (prefersReducedMotion()) {
        setDragVisual(null);
        return;
      }

      const originEl =
        session.sourceType === 'deck'
          ? deckCardRefs.current[session.card.id]
          : slotRefs.current[session.sourceSlotIndex];
      const returnRect = originEl?.getBoundingClientRect() ?? session.originRect;

      setDragVisual({
        sourceType: session.sourceType,
        card: session.card,
        sourceSlotIndex: session.sourceSlotIndex,
        originRect: session.originRect,
        dx,
        dy,
        hoveredSlotIndex: null,
        phase: 'returning',
      });

      requestAnimationFrame(() => {
        setDragVisual((prev) =>
          prev && prev.phase === 'returning'
            ? {
                ...prev,
                dx: returnRect.left - session.originRect.left,
                dy: returnRect.top - session.originRect.top,
              }
            : prev
        );
      });

      scheduleTimer(() => {
        setDragVisual(null);
      }, SPRING_BACK_MS);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', finishPointerTracking);
    window.addEventListener('pointercancel', finishPointerTracking);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishPointerTracking);
      window.removeEventListener('pointercancel', finishPointerTracking);
    };
  }, [
    isPointerTracking,
    findHoveredSlot,
    launchFlight,
    markDeckReturnAnimation,
    placeCardFreely,
    scheduleTimer,
  ]);

  // Masukkan kartu dari dek ke slot kosong pertama (saat diklik)
  const handleSelectCard = (card) => {
    if (suppressClickRef.current) return;

    const emptyIndex = slots.findIndex((s) => s === null);
    if (emptyIndex === -1) {
      setSlotsFullPulse(true);
      scheduleTimer(() => setSlotsFullPulse(false), 360);
      return; // Semua slot penuh
    }

    const fromRect = deckCardRefs.current[card.id]?.getBoundingClientRect();
    const toRect = slotRefs.current[emptyIndex]?.getBoundingClientRect();

    const updatedSlots = [...slots];
    updatedSlots[emptyIndex] = card;
    setSlots(updatedSlots);
    setFeedback(null);

    launchFlight({
      card,
      fromRect,
      toRect,
      targetSlotIndex: emptyIndex,
      variant: 'deck',
      durationMs: CLICK_FLIGHT_MS,
    });
  };

  // Kembalikan kartu dari slot ke dek (saat diklik)
  const handleRemoveFromSlot = (index) => {
    if (suppressClickRef.current) return;

    const removedCard = slots[index];
    if (!removedCard) return;

    const updatedSlots = [...slots];
    updatedSlots[index] = null;
    setSlots(updatedSlots);
    setFeedback(null);
    markDeckReturnAnimation(removedCard.id);
  };

  const currentQuestion = levelQuestions[currentQuestionIdx] || null;
  const allCards = currentQuestion?.cards ?? [];

  // 4. Kirim Susunan ke API untuk Validasi
  const handleCheckAnswer = async () => {
    if (!currentLevel || !currentQuestion) return;
    const slotCardIds = slots.map((s) => (s ? s.id : null));
    const res = await fetch(`${API_URL}/levels/${currentLevel.id}/check`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        questionId: currentQuestion.id,
        slotCardIds,
      }),
    });
    const data = await res.json();
    setFeedback(data);

    if (data.isCorrect) {
      setLevelQuestions((prev) =>
        prev.map((q, i) => (i === currentQuestionIdx ? { ...q, isCompleted: true } : q))
      );
      fetchLevels();
    }
  };

  // Filter kartu yang belum dipakai di slot
  const usedCardIds = slots.filter(Boolean).map((c) => c.id);
  const deckCards = allCards.filter((c) => !usedCardIds.includes(c.id));

  // ================= TAMPILAN 1: LOGIN =================
  if (view === 'login') {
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
          <form className="login-form" onSubmit={handleLogin}>
            <div className="form-field">
              <label htmlFor="login-username">Username</label>
              <input
                id="login-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            {loginError && <p className="error-text">{loginError}</p>}
            <button type="submit" className="btn-primary btn-full">
              Masuk
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ================= TAMPILAN ADMIN: DASHBOARD =================
  if (view === 'admin') {
    const summary = adminData?.summary ?? {
      totalStudents: 0,
      totalLevels: 0,
      avgCompletionRate: 0,
      avgScore: 0,
      highestScore: 0,
      lowestScore: 0,
      completedAllCount: 0,
      needsGuidanceCount: 0,
      notStartedCount: 0,
      avgAttempts: 0,
    };
    const statusDistribution = adminData?.statusDistribution ?? [];
    const allStudents = adminData?.students ?? [];
    const filteredStudents =
      studentFilter === 'ALL'
        ? allStudents
        : allStudents.filter((s) => s.status === studentFilter);
    const levelStats = adminData?.levelStats ?? [];

    const statusBadgeClass = (status) => {
      if (status === 'Tuntas') return 'badge success';
      if (status === 'Perlu Pendampingan') return 'badge danger';
      if (status === 'Sedang Berjalan') return 'badge warning';
      return 'badge muted';
    };

    const isAdmin = user?.role === 'admin';

    return (
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <div className="sidebar-brand">
            <span className="brand-triplet" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <div>
              <strong className="sidebar-brand-name">MONSAKUN</strong>
              <span className="sidebar-brand-role">
                {isAdmin ? 'Panel Admin' : 'Panel Guru'}
              </span>
            </div>
          </div>

          <nav className="sidebar-nav" aria-label="Menu panel">
            <button
              type="button"
              className={`sidebar-nav-item ${adminTab === 'overview' ? 'active' : ''}`}
              onClick={() => setAdminTab('overview')}
            >
              Ringkasan
            </button>
            <button
              type="button"
              className={`sidebar-nav-item ${adminTab === 'classes' ? 'active' : ''}`}
              onClick={() => setAdminTab('classes')}
            >
              <span>Kelas</span>
              <span className="sidebar-count">{adminClasses.length}</span>
            </button>
            <button
              type="button"
              className={`sidebar-nav-item ${adminTab === 'questions' ? 'active' : ''}`}
              onClick={() => setAdminTab('questions')}
            >
              <span>Kelola Soal</span>
              <span className="sidebar-count">{adminLevels.length}</span>
            </button>
            <button
              type="button"
              className={`sidebar-nav-item ${adminTab === 'analytics' ? 'active' : ''}`}
              onClick={() => setAdminTab('analytics')}
            >
              <span>Analitik &amp; Nilai</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                className={`sidebar-nav-item ${adminTab === 'users' ? 'active' : ''}`}
                onClick={() => setAdminTab('users')}
              >
                <span>Kelola User</span>
                <span className="sidebar-count">{adminUsers.length}</span>
              </button>
            )}
          </nav>

          <div className="sidebar-footer">
            <span className="sidebar-user">
              {user?.username} ({isAdmin ? 'Admin' : 'Guru'})
            </span>
            <button
              type="button"
              onClick={async () => {
                await fetchLevels();
                setView('levels');
              }}
              className="btn-secondary btn-full"
            >
              Panel Siswa
            </button>
            <button type="button" onClick={handleLogout} className="btn-secondary btn-full">
              Keluar
            </button>
          </div>
        </aside>

        <main className="admin-main">
          <header className="top-bar">
            <div>
              <h2>
                {adminTab === 'overview'
                  ? 'Ringkasan Siswa'
                  : adminTab === 'classes'
                  ? 'Kelola Kelas'
                  : adminTab === 'questions'
                  ? 'Kelola Soal'
                  : adminTab === 'users'
                  ? 'Kelola User'
                  : 'Analitik & Nilai'}
              </h2>
              <p className="admin-subtitle">
                {adminTab === 'overview'
                  ? 'Ketuntasan dan pemantauan progres siswa'
                  : adminTab === 'classes'
                  ? 'Buat kelas baru dan bagikan kode kelas agar siswa bisa bergabung'
                  : adminTab === 'questions'
                  ? 'Tambah atau ubah soal cerita beserta kartu kalimatnya'
                  : adminTab === 'users'
                  ? 'Tambah atau hapus akun siswa, guru, dan admin'
                  : 'Distribusi hasil belajar, rekap nilai, dan ekspor CSV'}
              </p>
            </div>
            <div className="admin-header-actions">
              {(adminTab === 'overview' || adminTab === 'analytics') && adminClasses.length > 0 && (
                <select
                  aria-label="Filter kelas"
                  className="class-filter-select"
                  value={selectedClassId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedClassId(nextId);
                    fetchAdminDashboard(null, nextId);
                  }}
                >
                  <option value="">{isAdmin ? 'Semua Siswa' : 'Semua Kelas Saya'}</option>
                  {adminClasses.map((cls) => (
                    <option key={cls.id} value={String(cls.id)}>
                      {cls.name} ({cls.join_code})
                    </option>
                  ))}
                </select>
              )}
              {adminTab === 'analytics' && (
                <button type="button" onClick={handleDownloadCsv} className="btn-primary">
                  Unduh Nilai CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => fetchAdminDashboard()}
                className="btn-secondary"
                disabled={adminLoading}
              >
                {adminLoading ? 'Memuat...' : 'Muat Ulang'}
              </button>
            </div>
          </header>

          {adminError && <div className="feedback-box wrong">{adminError}</div>}

          {adminTab === 'overview' ? (
            <>
              {/* KARTU RINGKASAN KPI */}
              <div className="kpi-grid">
                <div className="card-box kpi-card">
                  <span className="kpi-label">Jumlah Siswa</span>
                  <strong className="kpi-value">{summary.totalStudents}</strong>
                  <span className="kpi-meta">{summary.completedAllCount} tuntas semua level</span>
                </div>
                <div className="card-box kpi-card">
                  <span className="kpi-label">Rata-rata Ketuntasan</span>
                  <strong className="kpi-value">{summary.avgCompletionRate}%</strong>
                  <span className="kpi-meta">Dari {summary.totalLevels} level tersedia</span>
                </div>
                <div
                  className={`card-box kpi-card ${summary.needsGuidanceCount > 0 ? 'kpi-alert' : ''}`}
                >
                  <span className="kpi-label">Perlu Pendampingan</span>
                  <strong className="kpi-value">{summary.needsGuidanceCount}</strong>
                  <span className="kpi-meta">Belum tuntas & sudah mencoba</span>
                </div>
                <div className="card-box kpi-card">
                  <span className="kpi-label">Rata-rata Percobaan</span>
                  <strong className="kpi-value">{summary.avgAttempts}x</strong>
                  <span className="kpi-meta">{summary.notStartedCount} siswa belum mulai</span>
                </div>
              </div>

              {/* RINGKASAN PER LEVEL */}
              <div className="card-box">
                <h3 className="section-title">Ketuntasan per Level</h3>
                <div className="level-stats-list">
                  {levelStats.map((lvl) => (
                    <div key={lvl.id} className="level-stat-row">
                      <div className="level-stat-info">
                        <strong>
                          Level {lvl.levelNumber}: {lvl.title}
                        </strong>
                        <span className="level-stat-meta">
                          Rumus: {lvl.targetEquation} · {lvl.completedCount}/{lvl.totalStudents} siswa
                          tuntas · rata-rata {lvl.avgAttempts}x coba
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${lvl.completionRate}%` }}
                        />
                      </div>
                      <span className="level-stat-pct">{lvl.completionRate}%</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* DAFTAR PROGRES SISWA */}
              <div className="card-box">
                <div className="table-header-row">
                  <h3 className="section-title">Daftar Progres Siswa</h3>
                  <div className="filter-pills" role="group" aria-label="Filter status siswa">
                    {['ALL', 'Perlu Pendampingan', 'Tuntas', 'Belum Mulai'].map((key) => (
                      <button
                        key={key}
                        type="button"
                        className={`filter-pill ${studentFilter === key ? 'active' : ''}`}
                        onClick={() => setStudentFilter(key)}
                      >
                        {key === 'ALL' ? 'Semua' : key}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Siswa</th>
                        <th className="num-col">Soal selesai</th>
                        <th className="num-col">Ketuntasan</th>
                        <th className="num-col">Percobaan</th>
                        <th>Status</th>
                        <th>Catatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStudents.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="empty-table-cell">
                            Tidak ada siswa pada filter ini
                          </td>
                        </tr>
                      ) : (
                        filteredStudents.map((s) => (
                          <tr key={s.id}>
                            <td><strong>{s.username}</strong></td>
                            <td className="num-col">
                              {s.completedQuestions ?? 0}/{s.totalQuestions ?? 0}
                            </td>
                            <td className="num-col">{s.completionRate}%</td>
                            <td className="num-col">{s.totalAttempts}x</td>
                            <td>
                              <span className={statusBadgeClass(s.status)}>{s.status}</span>
                            </td>
                            <td className="note-cell">{s.note}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : adminTab === 'classes' ? (
            <>
              <div className="card-box">
                <h3 className="section-title">Buat Kelas Baru</h3>
                <form className="inline-create-form" onSubmit={handleCreateClass}>
                  <div className="form-field">
                    <label htmlFor="new-class-name">Nama kelas</label>
                    <input
                      id="new-class-name"
                      type="text"
                      placeholder="Contoh: Kelas 2B — Matematika"
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" className="btn-primary">
                    Buat Kelas
                  </button>
                </form>
                {classNotice && (
                  <div className={`feedback-box ${classNotice.type}`}>{classNotice.text}</div>
                )}
              </div>

              <div className="card-box">
                <h3 className="section-title">
                  Daftar Kelas ({adminClasses.length})
                </h3>
                {adminClasses.length === 0 ? (
                  <p className="admin-subtitle">
                    Belum ada kelas. Buat kelas di atas untuk mendapatkan kode gabung siswa.
                  </p>
                ) : (
                  <div className="class-grid">
                    {adminClasses.map((cls) => (
                      <div key={cls.id} className="class-card">
                        <div className="class-card-top">
                          <div>
                            <strong className="class-card-title">{cls.name}</strong>
                            <span className="level-stat-meta">
                              {cls.student_count} siswa
                              {isAdmin ? ` · Guru: ${cls.teacher_name}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="btn-secondary btn-compact"
                            onClick={() => handleDeleteClass(cls)}
                          >
                            Hapus
                          </button>
                        </div>
                        <div className="class-code-box">
                          <span className="class-code-value">{cls.join_code}</span>
                          <button
                            type="button"
                            className="btn-secondary btn-compact"
                            onClick={() => handleCopyCode(cls.join_code)}
                          >
                            {copiedCode === cls.join_code ? 'Tersalin' : 'Salin Kode'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : adminTab === 'users' && isAdmin ? (
            <>
              <div className="card-box">
                <h3 className="section-title">Tambah Akun Baru</h3>
                <form className="inline-create-form" onSubmit={handleCreateUser}>
                  <div className="form-field">
                    <label htmlFor="u-username">Username</label>
                    <input
                      id="u-username"
                      type="text"
                      placeholder="Contoh: guru2 atau siswa2"
                      value={newUserUsername}
                      onChange={(e) => setNewUserUsername(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="u-password">Password</label>
                    <input
                      id="u-password"
                      type="text"
                      placeholder="Password awal"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="u-role">Role</label>
                    <select
                      id="u-role"
                      className="form-select"
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value)}
                    >
                      <option value="student">Siswa (student)</option>
                      <option value="teacher">Guru (teacher)</option>
                      <option value="admin">Admin (admin)</option>
                    </select>
                  </div>
                  <button type="submit" className="btn-primary">
                    Tambah User
                  </button>
                </form>
                {userNotice && (
                  <div className={`feedback-box ${userNotice.type}`}>{userNotice.text}</div>
                )}
              </div>

              <div className="card-box">
                <h3 className="section-title">Daftar Akun ({adminUsers.length})</h3>
                <div className="table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Username</th>
                        <th>Role</th>
                        <th className="num-col">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminUsers.map((u) => (
                        <tr key={u.id}>
                          <td>{u.id}</td>
                          <td><strong>{u.username}</strong></td>
                          <td>
                            <span
                              className={
                                u.role === 'admin'
                                  ? 'badge'
                                  : u.role === 'teacher'
                                  ? 'badge warning'
                                  : 'badge muted'
                              }
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="num-col">
                            <button
                              type="button"
                              className="btn-secondary btn-compact"
                              disabled={u.id === user?.id}
                              onClick={() => handleDeleteUser(u)}
                            >
                              Hapus
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : adminTab === 'questions' ? (
            <>
              {/* FORM TAMBAH / EDIT SOAL */}
              <div className="card-box">
                <div className="table-header-row">
                  <h3 className="section-title">
                    {editingQuestion
                      ? `Edit Level ${editingQuestion.levelNumber} — Soal ${editingQuestion.questionNumber}`
                      : 'Tambah Soal Baru (Maks 10 soal per level)'}
                  </h3>
                  <div className="admin-header-actions">
                    {editingQuestion && (
                      <button
                        type="button"
                        className="btn-secondary btn-compact"
                        onClick={handleCancelEditQuestion}
                      >
                        Batal Edit
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-secondary btn-compact"
                      aria-expanded={isQuestionFormOpen}
                      aria-label={isQuestionFormOpen ? 'Tutup form' : 'Buka form'}
                      onClick={() => setIsQuestionFormOpen((prev) => !prev)}
                    >
                      {isQuestionFormOpen ? '▾' : '▸'}
                    </button>
                  </div>
                </div>
                {isQuestionFormOpen && (
                <form className="question-form" onSubmit={handleCreateQuestion}>
                  <div className="question-meta-grid">
                    {!editingQuestion && (
                      <div className="form-field">
                        <label htmlFor="q-target-level">Tujuan level</label>
                        <select
                          id="q-target-level"
                          className="form-select"
                          value={targetLevelId}
                          onChange={(e) => setTargetLevelId(e.target.value)}
                        >
                          <option value="NEW">+ Buat Level Baru</option>
                          {adminLevels.map((lvl) => {
                            const count = lvl.questions?.length ?? 0;
                            return (
                              <option key={lvl.id} value={String(lvl.id)} disabled={count >= 10}>
                                Level {lvl.level_number}: {lvl.title} ({count}/10 soal
                                {count >= 10 ? ' — Penuh' : ''})
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    )}
                    <div className="form-field">
                      <label htmlFor="q-equation">Target operasi</label>
                      <input
                        id="q-equation"
                        type="text"
                        placeholder="Contoh: 9 - 4 = 5"
                        value={newEquation}
                        onChange={(e) => setNewEquation(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  {!editingQuestion && targetLevelId === 'NEW' && (
                    <div className="question-meta-grid">
                      <div className="form-field">
                        <label htmlFor="q-title">Judul level baru</label>
                        <input
                          id="q-title"
                          type="text"
                          placeholder="Contoh: Cerita Pengurangan Dasar"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="q-class">
                          {isAdmin ? 'Kategori / Kelas' : 'Kelas tujuan'}
                        </label>
                        <select
                          id="q-class"
                          className="form-select"
                          value={newLevelClassId}
                          onChange={(e) => setNewLevelClassId(e.target.value)}
                          required={!isAdmin}
                        >
                          {isAdmin && <option value="">Soal Utama (Semua Siswa)</option>}
                          {!isAdmin && adminClasses.length === 0 && (
                            <option value="">Buat kelas dulu di menu Kelas</option>
                          )}
                          {adminClasses.map((cls) => (
                            <option key={cls.id} value={String(cls.id)}>
                              {cls.name} ({cls.join_code})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div className="form-field">
                    <label htmlFor="q-instruction">Instruksi</label>
                    <input
                      id="q-instruction"
                      type="text"
                      value={newInstruction}
                      onChange={(e) => setNewInstruction(e.target.value)}
                      required
                    />
                  </div>

                  <div className="cards-editor">
                    <div className="cards-editor-header">
                      <span className="cards-editor-title">
                        Kartu kalimat ({newCards.length})
                      </span>
                      <button
                        type="button"
                        className="btn-secondary btn-compact"
                        onClick={handleAddCardRow}
                      >
                        + Tambah Kartu
                      </button>
                    </div>

                    <div className="cards-editor-list">
                      {newCards.map((card, idx) => (
                        <div key={idx} className="card-editor-row">
                          <input
                            type="text"
                            placeholder="Teks kalimat kartu..."
                            value={card.sentence_text}
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'sentence_text', e.target.value)
                            }
                            required
                          />
                          <select
                            aria-label="Peran kartu"
                            value={card.card_role}
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'card_role', e.target.value)
                            }
                          >
                            <option value="INITIAL">Keadaan Awal</option>
                            <option value="CHANGE">Perubahan</option>
                            <option value="QUESTION">Pertanyaan</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Objek (mis. apel)"
                            value={card.object_name}
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'object_name', e.target.value)
                            }
                            required
                          />
                          <input
                            type="number"
                            min="0"
                            placeholder={card.card_role === 'QUESTION' ? '-' : 'Angka'}
                            value={card.card_role === 'QUESTION' ? '' : card.quantity}
                            disabled={card.card_role === 'QUESTION'}
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'quantity', e.target.value)
                            }
                            required={card.card_role !== 'QUESTION'}
                          />
                          <button
                            type="button"
                            className="btn-secondary btn-compact"
                            disabled={newCards.length <= 3}
                            onClick={() => handleRemoveCardRow(idx)}
                            title="Hapus kartu"
                          >
                            Hapus
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {questionNotice && (
                    <div className={`feedback-box ${questionNotice.type}`}>
                      {questionNotice.text}
                    </div>
                  )}

                  <div className="question-form-actions">
                    {editingQuestion && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleCancelEditQuestion}
                      >
                        Batal
                      </button>
                    )}
                    <button type="submit" className="btn-primary" disabled={questionSaving}>
                      {questionSaving
                        ? 'Menyimpan...'
                        : editingQuestion
                        ? 'Simpan Perubahan'
                        : 'Simpan Soal'}
                    </button>
                  </div>
                </form>
                )}
              </div>

              {/* DAFTAR SOAL TERSEDIA */}
              <div className="card-box">
                <h3 className="section-title">
                  {isAdmin
                    ? `Daftar Level & Soal (${adminLevels.length} level)`
                    : `Soal Buatan Saya (${adminLevels.length} level)`}
                </h3>
                {adminLevels.length === 0 ? (
                  <p className="admin-subtitle">
                    Belum ada soal buatanmu. Tambahkan level &amp; soal baru lewat form di atas.
                  </p>
                ) : (
                <div className="admin-levels-list">
                  {adminLevels.map((lvl) => {
                    const questions = lvl.questions ?? [];
                    const isCollapsed = Boolean(collapsedLevelIds[lvl.id]);
                    const toggleLevel = () =>
                      setCollapsedLevelIds((prev) => ({ ...prev, [lvl.id]: !prev[lvl.id] }));

                    return (
                      <div key={lvl.id} className="admin-level-item">
                        <div className={`admin-level-top ${isCollapsed ? 'is-collapsed' : ''}`}>
                          <button
                            type="button"
                            className="level-collapse-trigger"
                            aria-expanded={!isCollapsed}
                            onClick={toggleLevel}
                          >
                            <span className="collapse-chevron" aria-hidden="true">
                              {isCollapsed ? '▸' : '▾'}
                            </span>
                            <span className="badge">Level {lvl.level_number}</span>
                            <span className={lvl.is_main ? 'badge success' : 'badge warning'}>
                              {lvl.is_main
                                ? 'Soal Utama'
                                : `Kelas: ${lvl.class_name || '-'}`}
                            </span>
                            <strong className="admin-level-title">{lvl.title}</strong>
                            <span className="level-stat-meta">
                              {questions.length}/10 soal
                            </span>
                          </button>
                          <div className="admin-header-actions">
                            <button
                              type="button"
                              className="btn-secondary btn-compact"
                              onClick={() => handleRenameLevel(lvl)}
                            >
                              Ubah Judul
                            </button>
                            <button
                              type="button"
                              className="btn-secondary btn-compact"
                              onClick={() => handleDeleteLevel(lvl)}
                            >
                              Hapus Level
                            </button>
                          </div>
                        </div>
                        {!isCollapsed && (
                          <ul className="admin-card-preview-list">
                            {questions.map((q) => (
                              <li key={q.id}>
                                <span className="badge muted">Soal {q.question_number}</span>
                                <span className="admin-card-sentence">
                                  <strong>{q.target_equation}</strong> · {q.cards?.length ?? 0} kartu
                                </span>
                                <div className="admin-header-actions">
                                  <button
                                    type="button"
                                    className="btn-secondary btn-compact"
                                    onClick={() => handleStartEditQuestion(lvl, q)}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-secondary btn-compact"
                                    onClick={() => handleDeleteQuestion(q)}
                                  >
                                    Hapus
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* KPI ANALITIK NILAI */}
              <div className="kpi-grid">
                <div className="card-box kpi-card">
                  <span className="kpi-label">Rata-rata Nilai</span>
                  <strong className="kpi-value">{summary.avgScore}</strong>
                  <span className="kpi-meta">Skala 0 – 100</span>
                </div>
                <div className="card-box kpi-card">
                  <span className="kpi-label">Nilai Tertinggi</span>
                  <strong className="kpi-value">{summary.highestScore}</strong>
                  <span className="kpi-meta">Dari {summary.totalStudents} siswa</span>
                </div>
                <div className="card-box kpi-card">
                  <span className="kpi-label">Nilai Terendah</span>
                  <strong className="kpi-value">{summary.lowestScore}</strong>
                  <span className="kpi-meta">{summary.notStartedCount} belum mulai</span>
                </div>
                <div className="card-box kpi-card">
                  <span className="kpi-label">Rata-rata Ketuntasan</span>
                  <strong className="kpi-value">{summary.avgCompletionRate}%</strong>
                  <span className="kpi-meta">Rata-rata {summary.avgAttempts}x percobaan</span>
                </div>
              </div>

              {/* GRAFIK DISTRIBUSI STATUS & PERFORMA LEVEL */}
              <div className="analytics-grid">
                <div className="card-box analytics-card">
                  <h3 className="section-title">Distribusi Status Siswa</h3>
                  <div className="distribution-list">
                    {statusDistribution.map((item) => (
                      <div key={item.label} className="distribution-row">
                        <div className="distribution-top">
                          <span className="distribution-label">{item.label}</span>
                          <span className="distribution-meta">
                            {item.count} siswa ({item.percent}%)
                          </span>
                        </div>
                        <div className="progress-track">
                          <div
                            className={`progress-fill tone-${item.tone}`}
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="card-box analytics-card">
                  <h3 className="section-title">Kesulitan per Level</h3>
                  <div className="distribution-list">
                    {levelStats.map((lvl) => (
                      <div key={lvl.id} className="distribution-row">
                        <div className="distribution-top">
                          <span className="distribution-label">
                            Level {lvl.levelNumber} · {lvl.targetEquation}
                          </span>
                          <span className="distribution-meta">
                            {lvl.completionRate}% tuntas · {lvl.avgAttempts}x coba
                          </span>
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-fill"
                            style={{ width: `${lvl.completionRate}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* REKAP NILAI SISWA */}
              <div className="card-box">
                <div className="table-header-row">
                  <div>
                    <h3 className="section-title">Rekap Nilai Siswa</h3>
                    <p className="score-rule-note">
                      Aturan nilai: 100 per level tuntas pada percobaan pertama, -10 per percobaan
                      ulang (minimal 60 jika tuntas).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="btn-secondary btn-compact"
                  >
                    Ekspor CSV
                  </button>
                </div>

                <div className="table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Siswa</th>
                        <th className="num-col">Level selesai</th>
                        <th className="num-col">Ketuntasan</th>
                        <th className="num-col">Percobaan</th>
                        <th className="num-col">Nilai</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allStudents.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="empty-table-cell">
                            Belum ada data siswa
                          </td>
                        </tr>
                      ) : (
                        allStudents.map((s) => (
                          <tr key={s.id}>
                            <td><strong>{s.username}</strong></td>
                            <td className="num-col">
                              {s.completedLevels}/{s.totalLevels}
                            </td>
                            <td className="num-col">{s.completionRate}%</td>
                            <td className="num-col">{s.totalAttempts}x</td>
                            <td className="num-col">
                              <strong>{s.score}</strong>
                            </td>
                            <td>
                              <span className={statusBadgeClass(s.status)}>{s.status}</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </main>
      </div>
    );
  }

  // ================= TAMPILAN 2: PILIH LEVEL =================
  if (view === 'levels') {
    return (
      <div className="container">
        <header className="top-bar">
          <h2>Halo, {user?.username}</h2>
          <div className="admin-header-actions">
            {isStaffRole(user?.role) && (
              <button
                type="button"
                onClick={() => {
                  fetchAdminDashboard();
                  setView('admin');
                }}
                className="btn-secondary"
              >
                {user?.role === 'admin' ? 'Kembali ke Admin' : 'Kembali ke Panel Guru'}
              </button>
            )}
            <button type="button" onClick={handleLogout} className="btn-secondary">
              Keluar
            </button>
          </div>
        </header>

        {user?.role === 'student' && (
          <div className="card-box join-class-panel">
            <h3 className="section-title">Kelas Saya</h3>
            <form className="join-class-row" onSubmit={handleJoinClass}>
              <input
                type="text"
                className="join-class-input"
                placeholder="KODE KELAS"
                maxLength={12}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                required
              />
              <button type="submit" className="btn-primary">
                Gabung Kelas
              </button>
            </form>
            {joinNotice && (
              <div className={`feedback-box ${joinNotice.type}`}>{joinNotice.text}</div>
            )}
            {studentClasses.length > 0 && (
              <div className="joined-classes-list">
                {studentClasses.map((cls) => (
                  <div key={cls.id} className="joined-class-chip">
                    <strong>{cls.name}</strong>
                    <span>
                      · {cls.join_code} · Guru: {cls.teacher_name}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {(() => {
          const mainLevels = levels.filter((lvl) => !lvl.class_id);
          const classLevels = levels.filter((lvl) => Boolean(lvl.class_id));
          const classGroups = classLevels.reduce((acc, lvl) => {
            const key = lvl.class_name || `Kelas #${lvl.class_id}`;
            if (!acc[key]) acc[key] = [];
            acc[key].push(lvl);
            return acc;
          }, {});

          const renderLevelCard = (lvl) => (
            <div key={lvl.id} className="card-box level-card">
              <div className="level-header">
                <span className="badge">Level {lvl.level_number}</span>
                {lvl.isCompleted ? (
                  <span className="badge success">Selesai</span>
                ) : (
                  <span className="badge muted">
                    {lvl.completedQuestions ?? 0}/{lvl.totalQuestions ?? 0} soal
                  </span>
                )}
              </div>
              <h4>{lvl.title}</h4>
              <p className="level-equation-line">
                Progres <strong>{lvl.completedQuestions ?? 0}/{lvl.totalQuestions ?? 0} soal</strong>
              </p>
              <button className="btn-primary" onClick={() => startLevel(lvl.id)}>
                {lvl.isCompleted
                  ? 'Mainkan Lagi'
                  : (lvl.completedQuestions ?? 0) > 0
                  ? 'Lanjutkan Level'
                  : 'Mulai Level'}
              </button>
            </div>
          );

          return (
            <>
              {mainLevels.length > 0 && (
                <>
                  <h3 className="page-section-title">Soal Utama</h3>
                  <div className="level-grid">{mainLevels.map(renderLevelCard)}</div>
                </>
              )}

              {Object.entries(classGroups).map(([className, groupLevels]) => (
                <div key={className} style={{ marginTop: mainLevels.length > 0 ? 28 : 0 }}>
                  <h3 className="page-section-title">Soal Kelas — {className}</h3>
                  <div className="level-grid">{groupLevels.map(renderLevelCard)}</div>
                </div>
              ))}

              {levels.length === 0 && (
                <p className="admin-subtitle">
                  Belum ada soal yang tersedia.
                </p>
              )}
            </>
          );
        })()}
      </div>
    );
  }

  // ================= TAMPILAN 3: GAME MONSAKUN =================
  const isDraggingActive = dragVisual?.phase === 'dragging';
  const dockedDeckCards = deckCards.filter((c) => !cardCoords[c.id]);
  const freeDeckCards = deckCards.filter((c) => Boolean(cardCoords[c.id]));
  const hasFreeCards = freeDeckCards.length > 0;

  return (
    <div
      ref={gameContainerRef}
      className={`container game-container ${
        isDraggingActive ? 'is-dragging-active' : ''
      }`}
    >
      <header className="top-bar">
        <div className="admin-header-actions">
          <button
            type="button"
            onClick={() => {
              clearTransientAnimations();
              setView('levels');
            }}
            className="btn-secondary"
          >
            &larr; Kembali ke Level
          </button>
          {isStaffRole(user?.role) && (
            <button
              type="button"
              onClick={() => {
                clearTransientAnimations();
                fetchAdminDashboard();
                setView('admin');
              }}
              className="btn-secondary"
            >
              {user?.role === 'admin' ? 'Panel Admin' : 'Panel Guru'}
            </button>
          )}
        </div>
        <span className="player-chip">
          Pemain: <strong>{user?.username}</strong>
        </span>
      </header>

      {/* NAVIGASI SOAL 1..10 */}
      {levelQuestions.length > 0 && (
        <div className="question-nav-bar" aria-label="Navigasi soal">
          <span className="question-nav-label">
            Soal {currentQuestionIdx + 1} dari {levelQuestions.length}
          </span>
          <div className="question-nav-pills">
            {levelQuestions.map((q, idx) => (
              <button
                key={q.id}
                type="button"
                className={[
                  'question-pill',
                  idx === currentQuestionIdx ? 'active' : '',
                  q.isCompleted ? 'is-done' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => selectQuestion(idx)}
                aria-current={idx === currentQuestionIdx ? 'step' : undefined}
              >
                {q.question_number}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="card-box target-panel">
        <div className="target-panel-copy">
          <h3>
            {currentLevel?.title} — Soal {currentQuestion?.question_number ?? 1}
          </h3>
          <p>{currentQuestion?.instruction ?? currentLevel?.instruction}</p>
        </div>
        <div className="equation-box">
          Target operasi <span>{currentQuestion?.target_equation ?? currentLevel?.target_equation}</span>
        </div>
      </div>

      <div className="game-workspace">
        <div className="game-slots-col">
          {/* AREA 3 SLOT SUSUNAN KALIMAT */}
          <div className="slots-section">
            <h4 className="section-heading">
              Susun 3 kartu soal cerita
              <span className="section-hint">Geser ke kotak atau klik</span>
            </h4>
        <div className={`slots-container ${slotsFullPulse ? 'slots-full-pulse' : ''}`}>
          {['1. Keadaan Awal', '2. Kejadian / Perubahan', '3. Pertanyaan'].map(
            (label, index) => {
              const slotCard = slots[index];
              const isDragOrigin =
                dragVisual?.sourceType === 'slot' &&
                dragVisual.sourceSlotIndex === index;
              const isSelfSlot =
                dragVisual?.sourceType === 'slot' &&
                dragVisual.sourceSlotIndex === index;
              const isDropReady = isDraggingActive && !isSelfSlot;
              const isDropTarget =
                isDropReady && dragVisual.hoveredSlotIndex === index;
              const isReceiving = flyingCards.some(
                (item) => item.targetSlotIndex === index
              );

              return (
                <div
                  key={index}
                  ref={(el) => {
                    slotRefs.current[index] = el;
                  }}
                  role={slotCard ? 'button' : undefined}
                  tabIndex={slotCard ? 0 : -1}
                  className={[
                    'story-slot',
                    slotCard ? 'filled' : '',
                    isDragOrigin ? 'is-drag-origin' : '',
                    isDropReady ? 'is-drop-ready' : '',
                    isDropTarget ? 'is-drop-target' : '',
                    isReceiving ? 'is-receiving' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onPointerDown={(e) =>
                    slotCard && startPointerTracking(e, 'slot', slotCard, index)
                  }
                  onClick={() => slotCard && handleRemoveFromSlot(index)}
                  onKeyDown={(e) => {
                    if (slotCard && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      handleRemoveFromSlot(index);
                    }
                  }}
                >
                  <div className="slot-top-row">
                    <span className="slot-label">{label}</span>
                    {isDropTarget ? (
                      <span className="slot-drop-hint">
                        {slotCard
                          ? dragVisual?.sourceType === 'slot'
                            ? 'Tukar posisi kartu'
                            : 'Ganti kartu di slot ini'
                          : 'Lepas di sini'}
                      </span>
                    ) : (
                      slotCard &&
                      !isDragOrigin && (
                        <span className="slot-drag-grip" aria-hidden="true">
                          ⋮⋮ Geser / Klik
                        </span>
                      )
                    )}
                  </div>

                  {slotCard ? (
                    <div
                      key={slotDropKeys[index]}
                      className={`slot-card-content ${
                        slotDropKeys[index] > 0 ? 'animate-land' : ''
                      } ${isReceiving || isDragOrigin ? 'is-hidden-while-moving' : ''}`}
                    >
                      <p className="slot-text">{slotCard.sentence_text}</p>
                    </div>
                  ) : (
                    <p className="slot-text slot-placeholder">
                      {isDropTarget
                        ? 'Lepaskan kartu untuk mengisi kotak ini...'
                        : 'Geser atau klik kartu ke kotak ini...'}
                    </p>
                  )}
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* UMPAN BALIK DIAGNOSTIK */}
      {feedback && (
        <div className={`feedback-box ${feedback.isCorrect ? 'correct' : 'wrong'}`}>
          <strong>{feedback.isCorrect ? 'Berhasil!' : 'Periksa Kembali:'}</strong>{' '}
          {feedback.feedback}
        </div>
      )}

      {/* TOMBOL AKSI */}
      <div className="action-bar">
        <button
          className="btn-secondary"
          onClick={() => {
            const removedIds = slots.filter(Boolean).map((c) => c.id);
            clearTransientAnimations();
            setSlots([null, null, null]);
            setSlotDropKeys([0, 0, 0]);
            setFeedback(null);
            removedIds.forEach((id) => markDeckReturnAnimation(id));
          }}
        >
          Reset Slot
        </button>
            <button className="btn-primary" onClick={handleCheckAnswer}>
              Periksa Susunan
            </button>
            {feedback?.isCorrect && currentQuestionIdx < levelQuestions.length - 1 && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => selectQuestion(currentQuestionIdx + 1)}
              >
                Soal Berikutnya &rarr;
              </button>
            )}
          </div>
        </div>

        {/* DEK KARTU PILIHAN */}
        <div
          className={`deck-section ${
            isDraggingActive && dragVisual?.sourceType === 'slot' && dragVisual.hoveredSlotIndex === null
              ? 'is-deck-return-target'
              : ''
          }`}
        >
        <div className="deck-header">
          <h4 className="section-heading">
            Pilihan kartu kalimat
            <span className="section-hint">Bebas digeser ke mana saja</span>
          </h4>
          {hasFreeCards && (
            <button
              type="button"
              className="btn-secondary btn-compact"
              onClick={() => setCardCoords({})}
            >
              Rapikan Kartu
            </button>
          )}
        </div>
        <div className="deck-grid">
          {dockedDeckCards.length === 0 && (
            <p className="deck-empty-note">
              {freeDeckCards.length > 0
                ? 'Semua kartu sedang tersebar bebas di layar'
                : 'Semua kartu sudah masuk ke kotak jawaban'}
            </p>
          )}
          {dockedDeckCards.map((card) => {
            const isDragOrigin =
              dragVisual?.sourceType === 'deck' && dragVisual.card.id === card.id;
            const isReturning = returningDeckIds.includes(card.id);

            return (
              <button
                key={card.id}
                ref={(el) => {
                  if (el) {
                    deckCardRefs.current[card.id] = el;
                  } else {
                    delete deckCardRefs.current[card.id];
                  }
                }}
                type="button"
                className={[
                  'sentence-card',
                  isDragOrigin ? 'is-drag-origin' : '',
                  isReturning ? 'is-returning-deck' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onPointerDown={(e) => startPointerTracking(e, 'deck', card, null)}
                onClick={() => handleSelectCard(card)}
              >
                <span className="card-grip" aria-hidden="true">⋮⋮</span>
                <span className="card-text">{card.sentence_text}</span>
              </button>
            );
          })}
        </div>
        </div>
      </div>

      {/* KARTU PILIHAN YANG DITARUH BEBAS DI LAYAR */}
      {freeDeckCards.map((card) => {
        const pos = cardCoords[card.id];
        const isDragOrigin =
          dragVisual?.sourceType === 'deck' && dragVisual.card.id === card.id;

        return (
          <button
            key={card.id}
            ref={(el) => {
              if (el) {
                deckCardRefs.current[card.id] = el;
              } else {
                delete deckCardRefs.current[card.id];
              }
            }}
            type="button"
            className={[
              'sentence-card',
              'is-free-card',
              isDragOrigin ? 'is-drag-origin' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{
              left: `${pos.x}px`,
              top: `${pos.y}px`,
              width: `${pos.width}px`,
              zIndex: pos.zIndex,
            }}
            onPointerDown={(e) => startPointerTracking(e, 'deck', card, null)}
            onClick={() => handleSelectCard(card)}
          >
            <span className="card-grip" aria-hidden="true">⋮⋮</span>
            <span className="card-text">{card.sentence_text}</span>
          </button>
        );
      })}

      {/* OVERLAY ANIMASI KARTU TERBANG (KLIK / DROP KE SLOT / TUKAR SLOT) */}
      {flyingCards.map((item) => {
        const targetOffsetX = item.variant === 'deck' ? 12 : 0;
        const targetOffsetY = item.variant === 'deck' ? 16 : 0;
        const dx = item.toRect.left + targetOffsetX - item.fromRect.left;
        const dy = item.toRect.top + targetOffsetY - item.fromRect.top;

        return (
          <div
            key={item.uid}
            aria-hidden="true"
            className={`flying-card ${
              item.variant === 'slot' ? 'from-slot' : 'from-deck'
            } ${item.active ? 'is-active' : ''}`}
            style={{
              left: `${item.fromRect.left}px`,
              top: `${item.fromRect.top}px`,
              width: `${item.fromRect.width}px`,
              minHeight: `${item.fromRect.height}px`,
              transitionDuration: `${item.durationMs}ms`,
              transform: item.active
                ? `translate3d(${dx}px, ${dy}px, 0) scale(1)`
                : 'translate3d(0, 0, 0) scale(1.03)',
            }}
          >
            {item.text}
          </div>
        );
      })}

      {/* OVERLAY KARTU YANG SEDANG DIGESER */}
      {dragVisual && (
        <div
          aria-hidden="true"
          className={`floating-drag-card ${
            dragVisual.sourceType === 'slot' ? 'from-slot' : 'from-deck'
          } ${dragVisual.phase === 'returning' ? 'is-returning' : ''} ${
            dragVisual.hoveredSlotIndex !== null ? 'over-slot' : ''
          }`}
          style={{
            left: `${dragVisual.originRect.left}px`,
            top: `${dragVisual.originRect.top}px`,
            width: `${dragVisual.originRect.width}px`,
            minHeight: `${dragVisual.originRect.height}px`,
            transform:
              dragVisual.phase === 'returning'
                ? `translate3d(${dragVisual.dx}px, ${dragVisual.dy}px, 0) scale(1) rotate(0deg)`
                : `translate3d(${dragVisual.dx}px, ${dragVisual.dy}px, 0) scale(1.04) rotate(-1.2deg)`,
          }}
        >
          <span className="card-grip" aria-hidden="true">⋮⋮</span>
          <span>{dragVisual.card.sentence_text}</span>
        </div>
      )}
    </div>
  );
}