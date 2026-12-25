/**
 * Utilitários puros de data local (YYYY-MM-DD), evitando deslocamentos por UTC.
 */

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayLocalDate(): string {
  return formatLocalDate(new Date());
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0, 0);
}

export function addDaysLocal(dateStr: string, days: number): string {
  const date = parseLocalDate(dateStr);
  date.setDate(date.getDate() + days);
  return formatLocalDate(date);
}

export function diffDaysLocal(a: string, b: string): number {
  const dateA = parseLocalDate(a);
  const dateB = parseLocalDate(b);
  const msPerDay = 86_400_000;
  return Math.round((dateA.getTime() - dateB.getTime()) / msPerDay);
}

/** Retorna segunda-feira da semana local de `dateStr`. */
export function getWeekStartLocal(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  const day = date.getDay(); // 0=dom .. 6=sab
  const diffToMonday = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diffToMonday);
  return formatLocalDate(date);
}

export function getWeekdayLocal(dateStr: string): number {
  return parseLocalDate(dateStr).getDay();
}

export function formatShortPtBr(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}
