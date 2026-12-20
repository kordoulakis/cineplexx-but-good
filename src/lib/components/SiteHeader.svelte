<script lang="ts">
	import { page } from '$app/state';
	import ThemeSwitcher from '#lib/components/ThemeSwitcher.svelte';
	import ClapperboardIcon from '@lucide/svelte/icons/clapperboard';
	import TicketIcon from '@lucide/svelte/icons/ticket';
	import { cn } from '#lib/utils.ts';

	const links = [
		{
			href: '/',
			label: 'Showtimes',
			icon: TicketIcon,
			isActive: (path: string) => path === '/' || path.startsWith('/movies')
		},
		{
			href: '/cinemas',
			label: 'Cinemas',
			icon: ClapperboardIcon,
			isActive: (path: string) => path.startsWith('/cinemas')
		}
	];
</script>

<header class="border-b-4 border-primary">
	<div class="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:py-4">
		<a
			href="/"
			class="flex items-baseline gap-1.5 transition-opacity hover:opacity-80"
			aria-label="Cineplexx but good — home"
		>
			<span class="text-2xl leading-none font-black tracking-tighter uppercase sm:text-4xl">
				Cineplexx
			</span>
			<span class="text-[11px] font-light text-cineplexx uppercase sm:text-sm">but good</span>
		</a>

		<nav aria-label="Main" class="flex items-center gap-1 sm:gap-2">
			{#each links as link (link.href)}
				{@const active = link.isActive(page.url.pathname)}
				<a
					href={link.href}
					aria-current={active ? 'page' : undefined}
					class={cn(
						'inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-bold transition-colors',
						active ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'
					)}
				>
					<link.icon class="size-4 text-cineplexx" aria-hidden="true" />
					<span class="sr-only sm:not-sr-only">{link.label}</span>
				</a>
			{/each}
			<ThemeSwitcher />
		</nav>
	</div>
</header>
