import { db, generateId, logAudit } from '../db/db';
import { sanitizeObject, LIMITS, isSafeUrl } from '../services/securityService';
import { extractWikiLinks } from '../utils/markdown';
import { multiTabSync } from '../services/multiTabService';
import type {
  MemoryItem,
  MemoryCategory,
  MemoryRetentionState,
  MemoryVersionItem
} from '../types';

export const MEMORY_CATEGORY_META: Record<MemoryCategory, { label: string; description: string }> = {
  core: { label: 'Core Memory', description: 'Principles, preferences, recurring constraints, and essential facts' },
  episodic: { label: 'Episodic', description: 'What happened, when, circumstances, and outcome' },
  semantic: { label: 'Semantic', description: 'Concepts, explanations, research findings, and learned knowledge' },
  project: { label: 'Project Context', description: 'Architecture, decisions, blockers, and project history' },
  procedural: { label: 'Procedural', description: 'Workflows, checklists, and repeatable operating instructions' },
  intent: { label: 'Intent', description: 'Goals, ambitions, ideas, commitments, and future plans' },
  relationship: { label: 'Relationship', description: 'Connections among people, organizations, and events' },
  source: { label: 'Source', description: 'Links, files, quotations, references, and original provenance' },
  reflective: { label: 'Reflective', description: 'Review notes, recurring mistakes, and lessons learned' }
};

export class MemoryRepository {
  private static validate(data: Partial<MemoryItem>): void {
    if (!data.title || typeof data.title !== 'string' || data.title.trim().length === 0) {
      throw new Error('Memory title cannot be empty.');
    }
    if (data.title.length > LIMITS.MAX_TITLE_LENGTH) {
      throw new Error(`Memory title exceeds limit of ${LIMITS.MAX_TITLE_LENGTH} characters.`);
    }
    if (data.sourceUrl && !isSafeUrl(data.sourceUrl)) {
      throw new Error('Invalid or unsafe source URL.');
    }
  }

  public static async create(input: Partial<MemoryItem>): Promise<MemoryItem> {
    this.validate(input);
    const now = new Date().toISOString();
    const id = input.id || generateId();
    const content = input.content || '';

    const memory: MemoryItem = sanitizeObject({
      id,
      title: input.title!.trim(),
      content,
      category: input.category || 'semantic',
      retentionState: input.retentionState || 'ordinary',
      epistemicStatus: input.epistemicStatus || 'fact',
      privacyLevel: input.privacyLevel || 'private',
      confidence: input.confidence,
      sourceUrl: input.sourceUrl?.trim() || undefined,
      sourceAuthor: input.sourceAuthor?.trim() || undefined,
      sourceLabel: input.sourceLabel?.trim() || undefined,
      projectId: input.projectId || undefined,
      tags: (input.tags || []).map((t) => t.trim()).filter(Boolean),
      wikiLinks: extractWikiLinks(content),
      supersedesId: input.supersedesId,
      lastReviewedAt: input.lastReviewedAt || now,
      provenance: input.provenance || { source: 'manual', createdVia: 'Memory Workspace' },
      createdAt: input.createdAt || now,
      updatedAt: now
    });

    await db.transaction('rw', [db.memories, db.memoryVersions, db.auditHistory, db.settings], async () => {
      await db.memories.add(memory);
      await db.memoryVersions.add({
        id: generateId(),
        memoryId: id,
        versionNumber: 1,
        title: memory.title,
        content: memory.content,
        category: memory.category,
        changeReason: 'Initial capture',
        createdAt: now
      });
      await logAudit('create', 'memory', id, `Captured memory: ${memory.title}`);
    });

    multiTabSync.broadcastMutation('memory', id, 'create', now);
    return memory;
  }

