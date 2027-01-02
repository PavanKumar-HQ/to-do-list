import React from 'react';
import { Home, CheckSquare, Inbox, Brain, MoreHorizontal } from 'lucide-react';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { triggerHaptic } from '../../utils/haptics';

interface BottomNavProps {
  currentScreen: string;
  onSelectScreen: (screen: string) => void;
  onOpenMoreSheet?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentScreen,
  onSelectScreen,
  onOpenMoreSheet
}) => {
  const pendingTasksCount = useLiveQuery(async () => {
    return db.tasks.filter((t) => !t.deletedAt && t.status !== 'completed' && t.status !== 'cancelled' && t.status !== 'archived').count();
  }, []) || 0;

  const pendingInboxCount = useLiveQuery(async () => {
    return db.inbox.filter((i) => !i.deletedAt && !i.isProcessed).count();
  }, []) || 0;

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare, badge: pendingTasksCount > 0 ? pendingTasksCount : undefined },
    { id: 'inbox', label: 'Inbox', icon: Inbox, badge: pendingInboxCount > 0 ? pendingInboxCount : undefined },
    { id: 'memory', label: 'Memory', icon: Brain },
    { id: 'more', label: 'More', icon: MoreHorizontal, isMore: true }
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: 'calc(var(--bottom-bar-height) + env(safe-area-inset-bottom, 0px))',
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        zIndex: 800,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        boxShadow: '0 -2px 12px rgba(0, 0, 0, 0.04)'
      }}
      className="mobile-only-nav"
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = currentScreen === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              if (item.isMore && onOpenMoreSheet) {
                onOpenMoreSheet();
              } else {
                onSelectScreen(item.id);
              }
            }}
            className="mobile-nav-item"
            style={{
              flex: 1,
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2px',
              color: isActive ? 'var(--accent)' : 'var(--text-muted)',
              background: 'none',
              border: 'none',
              padding: '4px 0',
              cursor: 'pointer',
              userSelect: 'none',
              WebkitTapHighlightColor: 'transparent',
              touchAction: 'manipulation'
            }}
            aria-label={item.label}
            aria-current={isActive ? 'page' : undefined}
          >
            <div
              style={{
                position: 'relative',
                width: '44px',
                height: '26px',
                borderRadius: '13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: isActive ? 'var(--accent-light)' : 'transparent'
              }}
            >
              <Icon size={19} strokeWidth={isActive ? 2.2 : 1.75} />
              {item.badge !== undefined && !item.isMore && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '0px',
                    background: 'var(--accent)',
                    color: '#ffffff',
                    fontSize: '9.5px',
                    fontWeight: 700,
                    borderRadius: '9999px',
                    padding: '1px 5px',
                    lineHeight: '11px'
                  }}
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </div>
            <span style={{ fontSize: '10.5px', fontWeight: isActive ? 600 : 500, color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
