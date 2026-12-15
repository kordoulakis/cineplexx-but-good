<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import RotateCwIcon from '@lucide/svelte/icons/rotate-cw';
	import { cn } from '#lib/utils.ts';

	let {
		title,
		message = undefined,
		onRetry = undefined,
		retrying = false,
		compact = false
	}: {
		title: string;
		message?: string;
		onRetry?: () => void;
		retrying?: boolean;
		/** Single-line variant for a failure inside a section. */
		compact?: boolean;
	} = $props();
</script>

<div
	role="alert"
	class={cn(
		'flex w-full flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/10 text-destructive sm:flex-row sm:items-center sm:justify-between',
		compact ? 'px-3 py-2 text-sm' : 'p-4'
	)}
>
	<div>
		<p class="font-bold">{title}</p>
		{#if message}<p class="text-sm">{message}</p>{/if}
	</div>
	{#if onRetry}
		<Button
			variant="outline"
			size="sm"
			class="shrink-0 gap-1.5 self-start sm:self-auto"
			onclick={onRetry}
			disabled={retrying}
		>
			<RotateCwIcon class={cn('size-4', retrying && 'animate-spin')} aria-hidden="true" />
			{retrying ? 'Retrying…' : 'Try again'}
		</Button>
	{/if}
</div>
