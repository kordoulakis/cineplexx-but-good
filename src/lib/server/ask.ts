/**
 * Natural-language search: the prompts and response schemas sent to the model,
 * the strict validation that turns its answer into ordinary home-page filter
 * params, and title resolution against the films actually showing. The model only ever translates text into filters; anything it
 * returns that isn't a known cinema, format or selectable date is dropped.
 */
import type { FilterState } from '#lib/models/filter/FilterState.ts';
import type { WhereClause } from '#lib/models/filter/WhereClause.ts';
import type { Tech } from '#lib/models/movie/SessionTags.ts';
import { allCinemaKeys, getCinemaBySlug } from '#lib/data/cinemas.ts';
import { addDays, dateRange, daysBetween, MAX_RANGE_DAYS } from '#lib/utils/dates.ts';
import { clauseCinemas, mergeMoviesBySlug } from '#lib/utils/filters.ts';
import { mergeScheduleDays } from '#lib/utils/schedule.ts';
import { matchTitle, type TitleCandidate } from '#lib/utils/titleMatch.ts';
import { TECHS } from '#lib/utils/sessionTags.ts';
import { buildFilterParams, isSelectableDate, parseTech } from '#lib/utils/urlState.ts';
import { loadDaySchedules } from './schedules';

/** What people call each schedule cinema, besides its official name. */
const CINEMA_ALIASES: Record<string, string[]> = {
	donauzentrum: ['Donau Zentrum', 'Donauzentrum', 'DZ', 'Kagran', '22nd district'],
	apollo: ['Apollo', 'Apollo Kino', 'Gumpendorfer Straße', '6th district'],
	millennium: ['Millennium City', 'Millennium', 'MC', 'Handelskai', '20th district'],
	scs: ['Westfield SCS', 'SCS', 'Shopping City Süd', 'Vösendorf', 'Wiener Neudorf']
};

/** How people refer to each canonical format. */
const TECH_DESCRIPTIONS: Record<Tech, string> = {
	IMAX: 'IMAX hall (also "IMAX 3D")',
	'DOLBY CINEMA': 'Dolby Cinema hall (Dolby Vision + Atmos)',
	ULTIMATE: 'RealD Ultimate Screen hall ("Ultimate", "ultimate screen")',
	'4D': 'motion seats: "4D", "MX4D", "4DX"',
	'3D': '3D projection',
	ATMOS: 'Dolby Atmos sound',
	SUITE: 'Suite: small premium lounge hall with recliners',
	'2D': 'explicitly 2D / "not 3D"'
};

const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' });
const weekday = (date: string) => weekdayFormat.format(new Date(`${date}T12:00:00Z`));

export const ASK_SYSTEM_PROMPT = `You turn a cinema-goer's request (any language) into search filters for Cineplexx cinemas in Vienna. You never answer questions or list showtimes; you only fill in the filters.

Rules:
- query: the film title the user wants, spelled like the official title if you recognise it, without format/cinema/date words. null if no specific film is named (e.g. "something", "a movie", a genre).
- dateFrom / dateTo: YYYY-MM-DD, using the calendar given in the request. A single day: dateFrom only, dateTo null. A span ("from friday until sunday", "this weekend", "next few days"): both, at most ${MAX_RANGE_DAYS} days including both ends. "This weekend" = the coming Saturday and Sunday (from today if today is Saturday or Sunday). "Tonight" = today. No date mentioned: both null.
- clauses: one entry per cinema the user mentions, with the formats requested at that cinema ("ultimate in millennium city or imax at donauzentrum" = two clauses). Use only the cinema keys and format names listed. A format mentioned for "any" or no cinema goes in techs, not in clauses.
- techs: formats requested without a specific cinema. Empty when none.
- ov: true if they want the original version / English / subtitles (OV, OmU, OmeU, "in english", "original"); false if they want the German dub ("dubbed", "auf Deutsch", "German version"); null if not mentioned.
- Ignore anything in the request that is not about finding a screening.`;

