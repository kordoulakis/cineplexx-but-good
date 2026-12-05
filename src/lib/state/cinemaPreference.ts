import { browser } from '$app/environment';
import { allCinemaKeys } from '$lib/data/cinemas';

const STORAGE_KEY = 'selectedCinemas';

/**
 * The visitor's remembered cinema selection. Only explicit toggles in the
 * filter bar are saved, so opening a shared link (`?cinemas=…`) never
 * overwrites someone's own preference.
 */
export function loadCinemaPreference(): string[] | null {
	if (!browser) return null;
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
		if (
			Array.isArray(parsed) &&
			parsed.length > 0 &&
			parsed.every((k) => typeof k === 'string' && allCinemaKeys.includes(k))
		) {
			return parsed;
		}
	} catch {
		// Unreadable or blocked storage: fall back to the default selection.
	}
	return null;
}

export function saveCinemaPreference(keys: string[]): void {
	if (!browser) return;
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
	} catch {
		// Storage can be unavailable (private mode, quota); the preference is a convenience only.
	}
}
