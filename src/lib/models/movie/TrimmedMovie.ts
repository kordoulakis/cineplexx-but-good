import type { TrimmedSession } from './TrimmedSession';

export interface TrimmedMovie {
	/** Cineplexx film id (e.g. HO00018125). Unique per version, unlike the title or slug. */
	id: string;
	title: string;
	titleOriginalCalculated: string;
	slug: string;
	startDate: string;
	sessions: TrimmedSession[];
	isOv: boolean;
	posterImage: string;
	runTime: number | null;
	genres: string[];
	directors: string[];
	actors: string[];
	rating: string | null;
	descriptionShort: string | null;
	trailerUrl: string | null;
}
