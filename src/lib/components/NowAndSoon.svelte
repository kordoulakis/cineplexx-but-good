<script lang="ts">
	import type { NowItem } from '#lib/models/movie/NowItem.ts';
	import NowSessionRow from '#lib/components/NowSessionRow.svelte';

	let { items, nowMs }: { items: NowItem[]; nowMs: number } = $props();

	const onNow = $derived(items.filter((i) => i.t <= nowMs));
	const soon = $derived(items.filter((i) => i.t > nowMs));
</script>

<div class="mx-auto flex w-full max-w-2xl flex-col gap-8">
	{#if onNow.length > 0}
		<section class="flex flex-col gap-3" aria-labelledby="on-now">
			<h2
				id="on-now"
				class="flex items-center gap-2 text-sm font-black tracking-wider text-ov uppercase"
			>
				<span class="inline-block size-2 animate-pulse rounded-full bg-ov" aria-hidden="true"
				></span>
				Just started
			</h2>
			<div class="flex flex-col gap-2">
				{#each onNow as item (item.session.id)}
					<NowSessionRow {item} />
				{/each}
			</div>
		</section>
	{/if}

	{#if soon.length > 0}
		<section class="flex flex-col gap-3" aria-labelledby="starting-soon">
			<h2
				id="starting-soon"
				class="text-sm font-black tracking-wider text-muted-foreground uppercase"
			>
				Starting soon
			</h2>
			<div class="flex flex-col gap-2">
				{#each soon as item (item.session.id)}
					<NowSessionRow {item} />
				{/each}
			</div>
		</section>
	{/if}
</div>
