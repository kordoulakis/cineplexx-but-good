# AGENTS.md

Cineplexx Vienna showtime browser. SvelteKit + Svelte 5 + Tailwind 4 + shadcn-svelte, deployed as a Cloudflare Worker. Solo side project — see `README.md` for the pitch and full script list.

## Commands

```sh
pnpm install
pnpm dev            # dev server
pnpm check          # wrangler types + svelte-check — run before considering a task done
pnpm lint           # prettier --check + eslint
pnpm format         # prettier --write
pnpm check:halls    # hall data in cinemas.ts vs live seat plans (hits Cineplexx, ~1 min)
pnpm build          # production build
pnpm preview        # build, then wrangler dev
pnpm deploy         # build and deploy to Cloudflare Workers — never run without being asked
pnpm deploy:preview # build and deploy a Worker Preview for the current branch — never run without being asked
```

No test framework is configured (no vitest/jest/playwright, no `*.test.ts` files). `pnpm check` and `pnpm lint` are the only verification available — run both after changes.

## Structure

- `src/routes/` — pages: `+page.svelte` (home schedule with three views: by cinema, by movie, now & soon), `cinemas/`, `cinemas/[slug]/` (location + showtimes), `movies/[id]/` (film detail). `movies/+server.ts` only 308-redirects the old `/movies` page to `/?view=movies`. The API routes are `api/movies/+server.ts` (schedules) and `api/seats/+server.ts` (seat counts).
- `src/lib/components/` — feature components; `src/lib/components/ui/` — shadcn-svelte primitives, each with an `index.ts` barrel (regenerate via `components.json` config, don't hand-edit primitives if avoidable).
- `src/lib/models/` — shared interfaces/types, one per file, grouped by domain (`movie/`, `cinema/`, `filter/`, `api/`); `index.ts` barrel re-exports all of them.
- `src/lib/utils/` — pure, framework-free helpers: `dates.ts` (Vienna-pinned dates), `sessionTags.ts` (tag interpretation), `seatPlan.ts` (seat counting), `sessions.ts`, `filters.ts`, `schedule.ts` (view filtering/sorting), `urlState.ts`, `ratings.ts`, `cinemaStats.ts`, `slug.ts`, `halls.ts` (session `screenName` → hall in `cinemas.ts`).
- `src/lib/state/` — rune-based client state (`*.svelte.ts`): `schedule.svelte.ts` (per-date cache + `ScheduleResource`), `seats.svelte.ts` (seat counts, loaded in view), `homeFilters.svelte.ts`, `detailParams.svelte.ts`, `urlSync.svelte.ts`, `clock.svelte.ts`, `navigation.svelte.ts`, `cinemaPreference.ts`.
- `src/lib/server/cineplexx.ts` — upstream fetch + mapping (server only).
- `scripts/check-halls.ts` — local drift check for hall data (see "Hall data").
- `src/lib/data/cinemas.ts` — single source of cinema data: `cinemaLocations` (all Vienna Cineplexx sites, screens/seats) and, derived from it, `cinemas` (the four with showtimes, in `SCHEDULE_ORDER`) plus lookup helpers.

## Dates

All "today"/day logic is pinned to Europe/Vienna via `src/lib/utils/dates.ts` (never `toISOString()` or the device timezone). Dates travel as `YYYY-MM-DD` strings; arithmetic uses `@internationalized/date`. `MAX_DAYS_AHEAD` (90) bounds both the UI and the API.

## Cineplexx API integration

`src/routes/api/movies/+server.ts` validates `?date=` (real date, yesterday…today+90, else 400) and calls `fetchCinemaMovies` (`src/lib/server/cineplexx.ts`) for every cinema in parallel. Upstream is `https://app.cineplexx.at/api/v1/cinemasweb/{cinemaId}/movies?date=YYYY-MM-DD` (cinema IDs and URL slugs: `https://app.cineplexx.at/api/v1/cinemas`; Apollo 1001, Donau Zentrum 1003, Millennium City 1004, Westfield SCS 1010), with an 8s timeout and 2 retries (exponential backoff, only on network errors/429/5xx), edge-cached via `cf.cacheTtl`. Each cinema yields `{ ok, data | error }`, so one failing cinema doesn't break the rest. Caching: 5 min for today, 30 min for future days, plus a small per-isolate memory cache; responses with any failed cinema are `no-store` and never cached.

The client (`schedule.svelte.ts`) caches per date with in-flight dedupe and stale-while-revalidate; partially failed days are kept but always refetched.

## Seats left

`src/routes/api/seats/+server.ts` takes `?ids=` (1–24 session ids, `{cinemaId}-{sessionId}` as in `TrimmedSession.id`, known cinemas only, else 400) and calls `fetchSeatCount` for each, 4 at a time. Upstream is `https://app.cineplexx.at/api/v1/seat-plan/{cinemaId}/{sessionId}` (no auth, ~90 KB, sent `no-store`), reduced to `{ free, total }` by `countSeats` in `src/lib/utils/seatPlan.ts`: seat `status` 0 = free, 1 = sold, 3 = wheelchair space (left out of both counts), anything else counts as taken. Failed lookups come back as `null`. Counts are cached 5 min (edge, per-isolate memory, and the client).

The client (`seats.svelte.ts`) looks a session up only when its bookable showtime scrolls into view (`watchSeats` attachment + one shared `IntersectionObserver`), batching ids queued within 150 ms into one request, one batch at a time. `SeatsLeft.svelte` renders the count.

## Hall data

Screens in `cinemas.ts` are hand-maintained. Sizes, rows and features come from Cineplexx's hall info (the cinema's `linkedHallInfo` from `/api/v1/cinemas`, stored as `hallInfoId` and linked from `CinemaCard` as `https://cineplexx.at/info/hallinfo/{id}` for photos and seat maps; → `https://cms.cineplexx.at/restV/hallinfo/list?country=AUT&id={linkedHallInfo}`: free-text HTML per hall, and it needs the bearer token from their public web bundle, so it's a manual source, not automated). Seat counts follow the live seat plans, which can differ from the hall info by a seat or two. `resolveScreen` (`src/lib/utils/halls.ts`) maps a session's `screenName` to a hall: a number (`Saal 3`, `1 ULTIMATE`) matches `Screen.id`; a name matches a string id (`'Suite A'`) or the one screen whose `special` lists it (`IMAX`, `MX4D`). Upstream names don't always carry the hall type (SCS's Ultimate-screen hall is just `UNIQUE`). Donau Zentrum has no Saal 5 or 8: its Suites A and B take those slots.

