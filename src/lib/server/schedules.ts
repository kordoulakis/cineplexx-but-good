/**
 * A whole day's schedule (every cinema), as served by `/api/movies` and used by
 * `/api/ask` to see which films are showing. One cinema failing doesn't fail the
 * day; fully successful days are kept in a small per-isolate memory cache.
 */
import type { CinemaSchedules } from '$lib/models/movie/CinemaSchedules';
import { cinemas } from '$lib/data/cinemas';
import { daysBetween, viennaToday } from '$lib/utils/dates';
import { fetchCinemaMovies } from './cineplexx';

/** Cache lifetime (seconds): today's data changes (availability, sales closing), future days less so. */
const TTL_TODAY = 300;
const TTL_FUTURE = 1800;

/** Cache lifetime for a YYYY-MM-DD date. */
export function scheduleTtl(date: string): number {
	return daysBetween(viennaToday(), date) <= 0 ? TTL_TODAY : TTL_FUTURE;
}

// Complements the edge cache on the upstream fetches; both are best-effort and safe to lose.
const MAX_ENTRIES = 64;
const memoryCache = new Map<string, { expires: number; schedules: CinemaSchedules }>();

function remember(date: string, schedules: CinemaSchedules, ttlSeconds: number) {
	if (memoryCache.size >= MAX_ENTRIES) {
		const oldest = memoryCache.keys().next().value;
		if (oldest !== undefined) memoryCache.delete(oldest);
	}
	memoryCache.set(date, { expires: Date.now() + ttlSeconds * 1000, schedules });
}

/** Every cinema's movies for a (validated) YYYY-MM-DD date; `allOk` is false if any cinema failed. */
export async function loadDaySchedules(
	date: string
): Promise<{ schedules: CinemaSchedules; allOk: boolean }> {
	const cached = memoryCache.get(date);
	if (cached && cached.expires > Date.now()) return { schedules: cached.schedules, allOk: true };

	const ttl = scheduleTtl(date);
	const responses = await Promise.all(
		cinemas.map(async (cinema) => {
			try {
				const data = await fetchCinemaMovies(cinema.id, date, ttl);
				return [cinema.key, { ok: true, data }] as const;
			} catch (err) {
				console.error(
					`Error fetching cinema ${cinema.name}:`,
					err instanceof Error ? err.message : err
				);
				return [cinema.key, { ok: false, error: 'Failed to load showtimes' }] as const;
			}
		})
	);
	const schedules: CinemaSchedules = Object.fromEntries(responses);
	const allOk = responses.every(([, result]) => result.ok);
	// Never let a (partial) failure be cached: the next request should try again.
	if (allOk) remember(date, schedules, ttl);
	return { schedules, allOk };
}
