import { untrack } from 'svelte';
import { page, type ReadonlyURLSearchParams } from '$app/state';
import { viennaToday } from '#lib/utils/dates.ts';
import { buildDetailParams, isSelectableDate } from '#lib/utils/urlState.ts';
import { now } from './clock.svelte';
import { syncWithUrl } from './urlSync.svelte';

/**
 * Date + OV-only state for the movie and cinema detail pages, kept in the
 * query string (`?date=YYYY-MM-DD&ov=0|1`, defaults omitted) so the pages are
 * shareable and reload-safe. Create during component init.
 */
export class DetailParams {
	today = $derived(viennaToday(now()));
	date = $state('');
	showOnlyOv = $state(false);

	#defaultOv: boolean;

	constructor({ defaultShowOnlyOv }: { defaultShowOnlyOv: boolean }) {
		this.#defaultOv = defaultShowOnlyOv;
		untrack(() => this.#apply(page.url.searchParams));
		syncWithUrl({
			toParams: () => buildDetailParams(this, this.today, this.#defaultOv),
			fromParams: (params) => this.#apply(params)
		});
	}

	#apply(params: ReadonlyURLSearchParams) {
		const today = viennaToday();
		const date = params.get('date');
		this.date = isSelectableDate(date, today) ? date : today;
		const ov = params.get('ov');
		this.showOnlyOv = ov === '1' ? true : ov === '0' ? false : this.#defaultOv;
	}
}
