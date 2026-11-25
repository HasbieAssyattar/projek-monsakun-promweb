import { useState, useEffect } from 'react';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL;

export default function App() {
  // Navigasi halaman: 'login' | 'levels' | 'game'
  const [view, setView] = useState('login');
  const [user, setUser] = useState(null);

  // State Login
  const [username, setUsername] = useState('siswa1');
  const [password, setPassword] = useState('123456');
  const [loginError, setLoginError] = useState('');

  // State Daftar Level
  const [levels, setLevels] = useState([]);

  // State Game Level
  const [currentLevel, setCurrentLevel] = useState(null);
  const [allCards, setAllCards] = useState([]);
  const [slots, setSlots] = useState([null, null, null]); // 3 slot MONSAKUN
  const [feedback, setFeedback] = useState(null);

  // Cek sesi login tersimpan
  useEffect(() => {
    const savedUser = localStorage.getItem('monsakun_user');
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      setUser(parsed);
      fetchLevels(parsed.id);
      setView('levels');
    }
  }, []);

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
      if (!res.ok) return setLoginError(data.message);

      setUser(data.user);
      localStorage.setItem('monsakun_user', JSON.stringify(data.user));
      await fetchLevels(data.user.id);
      setView('levels');
    } catch {
      setLoginError('Gagal terhubung ke server API.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('monsakun_user');
    setUser(null);
    setView('login');
  };

  // 2. Ambil Daftar Level
  const fetchLevels = async (userId) => {
    const res = await fetch(`${API_URL}/levels?userId=${userId}`);
    const data = await res.json();
    setLevels(data);
  };

  // 3. Mulai Level Game
  const startLevel = async (levelId) => {
    const res = await fetch(`${API_URL}/levels/${levelId}`);
    const data = await res.json();
    setCurrentLevel(data.level);
    setAllCards(data.cards);
    setSlots([null, null, null]);
    setFeedback(null);
    setView('game');
  };

  // Masukkan kartu dari dek ke slot kosong pertama
  const handleSelectCard = (card) => {
    const emptyIndex = slots.findIndex((s) => s === null);
    if (emptyIndex === -1) return; // Semua slot penuh

    const updatedSlots = [...slots];
    updatedSlots[emptyIndex] = card;
    setSlots(updatedSlots);
    setFeedback(null);
  };

  // Kembalikan kartu dari slot ke dek
  const handleRemoveFromSlot = (index) => {
    const updatedSlots = [...slots];
    updatedSlots[index] = null;
    setSlots(updatedSlots);
    setFeedback(null);
  };

  // 4. Kirim Susunan ke API untuk Validasi
  const handleCheckAnswer = async () => {
    const slotCardIds = slots.map((s) => (s ? s.id : null));
    const res = await fetch(`${API_URL}/levels/${currentLevel.id}/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, slotCardIds }),
    });
    const data = await res.json();
    setFeedback(data);

    if (data.isCorrect) {
      fetchLevels(user.id); // Perbarui status selesai
    }
  };

  // Filter kartu yang belum dipakai di slot
  const usedCardIds = slots.filter(Boolean).map((c) => c.id);
  const deckCards = allCards.filter((c) => !usedCardIds.includes(c.id));

  // ================= TAMPILAN 1: LOGIN =================
  if (view === 'login') {
    return (
      <div className="container center-box">
        <div className="card-box login-box">
          <h1>MONSAKUN Web</h1>
          <p className="subtitle">Latihan Menyusun Soal Cerita Matematika</p>
          <form onSubmit={handleLogin}>
            <label>Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {loginError && <p className="error-text">{loginError}</p>}
            <button type="submit" className="btn-primary">Masuk</button>
          </form>
        </div>
      </div>
    );
  }

  // ================= TAMPILAN 2: PILIH LEVEL =================
  if (view === 'levels') {
    return (
      <div className="container">
        <header className="top-bar">
          <h2>Halo, {user?.username}</h2>
          <button onClick={handleLogout} className="btn-secondary">Keluar</button>
        </header>

        <h3>Pilih Level Permainan</h3>
        <div className="level-grid">
          {levels.map((lvl) => (
            <div key={lvl.id} className="card-box level-card">
              <div className="level-header">
                <span className="badge">Level {lvl.level_number}</span>
                {lvl.isCompleted && <span className="badge success">Selesai</span>}
              </div>
              <h4>{lvl.title}</h4>
              <p>Target Rumus: <strong>{lvl.target_equation}</strong></p>
              <button
                className="btn-primary"
                onClick={() => startLevel(lvl.id)}
              >
                {lvl.isCompleted ? 'Mainkan Lagi' : 'Mulai Level'}
              </button>
            </div>
          ))}

          {/* Preview Level 2 (Terkunci untuk tahap berikutnya) */}
          <div className="card-box level-card locked">
            <div className="level-header">
              <span className="badge">Level 2</span>
              <span className="badge">Segera Hadir</span>
            </div>
            <h4>Cerita Pengurangan</h4>
            <p>Target Rumus: <strong>9 - 4 = 5</strong></p>
            <button className="btn-secondary" disabled>Terkunci</button>
          </div>
        </div>
      </div>
    );
  }

  // ================= TAMPILAN 3: GAME MONSAKUN =================
  return (
    <div className="container">
      <header className="top-bar">
        <button onClick={() => setView('levels')} className="btn-secondary">
          &larr; Kembali ke Level
        </button>
        <span>Pemain: <strong>{user?.username}</strong></span>
      </header>

      <div className="card-box target-panel">
        <h3>{currentLevel?.title}</h3>
        <p>{currentLevel?.instruction}</p>
        <div className="equation-box">
          Target Operasi: <span>{currentLevel?.target_equation}</span>
        </div>
      </div>

      {/* AREA 3 SLOT SUSUNAN KALIMAT */}
      <div className="slots-section">
        <h4>Susun 3 Kartu Soal Cerita (Klik slot untuk melepas kartu):</h4>
        <div className="slots-container">
          {['1. Keadaan Awal', '2. Kejadian / Perubahan', '3. Pertanyaan'].map(
            (label, index) => (
              <div
                key={index}
                className={`story-slot ${slots[index] ? 'filled' : ''}`}
                onClick={() => slots[index] && handleRemoveFromSlot(index)}
              >
                <span className="slot-label">{label}</span>
                <p className="slot-text">
                  {slots[index]
                    ? slots[index].sentence_text
                    : 'Klik kartu di bawah untuk mengisi slot ini...'}
                </p>
              </div>
            )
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
            setSlots([null, null, null]);
            setFeedback(null);
          }}
        >
          Reset Slot
        </button>
        <button className="btn-primary" onClick={handleCheckAnswer}>
          Periksa Susunan
        </button>
      </div>

      {/* DEK KARTU PILIHAN */}
      <div className="deck-section">
        <h4>Pilihan Kartu Kalimat (Klik untuk memilih):</h4>
        <div className="deck-grid">
          {deckCards.map((card) => (
            <button
              key={card.id}
              className="sentence-card"
              onClick={() => handleSelectCard(card)}
            >
              {card.sentence_text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}