/** Calendar helpers for weekly reports (weeks run Sunday to Saturday). */

/** A sheet date ("2026-03-03" or "3/3/2026") as a UTC day number, or null if it can't be read. */
export function dayOf(date: string): number | null {
  const iso = date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return Date.UTC(+iso[1], +iso[2] - 1, +iso[3]) / 86400000;
  const us = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (us) {
    const y = us[3].length === 2 ? 2000 + +us[3] : +us[3];
    return Date.UTC(y, +us[1] - 1, +us[2]) / 86400000;
  }
  const t = Date.parse(date);
  return isNaN(t) ? null : Math.floor(t / 86400000);
}

/** The Sunday on or before a day. */
export const weekStart = (day: number) => day - new Date(day * 86400000).getUTCDay();

/** "03/01/26" for a UTC day number. */
export function shortDate(day: number): string {
  const d = new Date(day * 86400000);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${mm}/${dd}/${String(d.getUTCFullYear()).slice(2)}`;
}

/** "20260301" for a UTC day number. */
export function yyyymmddOf(day: number): string {
  const d = new Date(day * 86400000);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** "Sunday, 03/01/26 to Saturday, 03/07/26" */
export const weekLabel = (sunday: number) => `Sunday, ${shortDate(sunday)} to Saturday, ${shortDate(sunday + 6)}`;
