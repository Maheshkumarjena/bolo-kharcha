import { format, subDays, addDays } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';

export const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns today's date string in YYYY-MM-DD in IST timezone.
 */
export function getTodayIST(): string {
  const now = new Date();
  const zonedNow = toZonedTime(now, IST_TIMEZONE);
  return format(zonedNow, 'yyyy-MM-dd');
}

/**
 * Returns current weekday name in IST (e.g. "Monday", "Saturday").
 */
export function getWeekdayIST(): string {
  const now = new Date();
  const zonedNow = toZonedTime(now, IST_TIMEZONE);
  return format(zonedNow, 'EEEE');
}

/**
 * Format a YYYY-MM-DD date string into a user friendly string.
 * Example: today -> "Today, 3 Oct", yesterday -> "Yesterday", etc.
 */
export function formatFriendlyDate(dateStr: string): string {
  const today = getTodayIST();
  if (dateStr === today) return 'Today';

  const dateObj = new Date(dateStr + 'T00:00:00');
  const todayObj = new Date(today + 'T00:00:00');

  const diffTime = todayObj.getTime() - dateObj.getTime();
  const diffDays = Math.round(diffTime / (1000 * 3600 * 24));

  if (diffDays === 1) return 'Yesterday';
  if (diffDays === 2) return 'Day Before Yesterday (Parso)';

  return format(dateObj, 'dd MMM yyyy');
}
