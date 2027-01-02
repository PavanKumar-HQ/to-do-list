import { db, generateId, incrementChangeCounter } from '../db/db';
import type { EntityType } from '../types';

export interface GraphNode {
  id: string;
  entityId: string;
  type: EntityType;
  label: string;
  subtitle?: string;
  projectId?: string;
  degree: number;
  x: number;
  y: number;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  persistedId?: string; // present if stored in db.relationships
}

export interface GraphSnapshot {
  nodes: GraphNode[];
  edges: GraphEdge[];
  orphans: GraphNode[];
}

export const RELATIONSHIP_LABELS = [
  'related_to',
  'depends_on',
  'belongs_to',
  'sourced_from',
  'supersedes',
  'follows_up',
  'supports',
  'contradicts'
] as const;

export const NODE_TYPE_COLORS: Record<string, string> = {
  project: '#7865D7',
  goal: '#245B49',
  task: '#355A8B',
  memory: '#6451C4',
  note: '#4D4D58',
  decision: '#80591D',
  person: '#0d9488',
  open_loop: '#913D3B',
  event: '#3b82f6'
};

export class KnowledgeGraphService {
  /**
   * Build a deterministic graph from persisted IndexedDB records and explicit relationships.
   */
  public static async buildGraph(maxNodes = 160): Promise<GraphSnapshot> {
    const [projects, goals, tasks, memories, notes, decisions, people, openLoops, rels] = await Promise.all([
      db.projects.filter((p) => !p.deletedAt).limit(30).toArray(),
      db.goals.filter((g) => !g.deletedAt).limit(25).toArray(),
      db.tasks.filter((t) => !t.deletedAt && t.status !== 'archived').limit(50).toArray(),
      db.memories.filter((m) => !m.deletedAt).limit(40).toArray(),
      db.notes.filter((n) => !n.deletedAt && !n.archivedAt).limit(25).toArray(),
      db.decisions.filter((d) => !d.deletedAt).limit(20).toArray(),
      db.people.filter((p) => !p.deletedAt).limit(25).toArray(),
      db.openLoops.filter((o) => !o.deletedAt && o.status === 'open').limit(20).toArray(),
      db.relationships.toArray()
    ]);

    const nodeMap = new Map<string, GraphNode>();
    const memoryTitleToId = new Map<string, string>();

    const addNode = (entityId: string, type: EntityType, label: string, subtitle?: string, projectId?: string) => {
      if (nodeMap.size >= maxNodes) return;
      const key = `${type}:${entityId}`;
      if (!nodeMap.has(key)) {
        nodeMap.set(key, {
          id: key,
          entityId,
          type,
          label: label || 'Untitled',
          subtitle,
          projectId,
          degree: 0,
          x: 0,
          y: 0
        });
      }
    };

    projects.forEach((p) => addNode(p.id, 'project', p.title, p.status, p.id));
    goals.forEach((g) => addNode(g.id, 'goal', g.title, g.status));
    tasks.forEach((t) => addNode(t.id, 'task', t.title, t.status, t.projectId));
    memories.forEach((m) => {
      addNode(m.id, 'memory', m.title, m.category, m.projectId);
      memoryTitleToId.set(m.title.trim().toLowerCase(), `memory:${m.id}`);
    });
    notes.forEach((n) => addNode(n.id, 'note', n.title, n.category));
    decisions.forEach((d) => addNode(d.id, 'decision', d.title, d.status));
    people.forEach((p) => addNode(p.id, 'person', p.name, p.relationship));
    openLoops.forEach((o) => addNode(o.id, 'open_loop', o.title, o.loopType));

    const edges: GraphEdge[] = [];
    const edgeDedup = new Set<string>();

    const addEdge = (source: string, target: string, label: string, persistedId?: string) => {
      if (source === target) return;
      if (!nodeMap.has(source) || !nodeMap.has(target)) return;
      const sig = `${source}->${target}:${label}`;
      if (edgeDedup.has(sig)) return;
      edgeDedup.add(sig);
      edges.push({ id: persistedId || sig, source, target, label, persistedId });
      nodeMap.get(source)!.degree++;
      nodeMap.get(target)!.degree++;
    };

    // 1. Persisted relationships
    for (const r of rels) {
      addEdge(`${r.sourceType}:${r.sourceId}`, `${r.targetType}:${r.targetId}`, r.relationshipLabel || 'related_to', r.id);
    }

    // 2. Structural foreign-key links
    for (const p of projects) {
      if (p.goalId) addEdge(`project:${p.id}`, `goal:${p.goalId}`, 'contributes_to');
    }
    for (const t of tasks) {
      if (t.projectId) addEdge(`task:${t.id}`, `project:${t.projectId}`, 'belongs_to');
      if (t.goalId) addEdge(`task:${t.id}`, `goal:${t.goalId}`, 'contributes_to');
      if (t.linkedPersonId) addEdge(`task:${t.id}`, `person:${t.linkedPersonId}`, 'involves');
      if (t.linkedNoteId) addEdge(`task:${t.id}`, `note:${t.linkedNoteId}`, 'sourced_from');
      for (const bid of t.blockedByTaskIds || []) {
        addEdge(`task:${t.id}`, `task:${bid}`, 'depends_on');
      }
    }
    for (const m of memories) {
      if (m.projectId) addEdge(`memory:${m.id}`, `project:${m.projectId}`, 'belongs_to');
      if (m.supersedesId) addEdge(`memory:${m.id}`, `memory:${m.supersedesId}`, 'supersedes');
      for (const wl of m.wikiLinks || []) {
        const targetKey = memoryTitleToId.get(wl.trim().toLowerCase());
        if (targetKey) addEdge(`memory:${m.id}`, targetKey, 'references');
      }
    }

    // 3. Deterministic circular-cluster layout (no continuous jitter)
    const nodes = Array.from(nodeMap.values());
    const count = Math.max(nodes.length, 1);
    const radius = Math.min(340, 140 + count * 3.2);
    nodes.forEach((n, idx) => {
      const angle = (idx / count) * Math.PI * 2;
      const ringOffset = n.degree > 2 ? 0.58 : n.degree > 0 ? 0.85 : 1.08;
      n.x = Math.round(450 + Math.cos(angle) * radius * ringOffset);
      n.y = Math.round(300 + Math.sin(angle) * radius * ringOffset);
    });

    const orphans = nodes.filter((n) => n.degree === 0);
    return { nodes, edges, orphans };
  }

