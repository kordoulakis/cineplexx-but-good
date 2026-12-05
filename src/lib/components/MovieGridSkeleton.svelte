<script lang="ts">
	let { count = 8, heading = true }: { count?: number; heading?: boolean } = $props();

	const placeholders = $derived(Array.from({ length: count }, (_, i) => i));
</script>

<div class="flex flex-col gap-6" aria-busy="true" aria-live="polite">
	<span class="sr-only">Loading showtimes…</span>
	{#if heading}
		<div class="h-9 w-56 animate-pulse rounded-md bg-muted" aria-hidden="true"></div>
	{/if}
	<div
		class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
		aria-hidden="true"
	>
		{#each placeholders as i (i)}
			<div class="flex h-64 flex-col gap-3 rounded-xl border border-border p-4">
				<div class="h-5 w-3/4 animate-pulse rounded bg-muted"></div>
				<div class="h-4 w-1/3 animate-pulse rounded bg-muted"></div>
				<div class="mt-2 flex gap-2">
					<div class="h-16 w-20 animate-pulse rounded-md bg-muted"></div>
					<div class="h-16 w-20 animate-pulse rounded-md bg-muted"></div>
					<div class="h-16 w-20 animate-pulse rounded-md bg-muted"></div>
				</div>
				<div class="mt-auto h-8 w-full animate-pulse rounded-md bg-muted"></div>
			</div>
		{/each}
	</div>
</div>
