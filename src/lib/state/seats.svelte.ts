/**
 * Client-side access to `/api/seats`: a shared, reactive cache of seat counts by
 * session id. Showtimes register with `watchSeats` and are looked up once they
 * scroll into view; ids queued within a short window go out as one batched request.
 */
import type { Attachment } from 'svelte/attachments';
import { SvelteMap } from 'svelte/reactivity';
import type { SeatCount } from '#lib/models/movie/SeatCount.ts';
import type { SeatCounts } from '#lib/models/movie/SeatCounts.ts';

/** Matches the server's cache lifetime: counts change as people book. */
const TTL_MS = 5 * 60 * 1000;
const BATCH_SIZE = 24;
const DEBOUNCE_MS = 150;

interface Entry {
	value: SeatCount | null;
	fetchedAt: number;
}

const cache = new SvelteMap<string, Entry>();
// Request bookkeeping only; nothing renders from these, so they needn't be reactive.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const queued = new Set<string>();
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const inflight = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let flushing = false;

/** The cached seat count for a session: undefined while unknown, null if the lookup failed. */
export function peekSeats(id: string): SeatCount | null | undefined {
	return cache.get(id)?.value;
}

function isFresh(id: string): boolean {
	const entry = cache.get(id);
	return entry !== undefined && Date.now() - entry.fetchedAt < TTL_MS;
}

/** Queue a lookup unless a fresh count is cached or one is already on its way. */
export function requestSeats(id: string): void {
	if (isFresh(id) || inflight.has(id) || queued.has(id)) return;
	queued.add(id);
	clearTimeout(flushTimer);
	flushTimer = setTimeout(flush, DEBOUNCE_MS);
}

async function flush(): Promise<void> {
	if (flushing) return;
	flushing = true;
	try {
		// One batch at a time, so a long page doesn't fire many requests at once.
		while (queued.size > 0) {
			const batch = [...queued].slice(0, BATCH_SIZE);
			for (const id of batch) {
				queued.delete(id);
				inflight.add(id);
			}
			try {
				const response = await fetch(`/api/seats?ids=${batch.map(encodeURIComponent).join(',')}`);
				if (!response.ok) throw new Error(`HTTP ${response.status}`);
				const counts = (await response.json()) as SeatCounts;
				const fetchedAt = Date.now();
				for (const id of batch) cache.set(id, { value: counts[id] ?? null, fetchedAt });
			} catch {
				// Leave these uncached: they're retried the next time they scroll into view.
			} finally {
				for (const id of batch) inflight.delete(id);
			}
		}
	} finally {
		flushing = false;
	}
}

let observer: IntersectionObserver | undefined;
const watchedIds = new WeakMap<Element, string>();

function getObserver(): IntersectionObserver {
	observer ??= new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				const id = watchedIds.get(entry.target);
				if (entry.isIntersecting && id) requestSeats(id);
			}
		},
		{ rootMargin: '200px 0px' }
	);
	return observer;
}

/** Attachment: look up this session's seats whenever its element scrolls into view. */
export function watchSeats(id: string): Attachment<HTMLElement> {
	return (node) => {
		if (typeof IntersectionObserver === 'undefined') {
			requestSeats(id);
			return;
		}
		const io = getObserver();
		watchedIds.set(node, id);
		io.observe(node);
		return () => {
			io.unobserve(node);
			watchedIds.delete(node);
		};
	};
}
