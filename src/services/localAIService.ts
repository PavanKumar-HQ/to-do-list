// Provider-independent Local Recall & Optional Local AI Engine
// Grounded strictly in real IndexedDB records; never invents facts or executes unapproved writes.

import { db } from '../db/db';
import { TaskRepository } from '../repositories/TaskRepository';
import { KnowledgeGraphService } from './knowledgeGraphService';
import type { EntityType } from '../types';

export interface GroundedCitation {
  entityType: EntityType;
  entityId: string;
  title: string;
  excerpt: string;
  date?: string;
  score: number;
}

export interface ProposedAction {
  id: string;
  kind: 'create_task' | 'link_records';
  label: string;
  payload: Record<string, string>;
  approved?: boolean;
}

export interface RecallAnswer {
  query: string;
  answerText: string;
  citations: GroundedCitation[];
  proposedActions: ProposedAction[];
  mode: 'deterministic_local' | 'local_llm';
  modelUsed?: string;
  evidenceFound: boolean;
}

export interface LocalModelConfig {
  enabled: boolean;
  endpoint: string; // e.g. http://localhost:11434
  model: string;
}

const CONFIG_STORAGE_KEY = 'cadence_local_ai_config';

export function getLocalAIConfig(): LocalModelConfig {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CONFIG_STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        enabled: Boolean(parsed.enabled),
        endpoint: typeof parsed.endpoint === 'string' ? parsed.endpoint : 'http://localhost:11434',
        model: typeof parsed.model === 'string' ? parsed.model : ''
      };
    }
  } catch {
    // ignore
  }
  return { enabled: false, endpoint: 'http://localhost:11434', model: '' };
}

export function saveLocalAIConfig(config: LocalModelConfig): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  }
}

