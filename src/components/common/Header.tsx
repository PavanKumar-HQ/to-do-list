import React, { useState, useEffect } from 'react';
import {
  Search,
  Mic,
  WifiOff,
  Settings,
  Sun,
  Moon,
  Menu,
  Plus,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import { db } from '../../db/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { triggerHaptic } from '../../utils/haptics';
import { getScreenMeta } from '../../config/navigation';

interface HeaderProps {
  currentScreen: string;
  onOpenSearch: () => void;
  onOpenQuickAdd?: () => void;
  onOpenVoice: () => void;
  onOpenSettings: () => void;
  onOpenMenu?: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export function getScreenTitle(currentScreen: string): string {
  return getScreenMeta(currentScreen).title;
}

export const Header: React.FC<HeaderProps> = ({
  currentScreen,
  onOpenSearch,
  onOpenQuickAdd,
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

  const isBackupStale = React.useMemo(() => {
    if (!settings) return false;
    if ((settings.changesSinceBackup || 0) >= 15) return true;
    if (!settings.lastBackupDate) return (settings.changesSinceBackup || 0) > 0;
    const lastDate = new Date(settings.lastBackupDate);
    const daysSince = (Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24);
    return daysSince >= (settings.backupReminderDays || 3);
  }, [settings]);

  const meta = getScreenMeta(currentScreen);

  return (
    <header
      className="app-header"
      style={{
        height: 'calc(var(--header-height) + env(safe-area-inset-top, 0px))',
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-subtle)',
        position: 'sticky',
        top: 0,
        zIndex: 500,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 14px',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'max(14px, env(safe-area-inset-left, 14px))',
        paddingRight: 'max(14px, env(safe-area-inset-right, 14px))',
        userSelect: 'none',
        WebkitTapHighlightColor: 'transparent'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
        {onOpenMenu && (
          <button
            onClick={() => {
              triggerHaptic('light');
              onOpenMenu();
            }}
            className="btn-ghost mobile-menu-btn"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-primary)',
              padding: 0,
              flexShrink: 0
            }}
            aria-label="Open navigation menu"
            title="Menu"
          >
            <Menu size={20} />
          </button>
        )}

        <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: '5px', minWidth: 0, fontSize: '13px' }}>
          <span className="desktop-only-label" style={{ color: 'var(--text-muted)', fontWeight: 500, whiteSpace: 'nowrap' }}>
            {meta.group}
          </span>
          <ChevronRight className="desktop-only-label" size={13} color="var(--text-tertiary)" style={{ flexShrink: 0 }} />
          <span
            style={{
              color: 'var(--text-primary)',
              fontWeight: 650,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              letterSpacing: '-0.01em'
            }}
          >
            {meta.title}
          </span>
        </nav>

        {!isOnline && (
          <span className="badge badge-warning" title="Working offline" style={{ fontSize: '11px', padding: '2px 7px', flexShrink: 0 }}>
            <WifiOff size={11} />
            Offline
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
        {isBackupStale && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onOpenSettings();
            }}
            title="Backup recommended"
            aria-label="Backup recommended"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 8px',
              borderRadius: '9999px',
              fontSize: '11.5px',
              fontWeight: 600,
              background: 'var(--warning-light)',
              color: 'var(--warning)',
              border: '1px solid var(--warning-border)',
              cursor: 'pointer'
            }}
          >
            <ShieldAlert size={13} />
            <span className="desktop-only-label">Backup due</span>
          </button>
        )}

        {onOpenQuickAdd && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onOpenQuickAdd();
            }}
            className="btn-ghost mobile-only-action"
            style={{ width: '38px', height: '38px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}
            aria-label="Quick capture"
            title="Quick Capture"
          >
            <Plus size={19} />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onOpenVoice();
          }}
          className="btn-ghost"
          style={{ width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          aria-label="Record voice note"
          title="Voice Memo"
        >
          <Mic size={16} />
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onOpenSearch();
          }}
          className="btn-ghost mobile-only-action"
          style={{ width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          aria-label="Command palette"
          title="Search & Commands (⌘K)"
        >
          <Search size={16} />
        </button>

        {onToggleTheme && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onToggleTheme();
            }}
            className="btn-ghost"
            style={{ width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onOpenSettings();
          }}
          className="btn-ghost"
          style={{ width: '36px', height: '36px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          aria-label="Settings"
          title="Settings"
        >
          <Settings size={16} />
        </button>
      </div>
    </header>
  );
};
