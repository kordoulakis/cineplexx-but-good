/**
 * Check the hand-maintained hall data in `src/lib/data/cinemas.ts` against live
 * Cineplexx seat plans.
 *
 *   pnpm check:halls            # look at the next 7 days
 *   pnpm check:halls --days 14
 *
 * For every cinema we fetch showtimes for, it samples a few upcoming sessions per
 * hall (`screenName`), reads their seat plans and compares the most common seat
 * count (wheelchair spaces left out, as in the app's "seats left") with our data;
 * a differing row count is shown as a hint. Screen names that don't map to a hall
 * are listed with a ready-to-paste `screens` entry.
 *
 * Exit code: 0 all good, 1 drift found, 2 nothing drifted but some lookups failed.
 * Halls with no showtimes in the window can't be checked and are only listed.
 *
 * Runs with Node's built-in TypeScript support (Node >= 22.18), so it only
 * imports modules without `$lib` runtime imports.
 */
import { cinemaLocations } from '../src/lib/data/cinemas.ts';
import type { CinemaLocation } from '../src/lib/models/cinema/CinemaLocation.ts';
import type { RawSeatPlan } from '../src/lib/models/movie/RawSeatPlan.ts';
import type { Screen } from '../src/lib/models/cinema/Screen.ts';
import { resolveScreen, screenNumber } from '../src/lib/utils/halls.ts';
import { describeHall } from '../src/lib/utils/seatPlan.ts';

const API = 'https://app.cineplexx.at/api/v1';
const TIMEOUT_MS = 15_000;
const CONCURRENCY = 4;
/** Seat plans read per hall. */
const SAMPLES = 3;

interface RawMovieSessions {
	sessions?: { id: string; screenName?: string; showtime?: string }[];
}

type Layout = ReturnType<typeof describeHall>;

interface HallResult {
	screenName: string;
	screen: Screen | null;
	/** The most common layout among the sampled sessions. */
	live?: Layout;
	/** Other seat counts seen in the samples. */
	variants?: number[];
	error?: string;
}

function parseDays(argv: string[]): number {
	const index = argv.indexOf('--days');
	if (index === -1) return 7;
	const days = Number(argv[index + 1]);
	if (!Number.isInteger(days) || days < 1 || days > 30) {
		console.error('--days must be a whole number from 1 to 30');
		process.exit(2);
	}
	return days;
}

/** YYYY-MM-DD in Vienna, `offset` days from today. */
function viennaDate(offset: number): string {
	const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date());
	const date = new Date(`${today}T12:00:00Z`);
	date.setUTCDate(date.getUTCDate() + offset);
	return date.toISOString().slice(0, 10);
}

async function getJson<T>(url: string): Promise<T> {
	let lastError: unknown;
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			return (await response.json()) as T;
		} catch (err) {
			lastError = err;
		}
	}
	throw lastError;
}

/** Run `task` over `items`, at most CONCURRENCY at a time, keeping order. */
async function mapPool<T, R>(items: T[], task: (item: T) => Promise<R>): Promise<R[]> {
	const results: R[] = new Array(items.length);
	let next = 0;
	const worker = async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await task(items[index]);
		}
	};
	await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
	return results;
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Every session id per screen name, in date order. */
async function sessionsByScreen(
	cinemaId: number,
	days: number,
	errors: string[]
): Promise<Map<string, string[]>> {
	const dates = Array.from({ length: days }, (_, i) => viennaDate(i + 1));
	const schedules = await mapPool(dates, (date) =>
		getJson<RawMovieSessions[]>(`${API}/cinemasweb/${cinemaId}/movies?date=${date}`).catch(
			(err) => {
				errors.push(`showtimes for ${date}: ${message(err)}`);
				return [];
			}
		)
	);
	const byScreen = new Map<string, string[]>();
	for (const movies of schedules) {
		for (const movie of Array.isArray(movies) ? movies : []) {
			for (const session of movie.sessions ?? []) {
				if (!session.screenName || !session.id) continue;
				const ids = byScreen.get(session.screenName) ?? [];
				ids.push(session.id);
				byScreen.set(session.screenName, ids);
			}
		}
	}
	return byScreen;
}

/** Up to `count` items spread evenly over `items`, last one included. */
function spread<T>(items: T[], count: number): T[] {
	if (items.length <= count) return items;
	return Array.from(
		{ length: count },
		(_, i) => items[Math.round(((i + 1) * (items.length - 1)) / count)]
	);
}

/**
 * Read a few of a hall's seat plans and keep the most common layout: now and
 * then a single session's plan has an extra seat, so one sample can mislead.
 */
