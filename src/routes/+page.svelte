<script lang="ts">
	import DateStrip from '#lib/components/DateStrip.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import ErrorBanner from '#lib/components/ErrorBanner.svelte';
	import FilterControls from '#lib/components/FilterControls.svelte';
	import MovieCard from '#lib/components/MovieCard.svelte';
	import MovieGridSkeleton from '#lib/components/MovieGridSkeleton.svelte';
	import NextDateButton from '#lib/components/NextDateButton.svelte';
	import NowAndSoon from '#lib/components/NowAndSoon.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import ScheduleByCinema from '#lib/components/ScheduleByCinema.svelte';
	import ViewSwitch from '#lib/components/ViewSwitch.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import type { SortMode } from '#lib/models/index.ts';
	import * as Select from '#lib/components/ui/select/index.ts';
	import { now } from '#lib/state/clock.svelte.ts';
	import { HomeFilters } from '#lib/state/homeFilters.svelte.ts';
	import { ScheduleResource } from '#lib/state/schedule.svelte.ts';
	import { formatDateLabel } from '#lib/utils/dates.ts';
	import {
		availableTechs,
		countShowtimes,
		filterByCinema,
		filterByMovie,
		hasMatches,
		nowItems,
		sortMovies
	} from '#lib/utils/schedule.ts';

	const filters = new HomeFilters();
	const sortOptions: { value: SortMode; label: string }[] = [
		{ value: 'time', label: 'Next showtime' },
		{ value: 'title', label: 'Title (A–Z)' }
	];
	const sortLabel = $derived(sortOptions.find((o) => o.value === filters.sort)?.label);
	const schedule = new ScheduleResource(() => filters.activeDates);

	const nowMs = $derived(now());
	const data = $derived(schedule.data ?? {});
	const scheduleFilters = $derived(filters.scheduleFilters);

	const sections = $derived(
		filters.view === 'cinema'
			? filterByCinema(data, scheduleFilters).map((section) => ({
					...section,
					movies: sortMovies(section.movies, filters.sort, nowMs)
				}))
			: []
	);
	const mergedMovies = $derived(
		filters.view === 'movies'
			? sortMovies(filterByMovie(data, scheduleFilters), filters.sort, nowMs)
			: []
	);
	const upcoming = $derived(filters.view === 'now' ? nowItems(data, scheduleFilters, nowMs) : []);

	const visibleMovies = $derived(
		filters.view === 'cinema' ? sections.flatMap((s) => s.movies) : mergedMovies
	);
	const filmCount = $derived(new Set(visibleMovies.map((m) => m.slug)).size);
	const showtimeCount = $derived(
		filters.view === 'now' ? upcoming.length : countShowtimes(visibleMovies)
	);
	const anyMatches = $derived(showtimeCount > 0);
	const techOptions = $derived(availableTechs(data, filters.cinemas));
	const isRange = $derived(filters.isRange);
	const dateLabel = $derived(
		isRange && filters.dateTo
			? `${formatDateLabel(filters.date, filters.today)} – ${formatDateLabel(filters.dateTo, filters.today)}`
			: formatDateLabel(filters.date, filters.today)
	);
	// "today" / "tomorrow" / "on Sat 6 Dec" / "from Today – Sun 7 Dec", for use inside a sentence.
	const datePhrase = $derived(
		isRange
			? `from ${dateLabel}`
			: dateLabel === 'Today' || dateLabel === 'Tomorrow'
				? dateLabel.toLowerCase()
				: `on ${dateLabel}`
	);
	const failedCinemas = $derived(filters.cinemas.filter((key) => data[key] && !data[key].ok));
	const allSelectedFailed = $derived(
		!!schedule.data && failedCinemas.length === filters.cinemas.length
	);

	// An AI search that found something needs no automatic jump to a later date.
	$effect(() => {
		if (filters.shouldAutoNext && schedule.data && !schedule.loading && anyMatches) {
			filters.autoNextFor = null;
		}
	});
	const jumpNotice = $derived(
		filters.jumpedFrom?.signature === filters.signature ? filters.jumpedFrom.label : null
	);
</script>

<PageMeta
	description="Every Cineplexx showtime in Vienna on one page, with original-version (OV/OmU) and IMAX screenings flagged up front."
/>

<h1 class="sr-only">Cineplexx showtimes in Vienna</h1>

