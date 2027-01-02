import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  Inbox,
  Brain,
  FolderKanban,
  Clock,
  Save,
  ArrowRight
} from 'lucide-react';
import { db, generateId, logAudit } from '../../db/db';
import { getTodayDateString, formatDisplayDate } from '../../utils/dates';
import { useToast } from '../common/ToastContext';
import type { ReviewSessionItem } from '../../types';

interface ReviewsViewProps {
  onNavigateTo?: (screen: string) => void;
}

type ReviewCadence = 'daily' | 'weekly' | 'monthly' | 'quarterly';

export const ReviewsView: React.FC<ReviewsViewProps> = ({ onNavigateTo }) => {
  const { showToast } = useToast();
  const todayStr = getTodayDateString();
  const [cadence, setCadence] = useState<ReviewCadence>('daily');
  const [reflection, setReflection] = useState('');
  const [nextPriorities, setNextPriorities] = useState('');

  const tasks = useLiveQuery(() => db.tasks.filter((t) => !t.deletedAt).toArray(), []) || [];
  const inbox = useLiveQuery(() => db.inbox.filter((i) => !i.deletedAt && !i.isProcessed).toArray(), []) || [];
  const loops = useLiveQuery(() => db.openLoops.filter((l) => !l.deletedAt).toArray(), []) || [];
  const projects = useLiveQuery(() => db.projects.filter((p) => !p.deletedAt).toArray(), []) || [];
  const memories = useLiveQuery(() => db.memories.filter((m) => !m.deletedAt).toArray(), []) || [];
  const decisions = useLiveQuery(() => db.decisions.filter((d) => !d.deletedAt).toArray(), []) || [];
  const pastReviews = useLiveQuery(() => db.reviewSessions.reverse().sortBy('completedAt'), []) || [];

  const windowDays = cadence === 'daily' ? 1 : cadence === 'weekly' ? 7 : cadence === 'monthly' ? 30 : 90;

  const metrics = useMemo(() => {
    const cutoffMs = Date.now() - windowDays * 24 * 60 * 60 * 1000;
    const cutoffIso = new Date(cutoffMs).toISOString();

    const completedInWindow = tasks.filter(
      (t) => t.status === 'completed' && t.completedAt && t.completedAt >= cutoffIso
    );
    const overdue = tasks.filter(
      (t) => t.status !== 'completed' && t.status !== 'archived' && t.status !== 'cancelled' && t.dueDate && t.dueDate < todayStr
    );
    const blockedOrWaiting = tasks.filter(
      (t) => t.status === 'blocked' || t.status === 'waiting'
    );
    const openLoops = loops.filter((l) => l.status === 'open');
    const closedLoopsInWindow = loops.filter((l) => l.status === 'closed' && l.closedAt && l.closedAt >= cutoffIso);
    const activeProjects = projects.filter((p) => p.status === 'active');
    const projectsMissingAction = activeProjects.filter((p) => !p.nextAction?.trim());
    const recentMemories = memories.filter((m) => m.updatedAt >= cutoffIso);
    const recentDecisions = decisions.filter((d) => d.updatedAt >= cutoffIso);

    const totalLoopsConsidered = openLoops.length + closedLoopsInWindow.length;
    const loopResolutionRate =
      totalLoopsConsidered > 0 ? Math.round((closedLoopsInWindow.length / totalLoopsConsidered) * 100) : null;

    return {
      completedInWindow,
      overdue,
      blockedOrWaiting,
      openLoops,
      closedLoopsInWindow,
      activeProjects,
      projectsMissingAction,
      recentMemories,
      recentDecisions,
      loopResolutionRate
    };
  }, [tasks, loops, projects, memories, decisions, windowDays, todayStr]);

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const entry: ReviewSessionItem = {
      id: generateId(),
      reviewType: cadence,
      completedAt: now,
      loopsClosedCount: metrics.closedLoopsInWindow.length,
      commitmentsReviewedCount: metrics.recentDecisions.length,
      tasksCleanedCount: metrics.completedInWindow.length,
      notesArchivedCount: metrics.recentMemories.length,
      nextPriorities: nextPriorities
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      notes: reflection.trim() || undefined
    };
    await db.reviewSessions.add(entry);
    await logAudit('create', 'review_session', entry.id, `Completed ${cadence} review`);
    setReflection('');
    setNextPriorities('');
    showToast(`${cadence.charAt(0).toUpperCase() + cadence.slice(1)} review saved`, { type: 'success' });
  };

  return (
    <div className="page-wrapper" style={{ maxWidth: '1080px', margin: '0 auto', padding: '18px 18px 80px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, margin: 0 }}>Reviews & Analytics</h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Derived from real stored tasks, open loops, projects, and memories.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          {(['daily', 'weekly', 'monthly', 'quarterly'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCadence(c)}
              className={`btn btn-sm ${cadence === c ? 'btn-primary' : 'btn-secondary'}`}
              style={{ borderRadius: '9999px', textTransform: 'capitalize' }}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Real Data Summary Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '16px' }}>
        <div className="card" style={{ padding: '12px 14px', cursor: onNavigateTo ? 'pointer' : 'default' }} onClick={() => onNavigateTo?.('tasks')}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
            <CheckCircle2 size={13} color="var(--success)" /> Completed ({windowDays}d)
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>{metrics.completedInWindow.length}</div>
        </div>

        <div className="card" style={{ padding: '12px 14px', cursor: onNavigateTo ? 'pointer' : 'default' }} onClick={() => onNavigateTo?.('tasks')}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
            <AlertCircle size={13} color="var(--danger)" /> Overdue & Carried
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: metrics.overdue.length > 0 ? 'var(--danger)' : 'var(--text-primary)', marginTop: '4px' }}>
            {metrics.overdue.length}
          </div>
        </div>

        <div className="card" style={{ padding: '12px 14px', cursor: onNavigateTo ? 'pointer' : 'default' }} onClick={() => onNavigateTo?.('tasks')}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Clock size={13} color="var(--warning)" /> Blocked / Waiting
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>{metrics.blockedOrWaiting.length}</div>
        </div>

        <div className="card" style={{ padding: '12px 14px', cursor: onNavigateTo ? 'pointer' : 'default' }} onClick={() => onNavigateTo?.('inbox')}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Inbox size={13} color="var(--info)" /> Unprocessed Inbox
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>{inbox.length}</div>
        </div>

        <div className="card" style={{ padding: '12px 14px', cursor: onNavigateTo ? 'pointer' : 'default' }} onClick={() => onNavigateTo?.('loops')}>
          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>Open Loop Resolution</div>
          <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
            {metrics.loopResolutionRate !== null ? `${metrics.loopResolutionRate}%` : '—'}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {metrics.closedLoopsInWindow.length} closed / {metrics.openLoops.length} open
          </div>
        </div>
      </div>

      {/* Attention Signals */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px', marginBottom: '16px' }}>
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FolderKanban size={15} color="var(--accent)" /> Projects Needing Attention
            </h3>
            {onNavigateTo && (
              <button type="button" onClick={() => onNavigateTo('projects')} className="btn-ghost btn-sm">
                Open <ArrowRight size={13} />
              </button>
            )}
          </div>
          {metrics.projectsMissingAction.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              {metrics.activeProjects.length === 0
                ? 'No active projects recorded yet.'
                : 'All active projects have a defined next action.'}
            </div>
          ) : (
            <ul style={{ paddingLeft: '18px', margin: 0, fontSize: '13px' }}>
              {metrics.projectsMissingAction.map((p) => (
                <li key={p.id}>{p.title} — missing next action</li>
              ))}
            </ul>
          )}
        </div>

        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Brain size={15} color="var(--accent)" /> Memory & Decisions ({windowDays}d)
            </h3>
            {onNavigateTo && (
              <button type="button" onClick={() => onNavigateTo('memory')} className="btn-ghost btn-sm">
                Vault <ArrowRight size={13} />
              </button>
            )}
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            {metrics.recentMemories.length} memories updated · {metrics.recentDecisions.length} decisions recorded
          </div>
        </div>
      </div>

      {/* Week at a Glance Node Timeline + Period Highlight */}
      <div className="card" style={{ padding: '16px', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
          Week at a glance
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '6px', position: 'relative' }}>
          {Array.from({ length: 7 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
            const dayCompleted = tasks.filter((t) => t.status === 'completed' && (t.completedAt || '').startsWith(iso)).length;
            const isToday = i === 6;
            return (
              <div key={iso} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', textAlign: 'center' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    background: dayCompleted > 0 ? 'var(--accent-light)' : 'var(--bg-subtle)',
                    border: isToday ? '2px solid var(--accent)' : '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    color: dayCompleted > 0 || isToday ? 'var(--accent)' : 'var(--text-muted)'
                  }}
                >
                  {dayName}
                </div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {dayCompleted} done
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ padding: '12px 14px', borderRadius: '10px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '4px' }}>
            Period Highlight
          </div>
          <div style={{ fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
            {metrics.completedInWindow.length > 0 || metrics.recentMemories.length > 0
              ? `Completed ${metrics.completedInWindow.length} task${metrics.completedInWindow.length === 1 ? '' : 's'}, closed ${metrics.closedLoopsInWindow.length} loop${metrics.closedLoopsInWindow.length === 1 ? '' : 's'}, and updated ${metrics.recentMemories.length} memor${metrics.recentMemories.length === 1 ? 'y' : 'ies'} in the last ${windowDays} day${windowDays === 1 ? '' : 's'}.`
              : 'Complete tasks, close open loops, or capture memories to build your period highlight.'}
          </div>
        </div>
      </div>

      {/* Log Review Form */}
      <form onSubmit={handleSaveReview} className="card" style={{ padding: '16px', marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <ClipboardCheck size={16} color="var(--accent)" /> Record {cadence.charAt(0).toUpperCase() + cadence.slice(1)} Review
        </h3>
        <div>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Reflection & Lessons Learned</label>
          <textarea
            rows={3}
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            placeholder="What worked, what stalled, and what did you learn?"
          />
        </div>
        <div>
          <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>Confirmed Next Priorities (one per line)</label>
          <textarea
            rows={2}
            value={nextPriorities}
            onChange={(e) => setNextPriorities(e.target.value)}
            placeholder="1. Finalize project milestone..."
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" className="btn btn-primary btn-sm" style={{ gap: '6px' }}>
            <Save size={14} /> Save Review Session
          </button>
        </div>
      </form>

      {/* Past Review History */}
      {pastReviews.length > 0 && (
        <div className="card" style={{ padding: '16px' }}>
          <h3 style={{ fontSize: '14.5px', fontWeight: 700, margin: '0 0 10px' }}>Past Review Sessions</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {pastReviews.slice(0, 10).map((r) => (
              <div key={r.id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: 600 }}>
                  <span style={{ textTransform: 'capitalize' }}>{r.reviewType.replace('_', ' ')} Review</span>
                  <span style={{ color: 'var(--text-muted)' }}>{formatDisplayDate(r.completedAt)}</span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '3px' }}>
                  {r.tasksCleanedCount} tasks completed · {r.loopsClosedCount} loops closed
                </div>
                {r.notes && <div style={{ fontSize: '13px', marginTop: '6px', color: 'var(--text-primary)' }}>{r.notes}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
