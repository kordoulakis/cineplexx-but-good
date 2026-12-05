<script lang="ts">
	import type { CinemaSchedules } from '$lib/models/movie/CinemaSchedules';
	import { Button } from '$lib/components/ui/button';
	import { findNextMatchingDate } from '$lib/state/schedule.svelte';

	let {
		from,
		matches,
		onFound,
		label = 'Go to next available date',
		notFoundText = 'Nothing matching in the published schedule. Try loosening your filters.'
	}: {
		/** Start searching the day after this date. */
		from: string;
		matches: (schedule: CinemaSchedules) => boolean;
		onFound: (date: string) => void;
		label?: string;
		notFoundText?: string;
	} = $props();

	let searching = $state(false);
	let notFound = $state(false);
	let controller: AbortController | null = null;

	async function search() {
		controller?.abort();
		const current = new AbortController();
		controller = current;
		searching = true;
		notFound = false;
		const date = await findNextMatchingDate(from, matches, { signal: current.signal });
		if (current.signal.aborted) return;
		searching = false;
		if (date) onFound(date);
		else notFound = true;
	}

	// Leaving the page (or the parent re-keying this button on a filter change) cancels the search.
	$effect(() => () => controller?.abort());
</script>

{#if notFound}
	<p class="text-sm text-muted-foreground">{notFoundText}</p>
{:else}
	<Button onclick={search} disabled={searching} aria-live="polite">
		{searching ? 'Searching…' : label}
	</Button>
{/if}
