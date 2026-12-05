/** A cinema whose showtimes are fetched from the Cineplexx API. */
export interface Cinema {
	/** Cineplexx API cinema id. */
	id: number;
	/** Our key: used in URLs (`?cinemas=`), localStorage and /cinemas/[slug]. */
	key: string;
	/** Short display name (e.g. "Apollo"). */
	name: string;
	/** Path segment on cineplexx.at (https://cineplexx.at/cinemas/{webSlug}). */
	webSlug: string;
}
