/**
 * A day's schedule, as served by `/api/movies` and used by `/api/ask` to see
 * which films are showing. One cinema failing doesn't fail the day; successful
 * cinema-days are kept in a small per-isolate memory cache shared by both.
 */
import type { CinemaSchedules } from '#lib/models/movie/CinemaSchedules.ts';
import type { TrimmedMovie } from '#lib/models/movie/TrimmedMovie.ts';
import { allCinemaKeys, getScheduleCinema } from '#lib/data/cinemas.ts';
import { daysBetween, viennaToday } from '#lib/utils/dates.ts';
import { fetchCinemaMovies } from './cineplexx';

/** Cache lifetime (seconds): today's data changes (availability, sales closing), future days less so. */
const TTL_TODAY = 300;
const TTL_FUTURE = 1800;

/** Cache lifetime for a YYYY-MM-DD date. */
export function scheduleTtl(date: string): number {
	return daysBetween(viennaToday(), date) <= 0 ? TTL_TODAY : TTL_FUTURE;
}

// Complements the edge cache on the upstream fetches; both are best-effort and safe to lose.
// Keyed by `date:cinema`, so a search that needs one cinema doesn't fetch all four.
const MAX_ENTRIES = 256;
const memoryCache = new Map<string, { expires: number; movies: TrimmedMovie[] }>();

function remember(key: string, movies: TrimmedMovie[], ttlSeconds: number) {
	if (memoryCache.size >= MAX_ENTRIES) {
		const oldest = memoryCache.keys().next().value;
		if (oldest !== undefined) memoryCache.delete(oldest);
	}
	memoryCache.set(key, { expires: Date.now() + ttlSeconds * 1000, movies });
}

/**
 * The given cinemas' movies for a (validated) YYYY-MM-DD date (all cinemas by
 * default); `allOk` is false if any of them failed. Failures are never cached.
 */
export async function loadDaySchedules(
	date: string,
	cinemaKeys: readonly string[] = allCinemaKeys
): Promise<{ schedules: CinemaSchedules; allOk: boolean }> {
	const ttl = scheduleTtl(date);
	const responses = await Promise.all(
		cinemaKeys.map(async (key) => {
			const cacheKey = `${date}:${key}`;
			const cached = memoryCache.get(cacheKey);
			if (cached && cached.expires > Date.now()) {
				return [key, { ok: true, data: cached.movies }] as const;
			}
			const cinema = getScheduleCinema(key);
			try {
				if (!cinema) throw new Error(`Unknown cinema ${key}`);
				const data = await fetchCinemaMovies(cinema.id, date, ttl);
				remember(cacheKey, data, ttl);
				return [key, { ok: true, data }] as const;
			} catch (err) {
				console.error(
					`Error fetching cinema ${cinema?.name ?? key}:`,
					err instanceof Error ? err.message : err
				);
				return [key, { ok: false, error: 'Failed to load showtimes' }] as const;
			}
		})
	);
	const schedules: CinemaSchedules = Object.fromEntries(responses);
	return { schedules, allOk: responses.every(([, result]) => result.ok) };
}
