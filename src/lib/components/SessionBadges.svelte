<script lang="ts">
	import type { TrimmedSession } from '$lib/models/movie/TrimmedSession';
	import { languageBadgeLabel, languageBadgeTitle } from '$lib/utils/sessionTags';
	import { cn } from '$lib/utils';

	let { session, class: className = undefined }: { session: TrimmedSession; class?: string } =
		$props();

	const language = $derived(languageBadgeLabel(session.ovType, session.language));
	// 2D is the norm; badging it on nearly every showtime is just noise (it stays filterable).
	const techs = $derived(session.techs.filter((t) => t !== '2D'));
	const badge =
		'inline-flex h-[18px] items-center rounded px-1.5 text-[11px] leading-none font-bold tracking-wide uppercase';
</script>

{#if language || techs.length > 0}
	<span class={cn('flex flex-wrap justify-center gap-1', className)}>
		{#if language}
			<span
				class={cn(
					badge,
					session.ovType
						? 'bg-ov text-ov-foreground'
						: 'border border-muted-foreground/40 text-muted-foreground'
				)}
				title={languageBadgeTitle(session.ovType, session.language)}
			>
				{language}
			</span>
		{/if}
		{#each techs as tech (tech)}
			<span class={cn(badge, 'border border-primary/25 bg-primary/5 text-primary/90')}>{tech}</span>
		{/each}
	</span>
{/if}
