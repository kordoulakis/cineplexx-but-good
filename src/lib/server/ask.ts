/**
 * Natural-language search: the prompt and response schema sent to the model,
 * and the strict validation that turns its answer into ordinary home-page
 * filter params. The model only ever translates text into filters; anything it
 * returns that isn't a known cinema, format or selectable date is dropped.
 */
import type { FilterState } from '$lib/models/filter/FilterState';
import type { WhereClause } from '$lib/models/filter/WhereClause';
import type { Tech } from '$lib/models/movie/SessionTags';
import { allCinemaKeys, getCinemaBySlug } from '$lib/data/cinemas';
import { addDays, daysBetween, MAX_RANGE_DAYS } from '$lib/utils/dates';
import { clauseCinemas } from '$lib/utils/filters';
import { TECHS } from '$lib/utils/sessionTags';
import { buildFilterParams, isSelectableDate, parseTech } from '$lib/utils/urlState';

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
 * Validate the model's answer and build the home page's filter params from it.
 * Unknown cinemas/formats and unselectable dates are dropped, ranges are capped
 * at MAX_RANGE_DAYS, and clauses that all ask for the same formats collapse into
 * plain `cinemas` + `techs` params so simple requests give simple URLs.
 */
export function answerToParams(
	answer: unknown,
	{ today, showOnlyOv }: { today: string; showOnlyOv: boolean }
): URLSearchParams {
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
		cinemas: [],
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
	return buildFilterParams(state, today);
}
