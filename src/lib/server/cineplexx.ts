/**
 * Server-side access to the Cineplexx web API: fetching (with timeout, retries
 * and edge caching) and mapping the raw payload to the trimmed shape the client
 * uses. All interpretation of raw session tags lives in `#lib/utils/sessionTags.ts`.
 */
import type { RawMovie } from '#lib/models/movie/RawMovie.ts';
import type { RawSeatPlan } from '#lib/models/movie/RawSeatPlan.ts';
import type { SeatCount } from '#lib/models/movie/SeatCount.ts';
import type { RawSession } from '#lib/models/movie/RawSession.ts';
import type { TrimmedMovie } from '#lib/models/movie/TrimmedMovie.ts';
import type { TrimmedSession } from '#lib/models/movie/TrimmedSession.ts';
import { getCinemaByApiId, getCinemaBySlug } from '#lib/data/cinemas.ts';
import { resolveScreen } from '#lib/utils/halls.ts';
import { countSeats } from '#lib/utils/seatPlan.ts';
import { slugify } from '#lib/utils/slug.ts';
import {
	availabilityFromStatus,
	detectLanguage,
	detectOv,
	isOnlinePurchasable,
	normalizeTechs,
	titleIndicatesOv
} from '#lib/utils/sessionTags.ts';

const API = 'https://app.cineplexx.at/api/v1';

const RETRIES = 2;
const TIMEOUT_MS = 8000;

function mapSession(s: RawSession, originLanguage: string | null | undefined): TrimmedSession {
	const rawTechs = (s.technologies ?? []).flat().filter((t): t is string => typeof t === 'string');
	const concepts = (Array.isArray(s.conceptAttributesNames) ? s.conceptAttributesNames : []).filter(
		(t): t is string => typeof t === 'string'
	);
	const tags = [...rawTechs, ...concepts];
	const ovType = detectOv(tags, s.screenName);
	const availability = availabilityFromStatus(s.status);
	const cinemaKey = getCinemaByApiId(s.cinemaId)?.key;
	const screens = cinemaKey ? getCinemaBySlug(cinemaKey)?.screens : undefined;
	const hall = screens ? resolveScreen(screens, s.screenName ?? '') : null;
	return {
		id: s.id,
		cinemaId: String(s.cinemaId),
		cinemaName: s.cinemaName,
		screenName: s.screenName ?? '',
		showtime: s.showtime,
		techs: normalizeTechs(tags, s.screenName, hall?.special),
		ovType,
		isOv: ovType !== null,
		language: detectLanguage(tags, ovType, originLanguage),
		availability,
		isPurchasable: isOnlinePurchasable(s.salesChannels, availability)
	};
}

export function mapToTrimmedMovies(raw: RawMovie[]): TrimmedMovie[] {
	return (Array.isArray(raw) ? raw : []).map((movie) => {
		const sessions = (movie.sessions ?? []).map((s) => mapSession(s, movie.originLangCMS));
		const title = (movie.title ?? '').replace(/^\*+/, '').trim();
		const isOv =
			sessions.some((s) => s.isOv) ||
			titleIndicatesOv(movie.title) ||
			titleIndicatesOv(movie.titleOriginalCalculated);

		return {
			id: typeof movie.id === 'string' ? movie.id : slugify(movie.titleOriginalCalculated || title),
			title,
			titleOriginalCalculated: movie.titleOriginalCalculated,
			slug: slugify(movie.titleOriginalCalculated || title),
			startDate: movie.startDate,
			posterImage: movie.posterImage,
			sessions,
			isOv,
			runTime: typeof movie.runTime === 'number' ? movie.runTime : null,
			genres: Array.isArray(movie.genres) ? movie.genres : [],
			directors: Array.isArray(movie.directors) ? movie.directors : [],
			actors: Array.isArray(movie.actors) ? movie.actors : [],
			rating: typeof movie.rating === 'string' ? movie.rating : null,
			descriptionShort:
				typeof movie.descriptionShortCalculated === 'string'
					? movie.descriptionShortCalculated
					: null,
			trailerUrl: movie.trailers?.[0]?.videoUrl ?? null
		};
	});
}

class HttpError extends Error {
	constructor(readonly status: number) {
		super(`HTTP ${status}`);
	}
}

/** Network errors, timeouts, 429 and 5xx are worth retrying; other 4xx are not. */
function isRetryable(err: unknown): boolean {
	if (err instanceof HttpError) return err.status === 429 || err.status >= 500;
	return true;
}

async function fetchJson<T>(url: string, cacheTtl: number): Promise<T> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	try {
		// `cf` asks Cloudflare to cache the upstream response at the edge, so repeated
		// views of the same day don't each hit Cineplexx. Ignored outside Workers.
		const init = {
			signal: controller.signal,
			cf: { cacheTtl, cacheEverything: true }
		} as RequestInit;
		const response = await fetch(url, init);
		if (!response.ok) throw new HttpError(response.status);
		return (await response.json()) as T;
	} finally {
		clearTimeout(timer);
	}
}

async function fetchWithRetry<T>(url: string, cacheTtl: number): Promise<T> {
	let lastError: unknown;
	for (let attempt = 0; attempt <= RETRIES; attempt++) {
		try {
			return await fetchJson<T>(url, cacheTtl);
		} catch (err) {
			lastError = err;
			if (!isRetryable(err) || attempt === RETRIES) break;
			await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** attempt));
		}
	}
	throw lastError;
}

/** One cinema's movies (with sessions) for a YYYY-MM-DD date. */
export async function fetchCinemaMovies(
	cinemaId: number,
	date: string,
	cacheTtl: number
): Promise<TrimmedMovie[]> {
	const url = `${API}/cinemasweb/${cinemaId}/movies?date=${encodeURIComponent(date)}`;
	return mapToTrimmedMovies(await fetchWithRetry<RawMovie[]>(url, cacheTtl));
}

/** Free/total seats for one session, from its live seat plan. */
export async function fetchSeatCount(
	cinemaId: string,
	sessionId: string,
	cacheTtl: number
): Promise<SeatCount> {
	const url = `${API}/seat-plan/${encodeURIComponent(cinemaId)}/${encodeURIComponent(sessionId)}`;
	return countSeats(await fetchWithRetry<RawSeatPlan>(url, cacheTtl));
}
