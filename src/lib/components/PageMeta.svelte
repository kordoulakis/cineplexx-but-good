<script lang="ts">
	import { page } from '$app/state';

	const SITE = 'Cineplexx but good';

	let { title = undefined, description }: { title?: string; description: string } = $props();

	const fullTitle = $derived(title ? `${title} · ${SITE}` : `${SITE} — Vienna showtimes in OV`);
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={description} />
	<meta property="og:site_name" content={SITE} />
	<meta property="og:type" content="website" />
	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={page.url.href} />
	<meta name="twitter:card" content="summary" />
</svelte:head>
