import { untrack } from 'svelte';
import { beforeNavigate, goto } from '$app/navigation';
import { page, type ReadonlyURLSearchParams } from '$app/state';
import { toQueryString } from '#lib/utils/urlState.ts';

interface UrlSyncOptions {
	/** The current state as query params (only non-default values). */
	toParams: () => URLSearchParams;
	/** Apply params from a navigation this page didn't make (link, back/forward, logo click). */
	fromParams: (params: ReadonlyURLSearchParams) => void;
	/** Delay URL writes (e.g. while typing in a search box). */
	debounceMs?: number;
}

/**
 * Two-way binding between a page's state and its query string. Must be called
 * during component initialisation.
 *
 * - State → URL: changes are written with `replaceState`, so the view stays
 *   shareable without flooding the history.
 * - URL → state: same-route navigations (clicking the logo while on `/?date=…`,
 *   following `/?cinemas=apollo`) don't remount the page, so they're applied here.
 */
export function syncWithUrl({ toParams, fromParams, debounceMs = 0 }: UrlSyncOptions): void {
	let synced = untrack(() => page.url.search);
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		const search = page.url.search;
		untrack(() => {
			if (search === synced) return;
			clearTimeout(timer);
			synced = search;
			fromParams(page.url.searchParams);
		});
	});

	$effect(() => {
		const query = toQueryString(toParams());
		untrack(() => {
			const next = query ? `?${query}` : '';
			clearTimeout(timer);
			if (next === page.url.search) {
				synced = next;
				return;
			}
			const write = () => {
				synced = next;
				goto(`${page.url.pathname}${next}`, {
					replaceState: true,
					reset: false
				});
			};
			if (debounceMs > 0) timer = setTimeout(write, debounceMs);
			else write();
		});
	});

	// A pending write must never cancel a navigation the user just started.
	beforeNavigate(() => clearTimeout(timer));
	$effect(() => () => clearTimeout(timer));
}
