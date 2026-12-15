<script lang="ts">
	import CinemaCard from '#lib/components/CinemaCard.svelte';
	import PageMeta from '#lib/components/PageMeta.svelte';
	import * as Select from '#lib/components/ui/select/index.ts';
	import { cinemaLocations, cinemas } from '#lib/data/cinemas.ts';
	import { cinemaStats } from '#lib/utils/cinemaStats.ts';

	type SortKey = 'screen' | 'seats' | 'screens' | 'name';
	const sortOptions: { value: SortKey; label: string }[] = [
		{ value: 'screen', label: 'Max screen size' },
		{ value: 'seats', label: 'Total seats' },
		{ value: 'screens', label: 'Number of screens' },
		{ value: 'name', label: 'Name (A–Z)' }
	];
	let sortBy = $state<SortKey>('screen');
	const sortLabel = $derived(sortOptions.find((o) => o.value === sortBy)?.label);

	// Unknown values (no screen data) always sort last.
	const desc = (a: number | null, b: number | null) => (b ?? -1) - (a ?? -1);

	const sortedCinemas = $derived(
		[...cinemaLocations].sort((a, b) => {
			const sa = cinemaStats(a);
			const sb = cinemaStats(b);
			switch (sortBy) {
				case 'seats':
					return desc(sa.seats, sb.seats);
				case 'screens':
					return desc(sa.screens, sb.screens);
				case 'name':
					return a.name.localeCompare(b.name);
				case 'screen':
				default:
					return desc(sa.biggestScreen, sb.biggestScreen);
			}
		})
	);

	const trackedNames = new Intl.ListFormat('en-GB', { type: 'conjunction' }).format(
		cinemas.map((c) => c.name)
	);

	// All halls lists start collapsed for a clean overview.
	let expanded = $state<Record<string, boolean>>({});
</script>

<PageMeta
	title="Cinemas"
	description="Cinemas in and around Vienna compared: screens, seats, screen sizes and projection/sound technology."
/>

<div class="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
	<div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
		<div class="flex flex-col gap-1">
			<h1 class="text-4xl leading-none font-black tracking-tighter uppercase sm:text-5xl">
				Cinemas
			</h1>
			<p class="text-sm text-muted-foreground">
				In and around Vienna. Showtimes are tracked for {trackedNames}.
			</p>
		</div>

		<div class="flex items-center gap-2">
			<label
				for="sort-cinemas"
				class="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
			>
				Order by
			</label>
			<Select.Root type="single" bind:value={() => sortBy, (v) => (sortBy = v as SortKey)}>
				<Select.Trigger id="sort-cinemas" class="h-9 rounded-full pr-3 pl-4 font-semibold">
					{sortLabel}
				</Select.Trigger>
				<Select.Content align="end">
					{#each sortOptions as option (option.value)}
						<Select.Item value={option.value} label={option.label} />
					{/each}
				</Select.Content>
			</Select.Root>
		</div>
	</div>

	<div class="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-2">
		{#each sortedCinemas as cinema (cinema.slug)}
			<CinemaCard
				{cinema}
				linkTitle
				expanded={!!expanded[cinema.slug]}
				onToggle={() => (expanded[cinema.slug] = !expanded[cinema.slug])}
			/>
		{/each}
	</div>
</div>
