import type { Tech } from '../movie/SessionTags';
import type { WhereClause } from './WhereClause';

export interface SessionFilterOptions {
	showOnlyOv: boolean;
	selectedTechs: Tech[];
	/** When non-empty, replaces `selectedTechs`: the session must match one of these clauses. */
	where?: WhereClause[];
}