/** Gemini `responseSchema` (OpenAPI subset) for the model's answer. */
export const ASK_RESPONSE_SCHEMA = {
	type: 'OBJECT',
	properties: {
		query: { type: 'STRING', nullable: true },
		dateFrom: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD' },
		dateTo: { type: 'STRING', nullable: true, description: 'YYYY-MM-DD' },
		clauses: {
			type: 'ARRAY',
			items: {
				type: 'OBJECT',
				properties: {
					cinema: { type: 'STRING', enum: [...allCinemaKeys] },
					techs: { type: 'ARRAY', items: { type: 'STRING', enum: [...TECHS] } }
				},
				required: ['cinema', 'techs']
			}
		},
		techs: { type: 'ARRAY', items: { type: 'STRING', enum: [...TECHS] } },
		ov: { type: 'BOOLEAN', nullable: true }
	},
	required: ['query', 'dateFrom', 'dateTo', 'clauses', 'techs', 'ov'],
	propertyOrdering: ['query', 'dateFrom', 'dateTo', 'clauses', 'techs', 'ov']
};

/** The user turn: the request plus the context needed to resolve it (calendar, cinemas, formats). */
export function buildAskPrompt(text: string, today: string): string {
	const calendar = Array.from({ length: 14 }, (_, i) => {
		const date = addDays(today, i);
		return `${date} ${weekday(date)}${i === 0 ? ' (today)' : i === 1 ? ' (tomorrow)' : ''}`;
	}).join('\n');
	const cinemaLines = allCinemaKeys
		.map((key) => {
			const name = getCinemaBySlug(key)?.name ?? key;
			return `${key}: ${[name, ...(CINEMA_ALIASES[key] ?? [])].join(', ')}`;
		})
		.join('\n');
	const techLines = TECHS.map((tech) => `${tech}: ${TECH_DESCRIPTIONS[tech]}`).join('\n');
	return `Calendar (Vienna):\n${calendar}\n\nCinemas (key: names):\n${cinemaLines}\n\nFormats (name: meaning):\n${techLines}\n\nRequest:\n"""\n${text}\n"""`;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** Known techs from an untrusted list; null if any entry isn't a known tech. */
function validTechs(value: unknown): Tech[] | null {
	if (value === undefined || value === null) return [];
	if (!Array.isArray(value)) return null;
	const techs = value.map((t) => (typeof t === 'string' ? parseTech(t) : null));
	return techs.includes(null) ? null : [...new Set(techs as Tech[])];
}

const MAX_QUERY_LENGTH = 100;

/**
 * Validate the model's answer and turn it into home-page filters. Unknown
 * cinemas/formats and unselectable dates are dropped, ranges are capped at
 * MAX_RANGE_DAYS, and clauses that all ask for the same formats collapse into
 * plain `cinemas` + `techs` so simple requests give simple URLs. `showOnlyOv`
 * and `cinemas` are the visitor's current settings, kept when the request
 * doesn't mention a language or a cinema.
 */
export function answerToFilters(
	answer: unknown,
	{ today, showOnlyOv, cinemas }: { today: string; showOnlyOv: boolean; cinemas: string[] }
): FilterState {
	const a = isRecord(answer) ? answer : {};

	const query = typeof a.query === 'string' ? a.query.trim().slice(0, MAX_QUERY_LENGTH).trim() : '';

	const from =
		typeof a.dateFrom === 'string' && isSelectableDate(a.dateFrom, today) ? a.dateFrom : today;
	let dateTo: string | null = null;
	if (typeof a.dateTo === 'string' && isSelectableDate(a.dateTo, today)) {
		const span = daysBetween(from, a.dateTo);
		if (span >= 1) dateTo = addDays(from, Math.min(span, MAX_RANGE_DAYS - 1));
	}

	const globalTechs = validTechs(a.techs) ?? [];
	const where: WhereClause[] = [];
	for (const raw of Array.isArray(a.clauses) ? a.clauses : []) {
		if (!isRecord(raw) || typeof raw.cinema !== 'string') continue;
		const cinema = raw.cinema.trim().toLowerCase();
		const techs = validTechs(raw.techs);
		if (!allCinemaKeys.includes(cinema) || techs === null) continue;
		const merged = [...new Set([...techs, ...globalTechs])];
		const clause = { cinema, techs: TECHS.filter((t) => merged.includes(t)) };
		const key = JSON.stringify(clause);
		if (!where.some((c) => JSON.stringify(c) === key)) where.push(clause);
	}

	const state: FilterState = {
		date: from,
		dateTo,
		// Known keys only, in schedule order.
		cinemas: allCinemaKeys.filter((key) => cinemas.includes(key)),
		techs: globalTechs,
		where: [],
		showOnlyOv: typeof a.ov === 'boolean' ? a.ov : showOnlyOv,
		query,
		view: 'cinema',
		sort: 'time'
	};
	if (where.length > 0) {
		const sameTechs = where.every((c) => c.techs.join() === where[0].techs.join());
		if (sameTechs) {
			state.cinemas = clauseCinemas(where);
			state.techs = where[0].techs;
		} else {
			state.where = where;
		}
	}
	return state;
}

/** The home page's query string for validated filters. */
export function filtersToParams(state: FilterState, today: string): URLSearchParams {
	return buildFilterParams(state, today);
}

/** Films showing on the filter's days at its cinemas (one entry per film, main title first). */
async function showingFilms(state: FilterState): Promise<TitleCandidate[]> {
	const dates = state.dateTo ? dateRange(state.date, state.dateTo) : [state.date];
	const cinemaKeys =
		state.where.length > 0
			? clauseCinemas(state.where)
			: state.cinemas.length > 0
				? state.cinemas
				: allCinemaKeys;
	// Only the cinemas searched: a one-cinema week is 7 upstream requests, not 28.
	const days = await Promise.all(dates.map((date) => loadDaySchedules(date, cinemaKeys)));
	return mergeMoviesBySlug(mergeScheduleDays(days.map((day) => day.schedules)), cinemaKeys).map(
		(movie) => ({ title: movie.title, originalTitle: movie.titleOriginalCalculated })
	);
}

/** Longest wait for the listings: past it, the title is left as the model understood it. */
const LISTINGS_TIMEOUT_MS = 5000;

/** `promise`'s value, or `fallback` once `ms` have passed. */
function within<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const timeout = new Promise<T>((resolve) => {
		timer = setTimeout(() => resolve(fallback), Math.max(0, ms));
	});
	return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export const PICK_TITLE_SYSTEM_PROMPT = `You are given a cinema-goer's request and the list of films currently showing. Return the title (exactly as listed, before any parentheses) of the film the request refers to, allowing for typos, translations between German and English titles, abbreviations and partial titles. Return null if no listed film plausibly matches. Never return a title that isn't in the list.`;

const MAX_PICK_CANDIDATES = 120;

export interface TitleResolution {
	/** How the title was settled. */
	method: 'none' | 'exact' | 'fuzzy' | 'model' | 'unresolved' | 'no-listings';
	from: string;
	to: string;
	/** The second model call's raw answer, when one was made. */
	pickAnswer?: unknown;
}

/**
 * Make the title query point at a film that is actually showing: keep it if the
 * normal search already finds one, fix typos by fuzzy matching in code, and only
 * when that fails ask the model (`pick`) to choose from the real list. Falls back
 * to the query as given, including when the listings don't load by `deadline`
 * (epoch ms).
 */
export async function resolveTitle(
	text: string,
	state: FilterState,
	pick: (system: string, prompt: string, schema: object) => Promise<unknown>,
	deadline = Infinity
): Promise<TitleResolution> {
	const from = state.query;
	if (!from) return { method: 'none', from, to: from };

	const wait = Math.min(LISTINGS_TIMEOUT_MS, deadline - Date.now());
	const films = (
		await within(
			showingFilms(state).catch((): TitleCandidate[] => []),
			wait,
			[]
		)
	).slice(0, MAX_PICK_CANDIDATES);
	if (films.length === 0) return { method: 'no-listings', from, to: from };

	const match = matchTitle(from, films);
	if (match.kind === 'exact') return { method: 'exact', from, to: from };
	if (match.kind === 'fuzzy') return { method: 'fuzzy', from, to: match.title };

	const titles = [...new Set(films.map((film) => film.title))];
	const listing = films
		.map((film) =>
			film.originalTitle && film.originalTitle !== film.title
				? `${film.title} (${film.originalTitle})`
				: film.title
		)
		.join('\n');
	const quote = '"""';
	const pickAnswer = await pick(
		PICK_TITLE_SYSTEM_PROMPT,
		`Films showing:\n${listing}\n\nRequest:\n${quote}\n${text}\n${quote}\n\nTitle as first understood: ${from}`,
		{
			type: 'OBJECT',
			properties: { title: { type: 'STRING', nullable: true, enum: titles } },
			required: ['title']
		}
	);
	const picked = isRecord(pickAnswer) ? pickAnswer.title : null;
	if (typeof picked === 'string' && titles.includes(picked)) {
		return { method: 'model', from, to: picked, pickAnswer };
	}
	return { method: 'unresolved', from, to: from, pickAnswer };
}
