/**
 * Client-side access to `/api/movies`: one shared, reactive per-date cache with
 * in-flight de-duplication, a `ScheduleResource` that tracks a date and ignores
 * out-of-date responses, and helpers for prefetching and "next date" searches.
 */
import { untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import type { CinemaSchedules } from '$lib/models/movie/CinemaSchedules';
import { addDays, daysBetween, MAX_DAYS_AHEAD, viennaToday } from '$lib/utils/dates';
import { isEmptySchedule } from '$lib/utils/schedule';

interface Entry {
	data: CinemaSchedules;
	fetchedAt: number;
}

const cache = new SvelteMap<string, Entry>();
const inflight: Record<string, Promise<CinemaSchedules> | undefined> = {};

/** Client cache lifetime: availability changes during the day, future days rarely. */
const ttlFor = (date: string) => (date === viennaToday() ? 5 : 30) * 60 * 1000;
const isFresh = (entry: Entry, date: string) => Date.now() - entry.fetchedAt < ttlFor(date);
const isComplete = (data: CinemaSchedules) => Object.values(data).every((r) => r.ok);

/** The cached (possibly stale) schedule for a date. Reactive: re-runs readers when it loads. */
export function peekSchedule(date: string): CinemaSchedules | undefined {
	return cache.get(date)?.data;
}

/** Fetch a date's schedule, reusing fresh cache entries and requests already in flight. */
export function loadSchedule(date: string, { force = false } = {}): Promise<CinemaSchedules> {
	const entry = untrack(() => cache.get(date));
	if (!force && entry && isFresh(entry, date)) return Promise.resolve(entry.data);
	const pending = inflight[date];
	if (!force && pending) return pending;

	const request = (async () => {
		const response = await fetch(`/api/movies?date=${encodeURIComponent(date)}`);
		if (!response.ok) throw new Error(`Failed to fetch showtimes (HTTP ${response.status})`);
		const data = (await response.json()) as CinemaSchedules;
		// Partial days (a cinema failed) are kept for display but marked stale, so the
		// next load retries them instead of serving the failure from cache.
		cache.set(date, { data, fetchedAt: isComplete(data) ? Date.now() : 0 });
		return data;
	})();
	inflight[date] = request;
	request
		.finally(() => {
			if (inflight[date] === request) delete inflight[date];
		})
		.catch(() => {});
	return request;
}

/** Warm the cache for the given dates, one request at a time, in the background. */
export async function prefetchSchedules(dates: string[], signal?: AbortSignal): Promise<void> {
	for (const date of dates) {
		if (signal?.aborted) return;
		await loadSchedule(date).catch(() => {});
	}
}

/**
 * The first date after `from` whose schedule satisfies `predicate`, probing day
 * by day. Stops early after a few completely empty days (the end of the
 * published schedule), at `horizonDays`, or when `signal` aborts.
 */
export async function findNextMatchingDate(
	from: string,
	predicate: (schedule: CinemaSchedules) => boolean,
	{ horizonDays = 60, signal }: { horizonDays?: number; signal?: AbortSignal } = {}
): Promise<string | null> {
	const today = viennaToday();
	let emptyStreak = 0;
	let date = from;
	for (let i = 0; i < horizonDays; i++) {
		date = addDays(date, 1);
		if (signal?.aborted || daysBetween(today, date) > MAX_DAYS_AHEAD) return null;
		try {
			const schedule = await loadSchedule(date);
			if (signal?.aborted) return null;
			if (predicate(schedule)) return date;
			emptyStreak = isEmptySchedule(schedule) ? emptyStreak + 1 : 0;
			if (emptyStreak >= 3) return null;
		} catch {
			// A failed day doesn't end the search; keep probing.
		}
	}
	return null;
}

/**
 * Reactive schedule for whatever date `getDate` returns (`null` = load nothing).
 * Switching dates shows cached data instantly; otherwise `data` is cleared while
 * loading. Responses for a date that is no longer selected are discarded, so
 * rapid date changes can never leave the wrong day on screen.
 */
export class ScheduleResource {
	data = $state<CinemaSchedules | null>(null);
	loading = $state(true);
	error = $state<string | null>(null);

	#getDate: () => string | null;
	#token = 0;

	constructor(getDate: () => string | null) {
		this.#getDate = getDate;
		$effect(() => {
			const date = getDate();
			untrack(() => void this.#load(date, false));
		});
	}

	/** True when some cinemas failed to load (the others are still shown). */
	get partial(): boolean {
		return !!this.data && !isComplete(this.data);
	}

	/** Refetch the current date, bypassing the client cache (used by Retry buttons). */
	reload(): void {
		void this.#load(untrack(this.#getDate), true);
	}

	async #load(date: string | null, force: boolean) {
		const token = ++this.#token;
		if (date === null) {
			this.data = null;
			this.error = null;
			this.loading = false;
			return;
		}
		const cached = untrack(() => cache.get(date));
		if (cached && !force) {
			this.data = cached.data;
			this.error = null;
			this.loading = false;
			if (isFresh(cached, date)) return;
			// Stale: keep showing it and refresh quietly below.
		} else {
			if (!force) this.data = null;
			this.loading = true;
			this.error = null;
		}

		try {
			const data = await loadSchedule(date, { force });
			if (token !== this.#token) return;
			this.data = data;
			this.error = null;
		} catch (err) {
			if (token !== this.#token) return;
			console.error('Showtimes fetch failed:', err);
			if (!this.data) this.error = 'Cineplexx didn’t respond. Please try again in a moment.';
		} finally {
			if (token === this.#token) this.loading = false;
		}
	}
}