async function checkHall(
	screens: Screen[],
	screenName: string,
	ids: string[]
): Promise<HallResult> {
	const screen = resolveScreen(screens, screenName);
	const layouts: Layout[] = [];
	let lastError = '';
	for (const id of spread(ids, SAMPLES)) {
		const [cinemaId, sessionId] = id.split('-');
		try {
			const layout = describeHall(
				await getJson<RawSeatPlan>(`${API}/seat-plan/${cinemaId}/${sessionId}`)
			);
			if (layout.seats > 0) layouts.push(layout);
			else lastError = 'empty seat plan';
		} catch (err) {
			lastError = `seat plan: ${message(err)}`;
		}
	}
	if (layouts.length === 0) return { screenName, screen, error: lastError };

	const tally = new Map<number, number>();
	for (const { seats } of layouts) tally.set(seats, (tally.get(seats) ?? 0) + 1);
	const best = Math.max(...tally.values());
	const live = layouts.find((l) => tally.get(l.seats) === best)!;
	const variants = [...tally.keys()].filter((n) => n !== live.seats);
	return { screenName, screen, live, variants };
}

const label = (screen: Screen) =>
	typeof screen.id === 'number' ? `Screen ${screen.id}` : String(screen.id);

/** "SUITE A" → "Suite A", "UNIQUE" → "Unique", for a suggested string id; short acronyms ("IMAX") stay. */
const titleCase = (name: string) =>
	name
		.trim()
		.split(/\s+/)
		.map((word) => (word.length <= 4 ? word : word[0] + word.slice(1).toLowerCase()))
		.join(' ');

function pasteEntry({ screenName, live }: HallResult): string {
	const number = screenNumber(screenName);
	const id = number ?? `'${titleCase(screenName).replace(/'/g, "\\'")}'`;
	const seats = live ? live.seats : '?';
	const rows = live ? live.rows : '?';
	const wheelchair = live ? `, ${live.wheelchair} wheelchair` : '';
	return `{ id: ${id}, seats: ${seats}, rows: ${rows}, screen_m2: null, special: [] }, // "${screenName}"${wheelchair}`;
}

const pad = (text: string, width: number) => text.padEnd(width);

async function checkCinema(location: CinemaLocation, days: number) {
	const cinemaId = location.cineplexx!.id;
	const errors: string[] = [];
	const sessions = await sessionsByScreen(cinemaId, days, errors);
	const names = [...sessions.keys()].sort((a, b) => a.localeCompare(b, 'de', { numeric: true }));
	const results = await mapPool(names, (name) =>
		checkHall(location.screens, name, sessions.get(name)!)
	);
	return { location, results, errors };
}

async function main() {
	const days = parseDays(process.argv.slice(2));
	const locations = cinemaLocations.filter((c) => c.cineplexx);
	console.log(
		`Checking ${locations.length} cinemas against live seat plans (${viennaDate(1)} … ${viennaDate(days)})\n`
	);

	let drift = 0;
	let failures = 0;

	for (const location of locations) {
		const { results, errors } = await checkCinema(location, days);
		const width = Math.max(10, ...results.map((r) => r.screenName.length + 2));
		console.log(`${location.name} (${location.cineplexx!.id})`);

		const unmapped: HallResult[] = [];
		const seen = new Set<Screen>();
		for (const result of results) {
			const name = pad(`"${result.screenName}"`, width);
			if (!result.screen) {
				unmapped.push(result);
				drift++;
				console.log(`  ? ${name} not in cinemas.ts`);
				continue;
			}
			seen.add(result.screen);
			const hall = pad(label(result.screen), 12);
			if (!result.live) {
				failures++;
				console.log(`  ! ${name} ${hall} ${result.error}`);
				continue;
			}
			const { seats, rows } = result.live;
			// Only seats count as drift; a differing row count is shown alongside as a hint.
			const varies = result.variants?.length ? `, some plans ${result.variants.join('/')}` : '';
			const rowsNote =
				result.screen.rows !== undefined && result.screen.rows !== rows
					? ` (rows ${result.screen.rows} → ${rows}${varies})`
					: varies && ` (${varies.slice(2)})`;
			if (result.screen.seats !== seats) {
				drift++;
				console.log(`  ✗ ${name} ${hall} seats ${result.screen.seats} → ${seats}${rowsNote}`);
			} else {
				console.log(`  ✓ ${name} ${hall} ${seats} seats${rowsNote}`);
			}
		}

		const unchecked = location.screens.filter((s) => !seen.has(s));
		if (unchecked.length > 0) {
			console.log(`  · not checked (no showtimes): ${unchecked.map(label).join(', ')}`);
		}
		for (const error of errors) {
			failures++;
			console.log(`  ! ${error}`);
		}
		if (unmapped.length > 0) {
			console.log(`\n  Add to ${location.slug}.screens (fill in screen_m2 and special):`);
			for (const result of unmapped) console.log(`    ${pasteEntry(result)}`);
		}
		console.log('');
	}

	if (drift > 0) {
		console.log(`${drift} hall(s) differ from cinemas.ts.`);
		process.exitCode = 1;
	} else if (failures > 0) {
		console.log(`No drift found, but ${failures} lookup(s) failed.`);
		process.exitCode = 2;
	} else {
		console.log('All checked halls match cinemas.ts.');
	}
}

await main();
