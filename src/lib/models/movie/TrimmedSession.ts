import type { Availability, OvType, Tech } from './SessionTags';

export interface TrimmedSession {
	id: string;
	cinemaId: string;
	cinemaName: string;
	screenName: string;
	/** ISO datetime with offset, e.g. 2026-06-07T14:30:00+02:00 */
	showtime: string;
	techs: Tech[];
	ovType: OvType | null;
	isOv: boolean;
	/** Spoken-language code when it isn't the default German dub (e.g. 'EN' for OV, 'UA' for a Ukrainian dub). */
	language: string | null;
	availability: Availability | null;
	isPurchasable: boolean;
}
