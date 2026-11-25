import { useState, useEffect, useRef, useCallback } from 'react';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL;
const DRAG_THRESHOLD_PX = 6;
const CLICK_FLIGHT_MS = 260;
const DROP_GLIDE_MS = 170;
const SWAP_FLIGHT_MS = 220;
const SPRING_BACK_MS = 240;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const readSavedUser = () => {
  try {
    const raw = localStorage.getItem('monsakun_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export default function App() {
  // Navigasi halaman: 'login' | 'levels' | 'game'
  const [user, setUser] = useState(readSavedUser);
  const [view, setView] = useState(() => (readSavedUser() ? 'levels' : 'login'));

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

  // State & Refs untuk Drag-and-Drop + Animasi Kartu
  const [isPointerTracking, setIsPointerTracking] = useState(false);
  const [dragVisual, setDragVisual] = useState(null);
  const [flyingCards, setFlyingCards] = useState([]);
  const [slotDropKeys, setSlotDropKeys] = useState([0, 0, 0]);
  const [returningDeckIds, setReturningDeckIds] = useState([]);
  const [slotsFullPulse, setSlotsFullPulse] = useState(false);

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

  // 2. Ambil Daftar Level
  const fetchLevels = useCallback(async (userId) => {
    const res = await fetch(`${API_URL}/levels?userId=${userId}`);
    const data = await res.json();
    setLevels(data);
  }, []);

  // Muat daftar level jika sesi login tersimpan
  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    fetch(`${API_URL}/levels?userId=${user.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (active) setLevels(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id]);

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
    clearTransientAnimations();
    localStorage.removeItem('monsakun_user');
    setUser(null);
    setView('login');
  };

  // 3. Mulai Level Game
  const startLevel = async (levelId) => {
    clearTransientAnimations();
    const res = await fetch(`${API_URL}/levels/${levelId}`);
    const data = await res.json();
    setCurrentLevel(data.level);
    setAllCards(data.cards);
    setSlots([null, null, null]);
    setSlotDropKeys([0, 0, 0]);
    setFeedback(null);
    setView('game');
  };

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

      const targetIndex =
        e.type === 'pointercancel'
          ? null
          : findHoveredSlot(e.clientX, e.clientY);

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

      // Kasus 3: Geser kartu dari slot keluar area slot -> kembalikan ke dek
      if (session.sourceType === 'slot' && targetIndex === null) {
        const updatedSlots = [...currentSlots];
        updatedSlots[session.sourceSlotIndex] = null;
        setSlots(updatedSlots);
        setFeedback(null);
        setDragVisual(null);
        markDeckReturnAnimation(session.card.id);
        return;
      }

      // Kasus 4: Lepas di luar target (atau di slot asal) -> animasi membal kembali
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
  const isDraggingActive = dragVisual?.phase === 'dragging';

  return (
    <div className={`container ${isDraggingActive ? 'is-dragging-active' : ''}`}>
      <header className="top-bar">
        <button
          onClick={() => {
            clearTransientAnimations();
            setView('levels');
          }}
          className="btn-secondary"
        >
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
        <h4>
          Susun 3 Kartu Soal Cerita (Geser kartu ke kotak jawaban, atau klik untuk memilih/melepas):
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
                        : 'Geser atau klik kartu di bawah ke kotak ini...'}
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
      </div>

      {/* DEK KARTU PILIHAN */}
      <div
        className={`deck-section ${
          isDraggingActive && dragVisual?.sourceType === 'slot' && dragVisual.hoveredSlotIndex === null
            ? 'is-deck-return-target'
            : ''
        }`}
      >
        <h4>Pilihan Kartu Kalimat (Geser ke kotak jawaban atau klik untuk memilih):</h4>
        <div className="deck-grid">
          {deckCards.map((card) => {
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