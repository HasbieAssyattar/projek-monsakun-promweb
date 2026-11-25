import { useState } from 'react';
import { useWorkspace } from '../context/workspaceContext';
import { GripVerticalIcon } from './Icons';

const SLOT_LABELS = [
  'Slot 1: Keadaan Awal',
  'Slot 2: Kejadian Perubahan',
  'Slot 3: Kalimat Pertanyaan',
];

function parseDragPayload(e) {
  try {
    const raw = e.dataTransfer.getData('application/json');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function TripletSlots() {
  const { state, actions } = useWorkspace();
  const { slots, dragItem } = state;
  const [hoveredSlot, setHoveredSlot] = useState(null);

  return (
    <div className="slots-list">
      {SLOT_LABELS.map((label, index) => {
        const filledCard = slots[index];
        const isDraggingThisSlot =
          dragItem?.source === 'slot' && dragItem.slotIndex === index;
        const isDropTarget =
          hoveredSlot === index && !isDraggingThisSlot;

        const handleDragOver = (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (hoveredSlot !== index) setHoveredSlot(index);
        };

        const handleDragLeave = (e) => {
          if (e.currentTarget.contains(e.relatedTarget)) return;
          if (hoveredSlot === index) setHoveredSlot(null);
        };

        const handleDrop = (e) => {
          e.preventDefault();
          setHoveredSlot(null);
          actions.dropOnSlot(index, parseDragPayload(e));
        };

        const handleSlotDragStart = (e) => {
          if (!filledCard) return;
          const payload = JSON.stringify({
            source: 'slot',
            cardId: filledCard.id,
            slotIndex: index,
          });
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('application/json', payload);
          e.dataTransfer.setData('text/plain', String(filledCard.id));
          actions.startDragFromSlot(index, filledCard.id);
        };

        return (
          <div
            key={label}
            className={`story-slot ${filledCard ? 'is-filled' : ''} ${isDropTarget ? 'is-drop-target' : ''} ${isDraggingThisSlot ? 'is-dragging-source' : ''}`}
            draggable={Boolean(filledCard)}
            onDragStart={handleSlotDragStart}
            onDragEnd={() => {
              setHoveredSlot(null);
              actions.endDrag();
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <div className="story-slot-head">
              <span className="slot-tag">
                {filledCard ? (
                  <span className="drag-handle slot-drag-handle">
                    <GripVerticalIcon />
                  </span>
                ) : null}
                <span>{label}</span>
              </span>
              {filledCard ? (
                <button
                  type="button"
                  className="slot-remove-btn"
                  aria-label={`Lepas kartu “${filledCard.sentence_text}” dari ${label}`}
                  onClick={() => actions.removeSlot(index)}
                >
                  Lepas kartu
                </button>
              ) : null}
            </div>

            {filledCard ? (
              <p className="slot-sentence">{filledCard.sentence_text}</p>
            ) : (
              <p className="slot-placeholder">
                {isDropTarget
                  ? 'Lepaskan kartu di slot ini…'
                  : 'Tarik kartu kalimat ke sini, atau klik kartu di bawah…'}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
