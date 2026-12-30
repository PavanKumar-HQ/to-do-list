import React from 'react';
import { ActivityBars } from './LoadingSpinner';

export const AppBootLoader: React.FC = () => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'var(--bg-app)',
        backgroundImage: 'var(--bg-app-glow)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        gap: '22px',
        padding: '24px'
      }}
    >
      {/* Liquid Glass pulsing monogram */}
      <div
        style={{
          width: '64px',
          height: '64px',
          borderRadius: '18px',
          border: '1px solid var(--glass-border)',
          background: 'var(--accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#ffffff',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28), var(--shadow-lg)',
          animation: 'bootPulse 2s ease-in-out infinite'
        }}
      >
        <span style={{ fontSize: '28px', fontWeight: 800, letterSpacing: '-0.03em' }}>C</span>
      </div>

      <div style={{ textAlign: 'center', animation: 'fadeIn 0.35s ease' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.025em' }}>
          Cadence
        </h1>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: '6px 0 0 0', fontWeight: 500 }}>
          Simple, Calm &amp; Focused
        </p>
      </div>

      {/* Sleek sliding progress track + activity bars */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', width: '160px' }}>
        <div
          style={{
            width: '100%',
            height: '3px',
            borderRadius: '999px',
            background: 'var(--border-subtle)',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              width: '45%',
              height: '100%',
              borderRadius: '999px',
              background: 'var(--accent)',
              animation: 'bootBarSlide 1.2s cubic-bezier(0.4, 0, 0.2, 1) infinite'
            }}
          />
        </div>
        <ActivityBars />
      </div>
    </div>
  );
};
