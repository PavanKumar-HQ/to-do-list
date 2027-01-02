import type React from 'react';
import {
  Home,
  Inbox,
  CheckSquare,
  FolderKanban,
  Target,
  Calendar,
  Bell,
  ListTodo,
  Brain,
  Network,
  Sparkles,
  FileText,
  BookOpen,
  FolderSearch,
  ClipboardCheck,
  RefreshCw,
  Heart,
  Wallet,
  FolderLock,
  Trash2,
  Settings
} from 'lucide-react';

export interface NavItemConfig {
  id: string;
  label: string;
  shortLabel?: string;
  group: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; color?: string; style?: React.CSSProperties }>;
  badgeKey?: 'inbox' | 'tasks';
}

export interface NavGroupConfig {
  title: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    title: 'Workspace',
    items: [
      { id: 'home', label: 'Home', group: 'Workspace', icon: Home },
      { id: 'inbox', label: 'Inbox', group: 'Workspace', icon: Inbox, badgeKey: 'inbox' }
    ]
  },
  {
    title: 'Execution',
    items: [
      { id: 'tasks', label: 'Tasks', group: 'Execution', icon: CheckSquare, badgeKey: 'tasks' },
      { id: 'projects', label: 'Projects', group: 'Execution', icon: FolderKanban },
      { id: 'goals', label: 'Goals & Habits', shortLabel: 'Goals', group: 'Execution', icon: Target },
      { id: 'calendar', label: 'Calendar', group: 'Execution', icon: Calendar },
      { id: 'reminders', label: 'Reminders', group: 'Execution', icon: Bell },
      { id: 'lists', label: 'Lists', group: 'Execution', icon: ListTodo }
    ]
  },
  {
    title: 'Knowledge',
    items: [
      { id: 'memory', label: 'Memory Vault', shortLabel: 'Memory', group: 'Knowledge', icon: Brain },
      { id: 'graph', label: 'Knowledge Graph', shortLabel: 'Graph', group: 'Knowledge', icon: Network },
      { id: 'assistant', label: 'Recall & Assistant', shortLabel: 'Assistant', group: 'Knowledge', icon: Sparkles },
      { id: 'notes', label: 'Notes & Ideas', shortLabel: 'Notes', group: 'Knowledge', icon: FileText },
      { id: 'vault', label: 'Vault', group: 'Knowledge', icon: FolderSearch }
    ]
  },
  {
    title: 'Reflection',
    items: [
      { id: 'reviews', label: 'Reviews', group: 'Reflection', icon: ClipboardCheck },
      { id: 'journal', label: 'Journal', group: 'Reflection', icon: BookOpen },
      { id: 'loops', label: 'Open Loops', group: 'Reflection', icon: RefreshCw }
    ]
  },
  {
    title: 'Personal',
    items: [
      { id: 'family', label: 'Family Care', group: 'Personal', icon: Heart },
      { id: 'money', label: 'Money & Warranties', shortLabel: 'Money', group: 'Personal', icon: Wallet },
      { id: 'documents', label: 'Documents', group: 'Personal', icon: FolderLock }
    ]
  },
  {
    title: 'System',
    items: [
      { id: 'trash', label: 'Trash', group: 'System', icon: Trash2 },
      { id: 'settings', label: 'Settings', group: 'System', icon: Settings }
    ]
  }
];

export const NAV_ITEMS_BY_ID: Record<string, NavItemConfig> = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.id, item]))
);

export function getScreenMeta(screenId: string): { title: string; group: string } {
  const found = NAV_ITEMS_BY_ID[screenId];
  if (found) {
    return { title: found.label, group: found.group };
  }
  return { title: 'Cadence', group: 'Workspace' };
}
