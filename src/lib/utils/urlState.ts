/**
 * Serialize / deserialize the home page filter state to and from URL query
 * params, so a filtered view is shareable, bookmarkable, and survives reload.
 *
 * Only non-default values are written, keeping URLs short. Param names:
 *   date    YYYY-MM-DD (today is the default); the first day of a range
 *   to      YYYY-MM-DD, last day of a multi-day range (at most MAX_RANGE_DAYS long)
 *   cinemas comma-separated cinema keys (all is the default)
 *   techs   comma-separated canonical techs (see TECHS)
 *   where   cinema + tech alternatives, e.g. `millennium:ULTIMATE;donauzentrum:IMAX,3D;scs`
 *           (`;` between clauses, techs after `:`); replaces `cinemas` and `techs` when present
 *   ov      "0" when the (default-on) OV filter is turned off
 *   q       search query
 *   view    "movies" (merged list) or "now" ("Now & soon"); by cinema is the default
 *   sort    "title"; next showtime is the default
 */
import type { FilterState } from '#lib/models/filter/FilterState.ts';
import type { Tech } from '#lib/models/movie/SessionTags.ts';
import type { WhereClause } from '#lib/models/filter/WhereClause.ts';
import { allCinemaKeys } from '#lib/data/cinemas.ts';
import { daysBetween, isValidDate, MAX_DAYS_AHEAD, MAX_RANGE_DAYS, viennaToday } from './dates';
import { clauseCinemas } from './filters';
import { TECH_ALIASES, TECHS } from './sessionTags';

export const DEFAULT_FILTERS: Omit<FilterState, 'date' | 'cinemas'> = {
	dateTo: null,
	techs: [],
	where: [],
	showOnlyOv: true,
	query: '',
	view: 'cinema',
	sort: 'time'
};

export function parseTech(value: string): Tech | null {
	const upper = value.trim().toUpperCase();
	if (TECH_ALIASES[upper]) return TECH_ALIASES[upper];
	return (TECHS as readonly string[]).includes(upper) ? (upper as Tech) : null;
}

/** A date param is usable if it's a real date between today and the furthest bookable day. */
export function isSelectableDate(date: string | null, today: string): date is string {
	if (!isValidDate(date)) return false;
	const offset = daysBetween(today, date);
	return offset >= 0 && offset <= MAX_DAYS_AHEAD;
}

/** Most `where` clauses kept from a URL (one per cinema and format is plenty). */
const MAX_CLAUSES = 8;

/** Parse a `where` param; clauses with an unknown cinema or tech are dropped. */
export function parseWhere(value: string | null): WhereClause[] {
	if (!value) return [];
	const clauses: WhereClause[] = [];
	const seen = new Set<string>();
	for (const part of value.split(';')) {
		const [cinemaPart, techPart = ''] = part.split(':');
		const cinema = cinemaPart.trim().toLowerCase();
		if (!allCinemaKeys.includes(cinema)) continue;
		const parsed = techPart
			.split(',')
			.filter((t) => t.trim())
			.map(parseTech);
		// An unknown tech would otherwise silently widen the clause to the whole cinema.
		if (parsed.includes(null)) continue;
		const techs = [...new Set(parsed as Tech[])];
		const clause = { cinema, techs };
		const key = serializeWhere([clause]);
		if (seen.has(key)) continue;
		seen.add(key);
		clauses.push(clause);
		if (clauses.length >= MAX_CLAUSES) break;
	}
	return clauses;
}

/** The `where` param value for a list of clauses (inverse of `parseWhere`). */
export function serializeWhere(where: WhereClause[]): string {
	return where
		.map((clause) =>
			clause.techs.length ? `${clause.cinema}:${clause.techs.join(',')}` : clause.cinema
		)
		.join(';');
}

/** A usable range end: selectable, after `from`, and at most MAX_RANGE_DAYS long in all. */
export function isValidRangeEnd(to: string | null, from: string, today: string): to is string {
	if (!isSelectableDate(to, today)) return false;
	const span = daysBetween(from, to);
	return span >= 1 && span < MAX_RANGE_DAYS;
}

