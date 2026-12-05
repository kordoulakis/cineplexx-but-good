<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		description = undefined,
		children = undefined
	}: { title: string; description?: string; children?: Snippet } = $props();
</script>

<div class="flex flex-col items-center justify-center gap-3 py-14 text-center">
	<p class="text-lg font-semibold text-balance">{title}</p>
	{#if description}
		<p class="max-w-md text-sm text-balance text-muted-foreground">{description}</p>
	{/if}
	{#if children}
		<div class="mt-1 flex flex-wrap items-center justify-center gap-2">{@render children()}</div>
	{/if}
</div>
