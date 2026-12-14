import type { Tech } from '../movie/SessionTags';
import type { SortMode, ViewMode } from './ViewMode';
import type { WhereClause } from './WhereClause';

export interface FilterState {
	/** First (or only) day shown, YYYY-MM-DD. */
	date: string;
	/** Last day of a multi-day range (after `date`), or null for a single day. */
	dateTo: string | null;
	cinemas: string[];
	techs: Tech[];
	/** Cinema + tech alternatives; when non-empty they replace `cinemas` and `techs` for matching. */
	where: WhereClause[];
	showOnlyOv: boolean;
	query: string;
	view: ViewMode;
	sort: SortMode;
}
