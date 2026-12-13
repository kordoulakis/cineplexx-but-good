/**
 * Match a (possibly misspelled or partial) film title against the films that
 * are actually showing, so AI search lands on a real title. Compares the
 * letters/digits-only forms used by the normal search (`normalizeForSearch`).
 */
import { normalizeForSearch } from './filters';

export interface TitleCandidate {
	title: string;
	originalTitle?: string | null;
}

export type TitleMatch =
	/** The query already finds a film with the normal search; keep it as typed. */
	| { kind: 'exact' }
	/** One film is clearly the closest; `title` is its spelling the query was closest to. */
	| { kind: 'fuzzy'; title: string; distance: number }
	/** Nothing close enough, or several films equally close. */
	| { kind: 'none' };

/**
 * Smallest edit distance (insert/delete/substitute/swap neighbours) between
 * `needle` and any substring of `haystack`, so a partial title ("avngers")
 * isn't penalised for the rest of the title (": Doomsday").
 */
export function substringDistance(needle: string, haystack: string): number {
	const n = needle.length;
	if (n === 0) return 0;
	// rows[i][j]: distance of needle[0..i) to the best substring ending at haystack[j).
	let prev2: number[] = [];
	let prev = Array.from({ length: haystack.length + 1 }, () => 0);
	for (let i = 1; i <= n; i++) {
		const row = [i];
		for (let j = 1; j <= haystack.length; j++) {
			const cost = needle[i - 1] === haystack[j - 1] ? 0 : 1;
			let best = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
			if (
				i > 1 &&
				j > 1 &&
				needle[i - 1] === haystack[j - 2] &&
				needle[i - 2] === haystack[j - 1]
			) {
				best = Math.min(best, prev2[j - 2] + 1);
			}
			row.push(best);
		}
		prev2 = prev;
		prev = row;
	}
	return Math.min(...prev);
}

/** Typos tolerated: about one per four characters, none for very short queries. */
const maxDistance = (length: number) => (length < 5 ? 0 : Math.floor(length / 4));

/**
 * The film a title query means. An exact (normalised substring) match wins;
 * otherwise the single closest film within the typo budget; a tie between
 * different films is left unresolved rather than guessed.
 */
export function matchTitle(query: string, candidates: TitleCandidate[]): TitleMatch {
	const needle = normalizeForSearch(query);
	if (!needle) return { kind: 'none' };

	let best: { title: string; distance: number; film: number } | null = null;
	let tied = false;
	for (const [index, film] of candidates.entries()) {
		for (const spelling of [film.title, film.originalTitle]) {
			if (!spelling) continue;
			const distance = substringDistance(needle, normalizeForSearch(spelling));
			if (!best || distance < best.distance) {
				best = { title: spelling, distance, film: index };
				tied = false;
			} else if (distance === best.distance && index !== best.film) {
				tied = true;
			}
		}
	}

	if (!best) return { kind: 'none' };
	// Several films containing the query ("dune") is fine: the normal search shows them all.
	if (best.distance === 0) return { kind: 'exact' };
	if (tied || best.distance > maxDistance(needle.length)) return { kind: 'none' };
	return { kind: 'fuzzy', title: best.title, distance: best.distance };
}
