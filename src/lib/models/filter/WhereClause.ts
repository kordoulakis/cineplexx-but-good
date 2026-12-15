import type { Tech } from '../movie/SessionTags';

/**
 * One "at this cinema, in these formats" alternative, e.g. Millennium in
 * ULTIMATE. A session matches a list of clauses if it matches any of them.
 */
export interface WhereClause {
	/** Schedule cinema key (see `cinemas` in `#lib/data/cinemas.ts`). */
	cinema: string;
	/** Techs the session must all have; empty = any session at that cinema. */
	techs: Tech[];
}
