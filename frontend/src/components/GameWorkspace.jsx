import { useState, useEffect, useRef, useCallback } from 'react';

const DRAG_THRESHOLD_PX = 6;
const CLICK_FLIGHT_MS = 260;
const DROP_GLIDE_MS = 170;
const SWAP_FLIGHT_MS = 220;
const SPRING_BACK_MS = 240;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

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
}) {
  const [levelQuestions, setLevelQuestions] = useState(initialQuestions);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(() => {
    const firstIncomplete = initialQuestions.findIndex((q) => !q.isCompleted);
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });
  const [slots, setSlots] = useState([null, null, null]);
  const [feedback, setFeedback] = useState(null);
  const [cardCoords, setCardCoords] = useState({});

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
      setReturningDeckIds((prev) => (prev.includes(cardId) ? prev : [...prev, cardId]));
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

  const selectQuestion = (idx) => {
    if (idx < 0 || idx >= levelQuestions.length) return;
    clearTransientAnimations();
    setCurrentQuestionIdx(idx);
    setSlots([null, null, null]);
    setSlotDropKeys([0, 0, 0]);
    setCardCoords({});
    setFeedback(null);
  };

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
    launchFlight({
      card,
      fromRect,
      toRect,
      targetSlotIndex: emptyIndex,
      variant: 'deck',
      durationMs: CLICK_FLIGHT_MS,
    });
  };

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
  const deckCards = allCards.filter((c) => !usedCardIds.includes(c.id));
  const dockedDeckCards = deckCards.filter((c) => !cardCoords[c.id]);
  const freeDeckCards = deckCards.filter((c) => Boolean(cardCoords[c.id]));
  const hasFreeCards = freeDeckCards.length > 0;
  const isDraggingActive = dragVisual?.phase === 'dragging';
  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const handleCheckAnswer = async () => {
    if (!level || !currentQuestion) return;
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
        setLevelQuestions((prev) =>
          prev.map((q, i) => (i === currentQuestionIdx ? { ...q, isCompleted: true } : q))
        );
        onQuestionCompleted();
      }
    } catch {
      setFeedback({
        isCorrect: false,
        feedback: 'Gagal terhubung ke server API. Coba periksa kembali beberapa saat lagi.',
      });
    }
  };

  return (
    <div
      ref={gameContainerRef}
      className={`container game-container ${isDraggingActive ? 'is-dragging-active' : ''}`}
    >
      <header className="top-bar">
        <div className="admin-header-actions">
          <button
            type="button"
            onClick={() => {
              clearTransientAnimations();
              onBackToLevels();
            }}
            className="btn-secondary"
          >
            &larr; Kembali ke Level
          </button>
          {isStaff && (
            <button
              type="button"
              onClick={() => {
                clearTransientAnimations();
                onOpenStaffPanel();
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
            {level?.title} — Soal {currentQuestion?.question_number ?? 1}
          </h3>
          <p>{currentQuestion?.instruction ?? level?.instruction}</p>
        </div>
        <div className="equation-box">
          Target operasi <span>{currentQuestion?.target_equation ?? level?.target_equation}</span>
        </div>
      </div>

      <div className="game-workspace">
        <div className="game-slots-col">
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
                  const isSelfSlot = isDragOrigin;
                  const isDropReady = isDraggingActive && !isSelfSlot;
                  const isDropTarget = isDropReady && dragVisual.hoveredSlotIndex === index;
                  const isReceiving = flyingCards.some((item) => item.targetSlotIndex === index);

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

          {feedback && (
            <div className={`feedback-box ${feedback.isCorrect ? 'correct' : 'wrong'}`}>
              <strong>{feedback.isCorrect ? 'Berhasil!' : 'Periksa Kembali:'}</strong>{' '}
              {feedback.feedback}
            </div>
          )}

          <div className="action-bar">
            <button
              type="button"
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
            <button type="button" className="btn-primary" onClick={handleCheckAnswer}>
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

        <div
          className={`deck-section ${
            isDraggingActive &&
            dragVisual?.sourceType === 'slot' &&
            dragVisual.hoveredSlotIndex === null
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
                  <span className="card-grip" aria-hidden="true">⋮⋮</span>
                  <span className="card-text">{card.sentence_text}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {freeDeckCards.map((card) => {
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
            <span className="card-grip" aria-hidden="true">⋮⋮</span>
            <span className="card-text">{card.sentence_text}</span>
          </button>
        );
      })}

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
