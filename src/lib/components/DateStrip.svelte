<script lang="ts">
	import { parseDate } from '@internationalized/date';
	import Calendar from '#lib/components/ui/calendar/calendar.svelte';
	import * as Popover from '#lib/components/ui/popover/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import XIcon from '@lucide/svelte/icons/x';
	import {
		addDays,
		dateRange,
		daysBetween,
		formatDayMonth,
		formatShortDate,
		formatWeekday,
		MAX_DAYS_AHEAD
	} from '#lib/utils/dates.ts';
	import { cn } from '#lib/utils.ts';

	let {
		value = $bindable(),
		today,
		days = 8,
		marks = undefined,
		label = 'Date',
		rangeEnd = null,
		onClearRange = undefined
	}: {
		/** Selected date, YYYY-MM-DD. */
		value: string;
		/** Today in Vienna, YYYY-MM-DD (first day offered). */
		today: string;
		/** Number of quick-pick days shown in the strip. */
		days?: number;
		/** Optional per-day marker: true = has screenings, false = none, undefined = unknown. */
		marks?: (date: string) => boolean | undefined;
		label?: string;
		/** Last day of a date range starting at `value`, highlighted with it; null for one day. */
		rangeEnd?: string | null;
		/** Collapse the range back to `value` (shows a clear button while a range is active). */
		onClearRange?: () => void;
	} = $props();

	const lastDate = $derived(addDays(today, MAX_DAYS_AHEAD));
	const stripDates = $derived(Array.from({ length: days }, (_, i) => addDays(today, i)));
	const selectedDates = $derived(rangeEnd ? dateRange(value, rangeEnd) : [value]);
	const pills = $derived([
		...stripDates,
		...selectedDates.filter((date) => !stripDates.includes(date))
	]);

	let calendarOpen = $state(false);
	let scroller = $state<HTMLElement | null>(null);

	function select(date: string) {
		if (daysBetween(today, date) < 0 || daysBetween(date, lastDate) < 0) return;
		value = date;
	}

	function dayLabel(date: string) {
		const offset = daysBetween(today, date);
		if (offset === 0) return 'Today';
		if (offset === 1) return 'Tomorrow';
		return formatWeekday(date);
	}

	// Keep the selected pill visible when the date changes (e.g. via the arrows).
	$effect(() => {
		void value;
		const selected = scroller?.querySelector<HTMLElement>('[aria-pressed="true"]');
		selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	});
</script>

<div class="flex w-full items-center gap-1.5" role="group" aria-label={label}>
	<Button
		variant="ghost"
		size="icon-sm"
		aria-label="Previous day"
		disabled={value <= today}
		onclick={() => select(addDays(value, -1))}
	>
		<ChevronLeftIcon />
	</Button>

	<div
		bind:this={scroller}
		class="no-scrollbar flex min-w-0 flex-1 snap-x scroll-px-1 gap-1.5 overflow-x-auto px-0.5 py-1"
	>
		{#each pills as date (date)}
			{@const selected = selectedDates.includes(date)}
			{@const inside = selected && date !== value && date !== rangeEnd}
			{@const mark = marks?.(date)}
			<button
				type="button"
				aria-pressed={selected}
				aria-label="{formatShortDate(date)}{mark === true
					? ', has screenings'
					: mark === false
						? ', no screenings'
						: ''}"
				onclick={() => select(date)}
				class={cn(
					'flex min-w-15 shrink-0 snap-start flex-col items-center rounded-lg border px-2.5 py-1 leading-tight transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
					inside
						? 'border-primary/40 bg-primary/15 text-foreground'
						: selected
							? 'border-primary bg-primary text-primary-foreground'
							: 'border-border bg-background hover:border-foreground/30',
					mark === false && !selected && 'text-muted-foreground'
				)}
			>
				<span
					class={cn(
						'text-[11px] font-semibold tracking-wide uppercase',
						(!selected || inside) && 'text-muted-foreground'
					)}
				>
					{dayLabel(date)}
				</span>
				<span class="text-sm font-bold tabular-nums">{formatDayMonth(date)}</span>
				{#if marks}
					<span
						class={cn(
							'mt-0.5 size-1.5 rounded-full',
							mark === true
								? selected && !inside
									? 'bg-primary-foreground'
									: 'bg-ov'
								: 'bg-transparent'
						)}
						aria-hidden="true"
					></span>
				{/if}
			</button>
		{/each}
	</div>

	<Button
		variant="ghost"
		size="icon-sm"
		aria-label="Next day"
		disabled={value >= lastDate}
		onclick={() => select(addDays(value, 1))}
	>
		<ChevronRightIcon />
	</Button>

	{#if rangeEnd && onClearRange}
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label="Show only {formatShortDate(value)}"
			title="Show only {formatShortDate(value)}"
			onclick={onClearRange}
		>
			<XIcon />
		</Button>
	{/if}

	<Popover.Root bind:open={calendarOpen}>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					variant="outline"
					size="icon-sm"
					aria-label="Pick a date from the calendar"
				>
					<CalendarIcon />
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-auto p-0" align="end">
			<Calendar
				type="single"
				value={parseDate(value)}
				minValue={parseDate(today)}
				maxValue={parseDate(lastDate)}
				locale="en-GB"
				weekStartsOn={1}
				onValueChange={(next) => {
					if (next) {
						select(next.toString());
						calendarOpen = false;
					}
				}}
			/>
		</Popover.Content>
	</Popover.Root>
</div>
