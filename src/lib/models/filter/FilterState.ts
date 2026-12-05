import type { Tech } from '../movie/SessionTags';
import type { SortMode, ViewMode } from './ViewMode';

export interface FilterState {
	date: string;
	cinemas: string[];
	techs: Tech[];
	showOnlyOv: boolean;
	query: string;
	view: ViewMode;
	sort: SortMode;
}
