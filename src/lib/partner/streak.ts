const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcMs(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** Whole days from one YYYY-MM-DD date to another (never negative). */
export function daysBetween(from: string, to: string): number {
  return Math.max(0, Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS));
}

/** Shifts a YYYY-MM-DD date by a number of days. */
export function addDays(date: string, days: number): string {
  return new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10);
}

export type PartnerRecovery = { journey: number; current: number; best: number };

type PartnerRecoveryRow = { journey_days: number; current_streak: number; best_streak: number };

/** Whole numbers from partner_recovery(); null when the function returned no row. */
export function toPartnerRecovery(rows: readonly PartnerRecoveryRow[] | null | undefined): PartnerRecovery | null {
  const row = rows?.[0];
  if (!row) return null;
  return { journey: row.journey_days, current: row.current_streak, best: row.best_streak };
}
