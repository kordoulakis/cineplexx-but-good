<script lang="ts">
	import type { CinemaLocation } from '#lib/models/cinema/CinemaLocation.ts';
	import type { Screen } from '#lib/models/cinema/Screen.ts';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import ArmchairIcon from '@lucide/svelte/icons/armchair';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import ImagesIcon from '@lucide/svelte/icons/images';
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import MaximizeIcon from '@lucide/svelte/icons/maximize';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import TicketIcon from '@lucide/svelte/icons/ticket';
	import { cinemaStats } from '#lib/utils/cinemaStats.ts';
	import { cn } from '#lib/utils.ts';

	let {
		cinema,
		expanded = false,
		onToggle = undefined,
		linkTitle = false,
		headingLevel = 2
	}: {
		cinema: CinemaLocation;
		/** Whether the halls list is shown. */
		expanded?: boolean;
		/** When set, a show/hide toggle for the halls list is rendered. */
		onToggle?: () => void;
		/** Link the title to the cinema's page (overview grid). */
		linkTitle?: boolean;
		headingLevel?: 1 | 2;
	} = $props();

	const id = $props.id();
	const stats = $derived(cinemaStats(cinema));
	const hasShowtimes = $derived(!!cinema.cineplexx);

	const screenLabel = (screen: Screen) =>
		typeof screen.id === 'number' ? `Screen ${screen.id}` : screen.id;

	const mapsUrl = (address: string) =>
		`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

	const hallInfoUrl = (id: number) => `https://cineplexx.at/info/hallinfo/${id}`;

	const statItems = $derived([
		{ icon: MonitorIcon, value: stats.screens, label: 'Screens' },
		{ icon: ArmchairIcon, value: stats.seats?.toLocaleString('en-GB') ?? null, label: 'Seats' },
		{ icon: MaximizeIcon, value: stats.biggestScreen, label: 'Max m²' }
	]);
</script>

<article
	class="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 text-card-foreground"
>
	<header class="flex flex-col gap-2">
		<div class="flex items-start justify-between gap-3">
			<svelte:element
				this={headingLevel === 1 ? 'h1' : 'h2'}
				class={cn(
					'leading-tight font-black tracking-tighter text-primary uppercase',
					headingLevel === 1 ? 'text-3xl sm:text-4xl' : 'text-2xl'
				)}
			>
				{#if linkTitle}
					<a
						href="/cinemas/{cinema.slug}"
						class="underline decoration-primary/30 decoration-2 underline-offset-4 transition-colors hover:decoration-primary/80"
					>
						{cinema.name}
					</a>
				{:else}
					{cinema.name}
				{/if}
			</svelte:element>
			{#if cinema.notes}
				<Badge
					variant="outline"
					class="shrink-0 border-amber-500/30 bg-amber-500/10 text-[11px] font-medium text-amber-700 dark:text-amber-400"
				>
					{cinema.notes}
				</Badge>
			{/if}
		</div>

		<a
			href={mapsUrl(cinema.address)}
			target="_blank"
			rel="noopener noreferrer external"
			class="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
		>
			<MapPinIcon class="size-4 shrink-0 text-cineplexx" aria-hidden="true" />
			<span>{cinema.address}</span>
			<ExternalLinkIcon class="size-3 opacity-60" aria-hidden="true" />
			<span class="sr-only">(opens Google Maps)</span>
		</a>
	</header>

	<div class="grid grid-cols-3 gap-2">
		{#each statItems as item (item.label)}
			<div class="flex flex-col items-center justify-center rounded-lg bg-muted/50 px-2 py-3">
				<item.icon class="mb-1 size-4 text-muted-foreground" aria-hidden="true" />
				<span class="text-xl font-black tabular-nums">{item.value ?? '—'}</span>
				<span class="text-[11px] tracking-wider text-muted-foreground uppercase">{item.label}</span>
			</div>
		{/each}
	</div>

	{#if linkTitle && hasShowtimes}
		<a
			href="/cinemas/{cinema.slug}"
			class="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-primary hover:underline"
		>
			<TicketIcon class="size-4" aria-hidden="true" />
			Showtimes &amp; details
		</a>
	{/if}

	{#if cinema.hallInfoId}
		<a
			href={hallInfoUrl(cinema.hallInfoId)}
			target="_blank"
			rel="noopener noreferrer external"
			class="inline-flex w-fit items-center gap-1.5 text-sm font-bold text-primary hover:underline"
		>
			<ImagesIcon class="size-4" aria-hidden="true" />
			Hall photos &amp; seat maps
			<ExternalLinkIcon class="size-3 opacity-60" aria-hidden="true" />
			<span class="sr-only">(opens cineplexx.at in a new tab)</span>
		</a>
	{/if}

	{#if cinema.screens.length > 0}
		{#if onToggle}
			<button
				type="button"
				onclick={onToggle}
				aria-expanded={expanded}
				aria-controls="{id}-halls"
				class="mt-auto flex items-center justify-between gap-2 text-sm font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:text-primary"
			>
				<span>{cinema.screens.length} halls</span>
				<span class="flex items-center gap-1">
					{expanded ? 'Hide' : 'Show'}
					<ChevronDownIcon
						class={cn('size-4 transition-transform duration-200', expanded && 'rotate-180')}
						aria-hidden="true"
					/>
				</span>
			</button>
		{:else}
			<h3 class="mt-auto text-sm font-semibold tracking-wider text-muted-foreground uppercase">
				{cinema.screens.length} halls
			</h3>
		{/if}

		<div id="{id}-halls" hidden={!expanded} class="flex flex-col gap-2 border-t border-border pt-3">
			{#each cinema.screens as screen (screen.id)}
				<div class="flex flex-col gap-1.5 rounded-md bg-muted/30 p-3">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-sm font-bold">{screenLabel(screen)}</span>
						<div class="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
							<span class="flex items-center gap-1">
								<ArmchairIcon class="size-3.5" aria-hidden="true" />
								{screen.seats} seats
							</span>
							{#if screen.rows}<span>{screen.rows} rows</span>{/if}
							{#if screen.screen_m2 != null}
								<span class="flex items-center gap-1">
									<MaximizeIcon class="size-3.5" aria-hidden="true" />
									{screen.screen_m2} m²
								</span>
							{/if}
						</div>
					</div>
					{#if screen.special.length > 0}
						<div class="flex flex-wrap gap-1">
							{#each screen.special as tech (tech)}
								<Badge
									variant="outline"
									class="border-primary/20 bg-primary/5 px-1.5 py-0 text-[11px] font-semibold tracking-wide text-primary/80"
								>
									{tech}
								</Badge>
							{/each}
						</div>
					{/if}
				</div>
			{/each}
			{#if cinema.total_screens && cinema.total_screens > cinema.screens.length}
				<p class="pt-1 text-center text-xs text-muted-foreground italic">
					+ {cinema.total_screens - cinema.screens.length} more (data unavailable)
				</p>
			{/if}
		</div>
	{/if}
</article>
