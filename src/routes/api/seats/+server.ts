import type { RequestHandler } from '@sveltejs/kit';
import { json } from '@sveltejs/kit';
import type { SeatCount } from '$lib/models/movie/SeatCount';
import type { SeatCounts } from '$lib/models/movie/SeatCounts';
import { getCinemaByApiId } from '$lib/data/cinemas';
import { fetchSeatCount } from '$lib/server/cineplexx';

/** Seat counts change as people book, so they're only reused for a few minutes. */
const TTL = 300;
/** Most session ids accepted per request, and upstream seat-plan calls run at once. */
const MAX_IDS = 24;
const CONCURRENCY = 4;

// Per-isolate memory cache of successful lookups; best-effort, like the edge cache.
const MAX_ENTRIES = 2000;
const memoryCache = new Map<string, { expires: number; value: SeatCount }>();

function remember(id: string, value: SeatCount) {
	if (memoryCache.size >= MAX_ENTRIES) {
		const oldest = memoryCache.keys().next().value;
		if (oldest !== undefined) memoryCache.delete(oldest);
	}
	memoryCache.set(id, { expires: Date.now() + TTL * 1000, value });
}

/** A session id is `{cinemaId}-{sessionId}`, e.g. `1001-118310`, for a cinema we show. */
function parseId(id: string): { cinemaId: string; sessionId: string } | null {
	const match = /^(\d{1,6})-(\d{1,12})$/.exec(id);
	if (!match || !getCinemaByApiId(match[1])) return null;
	return { cinemaId: match[1], sessionId: match[2] };
}

async function lookup(id: string): Promise<SeatCount | null> {
	const cached = memoryCache.get(id);
	if (cached && cached.expires > Date.now()) return cached.value;
	const parsed = parseId(id);
	if (!parsed) return null;
	try {
		const value = await fetchSeatCount(parsed.cinemaId, parsed.sessionId, TTL);
		// An empty plan means Cineplexx sent nothing usable; treat it as a failed lookup.
		if (value.total === 0) return null;
		remember(id, value);
		return value;
	} catch (err) {
		console.error(`Error fetching seat plan ${id}:`, err instanceof Error ? err.message : err);
		return null;
	}
}

export const GET: RequestHandler = async ({ url }) => {
	const ids = [
		...new Set(
			(url.searchParams.get('ids') ?? '')
				.split(',')
				.map((id) => id.trim())
				.filter(Boolean)
		)
	];
	if (ids.length === 0 || ids.length > MAX_IDS || !ids.every((id) => parseId(id))) {
		return json(
			{ error: `ids must be 1–${MAX_IDS} comma-separated session ids (cinemaId-sessionId)` },
			{ status: 400 }
		);
	}

	const results: SeatCounts = {};
	let next = 0;
	const worker = async () => {
		while (next < ids.length) {
			const id = ids[next++];
			results[id] = await lookup(id);
		}
	};
	await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, worker));

	const allOk = ids.every((id) => results[id] !== null);
	return json(results, {
		headers: { 'Cache-Control': allOk ? `public, max-age=${TTL}` : 'no-store' }
	});
};