{#if filters.view !== 'now'}
	<div
		class="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75"
	>
		<div class="mx-auto w-full max-w-7xl px-4 py-2">
			<DateStrip
				bind:value={() => filters.date, (date) => filters.selectDate(date)}
				rangeEnd={filters.dateTo}
				onClearRange={() => filters.clearRange()}
				today={filters.today}
				label="Showtime date"
			/>
		</div>
	</div>
{/if}

<div class="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6">
	<div class="flex flex-col items-center gap-5">
		<ViewSwitch bind:value={filters.view} />
		<FilterControls {filters} availableTechs={techOptions} />
	</div>

	{#if schedule.error || allSelectedFailed}
		<ErrorBanner
			title="Couldn’t load showtimes"
			message={schedule.error ?? 'Cineplexx didn’t respond. Please try again in a moment.'}
			onRetry={() => schedule.reload()}
			retrying={schedule.loading}
		/>
	{:else if !schedule.data}
		<MovieGridSkeleton heading={filters.view === 'cinema'} />
	{:else}
		<div
			class="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 text-sm"
		>
			<p class="text-muted-foreground" aria-live="polite">
				{#if filters.view === 'now'}
					<span class="font-semibold text-foreground">{showtimeCount}</span>
					{showtimeCount === 1 ? 'showtime' : 'showtimes'} in the next 6 hours
				{:else}
					<span class="font-semibold text-foreground">{dateLabel}</span> ·
					{filmCount}
					{filmCount === 1 ? 'film' : 'films'} · {showtimeCount}
					{showtimeCount === 1 ? 'showtime' : 'showtimes'}
				{/if}
			</p>
			<div class="flex items-center gap-3">
				{#if filters.hasActiveFilters}
					<button
						type="button"
						onclick={() => filters.clearFilters()}
						class="text-xs font-semibold text-muted-foreground underline underline-offset-4 hover:text-primary"
					>
						Clear filters
					</button>
				{/if}
				{#if filters.view !== 'now'}
					<label for="sort-movies" class="sr-only">Sort movies</label>
					<Select.Root
						type="single"
						bind:value={() => filters.sort, (v) => (filters.sort = v as SortMode)}
					>
						<Select.Trigger
							id="sort-movies"
							class="h-8 rounded-full pr-2.5 pl-3 text-xs font-semibold"
						>
							{sortLabel}
						</Select.Trigger>
						<Select.Content align="end">
							{#each sortOptions as option (option.value)}
								<Select.Item value={option.value} label={option.label} />
							{/each}
						</Select.Content>
					</Select.Root>
				{/if}
			</div>
		</div>

		{#if jumpNotice}
			<p class="-mt-3 text-sm text-muted-foreground" role="status">
				Nothing matched {jumpNotice}, so this is the next date that does.
			</p>
		{/if}

		{#if filters.view !== 'cinema' && failedCinemas.length > 0}
			<ErrorBanner
				compact
				title="Some cinemas couldn’t be loaded, so this list may be incomplete."
				onRetry={() => schedule.reload()}
				retrying={schedule.loading}
			/>
		{/if}

		{#if filters.view === 'cinema' && sections.some((s) => !s.result.ok || s.movies.length > 0)}
			<ScheduleByCinema
				{sections}
				date={filters.date}
				byDay={isRange}
				onRetry={() => schedule.reload()}
				retrying={schedule.loading}
			/>
		{:else if filters.view === 'movies' && anyMatches}
			<div class="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{#each mergedMovies as movie (movie.slug)}
					<MovieCard
						{movie}
						sessions={movie.filteredSessions}
						date={filters.date}
						groupByCinema
						byDay={isRange}
					/>
				{/each}
			</div>
		{:else if filters.view === 'now' && anyMatches}
			<NowAndSoon items={upcoming} {nowMs} />
		{/if}

		{#if !anyMatches}
			{#if filters.view === 'now'}
				<EmptyState
					title="Nothing starting in the next 6 hours at your cinemas."
					description="Check the full schedule for later today and the coming days, or loosen your filters."
				>
					<Button onclick={() => (filters.view = 'cinema')}>See the full schedule</Button>
				</EmptyState>
			{:else}
				<EmptyState
					title="Nothing matches these filters {datePhrase}."
					description={filters.hasActiveFilters
						? 'Try another date, or clear some filters.'
						: undefined}
				>
					{#key filters.signature}
						<NextDateButton
							from={filters.dateTo ?? filters.date}
							matches={(s) => hasMatches(s, scheduleFilters)}
							auto={filters.shouldAutoNext}
							onFound={(date) =>
								filters.shouldAutoNext
									? filters.jumpTo(date, datePhrase)
									: filters.selectDate(date)}
							onNotFound={() => (filters.autoNextFor = null)}
						/>
					{/key}
					{#if filters.hasActiveFilters}
						<Button variant="outline" onclick={() => filters.clearFilters()}>Clear filters</Button>
					{/if}
				</EmptyState>
			{/if}
		{/if}
	{/if}
</div>
