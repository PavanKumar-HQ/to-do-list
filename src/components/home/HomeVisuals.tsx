import React, { useState, useMemo } from 'react';
import type { TaskItem, EventItem, ReminderItem } from '../../types';
import type { GraphSnapshot } from '../../services/knowledgeGraphService';

/* --------------------------------------------------------------------------
   1. INTERACTIVE SVG WORKLOAD DONUT
   -------------------------------------------------------------------------- */
export const WorkloadDonutChart: React.FC<{
  tasks: TaskItem[];
  onNavigateTasks: () => void;
}> = ({ tasks, onNavigateTasks }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const segments = useMemo(() => {
    const todo = tasks.filter((t) => t.status === 'todo' || t.status === 'inbox').length;
    const prog = tasks.filter((t) => t.status === 'in_progress').length;
    const blocked = tasks.filter((t) => t.status === 'blocked' || t.status === 'waiting').length;
    const done = tasks.filter((t) => t.status === 'completed').length;
    return [
      { label: 'Next Up', count: todo, color: '#D97706' },
      { label: 'In Progress', count: prog, color: '#3B82F6' },
      { label: 'Blocked', count: blocked, color: '#EF4444' },
      { label: 'Done', count: done, color: '#10B981' }
    ];
  }, [tasks]);

  const total = segments.reduce((acc, s) => acc + s.count, 0);
  const r = 40;
  const circumference = 2 * Math.PI * r;
  let cumulative = 0;

  const activeSeg = hoveredIdx !== null ? segments[hoveredIdx] : null;
  const donePct = total > 0 ? Math.round((segments[3].count / total) * 100) : 0;

  return (
    <div className="editorial-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>Task Breakdown</span>
        <button type="button" onClick={onNavigateTasks} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '2px 8px', minHeight: '24px' }}>
          Board
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: '104px', height: '104px', flexShrink: 0 }}>
          <svg width="104" height="104" viewBox="0 0 104 104" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="52" cy="52" r={r} fill="none" stroke="var(--bg-subtle)" strokeWidth="12" />
            {total > 0 &&
              segments.map((seg, idx) => {
                if (seg.count === 0) return null;
                const segLen = (seg.count / total) * circumference;
                const dashArray = `${Math.max(2, segLen - 2)} ${circumference}`;
                const dashOffset = -cumulative;
                cumulative += segLen;
                const isHovered = hoveredIdx === idx;
                return (
                  <circle
                    key={seg.label}
                    cx="52"
                    cy="52"
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isHovered ? 15 : 12}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={onNavigateTasks}
                  />
                );
              })}
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
            <span style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
              {activeSeg ? activeSeg.count : `${donePct}%`}
            </span>
            <span style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-muted)', marginTop: '2px' }}>
              {activeSeg ? activeSeg.label : 'Done'}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minWidth: '110px' }}>
          {segments.map((seg, idx) => (
            <button
              key={seg.label}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={onNavigateTasks}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '3px 6px',
                borderRadius: '6px',
                background: hoveredIdx === idx ? 'var(--bg-subtle)' : 'transparent',
                border: 'none',
                cursor: 'pointer',
                fontSize: '12px',
                color: 'var(--text-secondary)'
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: seg.color }} />
                <span>{seg.label}</span>
              </span>
              <strong style={{ color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>{seg.count}</strong>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
   2. INTERACTIVE 7-DAY VELOCITY SVG CHART (Completed Tasks + Habits)
   -------------------------------------------------------------------------- */
export const WeeklyVelocityChart: React.FC<{
  tasks: TaskItem[];
  habitLogs: Array<{ date: string }>;
}> = ({ tasks, habitLogs }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(6);

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const completed = tasks.filter((t) => t.status === 'completed' && (t.completedAt || '').startsWith(iso)).length;
      const habits = habitLogs.filter((h) => h.date === iso).length;
      return {
        iso,
        shortDay: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateLabel: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        completed,
        habits,
        total: completed + habits
      };
    });
  }, [tasks, habitLogs]);

  const maxVal = Math.max(2, ...days.map((d) => d.total));
  const activeDay = days[selectedIdx] || days[6];

  return (
    <div className="editorial-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>7-Day Velocity</span>
        <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
          {activeDay.dateLabel}: <strong>{activeDay.completed}</strong> tasks · <strong>{activeDay.habits}</strong> habits
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '8px', alignItems: 'end', height: '104px', paddingTop: '8px' }}>
        {days.map((d, idx) => {
          const isSelected = idx === selectedIdx;
          const taskH = d.completed > 0 ? Math.max(12, Math.round((d.completed / maxVal) * 76)) : 0;
          const habitH = d.habits > 0 ? Math.max(10, Math.round((d.habits / maxVal) * 76)) : 0;
          return (
            <button
              key={d.iso}
              type="button"
              onMouseEnter={() => setSelectedIdx(idx)}
              onClick={() => setSelectedIdx(idx)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '5px',
                height: '100%',
                background: isSelected ? 'var(--bg-subtle)' : 'transparent',
                border: 'none',
                borderRadius: '8px',
                padding: '4px 2px',
                cursor: 'pointer'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column-reverse', gap: '2px', width: '100%', maxWidth: '20px', alignItems: 'center' }}>
                {taskH > 0 && (
                  <div style={{ width: '100%', height: `${taskH}px`, background: 'var(--accent)', borderRadius: '4px' }} />
                )}
                {habitH > 0 && (
                  <div style={{ width: '100%', height: `${habitH}px`, background: '#10B981', borderRadius: '4px' }} />
                )}
                {taskH === 0 && habitH === 0 && (
                  <div style={{ width: '100%', height: '4px', background: 'var(--border-light)', borderRadius: '4px' }} />
                )}
              </div>
              <span style={{ fontSize: '10.5px', fontWeight: isSelected ? 700 : 500, color: isSelected ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                {d.shortDay.slice(0, 2)}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: 'var(--text-muted)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--accent)' }} /> Tasks
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#10B981' }} /> Habits
        </span>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
   3. 28-DAY CONSISTENCY MATRIX (Interactive Activity Heatmap)
   -------------------------------------------------------------------------- */
export const ConsistencyHeatmap28: React.FC<{
  tasks: TaskItem[];
  habitLogs: Array<{ date: string }>;
  memories: Array<{ updatedAt: string }>;
}> = ({ tasks, habitLogs, memories }) => {
  const [hoveredCell, setHoveredCell] = useState<{ label: string; count: number } | null>(null);

  const cells = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (27 - i));
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const cTasks = tasks.filter((t) => t.status === 'completed' && (t.completedAt || '').startsWith(iso)).length;
      const cHabits = habitLogs.filter((h) => h.date === iso).length;
      const cMem = memories.filter((m) => (m.updatedAt || '').startsWith(iso)).length;
      const count = cTasks + cHabits + cMem;
      return {
        iso,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count
      };
    });
  }, [tasks, habitLogs, memories]);

  const activeDays = cells.filter((c) => c.count > 0).length;

  return (
    <div className="editorial-panel" style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>28-Day Rhythm</span>
        <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
          {hoveredCell ? `${hoveredCell.label}: ${hoveredCell.count} actions` : `${activeDays}/28 active days`}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '5px' }}>
        {cells.map((cell) => {
          const bg =
            cell.count === 0
              ? 'var(--bg-subtle)'
              : cell.count === 1
              ? 'color-mix(in srgb, var(--accent) 30%, var(--bg-surface))'
              : cell.count <= 3
              ? 'color-mix(in srgb, var(--accent) 65%, var(--bg-surface))'
              : 'var(--accent)';
          return (
            <div
              key={cell.iso}
              onMouseEnter={() => setHoveredCell({ label: cell.label, count: cell.count })}
              onMouseLeave={() => setHoveredCell(null)}
              title={`${cell.label}: ${cell.count} actions`}
              style={{
                height: '20px',
                borderRadius: '4px',
                background: bg,
                border: '1px solid var(--border-subtle)',
                cursor: 'pointer'
              }}
            />
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
        <span>4 weeks ago</span>
        <span>Today</span>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
   4. TODAY TIME-OF-DAY VISUAL STRIP (06:00 - 22:00)
   -------------------------------------------------------------------------- */
export const TodayTimeStrip: React.FC<{
  events: EventItem[];
  tasks: TaskItem[];
  reminders: ReminderItem[];
  onNavigateCalendar: () => void;
}> = ({ events, tasks, reminders, onNavigateCalendar }) => {
  const timedItems = useMemo(() => {
    const parseHour = (hm?: string) => {
      if (!hm || !hm.includes(':')) return null;
      const [h, m] = hm.split(':').map(Number);
      if (isNaN(h)) return null;
      return h + (m || 0) / 60;
    };
    const out: Array<{ id: string; title: string; hour: number; time: string; color: string }> = [];
    events.forEach((ev) => {
      const h = parseHour(ev.startTime);
      if (h !== null) out.push({ id: ev.id, title: ev.title, hour: h, time: ev.startTime!, color: '#7865D7' });
    });
    tasks.forEach((t) => {
      const h = parseHour(t.dueTime);
      if (h !== null) out.push({ id: t.id, title: t.title, hour: h, time: t.dueTime!, color: '#3B82F6' });
    });
    reminders.forEach((r) => {
      const h = parseHour(r.time);
      if (h !== null) out.push({ id: r.id, title: r.title, hour: h, time: r.time!, color: '#D97706' });
    });
    return out.sort((a, b) => a.hour - b.hour);
  }, [events, tasks, reminders]);

  const now = new Date();
  const nowHour = now.getHours() + now.getMinutes() / 60;
  const nowPct = Math.max(0, Math.min(100, ((nowHour - 6) / 16) * 100));

  return (
    <div className="editorial-panel" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>Today&apos;s Time Window (06:00 – 22:00)</span>
        <button type="button" onClick={onNavigateCalendar} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '2px 8px', minHeight: '24px' }}>
          Calendar
        </button>
      </div>

      <div style={{ position: 'relative', height: '32px', borderRadius: '8px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', overflow: 'hidden' }}>
        {/* Hour ticks */}
        {[8, 12, 16, 20].map((hr) => (
          <div
            key={hr}
            style={{
              position: 'absolute',
              left: `${((hr - 6) / 16) * 100}%`,
              top: 0,
              bottom: 0,
              borderLeft: '1px dashed var(--border-light)'
            }}
          />
        ))}
        {/* Timed blocks */}
        {timedItems.map((item) => {
          const leftPct = Math.max(2, Math.min(94, ((item.hour - 6) / 16) * 100));
          return (
            <div
              key={item.id}
              title={`${item.time} — ${item.title}`}
              style={{
                position: 'absolute',
                left: `${leftPct}%`,
                top: '5px',
                bottom: '5px',
                minWidth: '10px',
                width: '5%',
                borderRadius: '4px',
                background: item.color
              }}
            />
          );
        })}
        {/* Current time indicator */}
        <div
          title="Now"
          style={{
            position: 'absolute',
            left: `${nowPct}%`,
            top: 0,
            bottom: 0,
            width: '2px',
            background: '#EF4444'
          }}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
        <span>06:00</span>
        <span>10:00</span>
        <span>14:00</span>
        <span>18:00</span>
        <span>22:00</span>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
   5. INTERACTIVE MINI KNOWLEDGE GRAPH SVG
   -------------------------------------------------------------------------- */
export const MiniKnowledgeGraph: React.FC<{
  snapshot: GraphSnapshot | null;
  onOpenGraph: () => void;
}> = ({ snapshot, onOpenGraph }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const nodes = (snapshot?.nodes || []).slice(0, 10);
  const edges = snapshot?.edges || [];

  const positioned = useMemo(() => {
    return nodes.map((n, idx) => {
      const angle = (idx / Math.max(1, nodes.length)) * Math.PI * 2;
      const radius = idx === 0 ? 0 : 42 + (idx % 2) * 16;
      return {
        ...n,
        x: 140 + Math.cos(angle) * radius * 1.65,
        y: 74 + Math.sin(angle) * radius * 0.85
      };
    });
  }, [nodes]);

  const posMap = useMemo(() => new Map(positioned.map((n) => [n.id, n])), [positioned]);
  const hoveredNode = hoveredId ? posMap.get(hoveredId) : null;

  return (
    <div className="editorial-panel" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
          Knowledge Map ({snapshot?.nodes.length || 0})
        </span>
        <button type="button" onClick={onOpenGraph} className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '2px 8px', minHeight: '24px' }}>
          Explore
        </button>
      </div>

      <div style={{ height: '148px', borderRadius: '9px', background: 'var(--bg-subtle)', border: '1px solid var(--border-subtle)', overflow: 'hidden', position: 'relative' }}>
        {nodes.length === 0 ? (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', color: 'var(--text-muted)', padding: '12px', textAlign: 'center' }}>
            Create tasks, projects, or memories to map connections.
          </div>
        ) : (
          <svg width="100%" height="100%" viewBox="0 0 280 148">
            {edges.map((e, idx) => {
              const s = posMap.get(e.source);
              const t = posMap.get(e.target);
              if (!s || !t) return null;
              const active = hoveredId === s.id || hoveredId === t.id;
              return (
                <line
                  key={idx}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke={active ? 'var(--accent)' : 'var(--border-strong)'}
                  strokeWidth={active ? 1.8 : 1}
                  strokeOpacity={active ? 1 : 0.55}
                />
              );
            })}
            {positioned.map((n) => {
              const isHov = hoveredId === n.id;
              const fill =
                n.type === 'project' ? '#7865D7' : n.type === 'memory' ? '#10B981' : n.type === 'goal' ? '#D97706' : '#3B82F6';
              return (
                <g
                  key={n.id}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredId(n.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={onOpenGraph}
                >
                  <circle cx={n.x} cy={n.y} r={isHov ? 8.5 : 6.5} fill={fill} stroke="var(--bg-surface)" strokeWidth="1.5" />
                </g>
              );
            })}
          </svg>
        )}
        {hoveredNode && (
          <div style={{ position: 'absolute', bottom: '6px', left: '8px', right: '8px', fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)', background: 'var(--bg-surface)', padding: '3px 8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {hoveredNode.label} <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>({hoveredNode.type})</span>
          </div>
        )}
      </div>
    </div>
  );
};