`pnpm check:halls [--days N]` samples up to 3 seat plans per hall over the next N days (default 7), compares the most common seat count (`describeHall` in `seatPlan.ts`, wheelchair spaces excluded) with `cinemas.ts`, and prints ready-to-paste entries for unmapped halls. Exit 1 on drift, 2 if only lookups failed. It runs on Node's type stripping, so it and everything it imports must avoid `$lib` runtime imports (type-only imports are fine). `svelte.config.js` adds `scripts/` to the type-checked files.

## Session tags (OV/OmU, formats, language, availability)

All interpretation of raw Cineplexx tags lives in `src/lib/utils/sessionTags.ts` and runs once, server-side, in `mapSession`. The client only reads the normalised fields on `TrimmedSession` (`techs`, `ovType`, `isOv`, `language`, `availability`, `isPurchasable`):

- `detectOv`: `OmeU` (English subtitles), then `OmU`, then OV tags (live data: `"OV (Englisch)"`, `"OmU"`, `"OmeU"`), matched on word boundaries; falls back to the screen name (`ov`/`omu`/`englisch` as whole words).
- `normalizeTechs`: canonical `Tech` list (`IMAX`, `DOLBY CINEMA`, `4D`, `3D`, `ATMOS`, `SUITE`, `2D`) from tags (`"DOLBY ATMOS"`, `"MX4D"`) and concept attributes (`"Suite"`); hall types (IMAX, Dolby Cinema, Suite) also from the screen name.
- `availabilityFromStatus`: green/yellow → `open` (their difference doesn't track occupancy — a yellow MX4D show had 0 of 101 seats sold — so it isn't shown; real counts come from the seat plan, see "Seats left"), red/grey → `closed` (seen on every session in the minutes around its start).
- Movie `isOv`: any session is OV, or `titleIndicatesOv` on the title/original title.

This is still matching against whatever Cineplexx happens to send; if they rename tags or screens, fix it in `sessionTags.ts` only. `filters.ts` (`sessionMatchesFilters`) consumes the normalised fields.

## State

Svelte 5 runes only — no store library. Long-lived state lives in classes with `$state`/`$derived` fields under `src/lib/state/`. Filter/date/view/sort state is URL-driven: `urlState.ts` (`parseFilters`/`buildFilterParams`/`buildDetailParams`) plus `syncWithUrl` (debounced `replaceState`, URL wins on navigation), so filters stay shareable/bookmarkable. Keep new filter state flowing through there rather than adding local-only state. The cinema selection is also remembered in localStorage, but only when the user changes it (a shared link never overwrites it).

## Conventions

- Full TypeScript. Tabs, single quotes, no trailing commas, printWidth 100 (`.prettierrc`), `prettier-plugin-svelte` + `prettier-plugin-tailwindcss` for class sorting.
- ESLint flat config (`eslint.config.js`).
- Cloudflare: `wrangler.jsonc`, `@sveltejs/adapter-cloudflare`, `nodejs_compat`. Don't hand-edit `.svelte-kit/` output.
- Branch previews are Worker Previews (Workers Builds runs `wrangler preview` on non-`main` branches). Previews don't inherit production vars/bindings: when you add a var or binding at the top level of `wrangler.jsonc`, add it to the `previews` block too (or decide it shouldn't exist on previews), and a new secret also needs `wrangler preview base-config secret put`.
