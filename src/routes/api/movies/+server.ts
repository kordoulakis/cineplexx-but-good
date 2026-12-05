import type { RequestHandler } from '@sveltejs/kit';
import { json } from '@sveltejs/kit';
import type { CinemaSchedules } from '$lib/models/movie/CinemaSchedules';
import { cinemas } from '$lib/data/cinemas';
import { fetchCinemaMovies } from '$lib/server/cineplexx';
import { daysBetween, isValidDate, MAX_DAYS_AHEAD, viennaToday } from '$lib/utils/dates';

/** Cache lifetime (seconds): today's data changes (availability, sales closing), future days less so. */
const TTL_TODAY = 300;
const TTL_FUTURE = 1800;

// Per-isolate memory cache of fully successful responses. Complements the edge cache on
// the upstream fetches; both are best-effort and safe to lose at any time.
const MAX_ENTRIES = 64;
const memoryCache = new Map<string, { expires: number; body: CinemaSchedules }>();

function remember(date: string, body: CinemaSchedules, ttlSeconds: number) {
	if (memoryCache.size >= MAX_ENTRIES) {
		const oldest = memoryCache.keys().next().value;
		if (oldest !== undefined) memoryCache.delete(oldest);
	}
	memoryCache.set(date, { expires: Date.now() + ttlSeconds * 1000, body });
}

export const GET: RequestHandler = async ({ url }) => {
	const date = url.searchParams.get('date');
	if (!isValidDate(date)) {
		return json({ error: 'A valid date parameter is required (YYYY-MM-DD)' }, { status: 400 });
	}

	// Allow yesterday as slack for clocks around midnight; reject everything else outside the window.
	const offset = daysBetween(viennaToday(), date);
	if (offset < -1 || offset > MAX_DAYS_AHEAD) {
		return json({ error: `Date must be within the next ${MAX_DAYS_AHEAD} days` }, { status: 400 });
	}
	const ttl = offset <= 0 ? TTL_TODAY : TTL_FUTURE;

	const cached = memoryCache.get(date);
	if (cached && cached.expires > Date.now()) {
		return json(cached.body, { headers: { 'Cache-Control': `public, max-age=${ttl}` } });
	}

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
	return json(schedules, {
		headers: { 'Cache-Control': allOk ? `public, max-age=${ttl}` : 'no-store' }
	});
};
