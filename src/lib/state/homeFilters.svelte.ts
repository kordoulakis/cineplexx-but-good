import { untrack } from 'svelte';
import { page, type ReadonlyURLSearchParams } from '$app/state';
import type { FilterState } from '#lib/models/filter/FilterState.ts';
import type { SortMode, ViewMode } from '#lib/models/filter/ViewMode.ts';
import type { Tech } from '#lib/models/movie/SessionTags.ts';
import type { WhereClause } from '#lib/models/filter/WhereClause.ts';
import { allCinemaKeys } from '#lib/data/cinemas.ts';
import { dateRange, viennaToday } from '#lib/utils/dates.ts';
import { clauseCinemas } from '#lib/utils/filters.ts';
import type { ScheduleFilters } from '#lib/utils/schedule.ts';
import { buildFilterParams, DEFAULT_FILTERS, parseFilters } from '#lib/utils/urlState.ts';
import { loadCinemaPreference, saveCinemaPreference } from './cinemaPreference';
import { now } from './clock.svelte';
import { syncWithUrl } from './urlSync.svelte';

/**
 * The home page's filter/date/view state. The URL is the source of truth: it
 * seeds the state, every change is mirrored back into it (only non-defaults),
 * and same-route navigations re-apply it. Create during component init.
 */
export class HomeFilters {
	/** Today in Vienna; advances at midnight while the page is open. */
	today = $derived(viennaToday(now()));

	date = $state('');
	/** Last day of a date range, or null for a single day. */
	dateTo = $state<string | null>(null);
	cinemas = $state<string[]>([]);
	techs = $state<Tech[]>([]);
	/**
	 * Cinema + tech alternatives (from AI search or a shared link). While set, they
	 * decide matching and `cinemas` is their cinemas; any manual cinema/tech toggle
	 * clears them. Never saved as the cinema preference.
	 */
	where = $state<WhereClause[]>([]);
	showOnlyOv = $state(DEFAULT_FILTERS.showOnlyOv);
	query = $state('');
	/**
	 * Set right after an AI search lands (its `signature`): if that view turns out
	 * empty, the page jumps to the next date with matches by itself. Any change to
	 * the filters makes the signature differ, so it only applies to the AI result.
	 */
	autoNextFor = $state<string | null>(null);
	/** After such a jump: what was empty, shown while the jumped-to view is unchanged. */
	jumpedFrom = $state<{ label: string; signature: string } | null>(null);
	view = $state<ViewMode>(DEFAULT_FILTERS.view);
	sort = $state<SortMode>(DEFAULT_FILTERS.sort);

	constructor() {
		untrack(() => this.#apply(page.url.searchParams));
		syncWithUrl({
			toParams: () => buildFilterParams(this.state, this.today),
			fromParams: (params) => this.#apply(params),
			debounceMs: 250
		});
	}

	#apply(params: ReadonlyURLSearchParams) {
		const today = viennaToday();
		const parsed = parseFilters(params, today);
		this.date = parsed.date ?? today;
		this.dateTo = parsed.dateTo ?? null;
		this.cinemas = parsed.cinemas ?? loadCinemaPreference() ?? [...allCinemaKeys];
		this.techs = parsed.techs ?? [];
		this.where = parsed.where ?? [];
		this.showOnlyOv = parsed.showOnlyOv ?? DEFAULT_FILTERS.showOnlyOv;
		this.query = parsed.query ?? '';
		this.view = parsed.view ?? DEFAULT_FILTERS.view;
		this.sort = parsed.sort ?? DEFAULT_FILTERS.sort;
	}

	get state(): FilterState {
		return {
			date: this.date,
			dateTo: this.dateTo,
			cinemas: this.cinemas,
			techs: this.techs,
			where: this.where,
			showOnlyOv: this.showOnlyOv,
			query: this.query,
			view: this.view,
			sort: this.sort
		};
	}

	/** Is a multi-day range shown (rather than a single day)? "Now & soon" never is. */
	get isRange(): boolean {
		return this.view !== 'now' && this.dateTo !== null;
	}

	/** The dates whose schedules are shown: "Now & soon" always looks at today. */
	get activeDates(): string[] {
		if (this.view === 'now') return [this.today];
		return this.dateTo ? dateRange(this.date, this.dateTo) : [this.date];
	}

	/** Show a single day (collapsing any range). */
	selectDate(date: string): void {
		this.date = date;
		this.dateTo = null;
	}

	/** Remember the current (AI-search) view, to jump forward if it has no matches. */
	armAutoNext(): void {
		this.autoNextFor = this.signature;
		this.jumpedFrom = null;
	}

	/** Should the page look for the next date with matches without being asked? */
	get shouldAutoNext(): boolean {
		return this.autoNextFor !== null && this.autoNextFor === this.signature;
	}

	/** Jump to `date` because `emptyLabel` ("today", "on Fri 18 Dec") had no matches. */
	jumpTo(date: string, emptyLabel: string): void {
		this.autoNextFor = null;
		this.selectDate(date);
		this.jumpedFrom = { label: emptyLabel, signature: this.signature };
	}

	/** Collapse a range back to its first day. */
	clearRange(): void {
		this.dateTo = null;
	}

	get scheduleFilters(): ScheduleFilters {
		return {
			cinemas: this.cinemas,
			showOnlyOv: this.showOnlyOv,
			selectedTechs: this.techs,
			where: this.where,
			query: this.query.trim()
		};
	}

	/** Changes a stale "nothing found" result whenever the effective query changes. */
	get signature(): string {
		return JSON.stringify([this.activeDates, this.scheduleFilters]);
	}

	/** Are any of the "clearable" filters (techs, OV, search) away from their defaults? */
	get hasActiveFilters(): boolean {
		return (
			this.techs.length > 0 ||
			this.where.length > 0 ||
			this.showOnlyOv !== DEFAULT_FILTERS.showOnlyOv ||
			this.query.trim() !== ''
		);
	}

	get allCinemasSelected(): boolean {
		return this.cinemas.length === allCinemaKeys.length;
	}

	toggleCinema(key: string): void {
		this.where = [];
		if (this.cinemas.includes(key)) {
			if (this.cinemas.length === 1) return; // at least one cinema stays selected
			this.cinemas = this.cinemas.filter((k) => k !== key);
		} else {
			// Keep schedule order regardless of click order.
			this.cinemas = allCinemaKeys.filter((k) => k === key || this.cinemas.includes(k));
		}
		saveCinemaPreference(this.cinemas);
	}

	selectOnlyCinema(key: string): void {
		this.where = [];
		this.cinemas = [key];
		saveCinemaPreference(this.cinemas);
	}

	selectAllCinemas(): void {
		this.where = [];
		this.cinemas = [...allCinemaKeys];
		saveCinemaPreference(this.cinemas);
	}

	toggleTech(tech: Tech): void {
		this.where = [];
		this.techs = this.techs.includes(tech)
			? this.techs.filter((t) => t !== tech)
			: [...this.techs, tech];
	}

	/** Drop one clause; the remaining ones (if any) keep deciding the cinemas. */
	removeClause(index: number): void {
		this.where = this.where.filter((_, i) => i !== index);
		if (this.where.length > 0) this.cinemas = clauseCinemas(this.where);
	}

	clearFilters(): void {
		this.techs = [];
		this.where = [];
		this.showOnlyOv = DEFAULT_FILTERS.showOnlyOv;
		this.query = '';
	}
}
