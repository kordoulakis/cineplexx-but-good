<script lang="ts">
	import type { Tech } from '#lib/models/movie/SessionTags.ts';
	import type { HomeFilters } from '#lib/state/homeFilters.svelte.ts';
	import ToggleChip from '#lib/components/ToggleChip.svelte';
	import type { WhereClause } from '#lib/models/filter/WhereClause.ts';
	import { cinemas, getScheduleCinema } from '#lib/data/cinemas.ts';
	import { TECHS } from '#lib/utils/sessionTags.ts';
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import SearchIcon from '@lucide/svelte/icons/search';
	import SparklesIcon from '@lucide/svelte/icons/sparkles';
	import XIcon from '@lucide/svelte/icons/x';
	import { cn } from '#lib/utils.ts';
	import { withLayout } from '#lib/utils/urlState.ts';

	let { filters, availableTechs }: { filters: HomeFilters; availableTechs: Tech[] } = $props();

	// Only offer formats that actually occur (plus any already selected, so they can be cleared).
	const techOptions = $derived(
		TECHS.filter((t) => availableTechs.includes(t) || filters.techs.includes(t))
	);

	let searchInput = $state<HTMLInputElement | null>(null);

	// Natural-language ("AI") search: an input mode only, so it isn't kept in the URL.
	const AI_MAX_LENGTH = 200;
	// The server answers within ~20 s even when Gemini is slow; this covers the network on top.
	const AI_TIMEOUT_MS = 25000;
	let aiMode = $state(false);
	let aiText = $state('');
	let aiPending = $state(false);
	let aiError = $state<string | null>(null);
	let aiController: AbortController | null = null;

	const inputValue = $derived(aiMode ? aiText : filters.query);

	function setInput(value: string) {
		if (aiMode) {
			aiText = value;
			aiError = null;
		} else {
			filters.query = value;
		}
	}

	function toggleAi() {
		aiController?.abort();
		aiMode = !aiMode;
		aiPending = false;
		aiError = null;
		searchInput?.focus();
	}

	async function askAi() {
		const text = aiText.trim();
		if (!text || aiPending) return;
		aiController?.abort();
		const controller = new AbortController();
		aiController = controller;
		aiPending = true;
		aiError = null;
		let timedOut = false;
		const timer = setTimeout(() => {
			timedOut = true;
			controller.abort();
		}, AI_TIMEOUT_MS);
		try {
			const response = await fetch('/api/ask', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				// The current OV setting and cinemas apply unless the text says otherwise.
				body: JSON.stringify({ text, showOnlyOv: filters.showOnlyOv, cinemas: filters.cinemas }),
				signal: controller.signal
			});
			const body = (await response.json().catch(() => ({}))) as {
				params?: string;
				error?: string;
				/** Model answers, only sent on local dev and preview deploys. */
				debug?: unknown;
			};
			clearTimeout(timer);
			if (body.debug) console.log('[AI search]', text, body.debug);
			if (controller.signal.aborted) {
				if (timedOut) aiError = 'AI search didn’t respond. Please try again.';
				return;
			}
			if (!response.ok || typeof body.params !== 'string') {
				aiError = body.error ?? 'AI search didn’t work this time.';
				return;
			}
			// Keep how the results are laid out; the answer only sets filters.
			// Stay in AI mode with the text kept, so the request can be refined and asked again.
			const query = withLayout(body.params, filters);
			await goto(query ? `/?${query}` : '/', { reset: false });
			// Let the page apply the new URL, then jump ahead if those dates turn out empty.
			await tick();
			filters.armAutoNext();
		} catch {
			if (timedOut || !controller.signal.aborted) {
				aiError = 'AI search didn’t respond. Please try again.';
			}
		} finally {
			clearTimeout(timer);
			if (aiController === controller) {
				aiPending = false;
				aiController = null;
			}
		}
	}

	const clauseLabel = (clause: WhereClause) => {
		const name = getScheduleCinema(clause.cinema)?.name ?? clause.cinema;
		return clause.techs.length > 0 ? `${name} · ${clause.techs.join(' + ')}` : name;
	};
</script>

