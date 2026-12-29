import React, { useEffect, useState } from 'react';
import { Snowflake, PartyPopper, X } from 'lucide-react';
import { getSeasonalMode, type SeasonalMode } from '../../services/seasonalService';

// Lightweight GPU-composited snowfall (8 subtle flakes with varied depth)
const SNOWFLAKES = [
  { left: '8%', delay: '0s', duration: '11s', size: 11, opacity: 0.55 },
  { left: '21%', delay: '2.4s', duration: '13s', size: 9, opacity: 0.4 },
  { left: '34%', delay: '1.1s', duration: '10s', size: 12, opacity: 0.6 },
  { left: '49%', delay: '3.5s', duration: '12.5s', size: 9, opacity: 0.42 },
  { left: '63%', delay: '0.7s', duration: '10.8s', size: 11, opacity: 0.52 },
  { left: '77%', delay: '2.9s', duration: '13.4s', size: 10, opacity: 0.45 },
  { left: '89%', delay: '1.6s', duration: '11.2s', size: 12, opacity: 0.58 },
  { left: '95%', delay: '3.8s', duration: '12s', size: 8, opacity: 0.38 }
];

const CONFETTI_PIECES = [
  { left: '10%', color: '#0d9488', delay: '0s', duration: '4.4s' },
  { left: '22%', color: '#f59e0b', delay: '0.5s', duration: '4.9s' },
  { left: '35%', color: '#3b82f6', delay: '1.0s', duration: '4.2s' },
  { left: '48%', color: '#ec4899', delay: '0.3s', duration: '4.7s' },
  { left: '61%', color: '#10b981', delay: '0.8s', duration: '4.5s' },
  { left: '74%', color: '#8b5cf6', delay: '1.2s', duration: '5.0s' },
  { left: '87%', color: '#f43f5e', delay: '0.4s', duration: '4.6s' }
];

const CozySnowman: React.FC = () => (
  <svg
    width={76}
    height={88}
    viewBox="0 0 84 96"
    fill="none"
    style={{ display: 'block', flexShrink: 0 }}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="snowBodyGrad" cx="38%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="72%" stopColor="#f1f5f9" />
        <stop offset="100%" stopColor="#cbd5e1" />
      </radialGradient>
      <linearGradient id="santaCapGrad" x1="22" y1="6" x2="54" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ef4444" />
        <stop offset="100%" stopColor="#b91c1c" />
      </linearGradient>
      <linearGradient id="scarfGrad" x1="26" y1="36" x2="56" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#14b8a6" />
        <stop offset="100%" stopColor="#0f766e" />
      </linearGradient>
    </defs>

    {/* Soft Ground Shadow */}
    <ellipse cx="42" cy="89" rx="24" ry="4.5" fill="#94a3b8" opacity="0.35" />

    {/* Cozy Twig Arms */}
    <path d="M23,55 L9,45 M14,49 L10,41 M14,49 L7,50" stroke="#78492a" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M61,55 L75,45 M70,49 L74,41 M70,49 L77,50" stroke="#78492a" strokeWidth="2.4" strokeLinecap="round" />

    {/* Bottom Snowball */}
    <circle cx="42" cy="70" r="20" fill="url(#snowBodyGrad)" stroke="#cbd5e1" strokeWidth="1" />
    {/* Middle Snowball */}
    <circle cx="42" cy="48" r="14.5" fill="url(#snowBodyGrad)" stroke="#cbd5e1" strokeWidth="1" />
    {/* Head */}
    <circle cx="42" cy="28" r="11" fill="url(#snowBodyGrad)" stroke="#cbd5e1" strokeWidth="1" />

    {/* Knitted Scarf */}
    <path d="M30,36.5 C36,39.5 48,39.5 54,36.5 C55,39.5 54,42 52,42.5 C46,44.5 38,44.5 32,42.5 C30,42 29,39.5 30,36.5 Z" fill="url(#scarfGrad)" />
    <path d="M47,41 L51,54 C51.5,55.5 48,56.5 46.5,55 L43.5,42 Z" fill="url(#scarfGrad)" />

    {/* Santa Cap with Fluffy Trim & Pom-Pom */}
    <path d="M29,21 C31,9 46,5 58,15 L54,21 Z" fill="url(#santaCapGrad)" />
    <rect x="27.5" y="18.5" width="28" height="5.5" rx="2.75" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.9" />
    <circle cx="59" cy="15.5" r="3.6" fill="#ffffff" stroke="#e2e8f0" strokeWidth="0.9" />

    {/* Cute Face: Eyes, Rosy Cheeks, Carrot Nose, Smile */}
    <circle cx="38" cy="26.5" r="1.4" fill="#1e293b" />
    <circle cx="46" cy="26.5" r="1.4" fill="#1e293b" />
    <circle cx="35.2" cy="29.5" r="1.9" fill="#fda4af" opacity="0.65" />
    <circle cx="48.8" cy="29.5" r="1.9" fill="#fda4af" opacity="0.65" />
    <path d="M42,28 L50.5,29.6 L42,31.2 Z" fill="#f97316" />
    <path d="M38.5,32.5 Q42,35 45.5,32.5" stroke="#334155" strokeWidth="1.2" strokeLinecap="round" fill="none" />

    {/* Coal Buttons */}
    <circle cx="42" cy="48.5" r="1.6" fill="#334155" />
    <circle cx="42" cy="54.5" r="1.6" fill="#334155" />
    <circle cx="42" cy="66" r="1.8" fill="#334155" />
  </svg>
);

const SantaCapIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M4 15C6 6 15 4 20 11L18 15H4Z" fill="#dc2626" />
    <rect x="3" y="14" width="16" height="3.5" rx="1.75" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
    <circle cx="20" cy="11.5" r="2.2" fill="#ffffff" stroke="#cbd5e1" strokeWidth="0.8" />
  </svg>
);

export const SeasonalOverlay: React.FC = () => {
  const [mode, setMode] = useState<SeasonalMode>(() => getSeasonalMode());
  const [dismissedBanner, setDismissedBanner] = useState(false);

  useEffect(() => {
    const check = setInterval(() => {
      const next = getSeasonalMode();
      setMode((prev) => {
        if (prev !== next) setDismissedBanner(false);
        return next;
      });
    }, 30000);
    return () => clearInterval(check);
  }, []);

  if (mode === 'none') return null;

  const year = new Date().getFullYear();

  return (
    <>
      <div
        aria-hidden="true"
        className="seasonal-particles-layer"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          overflow: 'hidden',
          zIndex: 450
        }}
      >
        {mode === 'christmas' && (
          <>
            {SNOWFLAKES.map((flake, idx) => (
              <span
                key={idx}
                className="seasonal-snowflake"
                style={{
                  left: flake.left,
                  opacity: flake.opacity,
                  animationDelay: flake.delay,
                  animationDuration: flake.duration
                }}
              >
                <Snowflake size={flake.size} strokeWidth={1.9} />
              </span>
            ))}

            <div
              className="seasonal-pine-horizon"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                pointerEvents: 'none'
              }}
            >
              <div style={{ paddingLeft: '14px', marginBottom: '-12px' }}>
                <CozySnowman />
              </div>

              {/* Full-width Layered Snowdrift */}
              <svg
                viewBox="0 0 1200 28"
                preserveAspectRatio="none"
                style={{ display: 'block', width: '100%', height: '20px' }}
                aria-hidden="true"
              >
                <path
                  d="M0,14 C220,2 420,24 660,10 C880,0 1040,22 1200,8 L1200,28 L0,28 Z"
                  fill="rgba(226, 232, 240, 0.72)"
                />
                <path
                  d="M0,18 C280,8 520,26 820,14 C1000,8 1110,22 1200,14 L1200,28 L0,28 Z"
                  fill="rgba(248, 250, 252, 0.92)"
                />
              </svg>
            </div>
          </>
        )}

        {mode === 'new_year' &&
          CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className="seasonal-confetti"
              style={{
                left: piece.left,
                backgroundColor: piece.color,
                animationDelay: piece.delay,
                animationDuration: piece.duration
              }}
            />
          ))}
      </div>

      {!dismissedBanner && (
        <div
          className="seasonal-pill"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 12px',
            borderRadius: '9999px',
            background: 'var(--glass-elevated)',
            backdropFilter: 'var(--glass-blur)',
            WebkitBackdropFilter: 'var(--glass-blur)',
            border: '1px solid var(--border-light)',
            boxShadow: 'var(--shadow-md)',
            fontSize: '12px',
            fontWeight: 600,
            color: 'var(--text-primary)',
            whiteSpace: 'nowrap'
          }}
        >
          {mode === 'christmas' ? (
            <>
              <SantaCapIcon size={16} />
              <span>Holiday Season · Until Dec 31</span>
            </>
          ) : (
            <>
              <PartyPopper size={14} color="var(--accent)" />
              <span>Happy New Year {year}!</span>
            </>
          )}
          <button
            type="button"
            onClick={() => setDismissedBanner(true)}
            aria-label="Dismiss seasonal badge"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '2px',
              display: 'inline-flex',
              alignItems: 'center'
            }}
          >
            <X size={13} />
          </button>
        </div>
      )}
    </>
  );
};
