import React, { useState, useEffect } from 'react';
import { Search, Mic, WifiOff, ShieldAlert, Settings, Sun, Moon, Menu } from 'lucide-react';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { triggerHaptic } from '../../utils/haptics';

interface HeaderProps {
  currentScreen: string;
  onOpenSearch: () => void;
  onOpenVoice: () => void;
  onOpenSettings: () => void;
  onOpenMenu?: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export function getScreenTitle(currentScreen: string): string {
  switch (currentScreen) {
    case 'home': return 'Today';
    case 'tasks': return 'Tasks';
    case 'projects': return 'Projects';
    case 'inbox': return 'Universal Inbox';
    case 'loops': return 'Follow-ups & Loops';
    case 'reviews': return 'Reviews & Analytics';
    case 'reminders': return 'Reminders';
    case 'memory': return 'Memory Vault';
    case 'graph': return 'Knowledge Graph';
    case 'assistant': return 'Local Recall & AI';
    case 'notes': return 'Notes & Ideas';
    case 'money': return 'Money & Warranties';
    case 'calendar': return 'Calendar';
    case 'journal': return 'Daily Journal';
    case 'people': return 'People';
    case 'family': return 'Family Care';
    case 'documents': return 'Documents Archive';
    case 'lists': return 'Lists & Checklists';
    case 'goals': return 'Habits & Goals';
    case 'habits': return 'Habit Tracker';
    case 'daily': return 'Daily Planner';
    case 'study': return 'Study Planner';
    case 'vault': return 'Vault';
    case 'settings': return 'Settings';
    case 'trash': return 'Trash';
    default: return 'Cadence';
  }
}

export const Header: React.FC<HeaderProps> = ({
  currentScreen,
  onOpenSearch,
  onOpenVoice,
  onOpenSettings,
  onOpenMenu,
  theme = 'light',
  onToggleTheme
}) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const settings = useLiveQuery(() => db.settings.get('current_settings'));

  // Calculate if backup is stale
  const isBackupStale = React.useMemo(() => {
    if (!settings) return false;
    if ((settings.changesSinceBackup || 0) >= 15) return true;
    if (!settings.lastBackupDate) return (settings.changesSinceBackup || 0) > 0;
    const lastDate = new Date(settings.lastBackupDate);
    const daysSince = (Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
    return daysSince >= (settings.backupReminderDays || 3);
  }, [settings]);

  const titleText = getScreenTitle(currentScreen);

  return (
    <header
      className="app-header"
      style={{
        height: 'calc(var(--header-height) + env(safe-area-inset-top, 0px))',
        background: '#1C1B2D',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        color: '#F3F2EE',
        position: 'sticky',
        top: 0,
        zIndex: 500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 20px',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'max(16px, env(safe-area-inset-left, 16px))',
        paddingRight: 'max(16px, env(safe-area-inset-right, 16px))',
        userSelect: 'none',
        WebkitTapHighlightColor: 'transparent'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: 0 }}>
        {onOpenMenu && (
          <button
            onClick={() => {
              triggerHaptic('light');
              onOpenMenu();
            }}
            className="btn-ghost mobile-menu-btn"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#F3F2EE',
              padding: 0
            }}
            aria-label="Open navigation menu"
            title="Menu"
          >
            <Menu size={20} />
          </button>
        )}
        {titleText && currentScreen !== 'home' ? (
          <h1 style={{ fontSize: '16px', fontWeight: 600, color: '#FFFFFF', letterSpacing: '-0.02em', margin: 0 }}>
            {titleText}
          </h1>
        ) : null}

        {currentScreen === 'home' && (
          <>
            <h1 className="mobile-only-title" style={{ fontSize: '16px', fontWeight: 600, color: '#FFFFFF', letterSpacing: '-0.02em', margin: 0 }}>
              {titleText}
            </h1>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenSearch();
              }}
              className="desktop-search-pill"
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: '#B6B4C6',
                maxWidth: '420px',
                width: '100%'
              }}
              aria-label="Search anything"
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Search size={14} color="#9D9BB2" />
                <span>Search anything...</span>
              </span>
              <kbd
                style={{
                  fontSize: '10.5px',
                  fontFamily: 'inherit',
                  fontWeight: 600,
                  padding: '2px 6px',
                  borderRadius: '6px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#D5D4E2'
                }}
              >
                ⌘K
              </kbd>
            </button>
          </>
        )}

        {!isOnline && (
          <span
            className="badge badge-warning"
            title="Application is working fully offline. All data is saved safely in IndexedDB."
            style={{ fontSize: '11px', padding: '2px 6px' }}
          >
            <WifiOff size={12} />
            Offline
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        {onToggleTheme && (
          <button
            onClick={() => {
              triggerHaptic('light');
              onToggleTheme();
            }}
            className="btn-ghost"
            style={{ width: '34px', height: '34px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D5D4E2' }}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title="Toggle Theme"
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        )}

        <button
          onClick={() => {
            triggerHaptic('light');
            onOpenVoice();
          }}
          className="btn-ghost"
          style={{ width: '34px', height: '34px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D5D4E2' }}
          aria-label="Record voice note"
          title="Voice Memo"
        >
          <Mic size={17} />
        </button>

        <button
          onClick={() => {
            triggerHaptic('light');
            onOpenSearch();
          }}
          className="btn-ghost mobile-menu-btn"
          style={{ width: '34px', height: '34px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D5D4E2' }}
          aria-label="Global search"
          title="Search"
        >
          <Search size={17} />
        </button>

        <button
          onClick={() => {
            triggerHaptic('light');
            onOpenSettings();
          }}
          className="btn-ghost"
          style={{ width: '34px', height: '34px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D5D4E2' }}
          aria-label="Settings"
          title="Settings"
        >
          <Settings size={17} />
        </button>
      </div>
    </header>
  );
};
