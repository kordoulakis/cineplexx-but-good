import type { Screen } from './Screen';

export interface CinemaLocation {
	/** URL-friendly id used for the /cinemas/[slug] detail route and as the schedule key. */
	slug: string;
	name: string;
	address: string;
	notes?: string;
	total_screens?: number;
	screens: Screen[];
	/**
	 * Id of the cinema's hall info page on cineplexx.at (photos, seat maps):
	 * `linkedHallInfo` from the Cineplexx `/api/v1/cinemas` endpoint.
	 */
	hallInfoId?: number;
	/** Present when showtimes for this cinema are fetched from the Cineplexx API. */
	cineplexx?: { id: number; shortName: string; webSlug: string };
}
