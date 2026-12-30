import React from 'react';
import {
  FileText,
  ListTodo,
  CheckSquare,
  Users,
  Calendar,
  Target,
  BookOpen,
  Wallet,
  Trash2,
  Settings,
  Bell,
  Inbox,
  Home,
  X,
  Heart,
  FolderLock,
  FolderSearch,
  Share2
} from 'lucide-react';
import { triggerHaptic } from '../../utils/haptics';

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

  // Calm logical grouping per Section 37
  const sections = [
    {
      title: 'Plan',
      items: [
        { id: 'home', label: 'Home', icon: Home },
        { id: 'tasks', label: 'Tasks', icon: CheckSquare },
        { id: 'calendar', label: 'Calendar', icon: Calendar },
        { id: 'reminders', label: 'Reminders', icon: Bell },
        { id: 'inbox', label: 'Universal Inbox', icon: Inbox }
      ]
    },
    {
      title: 'Memory',
      items: [
        { id: 'notes', label: 'Notes & Ideas', icon: FileText },
        { id: 'journal', label: 'Daily Journal', icon: BookOpen },
        { id: 'vault', label: 'Vault', icon: FolderSearch }
      ]
    },
    {
      title: 'People & Loops',
      items: [
        { id: 'family', label: 'Family Care', icon: Heart },
        { id: 'loops', label: 'Follow-ups & Loops', icon: ListTodo }
      ]
    },
    {
      title: 'Money',
      items: [
        { id: 'money', label: 'Money & Warranties', icon: Wallet },
        { id: 'documents', label: 'Documents Archive', icon: FolderLock }
      ]
    },
    {
      title: 'Goals & Lists',
      items: [
        { id: 'goals', label: 'Habits, Planner & Goals', icon: Target },
        { id: 'lists', label: 'Lists & Checklists', icon: ListTodo }
      ]
    },
    {
      title: 'System',
      items: [
        { id: 'trash', label: 'Trash', icon: Trash2 },
        { id: 'settings', label: 'Settings & Backups', icon: Settings }
      ]
    }
  ];

  return (
    <div className="drawer-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="drawer-left" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', paddingBottom: '14px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '9px', background: 'var(--accent)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '15px', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 2px 8px color-mix(in srgb, var(--accent) 28%, transparent)' }}>
              C
            </div>
            <div>
              <h2 style={{ fontSize: '15.5px', fontWeight: 700, color: 'var(--text-primary)', margin: 0, letterSpacing: '-0.02em' }}>
                Cadence
              </h2>
              <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: 0 }}>
                Personal Life OS
              </p>
            </div>
          </div>
          <button onClick={onClose} className="btn-ghost btn-icon" aria-label="Close menu" style={{ width: '34px', height: '34px', borderRadius: '9px' }}>
            <X size={18} />
          </button>
        </div>

        <div className="no-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '18px', overflowY: 'auto', flex: 1, paddingRight: '2px' }}>
          {sections.map((sec) => (
            <div key={sec.title}>
              <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: '6px', letterSpacing: '0.07em', paddingLeft: '6px' }}>
                {sec.title}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        triggerHaptic('selection');
                        onSelectScreen(item.id);
                        onClose();
                      }}
                      className={isActive ? 'btn-primary' : 'btn-ghost'}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '11px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        textAlign: 'left',
                        width: '100%',
                        justifyContent: 'flex-start',
                        color: isActive ? '#ffffff' : 'var(--text-primary)',
                        background: isActive ? 'var(--accent)' : 'transparent',
                        fontWeight: isActive ? 600 : 500,
                        transition: 'background 0.14s ease, transform 0.1s ease'
                      }}
                    >
                      <Icon size={17} color={isActive ? '#ffffff' : 'var(--accent)'} style={{ flexShrink: 0 }} />
                      <span style={{ fontSize: '13.5px' }}>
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
          <div style={{ paddingTop: '12px', marginTop: '12px', borderTop: '1px solid var(--border-subtle)' }}>
            <button
              onClick={() => {
                onClose();
                onOpenInvite();
              }}
              className="btn btn-secondary"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                padding: '10px 12px',
                fontSize: '12.5px',
                fontWeight: 600,
                borderRadius: '8px',
                color: 'var(--accent)',
                border: '1px solid var(--border-subtle)'
              }}
            >
              <Share2 size={16} />
              <span>Invite & Share App</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
