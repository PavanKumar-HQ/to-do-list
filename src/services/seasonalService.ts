export type SeasonalMode = 'christmas' | 'new_year' | 'none';

/**
 * Returns the active seasonal mode based on local wall-clock time:
 * - Dec 20 through Dec 31 23:59:59 -> 'christmas'
 * - Jan 1 00:00:00 through Jan 1 23:59:59 -> 'new_year'
 * - All other dates -> 'none'
 */
export function getSeasonalMode(now: Date = new Date()): SeasonalMode {
  const month = now.getMonth(); // 0 = Jan, 11 = Dec
  const day = now.getDate();

  if (month === 11 && day >= 20 && day <= 31) {
    return 'christmas';
  }
  if (month === 0 && day === 1) {
    return 'new_year';
  }
  return 'none';
}
