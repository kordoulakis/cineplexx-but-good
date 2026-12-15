<script lang="ts">
	import type { TrimmedSession } from '#lib/models/movie/TrimmedSession.ts';
	import SeatsLeft from '#lib/components/SeatsLeft.svelte';
	import SessionBadges from '#lib/components/SessionBadges.svelte';
	import TicketIcon from '@lucide/svelte/icons/ticket';
	import { now } from '#lib/state/clock.svelte.ts';
	import { watchSeats } from '#lib/state/seats.svelte.ts';
	import { formatTime } from '#lib/utils/dates.ts';
	import { isPastSession, purchaseUrl } from '#lib/utils/sessions.ts';
	import { cn } from '#lib/utils.ts';

	let { session }: { session: TrimmedSession } = $props();

	const time = $derived(formatTime(session.showtime));
	const past = $derived(isPastSession(session, now()));
	const bookable = $derived(session.isPurchasable && !past);
	const availability = $derived(session.availability);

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
	{@attach bookable && watchSeats(session.id)}
	class={cn(
		'flex min-w-[4.75rem] flex-col items-center gap-1 rounded-md border border-border bg-background/80 px-3 py-2 text-center transition-colors',
		bookable &&
			'outline-none hover:border-primary/50 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50',
		past && 'opacity-55'
	)}
>
	<span
		class={cn(
			'font-mono text-sm font-bold tabular-nums',
			past && 'line-through decoration-muted-foreground/60'
		)}
	>
		{time}
	</span>
	<span class="text-[11px] leading-tight text-muted-foreground">{session.screenName}</span>
	<SessionBadges {session} />
	{#if bookable}
		<SeatsLeft sessionId={session.id} />
		<span class="flex items-center gap-1 text-[11px] font-black text-primary uppercase">
			<TicketIcon class="size-3" aria-hidden="true" />
			Tickets<span class="sr-only"> for {time} (opens cineplexx.at in a new tab)</span>
		</span>
	{:else if status}
		<span class="text-[11px] font-semibold text-muted-foreground">{status}</span>
	{/if}
</svelte:element>
