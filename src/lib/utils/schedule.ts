/**
 * Pure view computations over a day's schedule, shared by the home page views
 * and the detail pages. Keeping them here (not in components) means the
 * "next available date" search evaluates exactly the same rules as the UI.
 */
import type { CinemaSchedules } from '#lib/models/movie/CinemaSchedules.ts';
import type { FetchResult } from '#lib/models/api/FetchResult.ts';
import type { NowItem } from '#lib/models/movie/NowItem.ts';
import type { Tech } from '#lib/models/movie/SessionTags.ts';
import type { TrimmedMovie } from '#lib/models/movie/TrimmedMovie.ts';
import type { TrimmedSession } from '#lib/models/movie/TrimmedSession.ts';
import type { SortMode } from '#lib/models/filter/ViewMode.ts';
import type { WhereClause } from '#lib/models/filter/WhereClause.ts';
import { cinemas } from '#lib/data/cinemas.ts';
import { showtimeMs } from './dates';
import { matchesQuery, mergeMoviesBySlug, sessionMatchesFilters } from './filters';
import { isPastSession, sortByShowtime } from './sessions';
import { TECHS } from './sessionTags';

export interface ScheduleFilters {
	cinemas: string[];
	showOnlyOv: boolean;
	selectedTechs: Tech[];
	/** Cinema + tech alternatives (replace `selectedTechs` when non-empty; see `sessionMatchesFilters`). */
	where?: WhereClause[];
	query: string;
}

/** A movie plus the sessions that survive the active filters (chronological). */
export type FilteredMovie = TrimmedMovie & { filteredSessions: TrimmedSession[] };

export interface CinemaSection {
	cinemaKey: string;
	result: FetchResult<TrimmedMovie[]>;
	movies: FilteredMovie[];
}

function applyFilters(movie: TrimmedMovie, filters: ScheduleFilters): FilteredMovie | null {
	if (!matchesQuery(movie, filters.query)) return null;
	const filteredSessions = sortByShowtime(
		movie.sessions.filter((s) => sessionMatchesFilters(s, filters))
	);
	return filteredSessions.length > 0 ? { ...movie, filteredSessions } : null;
}

/** One section per selected cinema (in schedule order) with its matching movies. */
export function filterByCinema(sched: CinemaSchedules, filters: ScheduleFilters): CinemaSection[] {
	return cinemas
		.filter((c) => filters.cinemas.includes(c.key) && sched[c.key])
		.map((c) => {
			const result = sched[c.key];
			const movies = result.ok
				? result.data
						.map((m) => applyFilters(m, filters))
						.filter((m): m is FilteredMovie => m !== null)
				: [];
			return { cinemaKey: c.key, result, movies };
		});
}

/** Every matching film across the selected cinemas, merged into one entry per film. */
export function filterByMovie(sched: CinemaSchedules, filters: ScheduleFilters): FilteredMovie[] {
	return mergeMoviesBySlug(sched, filters.cinemas)
		.map((m) => applyFilters(m, filters))
		.filter((m): m is FilteredMovie => m !== null);
}

/** Start time of the next session that hasn't passed yet (Infinity if none). */
function nextUpcoming(movie: FilteredMovie, nowMs: number): number {
	const next = movie.filteredSessions.find((s) => !isPastSession(s, nowMs));
	return next ? showtimeMs(next.showtime) : Infinity;
}

/** Order movies by next upcoming showtime (films with only past showtimes last) or by title. */
export function sortMovies<T extends FilteredMovie>(
	movies: T[],
	mode: SortMode,
	nowMs: number
): T[] {
	const byTitle = (a: T, b: T) => a.title.localeCompare(b.title);
	if (mode === 'title') return [...movies].sort(byTitle);
	return [...movies].sort((a, b) => {
		const diff = nextUpcoming(a, nowMs) - nextUpcoming(b, nowMs);
		return Number.isNaN(diff) || diff === 0 ? byTitle(a, b) : diff;
	});
}

export function countShowtimes(movies: FilteredMovie[]): number {
	return movies.reduce((sum, m) => sum + m.filteredSessions.length, 0);
}

/** Does anything on this day match the filters? */
export function hasMatches(sched: CinemaSchedules, filters: ScheduleFilters): boolean {
	return filterByCinema(sched, filters).some((s) => s.movies.length > 0);
}

/** True when every cinema loaded fine but nothing is scheduled (e.g. beyond the published range). */
export function isEmptySchedule(sched: CinemaSchedules): boolean {
	const results = Object.values(sched);
	return results.length > 0 && results.every((r) => r.ok && r.data.length === 0);
}

/** Technologies that occur at the given cinemas on this day (canonical order). */
export function availableTechs(sched: CinemaSchedules, cinemaKeys: string[]): Tech[] {
	const present = new Set<Tech>();
	for (const key of cinemaKeys) {
		const result = sched[key];
		if (!result?.ok) continue;
		for (const movie of result.data) {
			for (const session of movie.sessions) session.techs.forEach((t) => present.add(t));
		}
	}
	return TECHS.filter((t) => present.has(t));
}

/**
 * Combine several days' schedules into one, so the views can show a date range
 * as if it were a single day: per cinema, each film's sessions from every day
 * are concatenated. A cinema that failed on any of the days counts as failed
 * (its list would be silently incomplete otherwise).
 */
export function mergeScheduleDays(days: CinemaSchedules[]): CinemaSchedules {
	if (days.length === 1) return days[0];
	const merged: CinemaSchedules = {};
	const keys = new Set(days.flatMap((day) => Object.keys(day)));
	for (const key of keys) {
		const results = days.map((day) => day[key]).filter((r) => r !== undefined);
		const failed = results.find((r) => !r.ok);
		if (failed) {
			merged[key] = failed;
			continue;
		}
		const byId = new Map<string, TrimmedMovie>();
		for (const result of results) {
			if (!result.ok) continue;
			for (const movie of result.data) {
				const existing = byId.get(movie.id);
				byId.set(
					movie.id,
					existing ? { ...existing, sessions: [...existing.sessions, ...movie.sessions] } : movie
				);
			}
		}
		merged[key] = { ok: true, data: [...byId.values()] };
	}
	return merged;
}

export const NOW_WINDOW_AHEAD_MS = 6 * 60 * 60 * 1000; // surface sessions up to 6h out
export const NOW_WINDOW_BEHIND_MS = 15 * 60 * 1000; // ...plus ones that just started

/** Sessions starting within the "Now & soon" window, chronologically. */
export function nowItems(
	sched: CinemaSchedules,
	filters: ScheduleFilters,
	nowMs: number
): NowItem[] {
	const items: NowItem[] = [];
	for (const section of filterByCinema(sched, filters)) {
		for (const movie of section.movies) {
			for (const session of movie.filteredSessions) {
				const t = showtimeMs(session.showtime);
				if (t >= nowMs - NOW_WINDOW_BEHIND_MS && t <= nowMs + NOW_WINDOW_AHEAD_MS) {
					items.push({ movie, session, t });
				}
			}
		}
	}
	return items.sort((a, b) => a.t - b.t);
}
