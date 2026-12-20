<script lang="ts">
	import { peekSeats } from '#lib/state/seats.svelte.ts';
	import { seatLevel } from '#lib/utils/seatPlan.ts';
	import { cn } from '#lib/utils.ts';

	let { sessionId, class: className }: { sessionId: string; class?: string } = $props();

	const seats = $derived(peekSeats(sessionId));
	const level = $derived(seats ? seatLevel(seats) : null);
</script>

{#if seats === undefined}
	<span
		class={cn('text-[11px] leading-tight text-muted-foreground/50 tabular-nums', className)}
		aria-hidden="true"
	>
		··· free
	</span>
{:else if seats}
	<span
		class={cn(
			'text-[11px] leading-tight font-semibold tabular-nums',
			level === 'plenty' && 'text-muted-foreground',
			level === 'filling' && 'text-amber-600 dark:text-amber-400',
			level === 'almost-full' && 'text-destructive',
			className
		)}
		title="{seats.free} of {seats.total} seats free"
	>
		<span aria-hidden="true">{seats.free} free</span><span class="sr-only">
			{seats.free} of {seats.total} seats free
		</span>
	</span>
{/if}
