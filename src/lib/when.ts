/** `by: 'week'` means any time up to that date. */
export type Due = { date: string; by?: 'week' };

const ZONE = 'Asia/Singapore';
const DAY = 86_400_000;

/** The calendar day in Singapore, as a number of days, so days can be compared. */
const dayNumber = (d: Date) => Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(d)) / DAY;
export const shortDate = (d: Date) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, day: 'numeric', month: 'short' }).format(d);

export function dueLabel(due: Due, now: Date): string {
  const date = new Date(`${due.date}T12:00:00+08:00`);
  const days = dayNumber(date) - dayNumber(now);
  if (days < 0) return 'Overdue';
  if (due.by === 'week') return 'This week';
  if (days === 0) return 'Today';
  return days === 1 ? 'Tomorrow' : shortDate(date);
}

/** Such as "at 09:42", or "on 21 Dec" for another day. */
export function savedLabel(at: string, now: Date): string {
  const then = new Date(at);
  if (dayNumber(then) !== dayNumber(now)) return `on ${shortDate(then)}`;
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' }).format(then);
  return `at ${time}`;
}

/** "Today", "Yesterday" or "16 Dec". */
export function dayLabel(at: string, now: Date): string {
  const then = new Date(at);
  const days = dayNumber(now) - dayNumber(then);
  if (days <= 0) return 'Today';
  return days === 1 ? 'Yesterday' : shortDate(then);
}

export function agoLabel(at: string, now: Date): string {
  const then = new Date(at);
  if (dayNumber(then) < dayNumber(now)) return dayLabel(at, now);
  const minutes = Math.max(1, Math.floor((now.getTime() - then.getTime()) / 60_000));
  return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} h ago`;
}
