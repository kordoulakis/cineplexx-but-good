<script lang="ts">
	import type { ViewMode } from '#lib/models/filter/ViewMode.ts';
	import ClockIcon from '@lucide/svelte/icons/clock';
	import FilmIcon from '@lucide/svelte/icons/film';
	import MapPinIcon from '@lucide/svelte/icons/map-pin';
	import { cn } from '#lib/utils.ts';

	let { value = $bindable() }: { value: ViewMode } = $props();

	const options = [
		{ value: 'cinema', label: 'By cinema', icon: MapPinIcon },
		{ value: 'movies', label: 'By movie', icon: FilmIcon },
		{ value: 'now', label: 'Now & soon', icon: ClockIcon }
	] as const;
</script>

<div
	role="group"
	aria-label="Layout"
	class="inline-flex max-w-full items-center gap-1 rounded-full border border-border p-1"
>
	{#each options as option (option.value)}
		{@const active = value === option.value}
		<button
			type="button"
			aria-pressed={active}
			onclick={() => (value = option.value)}
			class={cn(
				'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-4',
				active
					? option.value === 'now'
						? 'bg-ov text-ov-foreground'
						: 'bg-primary text-primary-foreground'
					: 'text-muted-foreground hover:text-foreground'
			)}
		>
			<option.icon class="size-4" aria-hidden="true" />
			{option.label}
		</button>
	{/each}
</div>
