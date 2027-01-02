import React, { useState, useEffect } from 'react';
import {
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  ChevronDown,
  ChevronRight,
  Settings,
  Trash2
} from 'lucide-react';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { CadenceLogo } from './CadenceLogo';
import { NAV_ITEMS_BY_ID } from '../../config/navigation';

interface DesktopSidebarProps {
  currentScreen: string;
  onSelectScreen: (screen: string) => void;
  onOpenQuickAdd: () => void;
  onOpenSearch?: () => void;
  onOpenInvite?: () => void;
}

const CORE_IDS = ['home', 'inbox', 'tasks', 'projects', 'calendar'];
const KNOWLEDGE_IDS = ['memory', 'graph', 'reviews', 'assistant'];
const MORE_IDS = ['goals', 'reminders', 'notes', 'lists', 'journal', 'loops', 'vault', 'family', 'money', 'documents'];

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  currentScreen,
  onSelectScreen,
  onOpenQuickAdd,
  onOpenSearch
}) => {
  const [showMoreTools, setShowMoreTools] = useState(() => MORE_IDS.includes(currentScreen));
  const [packs, setPacks] = useState<{ finances: boolean; familyDocs: boolean; personalVault: boolean }>(() => {
    const defaults = { finances: true, familyDocs: true, personalVault: true };
    try {
      const raw = localStorage.getItem('cadence_workspace_packs');
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  });

  useEffect(() => {
    const syncPacks = () => {
      try {
        const raw = localStorage.getItem('cadence_workspace_packs');
        if (raw) setPacks((prev) => ({ ...prev, ...JSON.parse(raw) }));
      } catch {}
    };
    window.addEventListener('cadence:packs-updated', syncPacks);
    return () => window.removeEventListener('cadence:packs-updated', syncPacks);
  }, []);

  const visibleMoreIds = MORE_IDS.filter((id) => {
    if (id === 'money' && !packs.finances) return false;
    if ((id === 'family' || id === 'documents') && !packs.familyDocs) return false;
    if (id === 'vault' && !packs.personalVault) return false;
    return true;
  });

  const pendingInboxCount = useLiveQuery(async () => {
    return db.inbox.filter((i) => !i.deletedAt && !i.isProcessed).count();
  }, []) || 0;

  const pendingTasksCount = useLiveQuery(async () => {
    return db.tasks
      .filter((t) => !t.deletedAt && t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived')
      .count();
  }, []) || 0;

  const settings = useLiveQuery(async () => {
    return db.settings.get('current_settings');
  }, []);

  const isCollapsed = Boolean(settings?.sidebarCollapsed);

  const handleToggleCollapse = async () => {
    await db.settings.update('current_settings', {
      sidebarCollapsed: !isCollapsed
    });
  };

  const getBadge = (id: string) => {
    if (id === 'inbox') return pendingInboxCount;
    if (id === 'tasks') return pendingTasksCount;
    return 0;
  };

  const renderNavRow = (id: string) => {
    const item = NAV_ITEMS_BY_ID[id];
    if (!item) return null;
    const Icon = item.icon;
    const isActive = currentScreen === item.id;
    const badge = getBadge(item.id);

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectScreen(item.id)}
        title={item.label}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsed ? 'center' : 'space-between',
          padding: isCollapsed ? '8px' : '7px 10px',
          borderRadius: '8px',
          color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
          background: isActive ? 'var(--accent-light)' : 'transparent',
          border: 'none',
          boxShadow: isActive && !isCollapsed ? 'inset 2.5px 0 0 var(--accent)' : 'none',
          fontWeight: isActive ? 600 : 500,
          fontSize: '13.5px',
          textAlign: 'left',
          width: '100%',
          cursor: 'pointer',
          transition: 'background 0.12s ease, color 0.12s ease'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <Icon size={16} color={isActive ? 'var(--accent)' : 'currentColor'} />
          {!isCollapsed && (
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.label}
            </span>
          )}
        </div>
        {!isCollapsed && badge > 0 && (
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: item.id === 'inbox' ? 'var(--warning)' : 'var(--text-muted)',
              padding: '0 4px'
            }}
          >
            {badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      style={{
        width: isCollapsed ? '64px' : '236px',
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: 0,
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 600,
        padding: isCollapsed ? '12px 8px' : '12px 10px',
        transition: 'width 0.18s ease, padding 0.18s ease'
      }}
      className="desktop-only-sidebar"
    >
      {/* Workspace Brand + Collapse */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'space-between', padding: '2px 4px 10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
          <CadenceLogo size={26} />
          {!isCollapsed && (
            <span style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Cadence
            </span>
          )}
        </div>
        {!isCollapsed && (
          <button
            type="button"
            onClick={handleToggleCollapse}
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
            className="btn-ghost"
            style={{ width: '28px', height: '28px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}
          >
            <PanelLeftClose size={15} />
          </button>
        )}
      </div>

      {isCollapsed && (
        <button
          type="button"
          onClick={handleToggleCollapse}
          title="Expand sidebar"
          aria-label="Expand sidebar"
          className="btn-ghost"
          style={{ width: '100%', marginBottom: '6px', padding: '6px', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}
        >
          <PanelLeftOpen size={15} />
        </button>
      )}

      {/* Search + Quick Capture Row */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '12px', flexDirection: isCollapsed ? 'column' : 'row' }}>
        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            title="Command Palette (⌘K)"
            aria-label="Open Command Palette"
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'space-between',
              padding: isCollapsed ? '7px' : '6px 9px',
              borderRadius: '8px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-muted)',
              fontSize: '12.5px',
              cursor: 'pointer'
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Search size={13} />
              {!isCollapsed && <span>Search</span>}
            </span>
            {!isCollapsed && (
              <kbd style={{ fontSize: '10px', color: 'var(--text-tertiary)' }}>⌘K</kbd>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onOpenQuickAdd}
          title="Quick Capture (C)"
          aria-label="Quick Capture"
          className="btn btn-primary btn-sm"
          style={{ padding: isCollapsed ? '7px' : '6px 10px', borderRadius: '8px', minHeight: '32px', flexShrink: 0 }}
        >
          <Plus size={15} />
        </button>
      </div>

      {/* Streamlined Navigation */}
      <nav aria-label="Workspace navigation" className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {CORE_IDS.map(renderNavRow)}
        </div>

        <div>
          {!isCollapsed && (
            <div style={{ padding: '0 10px 4px', fontSize: '10.5px', fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Thinking
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {KNOWLEDGE_IDS.map(renderNavRow)}
          </div>
        </div>

        <div>
          {!isCollapsed ? (
            <button
              type="button"
              onClick={() => setShowMoreTools((p) => !p)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                width: '100%',
                padding: '4px 10px',
                background: 'transparent',
                border: 'none',
                fontSize: '10.5px',
                fontWeight: 700,
                color: 'var(--text-tertiary)',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                cursor: 'pointer'
              }}
            >
              <span>More Tools</span>
              {showMoreTools ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
          ) : null}
          {(showMoreTools || isCollapsed) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px' }}>
              {visibleMoreIds.map(renderNavRow)}
            </div>
          )}
        </div>
      </nav>

      {/* Clean System Footer */}
      <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <button
          type="button"
          onClick={() => onSelectScreen('trash')}
          title="Trash"
          aria-label="Trash"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'flex-start',
            gap: '10px',
            padding: isCollapsed ? '8px' : '6px 10px',
            borderRadius: '8px',
            color: currentScreen === 'trash' ? 'var(--text-primary)' : 'var(--text-secondary)',
            background: currentScreen === 'trash' ? 'var(--accent-light)' : 'transparent',
            border: 'none',
            fontSize: '13px',
            fontWeight: currentScreen === 'trash' ? 600 : 500,
            cursor: 'pointer',
            width: '100%'
          }}
        >
          <Trash2 size={15} />
          {!isCollapsed && <span>Trash</span>}
        </button>

        <button
          type="button"
          onClick={() => onSelectScreen('settings')}
          title="Settings"
          aria-label="Settings"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCollapsed ? 'center' : 'space-between',
            padding: isCollapsed ? '8px' : '6px 10px',
            borderRadius: '8px',
            color: currentScreen === 'settings' ? 'var(--text-primary)' : 'var(--text-secondary)',
            background: currentScreen === 'settings' ? 'var(--accent-light)' : 'transparent',
            border: 'none',
            fontSize: '13px',
            fontWeight: currentScreen === 'settings' ? 600 : 500,
            cursor: 'pointer',
            width: '100%'
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Settings size={15} />
            {!isCollapsed && <span>Settings</span>}
          </span>
          {!isCollapsed && settings?.displayName && (
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              {settings.displayName}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
};
