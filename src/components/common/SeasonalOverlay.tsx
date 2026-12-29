import React, { useEffect, useState } from 'react';
import { Snowflake, PartyPopper, X } from 'lucide-react';
import { getSeasonalMode, type SeasonalMode } from '../../services/seasonalService';

const SNOWFLAKES = [
  { left: '4%', delay: '0s', duration: '9s', size: 15 },
  { left: '11%', delay: '2.1s', duration: '11s', size: 12 },
  { left: '18%', delay: '1.2s', duration: '8.5s', size: 16 },
  { left: '26%', delay: '3.4s', duration: '10s', size: 13 },
  { left: '34%', delay: '0.5s', duration: '9.6s', size: 17 },
  { left: '42%', delay: '2.8s', duration: '11.2s', size: 12 },
  { left: '50%', delay: '0.8s', duration: '9.5s', size: 15 },
  { left: '58%', delay: '2.6s', duration: '12s', size: 13 },
  { left: '66%', delay: '1.5s', duration: '8.8s', size: 16 },
  { left: '74%', delay: '3.1s', duration: '10.5s', size: 12 },
  { left: '82%', delay: '0.4s', duration: '9.2s', size: 15 },
  { left: '90%', delay: '2.9s', duration: '11.4s', size: 13 },
  { left: '96%', delay: '1.9s', duration: '9.8s', size: 14 }
];

const CONFETTI_PIECES = [
  { left: '8%', color: '#0d9488', delay: '0s', duration: '4.2s' },
  { left: '18%', color: '#f59e0b', delay: '0.4s', duration: '4.8s' },
  { left: '28%', color: '#3b82f6', delay: '0.9s', duration: '4.1s' },
  { left: '39%', color: '#ec4899', delay: '0.2s', duration: '4.6s' },
  { left: '50%', color: '#10b981', delay: '0.7s', duration: '4.3s' },
  { left: '61%', color: '#8b5cf6', delay: '1.1s', duration: '4.9s' },
  { left: '72%', color: '#f43f5e', delay: '0.3s', duration: '4.4s' },
  { left: '83%', color: '#0d9488', delay: '0.8s', duration: '4.7s' },
  { left: '92%', color: '#f59e0b', delay: '0.5s', duration: '4.0s' }
];

const PineTree: React.FC<{ height: number; color: string; opacity: number }> = ({ height, color, opacity }) => (
  <svg
    width={Math.round(height * 0.72)}
    height={height}
    viewBox="0 0 72 100"
    fill="none"
    style={{ opacity, flexShrink: 0 }}
    aria-hidden="true"
  >
    <polygon points="36,4 14,40 26,40 10,66 24,66 6,90 66,90 48,66 62,66 46,40 58,40" fill={color} />
    <rect x="31" y="88" width="10" height="12" rx="2" fill={color} />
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
      {/* Ambient Non-Blocking Seasonal Particles */}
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
                  animationDelay: flake.delay,
                  animationDuration: flake.duration
                }}
              >
                <Snowflake size={flake.size} strokeWidth={2.1} />
              </span>
            ))}

            {/* Subtle Pine Tree Horizon along the bottom edge */}
            <div
              className="seasonal-pine-horizon"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                padding: '0 8px',
                pointerEvents: 'none'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px' }}>
                <PineTree height={64} color="#0f766e" opacity={0.22} />
                <PineTree height={48} color="#0d9488" opacity={0.18} />
                <PineTree height={72} color="#115e59" opacity={0.2} />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px' }}>
                <PineTree height={54} color="#0d9488" opacity={0.18} />
                <PineTree height={76} color="#0f766e" opacity={0.22} />
                <PineTree height={58} color="#115e59" opacity={0.19} />
              </div>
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

      {/* Subtle Dismissible Seasonal Pill */}
      {!dismissedBanner && (
        <div
          style={{
            position: 'fixed',
            bottom: 'calc(var(--bottom-bar-height) + env(safe-area-inset-bottom, 0px) + 12px)',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 460,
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
              <Snowflake size={14} color="var(--accent)" />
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
