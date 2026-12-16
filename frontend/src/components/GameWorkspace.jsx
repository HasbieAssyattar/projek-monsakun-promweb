// Arena bermain MONSAKUN: papan persamaan target, 3 slot Triplet, rak kartu drag/klik/bebas, dan selebrasi
import { useState, useEffect, useRef, useCallback } from 'react';
import { MoniMascot, UIIcons, TutorialModal, AudioControls } from './MonsakunAssets';
import SpotlightTour from './SpotlightTour';
import { playSfx } from '../utils/audio';

const GAME_TOUR_STEPS = [
  {
    target: '[data-tour="target-board"]',
    title: 'Perhatikan Rumus Target',
    body: 'Lihat angka pertama, tanda operasi (+, −, ×, ÷), dan angka kedua di papan ini sebelum menyusun cerita.',
    mascot: 'moni_02_guiding',
  },
  {
    target: '[data-tour="slots-section"]',
    title: 'Susun ke 3 Slot Cerita',
    body: 'Pasang kalimat berurutan: 1. Keadaan Awal, 2. Kejadian / Perubahan, dan 3. Pertanyaan.',
    mascot: 'moni_07_cheerful',
  },
  {
    target: '[data-tour="deck-section"]',
    title: 'Pilih atau Geser Kartu',
    body: 'Klik kartu untuk langsung memasang ke slot kosong, atau geser bebas ke mana saja untuk berpikir.',
    mascot: 'moni_10_curious',
  },
  {
    target: '[data-tour="check-btn"]',
    title: 'Periksa & Baca Petunjuk MONI',
    body: 'Setelah 3 slot terisi, klik Periksa Susunan. Jika belum tepat, MONI akan membantumu menemukan bagian yang perlu dicek!',
    mascot: 'moni_09_proud',
    nextLabel: 'Selesai, Ayo Main!',
  },
];

// Konstanta jarak pemicu drag (px) dan durasi animasi terbang/balik kartu (ms)
const DRAG_THRESHOLD_PX = 6;
const CLICK_FLIGHT_MS = 260;
const DROP_GLIDE_MS = 170;
const SWAP_FLIGHT_MS = 220;
const SPRING_BACK_MS = 240;

// Cek preferensi pengurangan animasi sistem agar gerak kartu bisa dilewati
const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Pecah persamaan target (mis. "3 + 4 = 7") untuk dirender sebagai tile berwarna
function parseDisplayEquation(rawEq) {
  const str = String(rawEq || '').trim();
  const m = str.match(/^(\d+)\s*([+\-−x×*÷/])\s*(\d+)(?:\s*=\s*(\d+|\?))?$/i);
  if (!m) return null;
  const a = Number(m[1]);
  const rawOp = m[2];
  const b = Number(m[3]);
  const opSym =
    rawOp === '*' || rawOp.toLowerCase() === 'x' || rawOp === '×'
      ? '×'
      : rawOp === '/' || rawOp === '÷'
      ? '÷'
      : rawOp === '-' || rawOp === '−'
      ? '−'
      : '+';
  let result = m[4] && m[4] !== '?' ? m[4] : null;
  if (result === null) {
    if (opSym === '+') result = String(a + b);
    else if (opSym === '−') result = String(a - b);
    else if (opSym === '×') result = String(a * b);
    else if (opSym === '÷' && b !== 0) result = String(Math.floor(a / b));
  }
  return { a, opSym, b, result: result ?? '?' };
}

// Label ramah siswa untuk 5 kode diagnostik error dari endpoint POST /check
const ERROR_TAG_LABELS = {
  SYNTAX: 'Petunjuk · Urutan Cerita',
  OBJECT: 'Petunjuk · Nama Benda',
  OPERATION: 'Petunjuk · Operasi Hitung',
  NUMBER_ORDER: 'Petunjuk · Urutan Angka',
  NUMBER_VALUE: 'Petunjuk · Nilai Angka',
};