  /**
   * Update a memory record. Enforces memory locking: locked records cannot be
   * edited unless `allowLockedEdit` is explicitly passed after unlocking.
   */
  public static async update(
    id: string,
    updates: Partial<MemoryItem>,
    options?: { allowLockedEdit?: boolean; changeReason?: string }
  ): Promise<MemoryItem> {
    const existing = await db.memories.get(id);
    if (!existing) throw new Error(`Memory ${id} not found.`);

    if (existing.retentionState === 'locked' && !options?.allowLockedEdit) {
      throw new Error('This memory is locked. Unlock it explicitly before editing.');
    }

    const merged = { ...existing, ...updates };
    this.validate(merged);

    const now = new Date().toISOString();
    const nextWikiLinks = updates.content !== undefined ? extractWikiLinks(updates.content) : existing.wikiLinks;
    const cleanUpdates = sanitizeObject({
      ...updates,
      wikiLinks: nextWikiLinks,
      updatedAt: now
    });

    await db.transaction('rw', [db.memories, db.memoryVersions, db.auditHistory, db.settings], async () => {
      await db.memories.update(id, cleanUpdates);
      const versions = await db.memoryVersions.where('memoryId').equals(id).toArray();
      const nextVersion = versions.length + 1;
      await db.memoryVersions.add({
        id: generateId(),
        memoryId: id,
        versionNumber: nextVersion,
        title: merged.title,
        content: merged.content,
        category: merged.category,
        changeReason: options?.changeReason || 'Edited record',
        createdAt: now
      });
      await logAudit('update', 'memory', id, `Updated memory: ${merged.title}`);
    });

    multiTabSync.broadcastMutation('memory', id, 'update', now);
    return (await db.memories.get(id))!;
  }

  public static async setRetentionState(id: string, retentionState: MemoryRetentionState): Promise<MemoryItem> {
    return this.update(
      id,
      {
        retentionState,
        archivedAt: retentionState === 'archived' ? new Date().toISOString() : undefined
      },
      { allowLockedEdit: true, changeReason: `Retention changed to ${retentionState}` }
    );
  }

  public static async restoreVersion(memoryId: string, version: MemoryVersionItem): Promise<MemoryItem> {
    return this.update(
      memoryId,
      {
        title: version.title,
        content: version.content,
        category: version.category
      },
      { changeReason: `Restored from version ${version.versionNumber}` }
    );
  }

  public static async supersede(oldId: string, newInput: Partial<MemoryItem>): Promise<MemoryItem> {
    const oldMem = await db.memories.get(oldId);
    if (!oldMem) throw new Error('Original memory not found.');
    const created = await this.create({ ...newInput, supersedesId: oldId });
    await this.update(
      oldId,
      { retentionState: 'superseded', supersededById: created.id },
      { allowLockedEdit: true, changeReason: `Superseded by "${created.title}"` }
    );
    return created;
  }

  public static async softDelete(id: string): Promise<void> {
    const existing = await db.memories.get(id);
    if (!existing) return;
    if (existing.retentionState === 'locked') {
      throw new Error('Unlock this memory before moving it to Trash.');
    }
    const now = new Date().toISOString();
    await db.memories.update(id, {
      deletedAt: now,
      retentionState: 'deleted',
      updatedAt: now
    });
    await logAudit('delete', 'memory', id, `Moved memory to trash: ${existing.title}`);
  }

  public static getBacklinks(targetTitle: string, allMemories: MemoryItem[]): MemoryItem[] {
    const needle = targetTitle.trim().toLowerCase();
    if (!needle) return [];
    return allMemories.filter(
      (m) =>
        !m.deletedAt &&
        m.title.toLowerCase() !== needle &&
        (m.wikiLinks || []).some((l) => l.toLowerCase() === needle)
    );
  }

  public static findPotentialDuplicates(target: MemoryItem, allMemories: MemoryItem[]): MemoryItem[] {
    const words = new Set(
      target.title
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length >= 4)
    );
    if (words.size === 0) return [];
    return allMemories.filter((m) => {
      if (m.id === target.id || m.deletedAt) return false;
      const otherWords = m.title.toLowerCase().split(/\W+/);
      const overlap = otherWords.filter((w) => words.has(w)).length;
      return overlap >= 2 || m.title.trim().toLowerCase() === target.title.trim().toLowerCase();
    });
  }

  public static exportToMarkdown(memory: MemoryItem): string {
    const frontmatter = [
      '---',
      `id: ${memory.id}`,
      `title: "${memory.title.replace(/"/g, '\\"')}"`,
      `category: ${memory.category}`,
      `retention: ${memory.retentionState}`,
      `epistemic: ${memory.epistemicStatus || 'fact'}`,
      `created: ${memory.createdAt}`,
      `updated: ${memory.updatedAt}`,
      memory.sourceUrl ? `source: ${memory.sourceUrl}` : null,
      memory.tags.length > 0 ? `tags: [${memory.tags.join(', ')}]` : null,
      '---',
      ''
    ]
      .filter(Boolean)
      .join('\n');
    return `${frontmatter}\n# ${memory.title}\n\n${memory.content}\n`;
  }
}
