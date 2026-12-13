import type { SeatCount } from './SeatCount';

/** `/api/seats` response: session id → its seat count, or null when the lookup failed. */
export type SeatCounts = Record<string, SeatCount | null>;
