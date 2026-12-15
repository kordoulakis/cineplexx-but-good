<script lang="ts">
	import { page } from '$app/state';
	import CinemaCard from '#lib/components/CinemaCard.svelte';
	import DateStrip from '#lib/components/DateStrip.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import ErrorBanner from '#lib/components/ErrorBanner.svelte';
	import MovieCard from '#lib/components/MovieCard.svelte';
	import MovieGridSkeleton from '#lib/components/MovieGridSkeleton.svelte';
	import NextDateButton from '#lib/components/NextDateButton.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import ToggleChip from '#lib/components/ToggleChip.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import { getCinemaBySlug, getScheduleCinema } from '#lib/data/cinemas.ts';
	import { now } from '#lib/state/clock.svelte.ts';
	import { DetailParams } from '#lib/state/detailParams.svelte.ts';
	import { ScheduleResource } from '#lib/state/schedule.svelte.ts';
	import {
		filterByCinema,
		hasMatches,
		sortMovies,
		type ScheduleFilters
	} from '#lib/utils/schedule.ts';

	const slug = $derived(page.params.slug ?? '');
	const cinema = $derived(getCinemaBySlug(slug));
	const scheduleCinema = $derived(getScheduleCinema(slug));

	const params = new DetailParams({ defaultShowOnlyOv: true });
	const schedule = new ScheduleResource(() => (scheduleCinema ? params.date : null));

	let hallsOpen = $state(false);

	const filters = $derived<ScheduleFilters>({
		cinemas: [slug],
		showOnlyOv: params.showOnlyOv,
		selectedTechs: [],
		query: ''
	});
	const section = $derived(schedule.data ? filterByCinema(schedule.data, filters)[0] : undefined);
	const movies = $derived(section ? sortMovies(section.movies, 'time', now()) : []);
</script>

<PageMeta
	title={cinema?.name ?? 'Cinema not found'}
	description={cinema
		? `${cinema.name}, ${cinema.address}: showtimes, screens, seats and technology.`
		: 'This cinema could not be found.'}
/>

<div class="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6">
	<Button
		href="/cinemas"
		variant="ghost"
		size="sm"
		class="-ml-2 w-fit gap-1.5 text-muted-foreground hover:text-primary"
	>
		<ArrowLeftIcon class="size-4" />
		All cinemas
	</Button>

	{#if cinema}
		<div class="max-w-3xl">
			<CinemaCard
				{cinema}
				headingLevel={1}
				expanded={hallsOpen}
				onToggle={() => (hallsOpen = !hallsOpen)}
			/>
		</div>

		{#if scheduleCinema}
			<section class="flex flex-col gap-4" aria-labelledby="showtimes-heading">
				<div class="flex flex-wrap items-center justify-between gap-3">
					<h2
						id="showtimes-heading"
						class="text-2xl font-black tracking-tighter uppercase sm:text-3xl"
					>
						Showtimes
					</h2>
					<div class="flex items-center gap-3">
						<ToggleChip
							tone="ov"
							pressed={params.showOnlyOv}
							onclick={() => (params.showOnlyOv = !params.showOnlyOv)}
						>
							OV / OmU only
						</ToggleChip>
						<a
							href="/?cinemas={slug}&date={params.date}"
							class="text-sm font-semibold text-muted-foreground underline underline-offset-4 hover:text-primary"
						>
							Open in schedule
						</a>
					</div>
				</div>

				<div
					class="sticky top-0 z-30 -mx-4 border-b border-border bg-background/90 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/75"
				>
					<DateStrip bind:value={params.date} today={params.today} label="Showtime date" />
				</div>

				{#if schedule.error || (section && !section.result.ok)}
					<ErrorBanner
						title="Couldn’t load showtimes for {cinema.name}"
						message={schedule.error ?? 'Cineplexx didn’t respond. Please try again in a moment.'}
						onRetry={() => schedule.reload()}
						retrying={schedule.loading}
					/>
				{:else if !schedule.data}
					<MovieGridSkeleton heading={false} />
				{:else if movies.length > 0}
					<div
						class="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
					>
						{#each movies as movie (movie.id)}
							<MovieCard {movie} sessions={movie.filteredSessions} date={params.date} />
						{/each}
					</div>
				{:else}
					<EmptyState
						title={params.showOnlyOv
							? 'No original-version screenings on this date.'
							: 'No screenings on this date.'}
					>
						{#key `${params.date}|${params.showOnlyOv}`}
							<NextDateButton
								from={params.date}
								matches={(s) => hasMatches(s, filters)}
								onFound={(date) => (params.date = date)}
							/>
						{/key}
						{#if params.showOnlyOv}
							<Button variant="outline" onclick={() => (params.showOnlyOv = false)}>
								Show all versions
							</Button>
						{/if}
					</EmptyState>
				{/if}
			</section>
		{:else}
			<p class="text-sm text-muted-foreground">
				Showtimes aren’t tracked for this cinema yet, only its screen details.
			</p>
		{/if}
	{:else}
		<EmptyState title="We couldn’t find that cinema.">
			<Button href="/cinemas" class="gap-2">
				<ArrowLeftIcon class="size-4" />
				Back to all cinemas
			</Button>
		</EmptyState>
	{/if}
</div>
