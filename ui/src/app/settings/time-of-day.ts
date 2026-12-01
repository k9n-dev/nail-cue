/** Conversion between minutes after midnight and the "HH:MM" value of `<input type="time">`. */
export function minutesToTime(minutes: number): string {
  const m = Math.min(1439, Math.max(0, Math.round(minutes)));
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Returns null for anything that is not a valid "HH:MM" value (e.g. an empty input). */
export function timeToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h <= 23 && m <= 59 ? h * 60 + m : null;
}
