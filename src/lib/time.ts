/** The help desk works on Italian time, wherever the server is. */
const ZONE = "Europe/Rome";

const format = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, ...options }).format(date);

/** "2026-12-30" */
export const dayOf = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(date);

/** "09:05" */
export const clock = (date: Date) => format(date, { hour: "2-digit", minute: "2-digit" });

export const weekday = (date: Date) => format(date, { weekday: "long" });

/** "12 Nov", from a plain date such as "2026-11-12" */
export const shortDate = (day: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(day));

export function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Today: "09:05". This week: "Mon". Older: "12 Nov". */
export function when(date: Date, now: Date) {
  const day = dayOf(date);
  const today = dayOf(now);
  if (day === today) return clock(date);
  if (day > addDays(today, -7)) return format(date, { weekday: "short" });
  return shortDate(day);
}

/** Turns a day and an Italian clock time into an exact moment. */
export function romeTime(day: string, time: string) {
  const asUtc = new Date(`${day}T${time}:00Z`);
  const shown = new Date(`${dayOf(asUtc)}T${clock(asUtc)}:00Z`);
  return new Date(asUtc.getTime() - (shown.getTime() - asUtc.getTime()));
}
