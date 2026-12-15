<script lang="ts">
	import type { TrimmedMovie } from '#lib/models/movie/TrimmedMovie.ts';
	import type { TrimmedSession } from '#lib/models/movie/TrimmedSession.ts';
	import ShowtimeChip from '#lib/components/ShowtimeChip.svelte';
	import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import FilmIcon from '@lucide/svelte/icons/film';
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import PlayIcon from '@lucide/svelte/icons/play';
	import { daysBetween, formatDayMonth, formatShortDate, isValidDate } from '#lib/utils/dates.ts';
	import { formatRating } from '#lib/utils/ratings.ts';
	import { groupSessionsByCinema, groupSessionsByDay } from '#lib/utils/sessions.ts';
	import { TECHS } from '#lib/utils/sessionTags.ts';
	import { hrefWithDate } from '#lib/utils/urlState.ts';
	import { cn } from '#lib/utils.ts';

	let {
		movie,
		sessions,
		date = undefined,
		groupByCinema = false,
		byDay = false
	}: {
		movie: TrimmedMovie;
		/** The (already filtered, chronological) sessions to show. */
		sessions: TrimmedSession[];
		/** Selected date: carried into the detail link and used for the preview hint. */
		date?: string;
		/** Label showtimes by cinema (when the card aggregates several cinemas). */
		groupByCinema?: boolean;
		/** Put showtimes under day headings (when the sessions span a date range). */
		byDay?: boolean;
	} = $props();

	const id = $props.id();
	let expanded = $state(false);

	const detailHref = $derived(hrefWithDate(`/movies/${movie.slug}`, date));
	const days = $derived(byDay ? groupSessionsByDay(sessions) : [{ date: date ?? '', sessions }]);
	const techs = $derived(
		TECHS.filter((t) => t !== '2D' && sessions.some((s) => s.techs.includes(t)))
	);
	const rating = $derived(formatRating(movie.rating));
	const poster = $derived(movie.posterImage?.startsWith('https://') ? movie.posterImage : null);
	const showOriginalTitle = $derived(
		!!movie.titleOriginalCalculated && movie.titleOriginalCalculated !== movie.title
	);

	// Screenings before the official start date are previews.
	const opensOn = $derived.by(() => {
		const start = movie.startDate?.slice(0, 10);
		if (!date || !isValidDate(start) || daysBetween(date, start) <= 0) return null;
		return formatDayMonth(start);
	});

	const hasDetails = $derived(
		!!movie.runTime ||
			movie.genres.length > 0 ||
			movie.directors.length > 0 ||
			movie.actors.length > 0 ||
			!!movie.descriptionShort ||
			!!movie.trailerUrl
	);

	const badge =
		'inline-flex h-5 items-center rounded px-1.5 text-[11px] leading-none font-bold tracking-wide';
</script>

<article
	class="group relative isolate flex w-full flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xs transition-shadow hover:shadow-lg"
