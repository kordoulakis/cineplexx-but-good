<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.ts';

	let {
		pressed,
		onclick,
		tone = 'primary',
		locked = false,
		title = undefined,
		class: className = undefined,
		children
	}: {
		pressed: boolean;
		onclick: () => void;
		/** Colour when pressed: the neutral primary, or the OV green. */
		tone?: 'primary' | 'ov';
		/** Pressed but can't be released right now (e.g. the last selected cinema). */
		locked?: boolean;
		title?: string;
		class?: string;
		children: Snippet;
	} = $props();
</script>

<button
	type="button"
	aria-pressed={pressed}
	aria-disabled={locked || undefined}
	{title}
	onclick={() => {
		if (!locked) onclick();
	}}
	class={cn(
		'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
		pressed
			? tone === 'ov'
				? 'border-ov bg-ov text-ov-foreground hover:bg-ov/90'
				: 'border-primary bg-primary text-primary-foreground hover:bg-primary/85'
			: 'border-border bg-background text-muted-foreground hover:border-foreground/30 hover:text-foreground',
		locked && 'cursor-not-allowed',
		className
	)}
>
	{@render children()}
</button>
