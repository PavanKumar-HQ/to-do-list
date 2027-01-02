import React from 'react';
import {
  Plus,
  Share2,
  PanelLeftClose,
  PanelLeftOpen,
  Search
} from 'lucide-react';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { CadenceLogo } from './CadenceLogo';
import { NAV_GROUPS, NAV_ITEMS_BY_ID } from '../../config/navigation';

interface DesktopSidebarProps {
  currentScreen: string;
  onSelectScreen: (screen: string) => void;
  onOpenQuickAdd: () => void;
  onOpenSearch?: () => void;
  onOpenInvite?: () => void;
}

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
      .filter((t) => !t.deletedAt && t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived')
      .count();
  }, []) || 0;

  const settings = useLiveQuery(async () => {
    return db.settings.get('current_settings');
  }, []);

  const isCollapsed = Boolean(settings?.sidebarCollapsed);
  const recentScreens = (settings?.recentScreens || [])
    .filter((s) => s !== currentScreen && NAV_ITEMS_BY_ID[s])
    .slice(0, 3);

  const handleToggleCollapse = async () => {
    await db.settings.update('current_settings', {
      sidebarCollapsed: !isCollapsed
    });
  };

  const getBadge = (badgeKey?: 'inbox' | 'tasks') => {
    if (badgeKey === 'inbox') return pendingInboxCount;
    if (badgeKey === 'tasks') return pendingTasksCount;
    return 0;
  };

  return (
    <aside
      style={{
        width: isCollapsed ? '68px' : '244px',
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: 0,
        background: 'var(--bg-surface)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 600,
        padding: isCollapsed ? '12px 8px' : '12px 12px',
        transition: 'width 0.18s ease, padding 0.18s ease'
      }}
      className="desktop-only-sidebar"
    >
      {/* Top Brand + Collapse + Quick Actions */}
      <div style={{ padding: isCollapsed ? '2px 0 10px' : '2px 4px 12px', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: isCollapsed ? 'center' : 'space-between', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
            <CadenceLogo size={28} />
            {!isCollapsed && (
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--text-primary)', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                  Cadence
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Personal OS · Local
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
              className="btn-ghost"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '7px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-muted)'
              }}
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
            style={{
              width: '100%',
              marginTop: '8px',
              padding: '6px',
              borderRadius: '7px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)'
            }}
          >
            <PanelLeftOpen size={15} />
          </button>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '10px' }}>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="btn btn-primary"
            title="Quick Capture (C)"
            aria-label="Quick Capture"
            style={{
              width: '100%',
              borderRadius: '9px',
              gap: '7px',
              minHeight: '34px',
              fontSize: '13px',
              padding: isCollapsed ? '0' : '0 12px',
              justifyContent: 'center'
            }}
          >
            <Plus size={15} />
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
                display: 'flex',
                alignItems: 'center',
                justifyContent: isCollapsed ? 'center' : 'space-between',
                padding: isCollapsed ? '7px' : '6px 10px',
                borderRadius: '8px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-muted)',
                fontSize: '12.5px',
                cursor: 'pointer'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Search size={13} />
                {!isCollapsed && <span>Command...</span>}
              </span>
              {!isCollapsed && (
                <kbd style={{ fontSize: '10px', padding: '1px 5px', borderRadius: '4px', background: 'var(--bg-surface)', border: '1px solid var(--border-light)', color: 'var(--text-tertiary)' }}>
                  ⌘K
                </kbd>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Workspace navigation" className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: isCollapsed ? '6px' : '12px' }}>
        {NAV_GROUPS.map((group) => (
          <div key={group.title}>
            {!isCollapsed && (
              <div
                style={{
                  padding: '2px 9px 4px',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: 'var(--text-tertiary)',
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase'
                }}
              >
                {group.title}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = currentScreen === item.id;
                const badge = getBadge(item.badgeKey);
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
                      padding: isCollapsed ? '8px' : '6px 9px',
                      borderRadius: '8px',
                      color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                      background: isActive ? 'var(--accent-light)' : 'transparent',
                      border: isActive
                        ? '1px solid color-mix(in srgb, var(--accent) 24%, transparent)'
                        : '1px solid transparent',
                      fontWeight: isActive ? 600 : 500,
                      fontSize: '13px',
                      textAlign: 'left',
                      width: '100%',
                      cursor: 'pointer',
                      transition: 'background 0.14s ease, color 0.14s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                      <Icon size={16} />
                      {!isCollapsed && (
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.label}
                        </span>
                      )}
                    </div>
                    {!isCollapsed && badge > 0 && (
                      <span
                        style={{
                          fontSize: '10.5px',
                          fontWeight: 600,
                          background: item.id === 'inbox' ? 'var(--warning-light)' : 'var(--bg-subtle)',
                          color: item.id === 'inbox' ? 'var(--warning)' : 'var(--text-secondary)',
                          padding: '1px 6px',
                          borderRadius: '9999px'
                        }}
                      >
                        {badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {!isCollapsed && recentScreens.length > 0 && (
          <div style={{ paddingTop: '8px', borderTop: '1px solid var(--border-subtle)' }}>
            <div
              style={{
                padding: '2px 9px 6px',
                fontSize: '10.5px',
                fontWeight: 700,
                color: 'var(--text-tertiary)',
                letterSpacing: '0.06em',
                textTransform: 'uppercase'
              }}
            >
              Recent
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', padding: '0 8px' }}>
              {recentScreens.map((screenId) => {
                const meta = NAV_ITEMS_BY_ID[screenId];
                if (!meta) return null;
                return (
                  <button
                    key={screenId}
                    type="button"
                    onClick={() => onSelectScreen(screenId)}
                    style={{
                      fontSize: '11px',
                      padding: '3px 8px',
                      borderRadius: '9999px',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer'
                    }}
                  >
                    {meta.shortLabel || meta.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom Profile / Invite */}
      <div style={{ paddingTop: '10px', borderTop: '1px solid var(--border-subtle)', marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {!isCollapsed && settings?.displayName && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <div
                style={{
                  width: '24px',
                  height: '24px',
                  borderRadius: '7px',
                  background: 'var(--accent-light)',
                  color: 'var(--accent)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  flexShrink: 0
                }}
              >
                {settings.displayName.charAt(0).toUpperCase()}
              </div>
              <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {settings.displayName}
              </span>
            </div>
            <span style={{ fontSize: '10.5px', color: 'var(--success)', fontWeight: 600 }}>Local</span>
          </div>
        )}

        {onOpenInvite && (
          <button
            type="button"
            onClick={onOpenInvite}
            title="Invite & Share App"
            aria-label="Invite & Share App"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCollapsed ? 'center' : 'flex-start',
              gap: '8px',
              padding: isCollapsed ? '8px' : '7px 10px',
              borderRadius: '8px',
              color: 'var(--text-secondary)',
              background: 'var(--bg-subtle)',
              fontWeight: 500,
              fontSize: '12.5px',
              textAlign: 'left',
              width: '100%',
              border: '1px solid var(--border-subtle)',
              cursor: 'pointer'
            }}
          >
            <Share2 size={14} />
            {!isCollapsed && <span>Share App</span>}
          </button>
        )}
      </div>
    </aside>
  );
};
