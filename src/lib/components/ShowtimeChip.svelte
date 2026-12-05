<script lang="ts">
	import type { TrimmedSession } from '$lib/models/movie/TrimmedSession';
	import SessionBadges from '$lib/components/SessionBadges.svelte';
	import TicketIcon from '@lucide/svelte/icons/ticket';
	import { now } from '$lib/state/clock.svelte';
	import { formatTime } from '$lib/utils/dates';
	import { isPastSession, purchaseUrl } from '$lib/utils/sessions';
	import { AVAILABILITY_LABELS } from '$lib/utils/sessionTags';
	import { cn } from '$lib/utils';

	let { session }: { session: TrimmedSession } = $props();

	const time = $derived(formatTime(session.showtime));
	const past = $derived(isPastSession(session, now()));
	const bookable = $derived(session.isPurchasable && !past);
	const availability = $derived(session.availability);

	const dotClass: Record<string, string> = {
		good: 'bg-emerald-500',
		filling: 'bg-amber-500',
		few: 'bg-red-500',
		soldout: 'bg-muted-foreground'
	};

	const status = $derived.by(() => {
		if (past) return 'Started';
		if (availability === 'soldout') return 'Sold out';
		if (availability === 'closed') return 'Sales closed';
		if (!session.isPurchasable) return 'Box office';
		return null;
	});
</script>

<svelte:element
	this={bookable ? 'a' : 'div'}
	href={bookable ? purchaseUrl(session.id) : undefined}
	target={bookable ? '_blank' : undefined}
	rel={bookable ? 'noopener noreferrer' : undefined}
	class={cn(
		'flex min-w-[4.75rem] flex-col items-center gap-1 rounded-md border border-border bg-background/80 px-3 py-2 text-center transition-colors',
		bookable &&
			'outline-none hover:border-primary/50 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50',
		past && 'opacity-55'
	)}
>
	<span class="flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums">
		<span class={cn(past && 'line-through decoration-muted-foreground/60')}>{time}</span>
		{#if availability && dotClass[availability] && !past}
			<span
				class={cn('size-1.5 rounded-full', dotClass[availability])}
				title={AVAILABILITY_LABELS[availability]}
				aria-hidden="true"
			></span>
			<span class="sr-only">{AVAILABILITY_LABELS[availability]}</span>
		{/if}
	</span>
	<span class="text-[11px] leading-tight text-muted-foreground">{session.screenName}</span>
	<SessionBadges {session} />
	{#if bookable}
		<span class="flex items-center gap-1 text-[11px] font-black text-primary uppercase">
			<TicketIcon class="size-3" aria-hidden="true" />
			Tickets<span class="sr-only"> for {time} (opens cineplexx.at in a new tab)</span>
		</span>
	{:else if status}
		<span class="text-[11px] font-semibold text-muted-foreground">{status}</span>
	{/if}
</svelte:element>
