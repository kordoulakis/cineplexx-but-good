<script lang="ts">
	import './layout.css';
	import { ModeWatcher } from 'mode-watcher';
	import { afterNavigate } from '$app/navigation';
	import { navigation } from '#lib/state/navigation.svelte.ts';
	import Footer from '#lib/components/Footer.svelte';
	import SiteHeader from '#lib/components/SiteHeader.svelte';
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();

	// Remember the previous page (query-only replaceState updates don't count).
	afterNavigate(({ from, to }) => {
		if (from && to && from.url.pathname !== to.url.pathname) navigation.previous = from.url;
	});
</script>

<ModeWatcher defaultMode="system" />

<svelte:head><link rel="icon" href={favicon} type="image/svg+xml" /></svelte:head>

<a
	href="#main"
	class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-bold focus:ring-3 focus:ring-ring"
>
	Skip to content
</a>

<div class="flex min-h-screen flex-col">
	<SiteHeader />
	<main id="main" class="flex w-full flex-1 flex-col">
		{@render children()}
	</main>
	<Footer />
</div>
