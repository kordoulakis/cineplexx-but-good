<script lang="ts">
	import type { Tech } from '$lib/models/movie/SessionTags';
	import type { HomeFilters } from '$lib/state/homeFilters.svelte';
	import ToggleChip from '$lib/components/ToggleChip.svelte';
	import type { WhereClause } from '$lib/models/filter/WhereClause';
	import { cinemas, getScheduleCinema } from '$lib/data/cinemas';
	import { TECHS } from '$lib/utils/sessionTags';
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';

	let { filters, availableTechs }: { filters: HomeFilters; availableTechs: Tech[] } = $props();

	// Only offer formats that actually occur (plus any already selected, so they can be cleared).
	const techOptions = $derived(
		TECHS.filter((t) => availableTechs.includes(t) || filters.techs.includes(t))
	);

	let searchInput = $state<HTMLInputElement | null>(null);

	const clauseLabel = (clause: WhereClause) => {
		const name = getScheduleCinema(clause.cinema)?.name ?? clause.cinema;
		return clause.techs.length > 0 ? `${name} · ${clause.techs.join(' + ')}` : name;
	};
</script>

<div class="flex w-full flex-col gap-3">
	<div class="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-center">
		<div class="relative w-full sm:max-w-md">
			<label for="movie-search" class="sr-only">Search movies</label>
			<SearchIcon
				class="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
				aria-hidden="true"
			/>
			<input
				bind:this={searchInput}
				id="movie-search"
				type="search"
				bind:value={filters.query}
				placeholder="Search movies…"
				autocomplete="off"
				enterkeyhint="search"
				class="h-10 w-full rounded-full border border-border bg-background pr-10 pl-10 text-sm transition-shadow placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/50 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
			/>
			{#if filters.query}
				<button
					type="button"
					aria-label="Clear search"
					onclick={() => {
						filters.query = '';
						searchInput?.focus();
					}}
					class="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
				>
					<XIcon class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</div>

		<ToggleChip
			tone="ov"
			pressed={filters.showOnlyOv}
			onclick={() => (filters.showOnlyOv = !filters.showOnlyOv)}
			title="Only original-language screenings (OV, or OmU with subtitles)"
			class="self-start sm:self-auto"
		>
			OV / OmU only
		</ToggleChip>
	</div>

	{#if filters.where.length > 0}
		<div
			class="flex flex-wrap items-center gap-2"
			role="group"
			aria-labelledby="where-filter-label"
		>
			<span
				id="where-filter-label"
				class="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
				>Showing</span
			>
			{#each filters.where as clause, index (clauseLabel(clause))}
				<button
					type="button"
					onclick={() => filters.removeClause(index)}
					title="Remove this filter"
					class="inline-flex h-8 items-center gap-1.5 rounded-full border border-primary bg-primary pr-2 pl-3 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-colors outline-none hover:bg-primary/85 focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					{clauseLabel(clause)}
					<XIcon class="size-3.5" aria-hidden="true" />
					<span class="sr-only">(remove)</span>
				</button>
			{/each}
		</div>
	{/if}

	<div class="flex flex-wrap items-center gap-2" role="group" aria-labelledby="cinema-filter-label">
		<span
			id="cinema-filter-label"
			class="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
			>Cinemas</span
		>
		<ToggleChip pressed={filters.allCinemasSelected} onclick={() => filters.selectAllCinemas()}>
			All
		</ToggleChip>
		{#each cinemas as cinema (cinema.key)}
			{@const selected = filters.cinemas.includes(cinema.key)}
			{@const locked = selected && filters.cinemas.length === 1}
			<ToggleChip
				pressed={selected && !filters.allCinemasSelected}
				{locked}
				title={locked ? 'At least one cinema stays selected' : undefined}
				onclick={() =>
					// With "All" active, picking a cinema narrows down to just that one.
					filters.allCinemasSelected
						? filters.selectOnlyCinema(cinema.key)
						: filters.toggleCinema(cinema.key)}
			>
				{cinema.name}
			</ToggleChip>
		{/each}
	</div>

	{#if techOptions.length > 0}
		<div class="flex flex-wrap items-center gap-2" role="group" aria-labelledby="tech-filter-label">
			<span
				id="tech-filter-label"
				class="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
				>Format</span
			>
			{#each techOptions as tech (tech)}
				<ToggleChip pressed={filters.techs.includes(tech)} onclick={() => filters.toggleTech(tech)}>
					{tech}
				</ToggleChip>
			{/each}
		</div>
	{/if}
</div>
