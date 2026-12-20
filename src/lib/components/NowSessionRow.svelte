<script lang="ts">
	import type { NowItem } from '#lib/models/movie/NowItem.ts';
	import SeatsLeft from '#lib/components/SeatsLeft.svelte';
	import SessionBadges from '#lib/components/SessionBadges.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import TicketIcon from '@lucide/svelte/icons/ticket';
	import { now } from '#lib/state/clock.svelte.ts';
	import { watchSeats } from '#lib/state/seats.svelte.ts';
	import { formatTime } from '#lib/utils/dates.ts';
	import { cinemaShortName, isPastSession, purchaseUrl } from '#lib/utils/sessions.ts';

	let { item }: { item: NowItem } = $props();

	const time = $derived(formatTime(item.session.showtime));
	const minutes = $derived(Math.round((item.t - now()) / 60_000));
	const relative = $derived(
		minutes > 0
			? minutes < 60
				? `in ${minutes} min`
				: `in ${Math.floor(minutes / 60)} h ${minutes % 60} min`
			: minutes === 0
				? 'starting now'
				: `started ${-minutes} min ago`
	);
	const bookable = $derived(item.session.isPurchasable && !isPastSession(item.session, now()));
</script>

<div
	{@attach bookable && watchSeats(item.session.id)}
	class="flex items-center gap-1 rounded-lg border border-border bg-card/60 pr-2.5 transition-colors hover:border-primary/40 hover:bg-accent"
>
	<a href="/movies/{item.movie.slug}" class="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5">
		<span class="flex w-16 shrink-0 flex-col">
			<span class="font-mono text-lg leading-tight font-bold tabular-nums">{time}</span>
			<span class="text-[11px] leading-tight text-muted-foreground">{relative}</span>
		</span>
		<span class="min-w-0 flex-1">
			<span class="block truncate font-semibold">{item.movie.title}</span>
			<span class="block truncate text-xs text-muted-foreground">
				{cinemaShortName(item.session.cinemaId, item.session.cinemaName)} · {item.session
					.screenName}
			</span>
		</span>
		<span class="flex shrink-0 flex-col items-end gap-1">
			<SessionBadges session={item.session} class="justify-end" />
			{#if bookable}
				<SeatsLeft sessionId={item.session.id} />
			{/if}
		</span>
	</a>
	{#if bookable}
		<Button
			variant="outline"
			size="icon-sm"
			href={purchaseUrl(item.session.id)}
			target="_blank"
			rel="noopener noreferrer"
			class="shrink-0"
			aria-label="Buy tickets for {item.movie.title} at {time} (opens cineplexx.at)"
		>
			<TicketIcon class="size-4" />
		</Button>
	{/if}
</div>
