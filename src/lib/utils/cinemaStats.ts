import type { CinemaLocation } from '#lib/models/cinema/CinemaLocation.ts';

export interface CinemaStats {
	/** Number of screens, or null when no screen data is known. */
	screens: number | null;
	/** Sum of known seats, or null when no screen data is known. */
	seats: number | null;
	/** Largest known screen in m², or null. */
	biggestScreen: number | null;
}

/** Summary numbers for a cinema's overview card (and for sorting the cinema list). */
export function cinemaStats(cinema: CinemaLocation): CinemaStats {
	const known = cinema.screens.length > 0;
	const biggestScreen = cinema.screens.reduce<number | null>(
		(max, s) => (s.screen_m2 != null && (max == null || s.screen_m2 > max) ? s.screen_m2 : max),
		null
	);
	return {
		screens: cinema.total_screens ?? (known ? cinema.screens.length : null),
		seats: known ? cinema.screens.reduce((sum, s) => sum + s.seats, 0) : null,
		biggestScreen
	};
}