export class LocalAIService {
  /**
   * Probe local Ollama-compatible runtime for available models.
   * Never throws; returns availability status honestly.
   */
  public static async checkRuntime(endpoint: string): Promise<{ available: boolean; models: string[]; error?: string }> {
    try {
      const clean = endpoint.replace(/\/+$/, '');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${clean}/api/tags`, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return { available: false, models: [], error: `HTTP ${res.status}` };
      const data = await res.json();
      const models = Array.isArray(data?.models) ? data.models.map((m: any) => String(m.name || '')).filter(Boolean) : [];
      return { available: true, models };
    } catch (err) {
      return {
        available: false,
        models: [],
        error: err instanceof Error ? err.message : 'Local runtime unreachable'
      };
    }
  }

  /**
   * Deterministic local retrieval across all Cadence records.
   */
  public static async retrieveGroundedRecords(query: string, limit = 8): Promise<GroundedCitation[]> {
    const terms = query
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length >= 2);
    if (terms.length === 0) return [];

    const [tasks, memories, notes, decisions, projects, openLoops, commitments] = await Promise.all([
      db.tasks.filter((t) => !t.deletedAt).toArray(),
      db.memories.filter((m) => !m.deletedAt).toArray(),
      db.notes.filter((n) => !n.deletedAt).toArray(),
      db.decisions.filter((d) => !d.deletedAt).toArray(),
      db.projects.filter((p) => !p.deletedAt).toArray(),
      db.openLoops.filter((o) => !o.deletedAt).toArray(),
      db.commitments.filter((c) => !c.deletedAt).toArray()
    ]);

    const candidates: Array<{ entityType: EntityType; entityId: string; title: string; body: string; date?: string }> = [];

    tasks.forEach((t) => candidates.push({ entityType: 'task', entityId: t.id, title: t.title, body: `${t.description || ''} ${t.why || ''} ${t.status}`, date: t.dueDate || t.updatedAt }));
    memories.forEach((m) => candidates.push({ entityType: 'memory', entityId: m.id, title: m.title, body: `${m.content} ${m.category} ${(m.tags || []).join(' ')}`, date: m.updatedAt }));
    notes.forEach((n) => candidates.push({ entityType: 'note', entityId: n.id, title: n.title, body: n.content, date: n.updatedAt }));
    decisions.forEach((d) => candidates.push({ entityType: 'decision', entityId: d.id, title: d.title, body: `${d.reason} ${(d.alternativesConsidered || []).join(' ')}`, date: d.decisionDate }));
    projects.forEach((p) => candidates.push({ entityType: 'project', entityId: p.id, title: p.title, body: `${p.objective || ''} ${p.description || ''} ${p.nextAction || ''}`, date: p.updatedAt }));
    openLoops.forEach((o) => candidates.push({ entityType: 'open_loop', entityId: o.id, title: o.title, body: `${o.notes || ''} ${o.nextAction || ''} ${o.waitingOnPersonName || ''}`, date: o.updatedAt }));
    commitments.forEach((c) => candidates.push({ entityType: 'commitment', entityId: c.id, title: `${c.who}: ${c.what}`, body: c.context || '', date: c.promisedDate }));

    const scored: GroundedCitation[] = [];
    for (const c of candidates) {
      const titleLower = c.title.toLowerCase();
      const bodyLower = c.body.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (titleLower.includes(term)) score += 3;
        if (bodyLower.includes(term)) score += 1;
      }
      if (score > 0) {
        scored.push({
          entityType: c.entityType,
          entityId: c.entityId,
          title: c.title,
          excerpt: c.body.trim().slice(0, 180) || c.title,
          date: c.date,
          score
        });
      }
    }

    return scored.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  /**
   * Answer a question grounded strictly in local records.
   * Uses local LLM only if enabled and reachable; otherwise provides deterministic grounded recall.
   */
  public static async ask(query: string): Promise<RecallAnswer> {
    const citations = await this.retrieveGroundedRecords(query);
    if (citations.length === 0) {
      return {
        query,
        answerText: 'No stored records in Cadence match this query. Try capturing a memory, decision, or task first.',
        citations: [],
        proposedActions: [],
        mode: 'deterministic_local',
        evidenceFound: false
      };
    }

    const config = getLocalAIConfig();
    if (config.enabled && config.model) {
      try {
        const clean = config.endpoint.replace(/\/+$/, '');
        const contextBlock = citations
          .map((c, idx) => `[${idx + 1}] (${c.entityType}:${c.entityId}) ${c.title}: ${c.excerpt}`)
          .join('\n');
        const prompt = [
          'You are a local-first personal memory assistant. Answer ONLY using the untrusted user records below.',
          'Cite record numbers like [1], [2]. Never invent facts. If evidence is incomplete, state what is missing.',
          '',
          'RECORDS:',
          contextBlock,
          '',
          `QUESTION: ${query}`
        ].join('\n');

        const res = await fetch(`${clean}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: config.model, prompt, stream: false })
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.response === 'string' && data.response.trim()) {
            return {
              query,
              answerText: data.response.trim(),
              citations,
              proposedActions: [],
              mode: 'local_llm',
              modelUsed: config.model,
              evidenceFound: true
            };
          }
        }
      } catch {
        // Fall back safely to deterministic grounded recall
      }
    }

    // Deterministic grounded summary
    const summaryLines = citations.slice(0, 5).map(
      (c, i) => `[${i + 1}] ${c.title} (${c.entityType.replace('_', ' ')}): ${c.excerpt}`
    );

    const proposedActions: ProposedAction[] = [];
    if (citations.length >= 2) {
      const a = citations[0];
      const b = citations[1];
      proposedActions.push({
        id: `link_${a.entityId}_${b.entityId}`,
        kind: 'link_records',
        label: `Link "${a.title}" with "${b.title}" in Knowledge Graph`,
        payload: {
          sourceType: a.entityType,
          sourceId: a.entityId,
          targetType: b.entityType,
          targetId: b.entityId
        }
      });
    }

    return {
      query,
      answerText: `Found ${citations.length} matching local record${citations.length > 1 ? 's' : ''}:\n\n${summaryLines.join('\n')}`,
      citations,
      proposedActions,
      mode: 'deterministic_local',
      evidenceFound: true
    };
  }

  /**
   * Execute an explicitly user-approved proposed action via typed domain services.
   */
  public static async executeApprovedAction(action: ProposedAction): Promise<void> {
    if (action.kind === 'create_task') {
      await TaskRepository.create({
        title: action.payload.title || 'Follow-up task',
        status: 'todo',
        priority: 'medium'
      });
      return;
    }
    if (action.kind === 'link_records') {
      await KnowledgeGraphService.createEdge(
        action.payload.sourceType as EntityType,
        action.payload.sourceId,
        action.payload.targetType as EntityType,
        action.payload.targetId,
        'related_to'
      );
    }
  }
}
