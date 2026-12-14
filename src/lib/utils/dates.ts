/**
 * Date helpers pinned to the cinemas' timezone (Europe/Vienna).
 *
 * "Today", day stepping and showtime formatting must agree between the server
 * (UTC on Cloudflare), the browser, and visitors whose device is set to another
 * timezone, so nothing here uses the device clock's timezone or
 * `Date#toISOString()` (which is UTC). Calendar dates travel as plain
 * `YYYY-MM-DD` strings and all arithmetic is done on `CalendarDate`s, which is
 * immune to daylight-saving jumps.
 */
import { fromAbsolute, parseDate, toCalendarDate, today } from '@internationalized/date';

export const CINEMA_TIMEZONE = 'Europe/Vienna';

/** Furthest day ahead the app offers / the API proxies (schedules are rarely published further). */
export const MAX_DAYS_AHEAD = 90;

/** Longest date range (in days, both ends included) the home page loads at once. */
export const MAX_RANGE_DAYS = 7;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in Vienna as YYYY-MM-DD, or the Vienna date at the given instant. */
export function viennaToday(nowMs?: number): string {
	if (nowMs === undefined) return today(CINEMA_TIMEZONE).toString();
	return toCalendarDate(fromAbsolute(nowMs, CINEMA_TIMEZONE)).toString();
}

/** True only for a real calendar date in YYYY-MM-DD form (rejects 2026-13-45, 2026-02-30). */
export function isValidDate(value: string | null | undefined): value is string {
	if (!value || !DATE_RE.test(value)) return false;
	try {
		parseDate(value);
		return true;
	} catch {
		return false;
	}
}

/** Shift a YYYY-MM-DD date by whole calendar days. */
export function addDays(date: string, days: number): string {
	return parseDate(date).add({ days }).toString();
}

/** Number of calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
	return parseDate(to).compare(parseDate(from));
}

/** Every date from `from` to `to`, both included (empty when `to` is before `from`). */
export function dateRange(from: string, to: string): string[] {
	const length = daysBetween(from, to) + 1;
	return Array.from({ length: Math.max(0, length) }, (_, i) => addDays(from, i));
}

// Formatters are created once; Intl formatter construction is comparatively slow.
const timeFormat = new Intl.DateTimeFormat('en-GB', {
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23',
	timeZone: CINEMA_TIMEZONE
});
// Calendar dates are formatted at UTC noon in UTC, so the device timezone can never shift the day.
const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
const dayMonthFormat = new Intl.DateTimeFormat('en-GB', {
	day: 'numeric',
	month: 'short',
	timeZone: 'UTC'
});
const longDateFormat = new Intl.DateTimeFormat('en-GB', {
	day: 'numeric',
	month: 'long',
	year: 'numeric',
	timeZone: 'UTC'
});

const utcNoon = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00Z`);

/** Showtime (ISO datetime with offset) as Vienna wall-clock HH:MM. */
export function formatTime(isoString: string): string {
	const date = new Date(isoString);
	return Number.isNaN(date.getTime()) ? '' : timeFormat.format(date);
}

/** "Mon" */
export function formatWeekday(date: string): string {
	return weekdayFormat.format(utcNoon(date));
}

/** "6 Dec" */
export function formatDayMonth(date: string): string {
	return dayMonthFormat.format(utcNoon(date));
}

/** "Sat 6 Dec" */
export function formatShortDate(date: string): string {
	return `${formatWeekday(date)} ${formatDayMonth(date)}`;
}

/** "6 December 2026". Accepts YYYY-MM-DD or an ISO datetime (only the date part is used). */
export function formatLongDate(date: string): string | null {
	return isValidDate(date.slice(0, 10)) ? longDateFormat.format(utcNoon(date)) : null;
}

/** "Today" / "Tomorrow" relative to `todayDate`, otherwise "Sat 6 Dec". */
export function formatDateLabel(date: string, todayDate: string): string {
	const offset = daysBetween(todayDate, date);
	if (offset === 0) return 'Today';
	if (offset === 1) return 'Tomorrow';
	return formatShortDate(date);
}

/** Epoch milliseconds of a showtime, or NaN if it can't be parsed. */
export function showtimeMs(isoString: string): number {
	return Date.parse(isoString);
}
