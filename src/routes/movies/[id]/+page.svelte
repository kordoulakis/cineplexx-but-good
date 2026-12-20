<script lang="ts">
	import { page } from '$app/state';
	import type { CinemaSchedules } from '#lib/models/movie/CinemaSchedules.ts';
	import type { TrimmedMovie } from '#lib/models/movie/TrimmedMovie.ts';
	import DateStrip from '#lib/components/DateStrip.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import ErrorBanner from '#lib/components/ErrorBanner.svelte';
	import NextDateButton from '#lib/components/NextDateButton.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import ShowtimeChip from '#lib/components/ShowtimeChip.svelte';
	import ToggleChip from '#lib/components/ToggleChip.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import ArrowLeftIcon from '@lucide/svelte/icons/arrow-left';
	import FilmIcon from '@lucide/svelte/icons/film';
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import PlayIcon from '@lucide/svelte/icons/play';
	import { DetailParams } from '#lib/state/detailParams.svelte.ts';
	import { navigation } from '#lib/state/navigation.svelte.ts';
	import { peekSchedule, prefetchSchedules, ScheduleResource } from '#lib/state/schedule.svelte.ts';
	import {
		addDays,
		daysBetween,
		formatDateLabel,
		formatLongDate,
		formatShortDate,
		MAX_DAYS_AHEAD
	} from '#lib/utils/dates.ts';
	import { mergeListings } from '#lib/utils/filters.ts';
	import { formatRating } from '#lib/utils/ratings.ts';
	import { groupSessionsByCinema } from '#lib/utils/sessions.ts';
	import { hrefWithDate } from '#lib/utils/urlState.ts';

	/** Days ahead (from today and from the selected date) that are prefetched and marked. */
	const LOOKAHEAD_DAYS = 7;

	const slug = $derived(page.params.id ?? '');
	const params = new DetailParams({ defaultShowOnlyOv: false });
	const schedule = new ScheduleResource(() => params.date);

	/** Every listing of this film on a day (several cinemas, possibly language variants). */
	function listingsFor(sched: CinemaSchedules | null | undefined): TrimmedMovie[] {
		if (!sched) return [];
		return Object.values(sched).flatMap((r) => (r.ok ? r.data.filter((m) => m.slug === slug) : []));
	}

	function screeningsOn(sched: CinemaSchedules | null | undefined) {
		const sessions = listingsFor(sched).flatMap((m) => m.sessions);
		return params.showOnlyOv ? sessions.filter((s) => s.isOv) : sessions;
	}

	const groups = $derived(groupSessionsByCinema(screeningsOn(schedule.data)));

	const lookaheadDates = $derived(
		[
			...new Set([
				...Array.from({ length: LOOKAHEAD_DAYS + 1 }, (_, i) => addDays(params.today, i)),
				...Array.from({ length: LOOKAHEAD_DAYS }, (_, i) => addDays(params.date, i + 1))
			])
		]
			.filter((d) => daysBetween(params.today, d) <= MAX_DAYS_AHEAD)
			.sort()
	);

	// Warm the cache for the coming days so switching dates is instant and the strip can mark them.
	$effect(() => {
		const dates = lookaheadDates.filter((d) => d !== params.date);
		const controller = new AbortController();
		void prefetchSchedules(dates, controller.signal);
		return () => controller.abort();
	});

	/** true / false once a day is loaded, undefined while unknown. */
	const hasScreenings = (date: string): boolean | undefined => {
		const sched = date === params.date ? (schedule.data ?? peekSchedule(date)) : peekSchedule(date);
		return sched ? screeningsOn(sched).length > 0 : undefined;
	};

	const nextKnownDate = $derived(
		lookaheadDates.find((d) => d > params.date && hasScreenings(d) === true)
	);

	// Film details: from the selected day, else from any loaded day nearby, else the last ones seen.
	let lastSeen = $state<{ slug: string; meta: TrimmedMovie } | null>(null);
	const meta = $derived(
		mergeListings(listingsFor(schedule.data)) ??
			lookaheadDates.map((d) => mergeListings(listingsFor(peekSchedule(d)))).find(Boolean) ??
			(lastSeen?.slug === slug ? lastSeen.meta : null)
	);
	$effect(() => {
		if (meta) lastSeen = { slug, meta };
	});

	const fallbackTitle = $derived(slug.replace(/-/g, ' '));
	const title = $derived(meta?.title ?? fallbackTitle);
	const rating = $derived(formatRating(meta?.rating));
	const releaseDate = $derived(meta?.startDate ? formatLongDate(meta.startDate) : null);
	const dateLabel = $derived(formatDateLabel(params.date, params.today));
	const datePhrase = $derived(
		dateLabel === 'Today' || dateLabel === 'Tomorrow' ? dateLabel.toLowerCase() : `on ${dateLabel}`
	);
	const description = $derived(
		meta?.descriptionShort
			? meta.descriptionShort.length > 160
				? `${meta.descriptionShort.slice(0, 157)}…`
				: meta.descriptionShort
			: `Showtimes for ${title} at Cineplexx cinemas in Vienna, with OV screenings flagged.`
	);

	// "Back" returns to the previous in-app view (with its filters) when there is one.
	const canGoBack = $derived(navigation.previous !== null);