/** Parse whatever filter params are present in the URL. Absent/invalid keys are omitted. */
export function parseFilters(
	searchParams: Pick<URLSearchParams, 'get'>,
	today: string
): Partial<FilterState> {
	const out: Partial<FilterState> = {};

	const date = searchParams.get('date');
	if (isSelectableDate(date, today)) out.date = date;

	const to = searchParams.get('to');
	if (isValidRangeEnd(to, out.date ?? today, today)) out.dateTo = to;

	const cinemasParam = searchParams.get('cinemas');
	if (cinemasParam) {
		const keys = [...new Set(cinemasParam.split(','))].filter((k) => allCinemaKeys.includes(k));
		if (keys.length > 0) out.cinemas = keys;
	}

	const where = parseWhere(searchParams.get('where'));
	if (where.length > 0) {
		out.where = where;
		out.cinemas = clauseCinemas(where);
	}

	const techsParam = searchParams.get('techs');
	if (techsParam && where.length === 0) {
		const techs = [
			...new Set(
				techsParam
					.split(',')
					.map(parseTech)
					.filter((t): t is Tech => t !== null)
			)
		];
		if (techs.length > 0) out.techs = techs;
	}

	const ov = searchParams.get('ov');
	if (ov === '0') out.showOnlyOv = false;
	else if (ov === '1') out.showOnlyOv = true;

	const q = searchParams.get('q');
	if (q) out.query = q;

	const view = searchParams.get('view');
	if (view === 'now' || view === 'movies') out.view = view;

	if (searchParams.get('sort') === 'title') out.sort = 'title';

	return out;
}

/** URLSearchParams holding only the filter values that differ from the defaults. */
export function buildFilterParams(state: FilterState, today: string): URLSearchParams {
	const params = new URLSearchParams();

	if (state.date && state.date !== today) params.set('date', state.date);
	if (state.dateTo) params.set('to', state.dateTo);

	if (state.where.length > 0) {
		// Clauses carry their own cinemas and techs.
		params.set('where', serializeWhere(state.where));
	} else {
		if (state.cinemas.length > 0 && state.cinemas.length !== allCinemaKeys.length) {
			params.set('cinemas', state.cinemas.join(','));
		}
		if (state.techs.length > 0) params.set('techs', state.techs.join(','));
	}

	if (!state.showOnlyOv) params.set('ov', '0');

	const q = state.query.trim();
	if (q) params.set('q', q);

	if (state.view !== 'cinema') params.set('view', state.view);

	if (state.sort !== 'time') params.set('sort', state.sort);

	return params;
}

/**
 * A query string (without `?`) for these params, leaving the `,` `:` `;`
 * separators of list params unescaped so shared URLs stay readable.
 */
export function toQueryString(params: URLSearchParams): string {
	return params.toString().replace(/%2C|%3A|%3B/gi, (match) => decodeURIComponent(match));
}

/**
 * A filter query string (e.g. from AI search, which never sets the layout) with
 * the current view and sort carried over. "Now & soon" ignores dates, so it isn't kept.
 */
export function withLayout(query: string, layout: Pick<FilterState, 'view' | 'sort'>): string {
	const params = new URLSearchParams(query);
	params.delete('view');
	params.delete('sort');
	if (layout.view === 'movies') params.set('view', layout.view);
	if (layout.sort !== DEFAULT_FILTERS.sort) params.set('sort', layout.sort);
	return toQueryString(params);
}

/**
 * Query params for the movie/cinema detail pages: `date` (omitted for today) and
 * `ov` (omitted when equal to the page's default).
 */
export function buildDetailParams(
	state: { date: string; showOnlyOv: boolean },
	today: string,
	defaultShowOnlyOv: boolean
): URLSearchParams {
	const params = new URLSearchParams();
	if (state.date !== today) params.set('date', state.date);
	if (state.showOnlyOv !== defaultShowOnlyOv) params.set('ov', state.showOnlyOv ? '1' : '0');
	return params;
}

/** Link to a page for a given date; today is the default, so it's left out of the URL. */
export function hrefWithDate(path: string, date: string | undefined): string {
	return date && date !== viennaToday() ? `${path}?date=${date}` : path;
}
