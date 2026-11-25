import { GripVerticalIcon } from './Icons';

export function SentenceCard({
  card,
  isDragging = false,
  canClickSelect = true,
  onSelect,
  onDragStart,
  onDragEnd,
}) {
  const handleDragStart = (e) => {
    const payload = JSON.stringify({ source: 'deck', cardId: card.id, slotIndex: null });
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/json', payload);
    e.dataTransfer.setData('text/plain', String(card.id));
    onDragStart(card.id);
  };

  return (
    <button
      type="button"
      draggable
      className={`sentence-card ${isDragging ? 'is-dragging-source' : ''}`}
      aria-label={`${card.sentence_text}${canClickSelect ? ' — tarik ke slot atau klik untuk memilih' : ' — tarik ke slot untuk mengganti kartu'}`}
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      onClick={() => {
        if (canClickSelect) onSelect(card);
      }}
    >
      <span className="drag-handle">
        <GripVerticalIcon />
      </span>
      <span className="sentence-card-text">{card.sentence_text}</span>
    </button>
  );
}
