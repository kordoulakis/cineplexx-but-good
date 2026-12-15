/**
 * Shared helpers for individual movie sessions (showtimes). Tag interpretation
 * (techs, OV, language, availability) happens once on the server, in
 * `sessionTags.ts`; these helpers only work with the normalised fields.
 */
import type { TrimmedSession } from '#lib/models/movie/TrimmedSession.ts';
import { cinemas, getCinemaByApiId } from '#lib/data/cinemas.ts';
import { showtimeMs, viennaToday } from './dates';

/**
 * How long after its start a session still counts as current: cinemas run ~15
 * minutes of trailers first, so it is still listed normally and bookable.
 */
export const SESSION_GRACE_MS = 15 * 60 * 1000;

/** Short cinema name ("Apollo", "SCS") for a session's numeric cinema id. */
export function cinemaShortName(cinemaId: string, fallback = ''): string {
	return getCinemaByApiId(cinemaId)?.name ?? fallback;
}

/** Direct link to the ticket purchase wizard for a session. */
export function purchaseUrl(sessionId: string): string {
	return `https://cineplexx.at/purchase/wizard/${encodeURIComponent(sessionId)}`;
}

/** Has this session started more than the grace period ago? */
export function isPastSession(session: TrimmedSession, nowMs: number): boolean {
	const start = showtimeMs(session.showtime);
	return !Number.isNaN(start) && start + SESSION_GRACE_MS < nowMs;
}

/** A copy of `sessions` in chronological order. */
export function sortByShowtime(sessions: TrimmedSession[]): TrimmedSession[] {
	return [...sessions].sort((a, b) => showtimeMs(a.showtime) - showtimeMs(b.showtime));
}

export interface CinemaSessionGroup {
	/** Schedule cinema key, when the session's cinema id is known. */
	key: string | undefined;
	/** Short name when known, otherwise the API's full cinema name. */
	name: string;
	sessions: TrimmedSession[];
}

/** Group sessions by cinema (in schedule order), each group sorted by time. */
export function groupSessionsByCinema(sessions: TrimmedSession[]): CinemaSessionGroup[] {
	const groups: CinemaSessionGroup[] = [];
	for (const session of sessions) {
		const cinema = getCinemaByApiId(session.cinemaId);
		const name = cinema?.name ?? session.cinemaName;
		let group = groups.find((g) => g.name === name);
		if (!group) {
			group = { key: cinema?.key, name, sessions: [] };
			groups.push(group);
		}
		group.sessions.push(session);
	}
	const order = (g: CinemaSessionGroup) => {
		const index = cinemas.findIndex((c) => c.key === g.key);
		return index === -1 ? cinemas.length : index;
	};
	return groups
		.map((g) => ({ ...g, sessions: sortByShowtime(g.sessions) }))
		.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
}

export interface DaySessionGroup {
	/** Vienna calendar date, YYYY-MM-DD. */
	date: string;
	sessions: TrimmedSession[];
}

/** Group sessions by their Vienna calendar day, chronologically. */
export function groupSessionsByDay(sessions: TrimmedSession[]): DaySessionGroup[] {
	const groups: DaySessionGroup[] = [];
	for (const session of sortByShowtime(sessions)) {
		const ms = showtimeMs(session.showtime);
		const date = Number.isNaN(ms) ? session.showtime.slice(0, 10) : viennaToday(ms);
		const last = groups.at(-1);
		if (last?.date === date) last.sessions.push(session);
		else groups.push({ date, sessions: [session] });
	}
	return groups;
}
