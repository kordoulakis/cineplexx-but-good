/**
 * Movie/session filtering and merging shared by every view (by cinema, by
 * movie, now & soon, movie and cinema detail pages), so the OV / tech / search
 * semantics stay identical everywhere.
 */
import type { TrimmedMovie } from '#lib/models/movie/TrimmedMovie.ts';
import type { TrimmedSession } from '#lib/models/movie/TrimmedSession.ts';
import type { CinemaSchedules } from '#lib/models/movie/CinemaSchedules.ts';
import type { SessionFilterOptions } from '#lib/models/filter/SessionFilterOptions.ts';
import type { WhereClause } from '#lib/models/filter/WhereClause.ts';
import { allCinemaKeys, getCinemaByApiId } from '#lib/data/cinemas.ts';

/** Does a single session pass the active OV + technology (or cinema + technology) filters? */
export function sessionMatchesFilters(
	session: TrimmedSession,
	{ showOnlyOv, selectedTechs, where = [] }: SessionFilterOptions
): boolean {
	if (showOnlyOv && !session.isOv) return false;
	if (where.length > 0) return sessionMatchesWhere(session, where);
	return selectedTechs.every((tech) => session.techs.includes(tech));
}

/** Is the session at one clause's cinema, with all of that clause's techs? */
export function sessionMatchesWhere(session: TrimmedSession, where: WhereClause[]): boolean {
	const cinema = getCinemaByApiId(session.cinemaId)?.key;
	return where.some(
		(clause) =>
			clause.cinema === cinema && clause.techs.every((tech) => session.techs.includes(tech))
	);
}

/** The cinemas the clauses refer to, in schedule order. */
export function clauseCinemas(where: WhereClause[]): string[] {
	return allCinemaKeys.filter((key) => where.some((clause) => clause.cinema === key));
}

// Strip everything but letters/digits so "spiderman" matches "Spider-Man" and
// "amelie" matches "Amélie".
export const normalizeForSearch = (value: string) =>
	value
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '');

/** Title / original-title search. Empty queries match everything. */
export function matchesQuery(movie: TrimmedMovie, query: string): boolean {
	const needle = normalizeForSearch(query);
	if (!needle) return true;
	return normalizeForSearch(`${movie.title} ${movie.titleOriginalCalculated ?? ''}`).includes(
		needle
	);
}

/**
 * Is this entry the film's main listing? Language variants such as
 * "Michael - ukrainische Fassung" share the original title (and thus the slug)
 * with the main film but carry a different title.
 */
const isMainListing = (movie: TrimmedMovie) =>
	!movie.titleOriginalCalculated ||
	normalizeForSearch(movie.title) === normalizeForSearch(movie.titleOriginalCalculated);

/** Pick which of two listings of the same film supplies the shared metadata. */
export function preferredListing(current: TrimmedMovie, candidate: TrimmedMovie): TrimmedMovie {
	return !isMainListing(current) && isMainListing(candidate) ? candidate : current;
}

/** Merge several listings of one film: all sessions, OV if any listing is, best metadata. */
export function mergeListings(listings: TrimmedMovie[]): TrimmedMovie | null {
	if (listings.length === 0) return null;
	const meta = listings.reduce(preferredListing);
	return {
		...meta,
		isOv: listings.some((m) => m.isOv),
		sessions: listings.flatMap((m) => m.sessions)
	};
}

/**
 * Collapse the per-cinema schedule into one movie list keyed by slug. A film
 * playing at several cinemas (or in several language versions) appears once,
 * with every matching session. Sorted by title.
 */
export function mergeMoviesBySlug(
	schedules: CinemaSchedules,
	selectedCinemas: string[]
): TrimmedMovie[] {
	const bySlug = new Map<string, TrimmedMovie[]>();
	for (const [cinemaKey, result] of Object.entries(schedules)) {
		if (!selectedCinemas.includes(cinemaKey) || !result.ok) continue;
		for (const movie of result.data) {
			const list = bySlug.get(movie.slug) ?? [];
			list.push(movie);
			bySlug.set(movie.slug, list);
		}
	}
	return [...bySlug.values()]
		.map(mergeListings)
		.filter((m): m is TrimmedMovie => m !== null)
		.sort((a, b) => a.title.localeCompare(b.title));
}
