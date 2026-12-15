/**
 * Interpretation of Cineplexx seat plans. Seat `status` values seen in live data:
 * 0 = free, 1 = sold, 3 = wheelchair space. Wheelchair spaces are left out of both
 * counts; any other (unknown) status counts as taken.
 */
import type { RawSeatPlan } from '#lib/models/movie/RawSeatPlan.ts';
import type { SeatCount } from '#lib/models/movie/SeatCount.ts';

const FREE = 0;
const WHEELCHAIR = 3;

export function countSeats(plan: RawSeatPlan): SeatCount {
	let free = 0;
	let total = 0;
	for (const row of Array.isArray(plan?.rows) ? plan.rows : []) {
		for (const seat of Array.isArray(row?.seats) ? row.seats : []) {
			if (seat?.status === WHEELCHAIR) continue;
			total++;
			if (seat?.status === FREE) free++;
		}
	}
	return { free, total };
}

/**
 * A hall's layout from one of its seat plans: seats (wheelchair spaces left out,
 * as in `countSeats`), wheelchair spaces, and rows that hold at least one seat.
 */
export function describeHall(plan: RawSeatPlan): {
	seats: number;
	wheelchair: number;
	rows: number;
} {
	let seats = 0;
	let wheelchair = 0;
	let rows = 0;
	for (const row of Array.isArray(plan?.rows) ? plan.rows : []) {
		const rowSeats = Array.isArray(row?.seats) ? row.seats : [];
		if (rowSeats.length > 0) rows++;
		for (const seat of rowSeats) {
			if (seat?.status === WHEELCHAIR) wheelchair++;
			else seats++;
		}
	}
	return { seats, wheelchair, rows };
}

/** How full a session is, for colouring: under 5% free is `almost-full`, under 20% `filling`. */
export function seatLevel({ free, total }: SeatCount): 'plenty' | 'filling' | 'almost-full' {
	if (total <= 0) return 'plenty';
	const ratio = free / total;
	if (ratio < 0.05) return 'almost-full';
	if (ratio < 0.2) return 'filling';
	return 'plenty';
}
