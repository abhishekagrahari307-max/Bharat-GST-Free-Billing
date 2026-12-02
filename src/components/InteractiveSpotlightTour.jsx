import { useState, useEffect, useCallback } from 'react';
import { Sparkles, Volume2, VolumeX, ArrowRight, ArrowLeft, X, CheckCircle2 } from 'lucide-react';
import { isAppSoundEnabled, speakAppText, stopAllAppAudio, getWelcomeVoiceStyle } from '../utils/welcomeSound';
import { START_TOUR_EVENT, TOUR_STEPS } from '../utils/guidedTour';

function computeSpotlightRect(selector) {
  if (typeof document === 'undefined' || !selector) return null;
  const parts = selector.split(',').map((s) => s.trim()).filter(Boolean);
  for (const sel of parts) {
    try {
      const el = document.querySelector(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 16 && r.height > 16 && r.bottom > 0 && r.right > 0) {
        return {
          top: Math.max(6, r.top - 6),
          left: Math.max(6, r.left - 6),
          width: Math.min(window.innerWidth - 12, r.width + 12),
          height: Math.min(window.innerHeight - 12, r.height + 12),
        };
      }
    } catch { /* ignore invalid selector */ }
  }
  return null;
}

export default function InteractiveSpotlightTour() {
  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);
  const [lang, setLang] = useState(() => getWelcomeVoiceStyle());
  const [narrate, setNarrate] = useState(() => isAppSoundEnabled());
  const [rect, setRect] = useState(null);

  const closeTour = useCallback(() => {
    stopAllAppAudio();
    setOpen(false);
  }, []);

  useEffect(() => {
    const onStart = () => {
      setLang(getWelcomeVoiceStyle());
      setNarrate(isAppSoundEnabled());
      setStepIdx(0);
      setOpen(true);
    };
    window.addEventListener(START_TOUR_EVENT, onStart);
    return () => window.removeEventListener(START_TOUR_EVENT, onStart);
  }, []);

  const step = TOUR_STEPS[stepIdx] || TOUR_STEPS[0];

  useEffect(() => {
    if (!open) return undefined;
    const updateRect = () => setRect(computeSpotlightRect(step.selector));
    const initTimer = setTimeout(updateRect, 20);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);
    return () => {
      clearTimeout(initTimer);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open || !narrate || !isAppSoundEnabled()) return undefined;
    const text = lang === 'hinglish' ? step.bodyHi : step.bodyEn;
    const t = setTimeout(() => {
      speakAppText(text, { langHint: lang });
    }, 120);
    return () => clearTimeout(t);
  }, [open, stepIdx, lang, narrate, step]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeTour();
      else if (e.key === 'ArrowRight' && stepIdx < TOUR_STEPS.length - 1) setStepIdx((i) => i + 1);
      else if (e.key === 'ArrowLeft' && stepIdx > 0) setStepIdx((i) => i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIdx, closeTour]);

  if (!open) return null;

  const isLast = stepIdx === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Interactive Guided Tour"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9998,
        pointerEvents: 'auto',
      }}
    >
      {/* Dimmed backdrop or animated spotlight cutout */}
      {rect ? (
        <div
          aria-hidden="true"
          onClick={closeTour}
          style={{
            position: 'fixed',
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            borderRadius: '14px',
            border: '2.5px solid #38bdf8',
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.65), 0 0 24px rgba(56, 189, 248, 0.65)',
            transition: 'all 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
            pointerEvents: 'auto',
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          onClick={closeTour}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.68)',
          }}
        />
      )}

      {/* Floating Tour Guide Card */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          bottom: '1.5rem',
          right: '1.5rem',
          left: 'auto',
          width: 'min(430px, calc(100vw - 2rem))',
          background: 'var(--bg-secondary, #0f172a)',
          color: '#f8fafc',
          border: '1px solid rgba(56, 189, 248, 0.45)',
          borderRadius: '16px',
          padding: '1.1rem 1.2rem',
          boxShadow: '0 22px 50px rgba(0, 0, 0, 0.45)',
          zIndex: 9999,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.55rem' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.74rem', fontWeight: 700, color: '#38bdf8' }}>
            <Sparkles size={14} /> Guided Spotlight Tour ({stepIdx + 1} / {TOUR_STEPS.length})
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'hinglish' ? 'en' : 'hinglish'))}
              style={{
                fontSize: '0.7rem',
                padding: '2px 7px',
                borderRadius: '999px',
                border: '1px solid rgba(148,163,184,0.35)',
                background: 'rgba(30,41,59,0.9)',
                color: '#e2e8f0',
                cursor: 'pointer',
              }}
            >
              {lang === 'hinglish' ? '🇮🇳 Hinglish' : '🇮🇳 English'}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !narrate;
                setNarrate(next);
                if (!next) stopAllAppAudio();
              }}
              title={narrate ? 'Mute tour narration' : 'Enable voice narration'}
              style={{
                padding: '3px 6px',
                borderRadius: '8px',
                border: '1px solid rgba(148,163,184,0.35)',
                background: 'rgba(30,41,59,0.9)',
                color: narrate ? '#38bdf8' : '#94a3b8',
                cursor: 'pointer',
              }}
            >
              {narrate ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <button
              type="button"
              onClick={closeTour}
              aria-label="Close guided tour"
              style={{
                padding: '3px 6px',
                borderRadius: '8px',
                border: 'none',
                background: 'transparent',
                color: '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <h4 style={{ margin: '0 0 0.4rem', fontSize: '0.98rem', fontWeight: 800, color: '#ffffff' }}>
          {step.title}
        </h4>
        <p style={{ margin: '0 0 0.9rem', fontSize: '0.84rem', lineHeight: 1.5, color: '#cbd5e1' }}>
          {lang === 'hinglish' ? step.bodyHi : step.bodyEn}
        </p>

        {/* Progress dots + controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ display: 'flex', gap: '5px' }}>
            {TOUR_STEPS.map((s, idx) => (
              <span
                key={s.id}
                style={{
                  width: idx === stepIdx ? 18 : 7,
                  height: 7,
                  borderRadius: '999px',
                  background: idx === stepIdx ? '#38bdf8' : 'rgba(148,163,184,0.35)',
                  transition: 'width 0.2s ease',
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.4rem' }}>
            {stepIdx > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={13} /> Back
              </button>
            )}
            {!isLast ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              >
                Next <ArrowRight size={13} />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={closeTour}
              >
                <CheckCircle2 size={13} /> Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