  public static findShortestPath(edges: GraphEdge[], startId: string, endId: string): string[] {
    if (startId === endId) return [startId];
    const adj = new Map<string, string[]>();
    for (const e of edges) {
      if (!adj.has(e.source)) adj.set(e.source, []);
      if (!adj.has(e.target)) adj.set(e.target, []);
      adj.get(e.source)!.push(e.target);
      adj.get(e.target)!.push(e.source);
    }

    const queue: string[][] = [[startId]];
    const visited = new Set<string>([startId]);
    while (queue.length > 0) {
      const path = queue.shift()!;
      const curr = path[path.length - 1];
      for (const next of adj.get(curr) || []) {
        if (next === endId) return [...path, next];
        if (!visited.has(next)) {
          visited.add(next);
          queue.push([...path, next]);
        }
      }
    }
    return [];
  }

  public static async createEdge(
    sourceType: EntityType,
    sourceId: string,
    targetType: EntityType,
    targetId: string,
    relationshipLabel: string
  ): Promise<void> {
    await db.relationships.add({
      id: generateId(),
      sourceType,
      sourceId,
      targetType,
      targetId,
      relationshipLabel,
      createdAt: new Date().toISOString()
    });
    await incrementChangeCounter();
  }

  public static async deleteEdge(persistedId: string): Promise<void> {
    await db.relationships.delete(persistedId);
    await incrementChangeCounter();
  }
}