>
	{#if poster}
		<div class="absolute inset-0 -z-10" aria-hidden="true">
			<img
				src={poster}
				alt=""
				loading="lazy"
				decoding="async"
				class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
			/>
			<div
				class="absolute inset-0 bg-gradient-to-t from-background via-background/90 to-background/40"
			></div>
		</div>
	{/if}

	<div class="flex flex-1 flex-col gap-3 p-4">
		<header class="flex flex-col gap-1.5">
			<h3 class="text-lg leading-tight font-bold tracking-tight">
				<a
					href={detailHref}
					class="underline-offset-4 transition-colors hover:text-primary hover:underline"
				>
					{movie.title}
				</a>
			</h3>
			{#if showOriginalTitle}
				<p class="line-clamp-1 text-xs text-muted-foreground italic">
					{movie.titleOriginalCalculated}
				</p>
			{/if}
			{#if movie.isOv || rating || techs.length > 0}
				<div class="flex flex-wrap gap-1">
					{#if movie.isOv}
						<span
							class={cn(badge, 'bg-ov text-ov-foreground uppercase')}
							title="Has original-version screenings"
						>
							OV
						</span>
					{/if}
					{#if rating}
						<span
							class={cn(
								badge,
								'border border-muted-foreground/30 font-semibold text-muted-foreground'
							)}
							title={movie.rating ?? undefined}
						>
							{rating}
						</span>
					{/if}
					{#each techs as tech (tech)}
						<span
							class={cn(badge, 'border border-primary/25 bg-primary/5 text-primary/90 uppercase')}
						>
							{tech}
						</span>
					{/each}
				</div>
			{/if}
			{#if opensOn}
				<p class="flex items-center gap-1.5 text-xs text-muted-foreground">
					<CalendarIcon class="size-3.5" aria-hidden="true" />
					Preview · opens {opensOn}
				</p>
			{/if}
		</header>

		<section aria-label="Showtimes for {movie.title}" class="flex flex-col gap-3">
			{#each days as day (day.date)}
				<div class="flex flex-col gap-2.5">
					{#if byDay}
						<p class="text-xs font-bold text-foreground/80">{formatShortDate(day.date)}</p>
					{/if}
					{#if groupByCinema}
						{#each groupSessionsByCinema(day.sessions) as group (group.name)}
							<div class="flex flex-col gap-1.5">
								<p
									class="flex items-center gap-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase"
								>
									<MapPinIcon class="size-3 shrink-0" aria-hidden="true" />
									{group.name}
								</p>
								<div class="flex flex-wrap gap-1.5">
									{#each group.sessions as session (session.id)}
										<ShowtimeChip {session} />
									{/each}
								</div>
							</div>
						{/each}
					{:else}
						<div class="flex flex-wrap gap-1.5">
							{#each day.sessions as session (session.id)}
								<ShowtimeChip {session} />
							{/each}
						</div>
					{/if}
				</div>
			{/each}
		</section>

		{#if hasDetails}
			<div
				id="{id}-details"
				hidden={!expanded}
				class="space-y-2 border-t border-border pt-3 text-xs text-muted-foreground"
			>
				{#if movie.runTime || movie.genres.length > 0}
					<p class="flex flex-wrap items-center gap-x-3 gap-y-1">
						{#if movie.runTime}
							<span class="flex items-center gap-1">
								<FilmIcon class="size-3" aria-hidden="true" />
								{movie.runTime} min
							</span>
						{/if}
						{#if movie.genres.length > 0}<span>{movie.genres.join(', ')}</span>{/if}
					</p>
				{/if}
				{#if movie.directors.length > 0}
					<p>
						<span class="font-semibold text-foreground/80">Dir.</span>
						{movie.directors.join(', ')}
					</p>
				{/if}
				{#if movie.actors.length > 0}
					<p>
						<span class="font-semibold text-foreground/80">Cast</span>
						{movie.actors.slice(0, 4).join(', ')}{movie.actors.length > 4 ? '…' : ''}
					</p>
				{/if}
				{#if movie.descriptionShort}
					<p class="line-clamp-5 leading-relaxed">{movie.descriptionShort}</p>
				{/if}
				{#if movie.trailerUrl}
					<a
						href={movie.trailerUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
					>
						<PlayIcon class="size-3.5" aria-hidden="true" />
						Watch trailer
					</a>
				{/if}
			</div>
		{/if}

		<footer class="mt-auto flex items-center justify-between gap-2 pt-1">
			{#if hasDetails}
				<button
					type="button"
					aria-expanded={expanded}
					aria-controls="{id}-details"
					onclick={() => (expanded = !expanded)}
					class="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
				>
					{expanded ? 'Hide details' : 'Details'}
					<ChevronDownIcon
						class={cn('size-3.5 transition-transform duration-200', expanded && 'rotate-180')}
						aria-hidden="true"
					/>
				</button>
			{:else}
				<span></span>
			{/if}
			<a
				href={detailHref}
				class="inline-flex items-center gap-1 rounded-md border border-border bg-background/70 px-2.5 py-1 text-xs font-bold text-foreground/80 transition-colors hover:border-primary/50 hover:text-primary"
			>
				All dates
				<ArrowRightIcon class="size-3.5" aria-hidden="true" />
			</a>
		</footer>
	</div>
</article>
