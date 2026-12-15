<script lang="ts">
	import type { CinemaSection } from '#lib/utils/schedule.ts';
	import ErrorBanner from '#lib/components/ErrorBanner.svelte';
	import MovieCard from '#lib/components/MovieCard.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import { getCinemaBySlug, getScheduleCinema } from '#lib/data/cinemas.ts';
	import { hrefWithDate } from '#lib/utils/urlState.ts';

	let {
		sections,
		date,
		byDay = false,
		onRetry,
		retrying = false
	}: {
		sections: CinemaSection[];
		date: string;
		/** A date range is shown: put showtimes under day headings. */
		byDay?: boolean;
		onRetry: () => void;
		retrying?: boolean;
	} = $props();
</script>

<div class="flex flex-col gap-12">
	{#each sections as section (section.cinemaKey)}
		{@const cinema = getScheduleCinema(section.cinemaKey)}
		{@const name = getCinemaBySlug(section.cinemaKey)?.name ?? cinema?.name ?? section.cinemaKey}
		<section class="flex flex-col gap-5" aria-labelledby="cinema-{section.cinemaKey}">
			<div
				class="flex flex-col items-start justify-between gap-3 border-b-2 border-primary/20 pb-3 sm:flex-row sm:items-end"
			>
				<h2
					id="cinema-{section.cinemaKey}"
					class="text-3xl font-black tracking-tighter text-primary uppercase sm:text-4xl"
				>
					<a
						href={hrefWithDate(`/cinemas/${section.cinemaKey}`, date)}
						class="underline decoration-primary/30 decoration-2 underline-offset-4 transition-colors hover:decoration-primary/80"
					>
						{name}
					</a>
				</h2>
				{#if cinema}
					<Button
						variant="outline"
						size="sm"
						class="gap-2 font-bold"
						href="https://cineplexx.at/cinemas/{cinema.webSlug}?date={date}"
						target="_blank"
						rel="noopener noreferrer"
					>
						<span
							class="flex size-5 shrink-0 items-center justify-center rounded-full bg-cineplexx text-[10px] font-black text-white"
							aria-hidden="true"
						>
							C
						</span>
						See on cineplexx.at
						<ExternalLinkIcon class="size-3.5 opacity-70" aria-hidden="true" />
					</Button>
				{/if}
			</div>

			{#if !section.result.ok}
				<ErrorBanner compact title="Couldn’t load {name}." {onRetry} {retrying} />
			{:else if section.movies.length === 0}
				<p class="text-sm text-muted-foreground italic">
					No matching screenings at {name}
					{byDay ? 'in these days' : 'on this date'}.
				</p>
			{:else}
				<div
					class="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
				>
					{#each section.movies as movie (movie.id)}
						<MovieCard {movie} sessions={movie.filteredSessions} {date} {byDay} />
					{/each}
				</div>
			{/if}
		</section>
	{/each}
</div>
