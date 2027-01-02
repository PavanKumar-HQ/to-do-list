// Safe Markdown utilities & [[wikilink]] extraction (no raw HTML injection)

import { isSafeUrl } from '../services/securityService';

export function extractWikiLinks(markdown: string): string[] {
  if (!markdown) return [];
  const regex = /\[\[([^\]]+)\]\]/g;
  const links = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(markdown)) !== null) {
    const clean = match[1].trim();
    if (clean) links.add(clean);
  }
  return Array.from(links);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'checklist'; items: Array<{ text: string; checked: boolean }> }
  | { type: 'list'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'paragraph'; text: string };

/**
 * Parse Markdown into safe structured blocks (prevents XSS / raw HTML execution).
 */
export function parseSafeMarkdown(markdown: string): MarkdownBlock[] {
  const lines = (markdown || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const language = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push({ type: 'code', language, code: codeLines.join('\n') });
      i++;
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      blocks.push({ type: 'heading', level: 3, text: line.slice(4).trim() });
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push({ type: 'heading', level: 2, text: line.slice(3).trim() });
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push({ type: 'heading', level: 1, text: line.slice(2).trim() });
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      blocks.push({ type: 'quote', text: line.slice(2).trim() });
      i++;
      continue;
    }

    // Checklist items (- [ ] or - [x])
    if (/^\s*-\s+\[([ xX])\]\s+/.test(line)) {
      const items: Array<{ text: string; checked: boolean }> = [];
      while (i < lines.length && /^\s*-\s+\[([ xX])\]\s+/.test(lines[i])) {
        const m = lines[i].match(/^\s*-\s+\[([ xX])\]\s+(.*)$/);
        if (m) items.push({ checked: m[1].toLowerCase() === 'x', text: m[2] });
        i++;
      }
      blocks.push({ type: 'checklist', items });
      continue;
    }

    // Bullet list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, '').trim());
        i++;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith('#') &&
      !lines[i].startsWith('> ') &&
      !lines[i].trim().startsWith('```') &&
      !/^\s*[-*]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

export function sanitizeExternalHref(url: string): string | null {
  return isSafeUrl(url) ? url : null;
}
