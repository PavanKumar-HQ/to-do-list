import type { DocumentItem, WarrantyItem } from '../types';
import { getTodayDateString, parseLocalDate } from '../utils/dates';

export type ExpiryUrgency = 'expired' | 'critical' | 'upcoming';

export interface ExpiryRadarItem {
  id: string;
  title: string;
  subtitle: string;
  entityType: 'warranty' | 'document';
  expiryDate: string;
  daysRemaining: number;
  urgency: ExpiryUrgency;
}

export interface ExpiryRadarInput {
  warranties: WarrantyItem[];
  documents: DocumentItem[];
  todayStr?: string;
  horizonDays?: number;
}

const URGENCY_RANK: Record<ExpiryUrgency, number> = {
  expired: 0,
  critical: 1,
  upcoming: 2
};

/**
 * Scans warranties and documents for expired or soon-to-expire items
 * within the configured horizon (default 30 days).
 */
export function scanExpiringItems(input: ExpiryRadarInput): ExpiryRadarItem[] {
  const todayStr = input.todayStr || getTodayDateString();
  const horizonDays = input.horizonDays ?? 30;
  const todayMs = parseLocalDate(todayStr).getTime();
  const results: ExpiryRadarItem[] = [];

  const evaluate = (
    id: string,
    title: string,
    subtitle: string,
    entityType: 'warranty' | 'document',
    expiryDate?: string
  ) => {
    if (!expiryDate) return;
    const expMs = parseLocalDate(expiryDate).getTime();
    const daysRemaining = Math.round((expMs - todayMs) / 86400000);
    if (daysRemaining > horizonDays) return;

    let urgency: ExpiryUrgency = 'upcoming';
    if (daysRemaining < 0) urgency = 'expired';
    else if (daysRemaining <= 7) urgency = 'critical';

    results.push({
      id,
      title,
      subtitle,
      entityType,
      expiryDate,
      daysRemaining,
      urgency
    });
  };

  for (const w of input.warranties) {
    if (w.deletedAt || w.status === 'archived') continue;
    evaluate(
      w.id,
      w.itemName,
      w.brand ? `${w.brand} · Warranty` : 'Product Warranty',
      'warranty',
      w.warrantyEnd
    );
  }

  for (const d of input.documents) {
    if (d.deletedAt || !d.expiryDate) continue;
    evaluate(
      d.id,
      d.title,
      d.holderName ? `${d.category.replace('_', ' ')} · ${d.holderName}` : d.category.replace('_', ' '),
      'document',
      d.expiryDate
    );
  }

  return results.sort((a, b) => {
    const rankDiff = URGENCY_RANK[a.urgency] - URGENCY_RANK[b.urgency];
    return rankDiff !== 0 ? rankDiff : a.daysRemaining - b.daysRemaining;
  });
}
