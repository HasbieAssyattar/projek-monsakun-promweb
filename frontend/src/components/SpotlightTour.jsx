import { useState, useEffect, useCallback } from 'react';
import { MoniMascot } from './MonsakunAssets';
import { playSfx } from '../utils/audio';

function findVisibleTarget(step) {
  if (!step || typeof document === 'undefined') return null;
  const primary = step.target ? document.querySelector(step.target) : null;
  if (primary) {
    const r = primary.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return primary;
  }
  const fallback = step.fallbackTarget ? document.querySelector(step.fallbackTarget) : null;
  if (fallback) {
    const r = fallback.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return fallback;
  }
  return null;
}

function SpotlightTourInner({ steps, stepOffset = 0, totalSteps, onComplete, onSkip }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState(null);
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const currentStep = steps[stepIdx] || steps[0];
  const isLast = stepIdx >= steps.length - 1;
  const globalTotal = totalSteps || steps.length;
  const globalStepNum = stepOffset + stepIdx + 1;

  const handleNext = useCallback(() => {
    playSfx('click');
    if (isLast) {
      if (onComplete) onComplete();
    } else {
      setStepIdx((prev) => Math.min(steps.length - 1, prev + 1));
    }
  }, [isLast, onComplete, steps.length]);

  const handleBack = useCallback(() => {
    playSfx('click');
    setStepIdx((prev) => Math.max(0, prev - 1));
  }, []);

  const handleSkip = useCallback(() => {
    playSfx('click');
    if (onSkip) onSkip();
  }, [onSkip]);

  // Gulirkan target aktif ke tengah layar lalu ukur ulang koordinatnya saat viewport atau kontainer bergulir.
  useEffect(() => {
    let rafId = null;
    const targetEl = findVisibleTarget(currentStep);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }

    const measure = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setVp({ w: window.innerWidth, h: window.innerHeight });
        const el = findVisibleTarget(currentStep);
        if (!el) {
          setRect(null);
          return;
        }
        const r = el.getBoundingClientRect();
        setRect({
          top: r.top,
          left: r.left,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        });
      });
    };

    measure();
    const settleId = setTimeout(measure, 280);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(settleId);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [currentStep]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' && stepIdx > 0) {
        e.preventDefault();
        handleBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSkip, handleNext, handleBack, stepIdx]);

  // Hitung posisi kartu panduan agar tidak terpotong tepi layar desktop maupun mobile.
  const isNarrow = vp.w <= 540;
  const cardWidth = Math.min(370, vp.w - 24);
  let cardStyle;
  if (!rect) {
    cardStyle = {
      top: '50%',
      left: '50%',
      transform: 'translate(-50%, -50%)',
      width: cardWidth,
    };
  } else if (isNarrow) {
    const placeTop = rect.top > vp.h * 0.55;
    cardStyle = {
      left: 12,
      right: 12,
      ...(placeTop ? { top: 14 } : { bottom: 14 }),
    };
  } else {
    const spaceBelow = vp.h - rect.bottom;
    const estHeight = 230;
    const top =
      spaceBelow >= estHeight
        ? Math.min(vp.h - estHeight - 16, rect.bottom + 16)
        : Math.max(16, rect.top - estHeight - 16);
    const left = Math.min(Math.max(16, rect.left), vp.w - cardWidth - 16);
    cardStyle = { top, left, width: cardWidth };
  }

  return (
    <div className="tour-overlay" role="presentation">
      {rect ? (
        <div
          className="tour-highlight"
          style={{
            top: Math.max(4, rect.top - 8),
            left: Math.max(4, rect.left - 8),
            width: Math.min(vp.w - 8, rect.width + 16),
            height: Math.min(vp.h - 8, rect.height + 16),
          }}
        />
      ) : (
        <div className="tour-backdrop-fallback" />
      )}

      <div
        className="tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-card-title"
        style={cardStyle}
      >
        <div className="tour-card-head">
          <MoniMascot
            name={currentStep.mascot || 'moni_02_guiding'}
            style={{ width: 64, height: 64, flexShrink: 0 }}
          />
          <div>
            <span className="tour-step-pill num">
              Langkah {globalStepNum} dari {globalTotal}
            </span>
            <h3 id="tour-card-title" className="tour-card-title">
              {currentStep.title}
            </h3>
          </div>
        </div>

        <p className="tour-card-body">{currentStep.body}</p>

        <div className="tour-card-actions">
          <button type="button" className="tour-skip-btn" onClick={handleSkip}>
            Lewati
          </button>
          <div className="tour-nav-btns">
            {stepIdx > 0 && (
              <button type="button" className="btn-soft btn-compact" onClick={handleBack}>
                Kembali
              </button>
            )}
            <button type="button" className="btn-gold-3d btn-sm" onClick={handleNext}>
              {currentStep.nextLabel || (isLast ? 'Selesai, Ayo Main!' : 'Lanjut')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SpotlightTour({ open, ...props }) {
  if (!open || !props.steps?.length) return null;
  return <SpotlightTourInner {...props} />;
}
