/**
 * Map Cineplexx's free-form `screenName` ("Saal 3", "1 ULTIMATE", "IMAX", "MX4D")
 * onto the hall it names in `src/lib/data/cinemas.ts`, so hall features that the
 * screen name doesn't spell out (Millennium's "Saal 3" is a RealD Ultimate Screen)
 * can still be derived.
 */
import type { Screen } from '$lib/models/cinema/Screen';
import { getCinemaBySlug } from '$lib/data/cinemas';

/**
 * Named halls whose screen name carries no number, per cinema slug → `Screen.id`.
 * Upper-case keys; matched against the whole (trimmed, upper-cased) screen name.
 */
const SCREEN_ALIASES: Record<string, Record<string, number | string>> = {
	apollo: { IMAX: 1 },
	donauzentrum: { IMAX: 1 },
	millennium: { MX4D: 7 }
};

/** The hall number in a screen name: leading ("1 ULTIMATE") or trailing ("Saal 3"). */
export function screenNumber(screenName: string): number | null {
	const match = screenName.trim().match(/^(\d+)\b|\b(\d+)$/);
	if (!match) return null;
	return Number(match[1] ?? match[2]);
}

/** The hall a session's screen name refers to, or null if unknown / not in our data. */
export function resolveScreen(cinemaSlug: string, screenName: string): Screen | null {
	const location = getCinemaBySlug(cinemaSlug);
	if (!location || !screenName) return null;
	const alias = SCREEN_ALIASES[cinemaSlug]?.[screenName.trim().toUpperCase()];
	const id = alias ?? screenNumber(screenName);
	if (id === null) return null;
	return location.screens.find((screen) => screen.id === id) ?? null;
}