<div class="flex w-full flex-col gap-3">
	<div class="flex w-full flex-col items-stretch gap-3 sm:flex-row sm:items-center">
		<form
			class="w-full sm:max-w-md"
			role="search"
			onsubmit={(event) => {
				event.preventDefault();
				// Closes the on-screen keyboard so the results are visible.
				searchInput?.blur();
				if (aiMode) void askAi();
			}}
		>
			<label for="movie-search" class="sr-only">
				{aiMode ? 'Describe what you want to watch' : 'Search movies'}
			</label>
			<div class="relative">
				{#if aiPending}
					<LoaderCircleIcon
						class="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 animate-spin text-primary"
						aria-hidden="true"
					/>
				{:else if aiMode}
					<SparklesIcon
						class="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-primary"
						aria-hidden="true"
					/>
				{:else}
					<SearchIcon
						class="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
						aria-hidden="true"
					/>
				{/if}
				<input
					bind:this={searchInput}
					id="movie-search"
					type="search"
					bind:value={() => inputValue, setInput}
					placeholder={aiMode ? 'e.g. dune in imax this weekend' : 'Search movies…'}
					maxlength={aiMode ? AI_MAX_LENGTH : undefined}
					readonly={aiPending}
					autocomplete="off"
					enterkeyhint={aiMode ? 'go' : 'search'}
					aria-describedby={aiError ? 'ai-search-error' : undefined}
					class={cn(
						'h-10 w-full rounded-full border border-border bg-background pl-10 text-base transition-shadow placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/50 focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:appearance-none',
						inputValue ? 'pr-24' : 'pr-20',
						aiMode && 'border-primary/50'
					)}
				/>
				<div class="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
					{#if inputValue}
						<button
							type="button"
							aria-label={aiMode ? 'Clear text' : 'Clear search'}
							onclick={() => {
								setInput('');
								searchInput?.focus();
							}}
							class="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
						>
							<XIcon class="size-4" aria-hidden="true" />
						</button>
					{/if}
					<button
						type="button"
						aria-pressed={aiMode}
						onclick={toggleAi}
						title={aiMode
							? 'Back to normal search'
							: 'AI search: describe what you want, e.g. “dune in imax this weekend”'}
						class={cn(
							'flex h-8 items-center gap-1 rounded-full px-2.5 text-sm font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
							aiMode
								? 'bg-primary text-primary-foreground hover:bg-primary/85'
								: 'text-muted-foreground hover:bg-muted hover:text-foreground'
						)}
					>
						<SparklesIcon class="size-4" aria-hidden="true" />
						AI
					</button>
				</div>
			</div>
			{#if aiError}
				<p
					id="ai-search-error"
					role="alert"
					class="mt-1.5 flex flex-wrap items-center gap-x-2 px-3 text-xs text-destructive"
				>
					{aiError}
					<button
						type="button"
						onclick={toggleAi}
						class="font-semibold text-muted-foreground underline underline-offset-4 hover:text-primary"
					>
						Use normal search
					</button>
				</p>
			{/if}
		</form>

		<ToggleChip
			tone="ov"
			pressed={filters.showOnlyOv}
			onclick={() => (filters.showOnlyOv = !filters.showOnlyOv)}
			title="Only original-language screenings (OV, or OmU with subtitles)"
			class="self-start sm:self-auto"
		>
			OV / OmU only
		</ToggleChip>
	</div>

	{#if filters.where.length > 0}
		<div
			class="flex flex-wrap items-center gap-2"
			role="group"
			aria-labelledby="where-filter-label"
		>
			<span
				id="where-filter-label"
				class="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
			>
				Showing
			</span>
			{#each filters.where as clause, index (clauseLabel(clause))}
				<button
					type="button"
					onclick={() => filters.removeClause(index)}
					title="Remove this filter"
					class="inline-flex h-8 items-center gap-1.5 rounded-full border border-primary bg-primary pr-2 pl-3 text-sm font-semibold whitespace-nowrap text-primary-foreground transition-colors outline-none hover:bg-primary/85 focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					{clauseLabel(clause)}
					<XIcon class="size-3.5" aria-hidden="true" />
					<span class="sr-only">(remove)</span>
				</button>
			{/each}
		</div>
	{/if}

	<div class="flex flex-wrap items-center gap-2" role="group" aria-labelledby="cinema-filter-label">
		<span
			id="cinema-filter-label"
			class="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
		>
			Cinemas
		</span>
		<ToggleChip pressed={filters.allCinemasSelected} onclick={() => filters.selectAllCinemas()}>
			All
		</ToggleChip>
		{#each cinemas as cinema (cinema.key)}
			{@const selected = filters.cinemas.includes(cinema.key)}
			{@const locked = selected && filters.cinemas.length === 1}
			<ToggleChip
				pressed={selected && !filters.allCinemasSelected}
				{locked}
				title={locked ? 'At least one cinema stays selected' : undefined}
				onclick={() =>
					// With "All" active, picking a cinema narrows down to just that one.
					filters.allCinemasSelected
						? filters.selectOnlyCinema(cinema.key)
						: filters.toggleCinema(cinema.key)}
			>
				{cinema.name}
			</ToggleChip>
		{/each}
	</div>

	{#if techOptions.length > 0}
		<div class="flex flex-wrap items-center gap-2" role="group" aria-labelledby="tech-filter-label">
			<span
				id="tech-filter-label"
				class="mr-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
			>
				Format
			</span>
			{#each techOptions as tech (tech)}
				<ToggleChip pressed={filters.techs.includes(tech)} onclick={() => filters.toggleTech(tech)}>
					{tech}
				</ToggleChip>
			{/each}
		</div>
	{/if}
</div>
