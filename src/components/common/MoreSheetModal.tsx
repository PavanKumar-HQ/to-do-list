import React from 'react';
import { X, Share2 } from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';
import { NAV_GROUPS } from '../../config/navigation';
import { CadenceLogo } from './CadenceLogo';

interface MoreSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectScreen: (screen: string) => void;
  onOpenInvite?: () => void;
  currentScreen?: string;
}

export const MoreSheetModal: React.FC<MoreSheetModalProps> = ({
  isOpen,
  onClose,
  onSelectScreen,
  onOpenInvite,
  currentScreen
}) => {
  if (!isOpen) return null;

  return (
    <div className="drawer-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Workspace navigation">
      <div className="drawer-left" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', flexDirection: 'column', maxHeight: '100dvh' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CadenceLogo size={28} />
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                Cadence
              </h2>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>
                Personal OS · Local
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost btn-icon" aria-label="Close menu" style={{ width: '38px', height: '38px', borderRadius: '8px' }}>
            <X size={18} />
          </button>
        </div>

        <div className="no-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '16px', overflowY: 'auto', flex: 1, minHeight: 0, paddingBottom: '12px' }}>
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: '5px', letterSpacing: '0.07em', paddingLeft: '6px' }}>
                {group.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onSelectScreen(item.id);
                        onClose();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '11px',
                        minHeight: '42px',
                        padding: '8px 12px',
                        borderRadius: '9px',
                        textAlign: 'left',
                        width: '100%',
                        justifyContent: 'flex-start',
                        color: isActive ? 'var(--accent)' : 'var(--text-primary)',
                        background: isActive ? 'var(--accent-light)' : 'transparent',
                        border: isActive ? '1px solid color-mix(in srgb, var(--accent) 24%, transparent)' : '1px solid transparent',
                        fontWeight: isActive ? 600 : 500,
                        cursor: 'pointer'
                      }}
                    >
                      <Icon size={17} color={isActive ? 'var(--accent)' : 'var(--text-muted)'} style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: '14px' }}>
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {onOpenInvite && (
          <div style={{ paddingTop: '12px', marginTop: 'auto', borderTop: '1px solid var(--border-subtle)', flexShrink: 0 }}>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInvite();
              }}
              className="btn btn-secondary"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%', minHeight: '42px', fontSize: '13px', fontWeight: 600, borderRadius: '8px' }}
            >
              <Share2 size={15} />
              <span>Share App</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
