import type { RequestHandler } from '@sveltejs/kit';
import { loadDaySchedules, scheduleTtl } from '#lib/server/schedules.ts';
import { daysBetween, isValidDate, MAX_DAYS_AHEAD, viennaToday } from '#lib/utils/dates.ts';

export const GET: RequestHandler = async ({ url }) => {
	const date = url.searchParams.get('date');
	if (!isValidDate(date)) {
		return Response.json(
			{ error: 'A valid date parameter is required (YYYY-MM-DD)' },
			{ status: 400 }
		);
	}

	// Allow yesterday as slack for clocks around midnight; reject everything else outside the window.
	const offset = daysBetween(viennaToday(), date);
	if (offset < -1 || offset > MAX_DAYS_AHEAD) {
		return Response.json(
			{ error: `Date must be within the next ${MAX_DAYS_AHEAD} days` },
			{ status: 400 }
		);
	}

	const { schedules, allOk } = await loadDaySchedules(date);
	return Response.json(schedules, {
		headers: { 'Cache-Control': allOk ? `public, max-age=${scheduleTtl(date)}` : 'no-store' }
	});
};