export default function GameWorkspace({
  apiUrl,
  user,
  level,
  initialQuestions,
  authHeaders,
  onUnauthorized,
  onBackToLevels,
  onOpenStaffPanel,
  onQuestionCompleted,
  tourPhase = 'idle',
  onCompleteTour,
  onRestartTour,
}) {
  // Daftar soal di level ini; otomatis mulai dari soal pertama yang belum tuntas
  const [levelQuestions, setLevelQuestions] = useState(initialQuestions);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(() => {
    const firstIncomplete = initialQuestions.findIndex((q) => !q.isCompleted);
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });
  // Tiga slot jawaban Triplet [Keadaan Awal, Kejadian, Pertanyaan]
  const [slots, setSlots] = useState([null, null, null]);
  const [feedback, setFeedback] = useState(null);
  // Koordinat {x, y, width, zIndex} bagi kartu yang digeser bebas di layar
  const [cardCoords, setCardCoords] = useState({});
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  // Guard ref mencegah submit ganda saat tombol Periksa Susunan diklik cepat
  const [checking, setChecking] = useState(false);
  const checkingRef = useRef(false);

  // State transient untuk visual pointer drag, animasi terbang FLIP, dan goyang slot penuh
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
  // Menahan event click sesaat setelah drag berakhir agar tidak ikut memicu handleSelectCard
  const suppressClickRef = useRef(false);
  const flightUidRef = useRef(0);
  const timersRef = useRef(new Set());

  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);

  // Daftarkan timer animasi agar mudah dibersihkan saat ganti soal atau keluar arena
  const scheduleTimer = useCallback((fn, delay) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, delay);
    timersRef.current.add(id);
    return id;
  }, []);

  // Batalkan seluruh animasi terbang/drag yang masih berjalan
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

  // Bersihkan seluruh timer aktif saat komponen dilepas dari DOM
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, []);

  // Tandai kartu yang kembali ke rak agar memutar animasi masuk
  const markDeckReturnAnimation = useCallback(
    (cardId) => {
      if (!cardId || prefersReducedMotion()) return;
      setReturningDeckIds((prev) => (prev.includes(cardId) ? prev : [...prev, cardId]));
      scheduleTimer(() => {
        setReturningDeckIds((prev) => prev.filter((id) => id !== cardId));
      }, 280);
    },
    [scheduleTimer]
  );

  // Naikkan key pendaratan slot agar animasi CSS slotCardLand terpicu ulang
  const bumpSlotDropKey = useCallback((slotIndex) => {
    setSlotDropKeys((prev) => {
      const next = [...prev];
      next[slotIndex] = next[slotIndex] + 1;
      return next;
    });
  }, []);

  // Luncurkan kartu overlay terbang (FLIP) dari koordinat asal ke koordinat slot tujuan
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
            prev.map((item) => (item.uid === uid ? { ...item, active: true } : item))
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

  // Deteksi apakah posisi pointer saat ini berada di atas salah satu dari 3 slot
  const findHoveredSlot = useCallback((clientX, clientY) => {
    const pad = 6;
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

  // Simpan posisi bebas kartu di dalam batas viewport agar tetap terlihat tanpa scroll
  const placeCardFreely = useCallback((cardId, rect) => {
    const containerRect = gameContainerRef.current?.getBoundingClientRect();
    if (!containerRect) return;
    const width = Math.min(rect.width, Math.max(140, window.innerWidth - 16));
    const cardHeight = Math.min(rect.height || 56, Math.max(44, window.innerHeight - 16));
    const minX = -containerRect.left + 8;
    const maxX = window.innerWidth - containerRect.left - width - 8;
    const minY = -containerRect.top + 8;
    const maxY = window.innerHeight - containerRect.top - cardHeight - 8;
    const x = Math.min(Math.max(rect.left - containerRect.left, minX), Math.max(minX, maxX));
    const y = Math.min(Math.max(rect.top - containerRect.top, minY), Math.max(minY, maxY));
    const zIndex = ++freeZIndexRef.current;
    setCardCoords((prev) => ({
      ...prev,
      [cardId]: { x, y, width, zIndex },
    }));
  }, []);

  // Pindah ke nomor soal lain dan kosongkan slot serta koordinat kartu bebas
  const selectQuestion = (idx) => {
    if (idx < 0 || idx >= levelQuestions.length) return;
    clearTransientAnimations();
    setCurrentQuestionIdx(idx);
    setSlots([null, null, null]);
    setSlotDropKeys([0, 0, 0]);
    setCardCoords({});
    setFeedback(null);
  };

  // Mulai pelacakan pointer saat pengguna menekan kartu di rak atau di dalam slot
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

  // Listener global pointermove/pointerup untuk drag rak->slot, tukar slot, drop bebas, dan balik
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

      if (e.type === 'pointercancel') {
        setDragVisual(null);
        return;
      }

      const dx = e.clientX - session.startX;
      const dy = e.clientY - session.startY;
      const currentRect = {
        left: session.originRect.left + dx,
        top: session.originRect.top + dy,
        width: session.originRect.width,
        height: session.originRect.height,
      };
      const targetIndex = findHoveredSlot(e.clientX, e.clientY);
      const currentSlots = slotsRef.current;

      // Kasus 1: seret kartu dari rak ke salah satu slot jawaban
      if (session.sourceType === 'deck' && targetIndex !== null) {
        const displacedCard = currentSlots[targetIndex];
        const updatedSlots = [...currentSlots];
        updatedSlots[targetIndex] = session.card;
        setSlots(updatedSlots);
        setFeedback(null);
        setDragVisual(null);
        playSfx('card_drop');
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

      // Kasus 2: tukar isi kartu antar dua slot berbeda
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
        playSfx('card_drop');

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

      // Kasus 3: lepas kartu di luar slot mana pun untuk penempatan bebas di arena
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

      if (prefersReducedMotion()) {
        setDragVisual(null);
        return;
      }

      // Kasus 4: dilepas ke slot asal yang sama, kembalikan dengan animasi memantul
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
      scheduleTimer(() => setDragVisual(null), SPRING_BACK_MS);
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

  // Pasang kartu dari rak ke slot kosong pertama saat pengguna mengklik kartu
  const handleSelectCard = (card) => {
    if (suppressClickRef.current) return;
    const emptyIndex = slots.findIndex((s) => s === null);
    if (emptyIndex === -1) {
      setSlotsFullPulse(true);
      scheduleTimer(() => setSlotsFullPulse(false), 360);
      return;
    }

    const fromRect = deckCardRefs.current[card.id]?.getBoundingClientRect();
    const toRect = slotRefs.current[emptyIndex]?.getBoundingClientRect();
    const updatedSlots = [...slots];
    updatedSlots[emptyIndex] = card;
    setSlots(updatedSlots);
    setFeedback(null);
    playSfx('card_drop');
    launchFlight({
      card,
      fromRect,
      toRect,
      targetSlotIndex: emptyIndex,
      variant: 'deck',
      durationMs: CLICK_FLIGHT_MS,
    });
  };

  // Lepaskan kartu dari slot (klik atau Enter/Space) kembali ke rak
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
  const usedCardIds = slots.filter(Boolean).map((c) => c.id);
  // Pisahkan kartu yang belum masuk slot menjadi kartu di rak dan kartu bebas di layar
  const deckCards = allCards.filter((c) => !usedCardIds.includes(c.id));
  const dockedDeckCards = deckCards.filter((c) => !cardCoords[c.id]);
  const freeDeckCards = deckCards.filter((c) => Boolean(cardCoords[c.id]));
  const hasFreeCards = freeDeckCards.length > 0;
  const isDraggingActive = dragVisual?.phase === 'dragging';
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  // Kirim susunan 3 slot ke POST /api/levels/:id/check dengan proteksi anti-klik-ganda
  const handleCheckAnswer = async () => {
    if (!level || !currentQuestion || checkingRef.current) return;
    checkingRef.current = true;
    setChecking(true);
    const slotCardIds = slots.map((s) => (s ? s.id : null));
    try {
      const res = await fetch(`${apiUrl}/levels/${level.id}/check`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ questionId: currentQuestion.id, slotCardIds }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await res.json();
      setFeedback(data);

      if (data.isCorrect) {
        // Munculkan modal selebrasi hanya saat pertama kali menuntaskan level atau di soal terakhir saat replay
        const wasLevelCompleted =
          levelQuestions.length > 0 && levelQuestions.every((q) => q.isCompleted);
        const isLastQuestion = currentQuestionIdx === levelQuestions.length - 1;
        const shouldCelebrate =
          Boolean(data.levelCompleted) && (!wasLevelCompleted || isLastQuestion);

        setLevelQuestions((prev) =>
          prev.map((q, i) => (i === currentQuestionIdx ? { ...q, isCompleted: true } : q))
        );
        onQuestionCompleted();
        if (shouldCelebrate) {
          playSfx('level_complete');
          scheduleTimer(() => setCelebrationOpen(true), 320);
        } else {
          playSfx('correct');
        }
      } else {
        playSfx('wrong');
      }
    } catch {
      setFeedback({
        isCorrect: false,
        feedback: 'Gagal terhubung ke server API. Coba periksa kembali beberapa saat lagi.',
      });
    } finally {
      checkingRef.current = false;
      setChecking(false);
    }
  };

  const rawEq = currentQuestion?.target_equation ?? level?.target_equation ?? '';
  const parsedEq = parseDisplayEquation(rawEq);
  const isCorrect = Boolean(feedback?.isCorrect);
  const isError = Boolean(feedback && !feedback.isCorrect);

  // Sorot slot yang bermasalah bila pesan diagnostik backend menyebut Slot 1, 2, atau 3
  const errorText = String(feedback?.feedback || '');
  const badSlotIdx = isError
    ? errorText.includes('Slot 1')
      ? 0
      : errorText.includes('Slot 2')
      ? 1
      : errorText.includes('Slot 3')
      ? 2
      : -1
    : -1;

  const filledSlotsCount = slots.filter(Boolean).length;
  const completedCountInLevel = levelQuestions.filter((q) => q.isCompleted).length;

  // Tentukan ekspresi maskot MONI secara dinamis mengikuti kondisi soal dan slot
  const mascotPose = isCorrect
    ? completedCountInLevel >= levelQuestions.length || currentQuestionIdx === levelQuestions.length - 1
      ? 'moni_08_overjoyed'
      : 'moni_09_proud'
    : isError
    ? badSlotIdx >= 0
      ? 'moni_13_confused'
      : 'moni_04_encouraging'
    : slotsFullPulse
    ? 'moni_12_surprised'
    : filledSlotsCount === 3
    ? 'moni_07_cheerful'
    : filledSlotsCount > 0
    ? 'moni_11_chin_think'
    : 'moni_10_curious';

  const slotConfigs = [
    { label: 'Keadaan Awal', placeholder: 'Geser atau klik kartu keadaan awal ke sini' },
    { label: 'Kejadian / Perubahan', placeholder: 'Geser atau klik kartu kejadian ke sini' },
    { label: 'Pertanyaan', placeholder: 'Geser atau klik kartu pertanyaan ke sini' },
  ];

  return (
    <div
      ref={gameContainerRef}
      className={`game-screen game-container ${isDraggingActive ? 'is-dragging-active' : ''}`}
    >
      {/* Topbar: tombol kembali, daftar nomor soal horizontal, kontrol suara, dan cara main */}
      <header className="game-topbar">
        <div className="game-topbar-left">
          <button
            type="button"
            className="icon-circle-btn"
            aria-label="Kembali ke daftar level"
            onClick={() => {
              clearTransientAnimations();
              onBackToLevels();
            }}
          >
            {UIIcons.back}
          </button>
          <span className="game-level-title">
            Level {level?.level_number} · {level?.title}
          </span>
        </div>

        {levelQuestions.length > 0 && (
          <nav className="q-pills-nav" aria-label="Navigasi soal">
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
          </nav>
        )}

        <div className="game-topbar-right">
          <AudioControls variant="topbar" />
          <button
            type="button"
            className="top-pill-btn"
            aria-label="Cara Main"
            title="Cara Main"
            onClick={() => {
              playSfx('click');
              setTutorialOpen(true);
            }}
          >
            {UIIcons.help}
            <span>Cara Main</span>
          </button>
          {isStaff && (
            <button
              type="button"
              className="top-pill-btn"
              aria-label={user?.role === 'admin' ? 'Admin' : 'Panel Guru'}
              title={user?.role === 'admin' ? 'Admin' : 'Panel Guru'}
              onClick={() => {
                clearTransientAnimations();
                onOpenStaffPanel();
              }}
            >
              {UIIcons.monitor}
              <span>{user?.role === 'admin' ? 'Admin' : 'Panel Guru'}</span>
            </button>
          )}
          <span className="top-player-chip">{user?.username}</span>
        </div>
      </header>

      {/* Area bermain utama (papan target, 3 slot, umpan balik, rak kartu, dan tombol aksi) */}
      <main className="game-body view-animate">
        {/* Papan target persamaan dan maskot MONI (samping kanan di mobile dan desktop) */}
        <section className="target-board" data-tour="target-board">
          <div className="target-head">
            <div className="target-kicker num">
              Soal {currentQuestion?.question_number ?? 1} dari {levelQuestions.length || 1} ·{' '}
              {level?.title}
            </div>
            <p className="target-instruction">
              {currentQuestion?.instruction ?? level?.instruction}
            </p>
          </div>
          <div className="equation-row">
            {parsedEq ? (
              <>
                <span className="eq-tile num-a">{parsedEq.a}</span>
                <span className="eq-tile op">{parsedEq.opSym}</span>
                <span className="eq-tile num-b">{parsedEq.b}</span>
                <span className="eq-tile eq-sign">=</span>
                <span className={`eq-tile qmark ${isCorrect ? 'solved' : ''}`}>
                  {isCorrect ? parsedEq.result : '?'}
                </span>
              </>
            ) : (
              <span className="eq-tile num-a" style={{ transform: 'none', padding: '0 20px' }}>
                {rawEq}
              </span>
            )}
            <div className="multi-answer-tip">
              {UIIcons.bulb}
              <span>Satu soal bisa punya lebih dari 1 susunan cerita yang benar!</span>
            </div>
          </div>
          <MoniMascot name={mascotPose} className="target-mascot" />
        </section>

        {/* Tiga slot susunan Triplet: Keadaan Awal, Kejadian, Pertanyaan */}
        <section className="slots-section" data-tour="slots-section" aria-label="Tiga slot cerita matematika">
          <div className={`slots-container ${slotsFullPulse ? 'slots-full-pulse' : ''}`}>
            {slotConfigs.map((cfg, index) => {
              const slotCard = slots[index];
              const isDragOrigin =
                dragVisual?.sourceType === 'slot' && dragVisual.sourceSlotIndex === index;
              const isSelfSlot = isDragOrigin;
              const isDropReady = isDraggingActive && !isSelfSlot;
              const isDropTarget = isDropReady && dragVisual.hoveredSlotIndex === index;
              const isReceiving = flyingCards.some((item) => item.targetSlotIndex === index);
              const hasSlotErr = badSlotIdx === index;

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
                    `slot-tone-${index}`,
                    slotCard ? 'filled' : '',
                    hasSlotErr ? 'slot-error' : '',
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
                    <div className="slot-head-left">
                      <span className="slot-num-badge num">{index + 1}</span>
                      <span className="slot-label">
                        {cfg.label}
                        {hasSlotErr ? ' · Cek Lagi' : ''}
                      </span>
                    </div>
                    {isDropTarget ? (
                      <span className="slot-drop-hint">
                        {slotCard
                          ? dragVisual?.sourceType === 'slot'
                            ? 'Tukar posisi'
                            : 'Ganti kartu'
                          : 'Lepas di sini'}
                      </span>
                    ) : (
                      slotCard &&
                      !isDragOrigin && (
                        <span className="slot-drag-grip" aria-hidden="true">
                          Geser / Klik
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
                      <span className="card-grip">{UIIcons.close}</span>
                    </div>
                  ) : (
                    <p className="slot-placeholder">
                      {isDropTarget ? 'Lepaskan kartu ke kotak ini...' : cfg.placeholder}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Panel umpan balik diagnostik atau pujian setelah klik Periksa Susunan */}
        {feedback && (
          <section className={`mk-feedback-banner ${feedback.isCorrect ? 'success' : 'error'}`}>
            <MoniMascot
              name={feedback.isCorrect ? 'moni_09_proud' : 'moni_04_encouraging'}
              className="mk-feedback-mascot"
            />
            <div style={{ flex: 1 }}>
              <span className="mk-feedback-tag">
                {feedback.isCorrect
                  ? 'Susunan Cerita Tepat!'
                  : ERROR_TAG_LABELS[feedback.errorType] || 'Petunjuk Pemeriksaan'}
              </span>
              <h3 className="mk-feedback-title">
                {feedback.isCorrect ? 'Hebat! Cerita matematikamu sudah sesuai!' : 'Yuk periksa sekali lagi!'}
              </h3>
              <p className="mk-feedback-desc">{feedback.feedback}</p>
            </div>
          </section>
        )}

        {/* Rak kartu kalimat yang belum terpasang maupun belum digeser bebas */}
        <section
          data-tour="deck-section"
          className={`deck-section ${
            isDraggingActive &&
            dragVisual?.sourceType === 'slot' &&
            dragVisual.hoveredSlotIndex === null
              ? 'is-deck-return-target'
              : ''
          }`}
        >
          <div className="deck-header">
            <span className="deck-title">Rak Kartu Kalimat</span>
            <span className="deck-hint">
              Klik untuk pasang, seret ke slot, atau geser bebas ke mana saja di layar
            </span>
          </div>
          <div className="deck-grid">
            {dockedDeckCards.length === 0 && (
              <p className="deck-empty-note">
                {freeDeckCards.length > 0
                  ? 'Semua kartu sedang tersebar bebas di layar · klik Rapikan Kartu untuk mengembalikan ke rak'
                  : 'Semua kartu sudah masuk ke kotak cerita di atas'}
              </p>
            )}
            {dockedDeckCards.map((card, idx) => {
              const isDragOrigin =
                dragVisual?.sourceType === 'deck' && dragVisual.card.id === card.id;
              const isReturning = returningDeckIds.includes(card.id);

              return (
                <button
                  key={card.id}
                  ref={(el) => {
                    if (el) deckCardRefs.current[card.id] = el;
                    else delete deckCardRefs.current[card.id];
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
                  <span className={`card-accent-bar c-${idx % 4}`} />
                  <span className="card-grip">{UIIcons.grip}</span>
                  <span className="card-text">{card.sentence_text}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bar tombol aksi bawah: Reset Slot, Rapikan Kartu, Periksa Susunan, dan lanjut */}
        <footer className="game-action-bar">
          <div className="game-action-left">
            <button
              type="button"
              className="btn-soft"
              onClick={() => {
                const removedIds = slots.filter(Boolean).map((c) => c.id);
                clearTransientAnimations();
                setSlots([null, null, null]);
                setSlotDropKeys([0, 0, 0]);
                setFeedback(null);
                removedIds.forEach((id) => markDeckReturnAnimation(id));
              }}
            >
              {UIIcons.reset}
              <span>Reset Slot</span>
            </button>
            <button
              type="button"
              className="btn-soft btn-soft-blue"
              disabled={!hasFreeCards}
              onClick={() => setCardCoords({})}
            >
              {UIIcons.grid}
              <span>Rapikan Kartu{hasFreeCards ? ` (${freeDeckCards.length})` : ''}</span>
            </button>
          </div>

          <div className="game-action-right">
            <button
              type="button"
              data-tour="check-btn"
              className="btn-gold-3d"
              onClick={handleCheckAnswer}
              disabled={checking}
            >
              {checking ? 'Memeriksa...' : 'Periksa Susunan'}
            </button>
            {feedback?.isCorrect && currentQuestionIdx < levelQuestions.length - 1 && (
              <button
                type="button"
                className="btn-primary"
                onClick={() => selectQuestion(currentQuestionIdx + 1)}
              >
                <span>Soal Berikutnya</span>
              </button>
            )}
            {feedback?.isCorrect && completedCountInLevel >= levelQuestions.length && (
              <button
                type="button"
                className="btn-emerald"
                onClick={() => setCelebrationOpen(true)}
              >
                <span>Selebrasi Level</span>
              </button>
            )}
          </div>
        </footer>
      </main>

      {/* Kartu yang diletakkan bebas di koordinat layar */}
      {freeDeckCards.map((card, idx) => {
        const pos = cardCoords[card.id];
        const isDragOrigin =
          dragVisual?.sourceType === 'deck' && dragVisual.card.id === card.id;

        return (
          <button
            key={card.id}
            ref={(el) => {
              if (el) deckCardRefs.current[card.id] = el;
              else delete deckCardRefs.current[card.id];
            }}
            type="button"
            className={['sentence-card', 'is-free-card', isDragOrigin ? 'is-drag-origin' : '']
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
            <span className={`card-accent-bar c-${idx % 4}`} />
            <span className="card-grip">{UIIcons.grip}</span>
            <span className="card-text">{card.sentence_text}</span>
          </button>
        );
      })}

      {/* Overlay kartu terbang animasi FLIP */}
      {flyingCards.map((item) => {
        const targetOffsetX = item.variant === 'deck' ? 12 : 0;
        const targetOffsetY = item.variant === 'deck' ? 16 : 0;
        const dx = item.toRect.left + targetOffsetX - item.fromRect.left;
        const dy = item.toRect.top + targetOffsetY - item.fromRect.top;

        return (
          <div
            key={item.uid}
            aria-hidden="true"
            className={`flying-card ${item.variant === 'slot' ? 'from-slot' : 'from-deck'} ${
              item.active ? 'is-active' : ''
            }`}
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

      {/* Overlay kartu yang sedang diikuti pointer saat drag */}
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
          <span className="card-grip">{UIIcons.grip}</span>
          <span className="card-text">{dragVisual.card.sentence_text}</span>
        </div>
      )}

      <SpotlightTour
        key="game-tour"
        open={tourPhase === 'game'}
        steps={GAME_TOUR_STEPS}
        stepOffset={3}
        totalSteps={7}
        onSkip={onCompleteTour}
        onComplete={onCompleteTour}
      />
      <TutorialModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onStartTour={onRestartTour || null}
      />

      {/* Modal selebrasi saat level berhasil dituntaskan */}
      {celebrationOpen && (
        <div
          className="mk-modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setCelebrationOpen(false)}
        >
          <div className="mk-modal-card" role="dialog" aria-modal="true">
            <div className="celebration-cap">
              <MoniMascot name="moni_06_champion" style={{ width: 192, height: 192 }} />
            </div>
            <div className="celebration-body">
              <h2
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 28,
                  color: 'var(--text-primary)',
                }}
              >
                Level {level?.level_number} Tuntas!
              </h2>
              <p
                style={{
                  fontSize: 14.5,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  marginTop: 6,
                }}
              >
                Luar biasa, {user?.username}! Kamu telah menyelesaikan seluruh soal pada{' '}
                {level?.title}.
              </p>
              <div className="celebration-stats">
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)' }}>
                    SOAL TUNTAS
                  </div>
                  <div
                    className="num"
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: 21,
                      color: 'var(--state-success)',
                      marginTop: 4,
                    }}
                  >
                    {levelQuestions.length} / {levelQuestions.length}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--text-secondary)' }}>
                    STATUS LEVEL
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontWeight: 800,
                      fontSize: 20,
                      color: 'var(--brand-primary)',
                      marginTop: 4,
                    }}
                  >
                    Selesai Sempurna
                  </div>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <button
                  type="button"
                  className="btn-soft"
                  style={{ minHeight: 50, borderRadius: 16 }}
                  onClick={() => setCelebrationOpen(false)}
                >
                  Tetap di Soal
                </button>
                <button
                  type="button"
                  className="btn-gold-3d"
                  onClick={() => {
                    setCelebrationOpen(false);
                    clearTransientAnimations();
                    onBackToLevels();
                  }}
                >
                  Kembali ke Level
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
