/** The parts of Cineplexx's `/seat-plan/{cinemaId}/{sessionId}` payload we read. */
export interface RawSeatPlan {
	rows?: { seats?: { status?: number; [key: string]: unknown }[]; [key: string]: unknown }[];
	[key: string]: unknown;
}
