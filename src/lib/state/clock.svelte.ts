import { createSubscriber } from 'svelte/reactivity';

// Ticks every 30 s while something reactive reads it (and when the tab becomes
// visible again), so "past" showtimes and the Now & soon list stay current.
const subscribe = createSubscriber((update) => {
	const id = setInterval(update, 30_000);
	const onVisible = () => {
		if (document.visibilityState === 'visible') update();
	};
	document.addEventListener('visibilitychange', onVisible);
	return () => {
		clearInterval(id);
		document.removeEventListener('visibilitychange', onVisible);
	};
});

/** Current time in ms. Read inside a template/$derived/$effect to re-run on each tick. */
export function now(): number {
	subscribe();
	return Date.now();
}
