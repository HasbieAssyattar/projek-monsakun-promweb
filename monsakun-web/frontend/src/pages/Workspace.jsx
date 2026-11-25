import { useState } from 'react';
import { TopBar } from '../components/TopBar';
import { TripletSlots } from '../components/TripletSlots';
import { SentenceCard } from '../components/SentenceCard';
import { FeedbackModal } from '../components/FeedbackModal';
import { WorkspaceProvider } from '../context/WorkspaceProvider';
import { useWorkspace } from '../context/workspaceContext';
import { ArrowLeftIcon, RotateCcwIcon } from '../components/Icons';

function parseDragPayload(e) {
  try {
    const raw = e.dataTransfer.getData('application/json');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function WorkspaceBoard({ nextLevel, onOpenNextLevel }) {
  const { state, actions, meta } = useWorkspace();
  const { slots, deckCards, feedback, isChecking, isCompleteTriplet, dragItem } = state;
  const { level } = meta;
  const [isOverDeck, setIsOverDeck] = useState(false);

  const filledCount = slots.filter(Boolean).length;
  const canDropToDeck = dragItem?.source === 'slot';

  const handleDeckDragOver = (e) => {
    if (!canDropToDeck) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isOverDeck) setIsOverDeck(true);
  };

  const handleDeckDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsOverDeck(false);
  };

  const handleDeckDrop = (e) => {
    e.preventDefault();
    setIsOverDeck(false);
    actions.dropOnDeck(parseDragPayload(e));
  };

  return (
    <div className={dragItem ? 'workspace-dragging' : undefined}>
      <section className="equation-board" aria-labelledby="workspace-title">
        <div>
          <h1 id="workspace-title">
            Level {level.level_number}: {level.title}
          </h1>
          <p>{level.instruction}</p>
        </div>
        <div className="equation-slate">
          <span>Target Operasi</span>
          <strong>{level.target_equation}</strong>
        </div>
      </section>

      <section className="workspace-section" aria-labelledby="slots-heading">
        <div className="workspace-heading">
          <h2 id="slots-heading">Susun 3 Kartu Soal Cerita</h2>
          <span className="workspace-hint">
            Terisi {filledCount}/3 slot (tarik antar slot untuk menukar posisi)
          </span>
        </div>
        <TripletSlots />
      </section>

      <FeedbackModal feedback={feedback}>
        {feedback?.isCorrect && nextLevel ? (
          <button
            type="button"
            className="btn btn-success"
            onClick={() => onOpenNextLevel(nextLevel.id)}
          >
            Lanjut ke Level {nextLevel.level_number}
          </button>
        ) : null}
      </FeedbackModal>

      <div className="action-bar">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={filledCount === 0 || isChecking}
          onClick={actions.resetSlots}
        >
          <RotateCcwIcon />
          <span>Atur Ulang Slot</span>
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={isChecking}
          onClick={actions.checkAnswer}
        >
          {isChecking ? 'Memeriksa…' : 'Periksa Susunan'}
        </button>
      </div>

      <section
        className={`workspace-section deck-dropzone ${isOverDeck && canDropToDeck ? 'is-drop-target' : ''}`}
        aria-labelledby="deck-heading"
        onDragOver={handleDeckDragOver}
        onDragLeave={handleDeckDragLeave}
        onDrop={handleDeckDrop}
      >
        <div className="workspace-heading">
          <h2 id="deck-heading">Pilihan Kartu Kalimat</h2>
          <span className="workspace-hint">
            {canDropToDeck
              ? 'Lepaskan kartu di area ini untuk mengembalikan ke dek'
              : isCompleteTriplet
                ? 'Tarik kartu ke slot di atas jika ingin mengganti isi slot'
                : 'Tarik kartu ke slot tujuan, atau klik untuk mengisi berurutan'}
          </span>
        </div>

        {deckCards.length === 0 ? (
          <div className="empty-state">
            Semua kartu sudah berada di dalam slot. Tarik kartu ke sini jika ingin melepasnya.
          </div>
        ) : (
          <div className="deck-grid">
            {deckCards.map((card) => (
              <SentenceCard
                key={card.id}
                card={card}
                isDragging={dragItem?.source === 'deck' && dragItem.cardId === card.id}
                canClickSelect={!isCompleteTriplet}
                onSelect={actions.selectCard}
                onDragStart={actions.startDragFromDeck}
                onDragEnd={actions.endDrag}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function Workspace({
  user,
  level,
  cards,
  nextLevel,
  onBack,
  onLevelSolved,
  onOpenNextLevel,
}) {
  return (
    <>
      <TopBar>
        <button type="button" onClick={onBack} className="btn btn-secondary">
          <ArrowLeftIcon />
          <span>Daftar Level</span>
        </button>
        <span className="user-pill">Siswa: {user.username}</span>
      </TopBar>

      <WorkspaceProvider
        key={level.id}
        level={level}
        initialCards={cards}
        userId={user.id}
        onLevelSolved={onLevelSolved}
      >
        <WorkspaceBoard
          nextLevel={nextLevel}
          onOpenNextLevel={onOpenNextLevel}
        />
      </WorkspaceProvider>
    </>
  );
}
