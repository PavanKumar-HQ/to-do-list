import React from 'react';
import {
  Home,
  Inbox,
  CheckSquare,
  Calendar,
  FileText,
  Wallet,
  BookOpen,
  ListTodo,
  Target,
  Settings,
  Trash2,
  Plus,
  Heart,
  FolderLock,
  FolderSearch,
  Bell,
  Share2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  FolderKanban,
  Brain,
  Network,
  ClipboardCheck,
  Sparkles
} from 'lucide-react';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { CadenceLogo } from './CadenceLogo';

interface DesktopSidebarProps {
  currentScreen: string;
  onSelectScreen: (screen: string) => void;
  onOpenQuickAdd: () => void;
  onOpenSearch?: () => void;
  onOpenInvite?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  badge?: number;
}

const SCREEN_LABELS: Record<string, string> = {
  home: 'Home',
  inbox: 'Universal Inbox',
  tasks: 'Tasks',
  projects: 'Projects',
  calendar: 'Calendar',
  reminders: 'Reminders',
  goals: 'Goals & Habits',
  memory: 'Memory Vault',
  graph: 'Knowledge Graph',
  assistant: 'Local Recall & AI',
  notes: 'Notes & Ideas',
  journal: 'Daily Journal',
  vault: 'Vault',
  loops: 'Open Loops',
  reviews: 'Reviews',
  family: 'Family Care',
  money: 'Money & Warranties',
  documents: 'Documents',
  lists: 'Lists',
  trash: 'Trash',
  settings: 'Settings'
};

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  currentScreen,
  onSelectScreen,
  onOpenQuickAdd,
  onOpenSearch,
  onOpenInvite
}) => {
  const pendingInboxCount = useLiveQuery(async () => {
    return db.inbox.filter((i) => !i.deletedAt && !i.isProcessed).count();
  }, []) || 0;

  const pendingTasksCount = useLiveQuery(async () => {
    return db.tasks
      .filter((t) => !t.deletedAt && t.status !== 'completed' && t.status !== 'archived')
      .count();
  }, []) || 0;

  const settings = useLiveQuery(async () => {
    return db.settings.get('current_settings');
  }, []);

  const isCollapsed = Boolean(settings?.sidebarCollapsed);
  const recentScreens = (settings?.recentScreens || []).filter((s) => s !== currentScreen && SCREEN_LABELS[s]).slice(0, 3);

  const handleToggleCollapse = async () => {
    await db.settings.update('current_settings', {
      sidebarCollapsed: !isCollapsed
    });
  };

  const commandNav: NavItem[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'inbox', label: 'Universal Inbox', icon: Inbox, badge: pendingInboxCount }
  ];

  const executionNav: NavItem[] = [
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, badge: pendingTasksCount },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'reminders', label: 'Reminders', icon: Bell },
    { id: 'goals', label: 'Goals & Habits', icon: Target },
    { id: 'lists', label: 'Lists & Checklists', icon: ListTodo }
  ];

  const memoryNav: NavItem[] = [
    { id: 'memory', label: 'Memory Vault', icon: Brain },
    { id: 'graph', label: 'Knowledge Graph', icon: Network },
    { id: 'assistant', label: 'Local Recall & AI', icon: Sparkles },
    { id: 'notes', label: 'Notes & Ideas', icon: FileText },
    { id: 'journal', label: 'Daily Journal', icon: BookOpen },
    { id: 'vault', label: 'Vault', icon: FolderSearch }
  ];

  const pulseNav: NavItem[] = [
    { id: 'reviews', label: 'Reviews & Analytics', icon: ClipboardCheck },
    { id: 'loops', label: 'Open Loops', icon: ListTodo },
    { id: 'family', label: 'Family Care', icon: Heart },
    { id: 'money', label: 'Money & Warranties', icon: Wallet },
    { id: 'documents', label: 'Documents Archive', icon: FolderLock }
  ];

  const systemNav: NavItem[] = [
    { id: 'trash', label: 'Trash', icon: Trash2 },
    { id: 'settings', label: 'Settings & Backups', icon: Settings }
  ];

  const renderNavGroup = (title: string, items: NavItem[]) => (
    <div style={{ marginBottom: isCollapsed ? '8px' : '12px' }}>
      {!isCollapsed && (
        <div
          style={{
            padding: '4px 10px',
            fontSize: '10.5px',
            fontWeight: 700,
            color: 'var(--text-tertiary)',
            letterSpacing: '0.06em',
            textTransform: 'uppercase'
          }}
        >
          {title}
        </div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = currentScreen === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onSelectScreen(item.id)}
            title={item.label}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              padding: isCollapsed ? '9px' : '7px 10px',
              borderRadius: '9px',
              color: isActive ? '#FFFFFF' : '#B6B4C6',
              background: isActive
                ? 'linear-gradient(90deg, rgba(120, 101, 215, 0.42), rgba(120, 101, 215, 0.16))'
                : 'transparent',
              border: isActive
                ? '1px solid rgba(155, 138, 251, 0.38)'
                : '1px solid transparent',
              fontWeight: isActive ? 600 : 500,
              fontSize: '13.5px',
              textAlign: 'left',
              width: '100%',
              cursor: 'pointer',
              position: 'relative',
              transition: 'background 0.14s ease, color 0.14s ease, border-color 0.14s ease'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <Icon size={16} />
              {!isCollapsed && (
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {item.label}
                </span>
              )}
            </div>
            {!isCollapsed && item.badge !== undefined && item.badge > 0 && (
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  background: 'rgba(255, 255, 255, 0.12)',
                  color: '#E5E4F0',
                  padding: '1px 7px',
                  borderRadius: '10px'
                }}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <aside
      style={{
        width: isCollapsed ? '72px' : '244px',
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: 0,
        background: 'linear-gradient(180deg, #161524 0%, #1C1A2D 60%, #181626 100%)',
        borderRight: '1px solid rgba(255, 255, 255, 0.08)',
        color: '#F3F2EE',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 600,
        padding: isCollapsed ? '14px 10px' : '14px 12px',
        transition: 'width 0.18s ease, padding 0.18s ease'
      }}
      className="desktop-only-sidebar"
    >
      <div style={{ padding: isCollapsed ? '4px 0 12px' : '4px 6px 14px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <CadenceLogo size={32} />
            {!isCollapsed && (
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '15.5px', color: '#FFFFFF', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                  Cadence
                </div>
                <div style={{ fontSize: '11px', color: '#9D9BB2' }}>
                  Personal OS
                </div>
              </div>
            )}
          </div>
          {!isCollapsed && (
            <button
              type="button"
              onClick={handleToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              style={{
                background: 'transparent',
                border: 'none',
                color: '#9D9BB2',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <PanelLeftClose size={16} />
            </button>
          )}
        </div>

        {isCollapsed && (
          <button
            type="button"
            onClick={handleToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            style={{
              width: '100%',
              marginTop: '10px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              padding: '7px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <PanelLeftOpen size={16} />
          </button>
        )}

        <button
          onClick={onOpenQuickAdd}
          className="btn btn-primary"
          title="Quick Capture (C)"
          aria-label="Quick Capture"
          style={{
            width: '100%',
            marginTop: '12px',
            borderRadius: '9999px',
            gap: '8px',
            minHeight: '38px',
            padding: isCollapsed ? '0' : '0 14px',
            justifyContent: 'center'
          }}
        >
          <Plus size={17} />
          {!isCollapsed && <span>Quick Capture</span>}
        </button>

        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            title="Command Palette (Cmd/Ctrl + K)"
            aria-label="Open Command Palette"
            style={{
              width: '100%',
              marginTop: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              padding: isCollapsed ? '8px' : '7px 10px',
              borderRadius: '9px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-muted)',
              fontSize: '12.5px',
              cursor: 'pointer'
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Search size={14} />
              {!isCollapsed && <span>Command...</span>}
            </span>
            {!isCollapsed && (
              <kbd style={{ fontSize: '10.5px', padding: '1px 5px', borderRadius: '5px', background: 'var(--bg-surface)', border: '1px solid var(--border-light)' }}>
                ⌘K
              </kbd>
            )}
          </button>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 0', display: 'flex', flexDirection: 'column' }}>
        {renderNavGroup('Command', commandNav)}
        {renderNavGroup('Execution', executionNav)}
        {renderNavGroup('Memory', memoryNav)}
        {renderNavGroup('Pulse', pulseNav)}
        {renderNavGroup('System', systemNav)}

        {!isCollapsed && recentScreens.length > 0 && (
          <div style={{ marginTop: '6px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
            <div
              style={{
                padding: '4px 10px',
                fontSize: '10.5px',
                fontWeight: 700,
                color: 'var(--text-tertiary)',
                letterSpacing: '0.06em',
                textTransform: 'uppercase'
              }}
            >
              Recent
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', padding: '4px 8px' }}>
              {recentScreens.map((screenId) => (
                <button
                  key={screenId}
                  type="button"
                  onClick={() => onSelectScreen(screenId)}
                  style={{
                    fontSize: '11.5px',
                    padding: '3px 8px',
                    borderRadius: '9999px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                >
                  {SCREEN_LABELS[screenId]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ paddingTop: '10px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {!isCollapsed && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: '10px',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.22)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: '#6EE7B7' }}>
              <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#34D399' }} />
              <span>Offline Ready</span>
            </div>
            <div style={{ fontSize: '11px', color: '#9D9BB2', marginTop: '2px' }}>
              All data saved locally
            </div>
          </div>
        )}

        {onOpenInvite && (
          <button
            onClick={onOpenInvite}
            title="Invite & Share App"
            aria-label="Invite & Share App"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: '10px',
              padding: isCollapsed ? '9px' : '8px 10px',
              borderRadius: '8px',
              color: '#D5D4E2',
              background: 'rgba(255, 255, 255, 0.06)',
              fontWeight: 500,
              fontSize: '12.5px',
              textAlign: 'left',
              width: '100%',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <Share2 size={15} />
            {!isCollapsed && <span>Invite &amp; Share App</span>}
          </button>
        )}
      </div>
    </aside>
  );
};
