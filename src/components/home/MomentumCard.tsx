import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Flame, Frown, Laugh, Meh, Pause, Play, RotateCcw, Smile, Timer, ZapOff } from 'lucide-react';
import { db } from '../../db/db';
import { calculateDailyMomentum, saveTodayMood, toggleHabitForDate } from '../../services/momentumService';
import { playGentleChime } from '../../services/notificationService';
import { triggerHaptic } from '../../utils/haptics';
import { useToast } from '../common/ToastContext';
import type { JournalEntry } from '../../types';

interface MomentumCardProps {
  todayStr: string;
  onNavigateTo: (screen: string) => void;
}

const FOCUS_SECONDS = 25 * 60;

const MOOD_OPTIONS: Array<{ id: NonNullable<JournalEntry['mood']>; label: string; icon: React.FC<{ size?: number; color?: string }> }> = [
  { id: 'great', label: 'Great', icon: Laugh },
  { id: 'good', label: 'Good', icon: Smile },
  { id: 'neutral', label: 'Okay', icon: Meh },
  { id: 'tough', label: 'Tough', icon: Frown },
  { id: 'exhausted', label: 'Low', icon: ZapOff }
];

export const MomentumCard: React.FC<MomentumCardProps> = ({ todayStr, onNavigateTo }) => {
  const { showToast } = useToast();

  // Focus Sprint Timer state (25 min default)
  const [secondsLeft, setSecondsLeft] = useState(FOCUS_SECONDS);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          playGentleChime();
          triggerHaptic('success');
          showToast('25m Focus Sprint complete! Take a short break.', { type: 'success' });
          return FOCUS_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning, showToast]);

  const tasksToday = useLiveQuery(
    () => db.tasks.filter((t) => !t.deletedAt && t.status !== 'archived' && t.dueDate === todayStr).toArray(),
    [todayStr]
  ) || [];

  const habits = useLiveQuery(
    () => db.habits.filter((h) => !h.deletedAt && !h.isArchived).toArray(),
    []
  ) || [];

  const todayJournal = useLiveQuery(
    () => db.journalEntries.filter((j) => !j.deletedAt && j.date === todayStr).first(),
    [todayStr]
  );

  const momentum = useMemo(() => {
    const tasksCompletedToday = tasksToday.filter((t) => t.status === 'completed').length;
    const habitsCompletedToday = habits.filter((h) => (h.completedDates || []).includes(todayStr)).length;
    return calculateDailyMomentum({
      tasksCompletedToday,
      tasksTotalToday: tasksToday.length,
      habitsCompletedToday,
      habitsTotal: habits.length,
      hasJournalToday: Boolean(todayJournal?.mood || todayJournal?.content?.trim())
    });
  }, [tasksToday, habits, todayJournal, todayStr]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  // SVG Ring geometry
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (momentum.percent / 100) * circumference;

  const handleToggleHabit = async (habitId: string, name: string) => {
    triggerHaptic('light');
    const res = await toggleHabitForDate(habitId, todayStr);
    showToast(
      res.completedToday ? `${name} checked · ${res.streak}d streak` : `${name} unchecked`,
      { type: res.completedToday ? 'success' : 'info' }
    );
  };

  const handleMoodPick = async (mood: NonNullable<JournalEntry['mood']>) => {
    triggerHaptic('selection');
    await saveTodayMood(mood, todayStr);
    showToast('Today mood saved', { type: 'success' });
  };

  return (
    <section
      className="card"
      style={{
        background: 'linear-gradient(135deg, var(--accent-light) 0%, var(--bg-surface-elevated) 75%)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '20px',
        padding: '16px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      {/* Top Row: Momentum Ring + Focus Sprint Timer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ position: 'relative', width: '64px', height: '64px', flexShrink: 0 }}>
            <svg width="64" height="64" viewBox="0 0 64 64" style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="var(--bg-muted)"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 0.35s ease' }}
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '13px',
                fontWeight: 700,
                color: 'var(--text-primary)'
              }}
            >
              {momentum.percent}%
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {momentum.label}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {momentum.completedPoints} of {momentum.totalPoints} daily check-ins done
            </div>
          </div>
        </div>

        {/* 25-Min Focus Sprint */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 10px',
            borderRadius: '9999px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)'
          }}
        >
          <Timer size={15} color="var(--accent)" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', minWidth: '44px' }}>
            {mins}:{secs}
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setIsRunning((r) => !r);
            }}
            className="btn btn-primary btn-sm"
            style={{ borderRadius: '9999px', padding: '4px 10px', minHeight: '30px', fontSize: '12px', gap: '4px' }}
            aria-label={isRunning ? 'Pause focus sprint' : 'Start focus sprint'}
          >
            {isRunning ? <Pause size={12} /> : <Play size={12} />}
            <span>{isRunning ? 'Pause' : 'Focus'}</span>
          </button>
          {secondsLeft !== FOCUS_SECONDS && (
            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                setSecondsLeft(FOCUS_SECONDS);
              }}
              className="btn-ghost"
              style={{ padding: '4px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              aria-label="Reset focus sprint"
              title="Reset timer"
            >
              <RotateCcw size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 1-Tap Habit Check-ins */}
      {habits.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Today&apos;s Habits
            </span>
            <button
              type="button"
              onClick={() => onNavigateTo('goals')}
              className="btn-ghost"
              style={{ fontSize: '11.5px', color: 'var(--accent)', fontWeight: 600, padding: '2px 6px' }}
            >
              All Habits
            </button>
          </div>
          <div className="no-scrollbar" style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
            {habits.slice(0, 3).map((habit) => {
              const done = (habit.completedDates || []).includes(todayStr);
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => handleToggleHabit(habit.id, habit.name)}
                  className={`btn btn-pill ${done ? 'btn-pill-primary' : ''}`}
                  style={{ fontSize: '12.5px', gap: '6px', flexShrink: 0 }}
                >
                  {done ? <Check size={13} /> : <Flame size={13} color="var(--warning)" />}
                  <span>{habit.name}</span>
                  {habit.streak > 0 && (
                    <span style={{ opacity: 0.85, fontSize: '11px' }}>{habit.streak}d</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 1-Tap Mood Check-in */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px', borderTop: '1px solid var(--border-subtle)' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
          How&apos;s your energy?
        </span>
        <div className="no-scrollbar" style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
          {MOOD_OPTIONS.map((m) => {
            const Icon = m.icon;
            const active = todayJournal?.mood === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleMoodPick(m.id)}
                className={`btn btn-pill ${active ? 'btn-pill-primary' : ''}`}
                style={{ padding: '6px 12px', minHeight: '36px', fontSize: '12px', gap: '5px', flexShrink: 0 }}
                aria-label={`Mood ${m.label}`}
                title={m.label}
              >
                <Icon size={14} color={active ? '#ffffff' : 'var(--text-secondary)'} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
