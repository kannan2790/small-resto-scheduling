/** Offset (ms) of a time zone from UTC at a given instant. Uses the built-in ICU data, no libraries. */
export function tzOffsetMs(instantMs: number, timeZone: string): number {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(instantMs)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

/** UTC instant of local midnight for a YYYY-MM-DD date in the given time zone. DST-safe. */
export function localMidnightUtc(date: string, timeZone: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, 0, 0);
  let result = guess - tzOffsetMs(guess, timeZone);
  // Re-check once: the offset at the real instant can differ from the guess near a DST switch.
  result = guess - tzOffsetMs(result, timeZone);
  return result;
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export const ISO_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Week window [start, end) in UTC ms for a week starting at local midnight of `weekStart`. */
export function weekWindow(weekStart: string, timeZone: string): [number, number] {
  return [localMidnightUtc(weekStart, timeZone), localMidnightUtc(addDays(weekStart, 7), timeZone)];
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
