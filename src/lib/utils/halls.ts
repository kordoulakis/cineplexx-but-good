/**
 * Map a session's Cineplexx `screenName` to the hall in our static cinema data
 * (`src/lib/data/cinemas.ts`). Live names seen: "Saal 3", "1 ULTIMATE",
 * "2 Dolby Cinema" (numbered), and "IMAX", "MX4D", "SUITE A", "UNIQUE" (named).
 *
 * Kept free of `#lib` runtime imports so `scripts/check-halls.ts` can run it
 * directly with Node.
 */
import type { Screen } from '#lib/models/cinema/Screen.ts';

/** The hall number in a screen name ("Saal 3", "1 ULTIMATE"), or null for named halls. */
export function screenNumber(screenName: string): number | null {
	const match = /^\s*(?:saal\s+)?(\d+)\b/i.exec(screenName);
	return match ? Number(match[1]) : null;
}

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The hall a session plays in, or null if our data has no match. Numbered names
 * match `Screen.id`; named ones match a string id ("Suite A") or else the one
 * screen whose features list the name ("IMAX", "MX4D").
 */
export function resolveScreen(screens: Screen[], screenName: string): Screen | null {
	const number = screenNumber(screenName);
	if (number !== null) return screens.find((s) => s.id === number) ?? null;

	const byId = screens.find((s) => typeof s.id === 'string' && sameText(s.id, screenName));
	if (byId) return byId;

	const byFeature = screens.filter((s) => s.special.some((f) => sameText(f, screenName)));
	return byFeature.length === 1 ? byFeature[0] : null;
}
