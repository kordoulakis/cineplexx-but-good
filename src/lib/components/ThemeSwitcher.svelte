<script lang="ts">
	import { setMode, userPrefersMode } from 'mode-watcher';
	import MonitorIcon from '@lucide/svelte/icons/monitor';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';
	import { Button } from '#lib/components/ui/button/index.ts';

	// Cycles system → light → dark → system, so "follow my device" is always reachable again.
	const order = ['system', 'light', 'dark'] as const;
	const labels = { system: 'System', light: 'Light', dark: 'Dark' };

	const current = $derived(userPrefersMode.current);
	const next = $derived(order[(order.indexOf(current) + 1) % order.length]);
	const description = $derived(`Theme: ${labels[current]}. Switch to ${labels[next]}.`);
</script>

<Button
	onclick={() => setMode(next)}
	variant="ghost"
	size="icon"
	aria-label={description}
	title={description}
>
	{#if current === 'light'}
		<SunIcon class="size-[1.2rem]" />
	{:else if current === 'dark'}
		<MoonIcon class="size-[1.2rem]" />
	{:else}
		<MonitorIcon class="size-[1.2rem]" />
	{/if}
</Button>
