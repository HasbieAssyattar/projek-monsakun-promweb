import { useState, useCallback, useMemo } from 'react';
import { api } from '../services/api';
import { WorkspaceContext } from './workspaceContext';

export function WorkspaceProvider({ level, initialCards, userId, onLevelSolved, children }) {
  const [slots, setSlots] = useState([null, null, null]);
  const [feedback, setFeedback] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [dragItem, setDragItem] = useState(null);

  const cardById = useMemo(
    () => new Map(initialCards.map((c) => [c.id, c])),
    [initialCards]
  );

  const selectCard = useCallback((card) => {
    setSlots((prev) => {
      const emptyIndex = prev.findIndex((item) => item === null);
      if (emptyIndex === -1) return prev;
      const next = [...prev];
      next[emptyIndex] = card;
      return next;
    });
    setFeedback(null);
  }, []);

  const removeSlot = useCallback((index) => {
    setSlots((prev) => {
      if (!prev[index]) return prev;
      const next = [...prev];
      next[index] = null;
      return next;
    });
    setFeedback(null);
  }, []);

  const startDragFromDeck = useCallback((cardId) => {
    setDragItem({ source: 'deck', cardId, slotIndex: null });
  }, []);

  const startDragFromSlot = useCallback((slotIndex, cardId) => {
    setDragItem({ source: 'slot', cardId, slotIndex });
  }, []);

  const endDrag = useCallback(() => {
    setDragItem(null);
  }, []);

  const dropOnSlot = useCallback(
    (targetIndex, fallbackPayload = null) => {
      const active = dragItem || fallbackPayload;
      if (!active) return;

      if (active.source === 'slot' && active.slotIndex !== null) {
        const fromIndex = active.slotIndex;
        if (fromIndex !== targetIndex) {
          setSlots((prev) => {
            const next = [...prev];
            [next[fromIndex], next[targetIndex]] = [next[targetIndex], next[fromIndex]];
            return next;
          });
          setFeedback(null);
        }
      } else if (active.source === 'deck') {
        const card = cardById.get(Number(active.cardId));
        if (card) {
          setSlots((prev) => {
            const next = prev.map((item) => (item?.id === card.id ? null : item));
            next[targetIndex] = card;
            return next;
          });
          setFeedback(null);
        }
      }

      setDragItem(null);
    },
    [dragItem, cardById]
  );

  const dropOnDeck = useCallback(
    (fallbackPayload = null) => {
      const active = dragItem || fallbackPayload;
      if (active?.source === 'slot' && active.slotIndex !== null) {
        removeSlot(active.slotIndex);
      }
      setDragItem(null);
    },
    [dragItem, removeSlot]
  );

  const resetSlots = useCallback(() => {
    setSlots([null, null, null]);
    setFeedback(null);
  }, []);

  const checkAnswer = useCallback(async () => {
    const selectedCardIds = slots.map((s) => (s ? s.id : null));
    if (selectedCardIds.some((id) => id === null)) {
      setFeedback({
        isCorrect: false,
        feedback: 'Lengkapi ketiga slot kalimat terlebih dahulu sebelum memeriksa!',
      });
      return;
    }

    setIsChecking(true);
    try {
      const result = await api.checkDiagnosis(level.id, userId, selectedCardIds);
      setFeedback(result);
      if (result.isCorrect && onLevelSolved) {
        onLevelSolved(level.id);
      }
    } catch (err) {
      setFeedback({ isCorrect: false, feedback: err.message });
    } finally {
      setIsChecking(false);
    }
  }, [slots, level.id, userId, onLevelSolved]);

  const usedIds = new Set(slots.filter(Boolean).map((c) => c.id));
  const deckCards = initialCards.filter((c) => !usedIds.has(c.id));
  const isCompleteTriplet = slots.every((s) => s !== null);

  const value = {
    state: { slots, deckCards, feedback, isChecking, isCompleteTriplet, dragItem },
    actions: {
      selectCard,
      removeSlot,
      startDragFromDeck,
      startDragFromSlot,
      endDrag,
      dropOnSlot,
      dropOnDeck,
      resetSlots,
      checkAnswer,
    },
    meta: { level },
  };

  return <WorkspaceContext value={value}>{children}</WorkspaceContext>;
}
