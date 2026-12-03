/**
 * Time zone handling. Instants are stored as UTC ISO strings; the IANA zone is stored alongside
 * so they can be displayed (and recurring hour windows evaluated) in the local time zone.
 */

export function isValidTimeZone(tz: string): boolean {
  try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return true; } catch { return false; }
}

type Parts = { y: number; mo: number; d: number; h: number; mi: number; s: number; wd: number };

const formatters=new Map<string,Intl.DateTimeFormat>();
function partsInZone(ms: number, tz: string): Parts {
  let f=formatters.get(tz);
  if(!f) {
    f=new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
    if(formatters.size>=512) formatters.clear();
    formatters.set(tz,f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour, mi: +p.minute, s: +p.second, wd };
}

/** Offset (ms) of `tz` from UTC at instant `ms`. */
function offsetAt(ms: number, tz: string): number {
  const p = partsInZone(ms, tz);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}

/**
 * Convert a wall-clock local time ("2026-03-29T02:30") in `tz` to a UTC instant.
 *  - Nonexistent local times (spring-forward gap) resolve FORWARD by the gap, i.e. to the first valid instant after it.
 *  - Ambiguous local times (autumn-back overlap) resolve to the FIRST (earlier, still-summer-time) occurrence.
 */
export function zonedLocalToUtc(local: string, tz: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(local);
  if (!m) throw new Error('Invalid local date-time');
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
  // Candidate offsets just before and just after the wall time bracket any transition.
  const offBefore = offsetAt(wall - 36 * 3600_000, tz);
  const offAfter = offsetAt(wall + 36 * 3600_000, tz);
  const candidates = [...new Set([offBefore, offAfter])].map((off) => wall - off).filter((utc) => {
    // A candidate is valid when converting back yields the same wall time.
    const p = partsInZone(utc, tz);
    return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) === wall;
  });
  if (candidates.length === 0) {
    // Gap: use the offset in force before the transition, which lands after the gap.
    return new Date(wall - offBefore);
  }
  return new Date(Math.min(...candidates));
}

export function formatInZone(iso: string | number | Date, tz: string, locale = 'en-GB'): string {
  return new Intl.DateTimeFormat(locale, { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

/** Daily display window in local time. `start`/`end` are "HH:MM"; windows may wrap past midnight (e.g. 22:00–02:00). */
export type HourWindow = { start: string; end: string; days?: number[] };

const toMinutes = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** Is `at` inside any window when read in `tz`? `days` use 0 = Sunday. An empty list means "always". */
export function inHourWindows(at: Date | number, tz: string, windows: HourWindow[]): boolean {
  if (windows.length === 0) return true;
  const p = partsInZone(+at, tz);
  const minute = p.h * 60 + p.mi;
  return windows.some((w) => {
    const s = toMinutes(w.start);
    const e = toMinutes(w.end);
    const dayOk = (d: number) => !w.days || w.days.length === 0 || w.days.includes(d);
    if (s === e) return dayOk(p.wd); // 24h window
    if (s < e) return dayOk(p.wd) && minute >= s && minute < e;
    // Wraps midnight: the late part belongs to the start day, the early part to the next day.
    return (minute >= s && dayOk(p.wd)) || (minute < e && dayOk((p.wd + 6) % 7));
  });
}