</script>

<PageMeta {title} {description} />

<div class="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
	<Button
		href="/"
		variant="ghost"
		size="sm"
		class="-ml-2 w-fit gap-1.5 text-muted-foreground hover:text-primary"
		onclick={(event: MouseEvent) => {
			if (canGoBack) {
				event.preventDefault();
				history.back();
			}
		}}
	>
		<ArrowLeftIcon class="size-4" />
		{canGoBack ? 'Back' : 'All showtimes'}
	</Button>

	<!-- Film details (stay put while dates load) -->
	<div class="flex flex-col gap-6 sm:flex-row">
		{#if meta?.posterImage?.startsWith('https://')}
			<img
				src={meta.posterImage}
				alt="Poster for {meta.title}"
				width="192"
				height="288"
				decoding="async"
				class="mx-auto h-72 w-48 shrink-0 rounded-lg object-cover shadow-lg sm:mx-0"
			/>
		{/if}
		<div class="flex flex-1 flex-col gap-3">
			<h1
				class="text-center text-4xl leading-none font-black tracking-tighter text-balance uppercase sm:text-left sm:text-5xl"
			>
				{title}
			</h1>
			{#if meta?.titleOriginalCalculated && meta.titleOriginalCalculated !== meta.title}
				<p class="text-center text-sm text-muted-foreground italic sm:text-left">
					{meta.titleOriginalCalculated}
				</p>
			{/if}

			{#if meta}
				<div class="flex flex-wrap justify-center gap-1.5 sm:justify-start">
					{#if meta.isOv}
						<span
							class="inline-flex h-5 items-center rounded bg-ov px-1.5 text-[11px] font-bold tracking-wide text-ov-foreground uppercase"
							title="Has original-version screenings"
						>
							OV
						</span>
					{/if}
					{#if rating}
						<span
							class="inline-flex h-5 items-center rounded border border-muted-foreground/30 px-1.5 text-[11px] font-semibold text-muted-foreground"
							title={meta.rating ?? undefined}
						>
							{rating}
						</span>
					{/if}
					{#if meta.runTime}
						<span
							class="inline-flex h-5 items-center gap-1 rounded border border-muted-foreground/30 px-1.5 text-[11px] font-semibold text-muted-foreground"
						>
							<FilmIcon class="size-3" aria-hidden="true" />{meta.runTime} min
						</span>
					{/if}
				</div>

				<div class="space-y-1.5 text-sm text-muted-foreground">
					{#if meta.genres.length > 0}<p>{meta.genres.join(', ')}</p>{/if}
					{#if meta.directors.length > 0}
						<p>
							<span class="font-semibold text-foreground/80">Dir.</span>
							{meta.directors.join(', ')}
						</p>
					{/if}
					{#if meta.actors.length > 0}
						<p>
							<span class="font-semibold text-foreground/80">Cast</span>
							{meta.actors.slice(0, 6).join(', ')}{meta.actors.length > 6 ? '…' : ''}
						</p>
					{/if}
					{#if releaseDate}
						<p><span class="font-semibold text-foreground/80">Release</span> {releaseDate}</p>
					{/if}
				</div>

				{#if meta.descriptionShort}
					<p class="text-sm leading-relaxed text-muted-foreground">{meta.descriptionShort}</p>
				{/if}

				{#if meta.trailerUrl}
					<a
						href={meta.trailerUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
					>
						<PlayIcon class="size-4" aria-hidden="true" /> Watch trailer
					</a>
				{/if}
			{/if}
		</div>
	</div>

	<section class="mt-4 flex flex-col gap-4" aria-labelledby="showtimes-heading">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 id="showtimes-heading" class="text-2xl font-black tracking-tighter uppercase sm:text-3xl">
				Showtimes
			</h2>
			<ToggleChip
				tone="ov"
				pressed={params.showOnlyOv}
				onclick={() => (params.showOnlyOv = !params.showOnlyOv)}
			>
				OV / OmU only
			</ToggleChip>
		</div>

		<div
			class="sticky top-0 z-30 -mx-4 border-b border-border bg-background/90 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/75"
		>
			<DateStrip
				bind:value={params.date}
				today={params.today}
				marks={hasScreenings}
				label="Showtime date"
			/>
		</div>

		{#if schedule.error}
			<ErrorBanner
				title="Couldn’t load showtimes"
				message={schedule.error}
				onRetry={() => schedule.reload()}
				retrying={schedule.loading}
			/>
		{:else if !schedule.data}
			<div class="flex min-h-40 items-center justify-center" aria-busy="true">
				<p class="animate-pulse text-muted-foreground">Loading showtimes…</p>
			</div>
		{:else if groups.length > 0}
			<div class="grid grid-cols-1 gap-8 sm:grid-cols-2">
				{#each groups as group (group.name)}
					<section class="flex flex-col gap-3" aria-label="Showtimes at {group.name}">
						<h3
							class="flex items-center gap-1.5 border-b-2 border-primary/20 pb-2 text-lg font-black tracking-tighter text-primary uppercase"
						>
							<MapPinIcon class="size-4 shrink-0" aria-hidden="true" />
							{#if group.key}
								<a
									href={hrefWithDate(`/cinemas/${group.key}`, params.date)}
									class="underline decoration-primary/30 decoration-2 underline-offset-4 transition-colors hover:decoration-primary/80"
								>
									{group.name}
								</a>
							{:else}
								{group.name}
							{/if}
						</h3>
						<div class="flex flex-wrap gap-2">
							{#each group.sessions as session (session.id)}
								<ShowtimeChip {session} />
							{/each}
						</div>
					</section>
				{/each}
			</div>
		{:else}
			<EmptyState
				title={params.showOnlyOv
					? `No original-version screenings ${datePhrase}.`
					: `No showtimes for this film ${datePhrase}.`}
			>
				{#if nextKnownDate}
					<Button onclick={() => (params.date = nextKnownDate)}>
						Next screening: {formatShortDate(nextKnownDate)}
					</Button>
				{:else}
					{#key `${params.date}|${params.showOnlyOv}|${slug}`}
						<NextDateButton
							from={params.date}
							matches={(s) => screeningsOn(s).length > 0}
							onFound={(date) => (params.date = date)}
							label="Find next screening"
							notFoundText="No upcoming screening in the published schedule. It may have left cinemas."
						/>
					{/key}
				{/if}
				{#if params.showOnlyOv}
					<Button variant="outline" onclick={() => (params.showOnlyOv = false)}>
						Show all versions
					</Button>
				{/if}
			</EmptyState>
		{/if}
	</section>
</div>
