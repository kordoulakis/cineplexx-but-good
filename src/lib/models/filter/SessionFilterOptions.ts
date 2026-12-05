import type { Tech } from '../movie/SessionTags';

export interface SessionFilterOptions {
	showOnlyOv: boolean;
	selectedTechs: Tech[];
}
