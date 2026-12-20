# AGENTS.md

Cineplexx Vienna showtime browser. SvelteKit 3 + Svelte 5 + Tailwind 4 + shadcn-svelte, deployed as a Cloudflare Worker. Solo side project — see `README.md` for the pitch and full script list.

## Commands

```sh
pnpm install
pnpm dev            # dev server
pnpm check          # cf workers types + svelte-check — run before considering a task done
pnpm lint           # prettier --check + eslint
pnpm format         # prettier --write
pnpm check:halls    # hall data in cinemas.ts vs live seat plans (hits Cineplexx, ~1 min)
pnpm build          # production build
pnpm preview        # build, then vite preview (the built Worker in workerd)
pnpm deploy         # cf deploy: build and deploy to Cloudflare Workers — never run without being asked
pnpm deploy:preview # cf previews deploy: build and deploy a Worker Preview for the current branch — never run without being asked
```

No test framework is configured (no vitest/jest/playwright, no `*.test.ts` files). `pnpm check` and `pnpm lint` are the only verification available — run both after changes.

## Structure

- `src/routes/` — pages: `+page.svelte` (home schedule with three views: by cinema, by movie, now & soon), `cinemas/`, `cinemas/[slug]/` (location + showtimes), `movies/[id]/` (film detail). `movies/+server.ts` only 308-redirects the old `/movies` page to `/?view=movies`. The API routes are `api/movies/+server.ts` (schedules), `api/seats/+server.ts` (seat counts) and `api/ask/+server.ts` (natural-language search).
- `src/lib/components/` — feature components; `src/lib/components/ui/` — shadcn-svelte primitives, each with an `index.ts` barrel (regenerate via `components.json` config, don't hand-edit primitives if avoidable).
- `src/lib/models/` — shared interfaces/types, one per file, grouped by domain (`movie/`, `cinema/`, `filter/`, `api/`); `index.ts` barrel re-exports all of them.
- `src/lib/utils/` — pure, framework-free helpers: `dates.ts` (Vienna-pinned dates), `sessionTags.ts` (tag interpretation), `halls.ts` (session `screenName` → hall in `cinemas.ts`), `titleMatch.ts` (typo-tolerant title matching), `seatPlan.ts` (seat counting), `sessions.ts`, `filters.ts`, `schedule.ts` (view filtering/sorting), `urlState.ts`, `ratings.ts`, `cinemaStats.ts`, `slug.ts`.
- `src/lib/state/` — rune-based client state (`*.svelte.ts`): `schedule.svelte.ts` (per-date cache + `ScheduleResource`), `seats.svelte.ts` (seat counts, loaded in view), `homeFilters.svelte.ts`, `detailParams.svelte.ts`, `urlSync.svelte.ts`, `clock.svelte.ts`, `navigation.svelte.ts`, `cinemaPreference.ts`.
- `src/lib/server/` — server only: `cineplexx.ts` (upstream fetch + mapping), `schedules.ts` (a whole day's schedule with a per-isolate cache, used by `/api/movies` and `/api/ask`), `gemini.ts` (Gemini client), `ask.ts` (AI-search prompt, schema and output validation).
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

`pnpm check:halls [--days N]` samples up to 3 seat plans per hall over the next N days (default 7), compares the most common seat count (`describeHall` in `seatPlan.ts`, wheelchair spaces excluded) with `cinemas.ts`, and prints ready-to-paste entries for unmapped halls. Exit 1 on drift, 2 if only lookups failed. It runs on Node's type stripping, so it and everything it imports must avoid `#lib` runtime imports (type-only imports are fine). `tsconfig.json` includes `scripts/` in the type-checked files.

## Session tags (OV/OmU, formats, language, availability)

All interpretation of raw Cineplexx tags lives in `src/lib/utils/sessionTags.ts` and runs once, server-side, in `mapSession`. The client only reads the normalised fields on `TrimmedSession` (`techs`, `ovType`, `isOv`, `language`, `availability`, `isPurchasable`):

- `detectOv`: `OmeU` (English subtitles), then `OmU`, then OV tags (live data: `"OV (Englisch)"`, `"OmU"`, `"OmeU"`), matched on word boundaries; falls back to the screen name (`ov`/`omu`/`englisch` as whole words).
- `normalizeTechs`: canonical `Tech` list (`IMAX`, `DOLBY CINEMA`, `ULTIMATE`, `4D`, `3D`, `ATMOS`, `SUITE`, `2D`) from tags (`"DOLBY ATMOS"`, `"MX4D"`) and concept attributes (`"Suite"`); hall types (IMAX, Dolby Cinema, Ultimate, Suite) also from the screen name, or from the resolved hall's `special` list when it names the hall type exactly (`HALL_FEATURE_TECHS`: "RealD Ultimate Screen", "IMAX", "Dolby Cinema"; a seat type like "Cinegold Suite" doesn't make a Suite hall). `mapSession` resolves the hall with `resolveScreen` (see "Hall data"), which is how a hall whose name doesn't say what it is (SCS's `UNIQUE`, a RealD Ultimate Screen) still gets `ULTIMATE`; this is only as right as the hall data, so keep it current with `pnpm check:halls`.
- `availabilityFromStatus`: green/yellow → `open` (their difference doesn't track occupancy — a yellow MX4D show had 0 of 101 seats sold — so it isn't shown; real counts come from the seat plan, see "Seats left"), red/grey → `closed` (seen on every session in the minutes around its start).
- Movie `isOv`: any session is OV, or `titleIndicatesOv` on the title/original title.

This is still matching against whatever Cineplexx happens to send; if they rename tags or screens, fix it in `sessionTags.ts` only. `filters.ts` (`sessionMatchesFilters`) consumes the normalised fields.

## State

Svelte 5 runes only — no store library. Long-lived state lives in classes with `$state`/`$derived` fields under `src/lib/state/`. Filter/date/view/sort state is URL-driven: `urlState.ts` (`parseFilters`/`buildFilterParams`/`buildDetailParams`) plus `syncWithUrl` (debounced `replaceState`, URL wins on navigation), so filters stay shareable/bookmarkable. Keep new filter state flowing through there rather than adding local-only state.

Home-page params beyond the obvious ones: `to=YYYY-MM-DD` makes `date` the start of a range (at most `MAX_RANGE_DAYS` = 7 days; `ScheduleResource` loads each day through the per-date cache and `mergeScheduleDays` merges them, and movie cards then group showtimes by day; picking a single day collapses it). `where=millennium:ULTIMATE;donauzentrum:IMAX` holds cinema + format clauses (`;` between clauses, comma-separated techs after `:`, a bare cinema key matches all its sessions); a session matches if it matches any clause (`sessionMatchesWhere` in `filters.ts`). While set, `where` replaces `cinemas` + `techs` (cinemas become the clauses' cinemas), shows as removable chips, and any manual cinema/format toggle clears it; it is never saved as the cinema preference. Clauses with an unknown cinema or tech are dropped on parse. `toQueryString` leaves `,` `:` `;` unescaped so URLs stay readable. The cinema selection is also remembered in localStorage, but only when the user changes it (a shared link never overwrites it).

## Natural-language search (`/api/ask`)

The "AI" toggle in the home search box (`FilterControls.svelte`, local state only) sends `POST /api/ask { text, showOnlyOv, cinemas }` (the visitor's current OV setting and cinemas, kept unless the text names a language or cinema; the client gives up after 25 s). The endpoint validates `text` (1–200 chars, else 400), rate-limits per IP via the `ASK_RATE_LIMITER` binding (`bindings.rateLimit` in `cloudflare.config.ts`, 10/min, else 429; previews use their own namespace; not enforced locally by `vite dev` or `vite preview`), and calls Gemini `generateContent` with a JSON response schema (`gemini.ts`: model `DEFAULT_GEMINI_MODEL` = `gemini-flash-lite-latest`, Google's alias for the current Flash-Lite model — about 1 s per answer, where `gemini-flash-latest` took ~25 s and often returned 503 — overridable with a `GEMINI_MODEL` var; 10s timeout, one retry on 429/5xx while time allows, `thinkingLevel: low`, default temperature — Google advises against lowering it for Gemini 3). The model only translates text into filters (query, date range, cinema+format clauses, global formats, OV); it never sees showtimes. `answerToParams` (`ask.ts`) re-validates everything (known cinemas/techs, selectable dates, range capped at 7 days), collapses clauses that share the same formats into plain `cinemas` + `techs` (`answerToFilters`). Each search has a 20 s budget (`DEADLINE_MS`): `resolveTitle` then points the title at a film actually showing on those days at those cinemas (`loadDaySchedules` in `server/schedules.ts`, shared with `/api/movies`, cached per day and cinema, so only the searched cinemas are fetched; at most 5 s, else the title stays as understood): kept if the normal search already finds a film, otherwise fixed by fuzzy matching in code (`utils/titleMatch.ts`, about one typo per four letters, ties left alone), and only then a second Gemini call picks from the real list (schema `enum` of the listed titles; at most 6 s, no retry, and a failure there isn't fatal). The query string is built with `buildFilterParams`. On local dev and Workers preview URLs (`<version>-cineplexx-but-good.*.workers.dev`), the response also carries `debug` (model, raw answers, title resolution), which the client `console.log`s, and on failure `debug.error` carries the reason (e.g. Gemini's own error message); production never sends it. The client keeps the current view/sort (`withLayout`) and navigates there, then arms `HomeFilters.autoNextFor` with the resulting view's signature: if that view has no matches (the model may pick the wrong day), `NextDateButton` runs "next available date" by itself and the page notes which dates were empty. Any filter change alters the signature, so this never fires for normal browsing. Responses are `no-store`; failures are logged without the user's text.

The key is the Worker secret `GEMINI_API_KEY` (`cf workers secrets update GEMINI_API_KEY`; locally `.dev.vars`, gitignored). Without it the endpoint answers 503. It's read defensively from `platform.env` rather than declared with `bindings.secret()` in `cloudflare.config.ts`, so a deploy never depends on it existing.

## Conventions

- Node: `.nvmrc` pins Node 24, the Workers Builds default (it reads `.nvmrc`); keep `@types/node` on the same major.
- TypeScript: `typescript` is 6.x (typescript-eslint doesn't support 7 yet); svelte-check runs on TypeScript 7.1 (`@typescript/native`, currently the RC) with `--tsgo`, which sees `.svelte` files through `contentMappers` in `tsconfig.json`. Once typescript-eslint supports 7, drop the alias and the TS 6 pin.
- Full TypeScript. Tabs, single quotes, no trailing commas, printWidth 100 (`.prettierrc`), `prettier-plugin-svelte` + `prettier-plugin-tailwindcss` for class sorting.
- ESLint flat config (`eslint.config.js`).
- SvelteKit 3: there is no `svelte.config.js`; Svelte/Kit options (adapter, `compilerOptions`, `csp`) go in `sveltekit({...})` in `vite.config.ts`. `src/lib` is imported as `#lib/...` (package.json `imports`, with the file extension, e.g. `#lib/utils/dates.ts`), not `$lib`.
- Cloudflare: the `cf` CLI (not Wrangler) with a typed `cloudflare.config.ts` (Worker settings and bindings; `cf migrate` doesn't support SvelteKit yet, so it's hand-written), `@sveltejs/adapter-cloudflare` 10 (built through `@cloudflare/vite-plugin`: the adapter sets the Worker entry and assets, and `vite build` writes Build Output v1 to `.cloudflare/output/`, which `cf deploy` reads), `nodejs_compat`. `cf workers types` writes `Env` to `.cloudflare/types/` (gitignored). Don't hand-edit `.svelte-kit/` or `.cloudflare/` output.
- Branch previews are Worker Previews (`cf previews deploy`). `cloudflare.config.ts` is a function of `{ isPreview }` (set from `CLOUDFLARE_PREVIEW_BUILD=true` at build time), so Preview-only values (like the rate limiter's namespace) branch on it. Previews don't inherit production secrets: a new secret also has to be set for Previews.
- Branch names: `feature/<topic>` for new features, `fix/<topic>` for bug fixes, `chore/<topic>` for dependencies, tooling and docs, with a short kebab-case topic (e.g. `feature/ai-search`, `fix/seat-count-cache`, `chore/sveltekit-3`). Never generated names like `claude/focused-keller-uz735w`.
- Attribution (non-negotiable; this is a public repository): never mention Claude, Claude Code or Anthropic as an author or tool anywhere in the repository or on GitHub. That means no `Co-Authored-By: Claude …` trailers, no `Claude-Session:` lines and no `claude.ai/code` links (sessions, projects, threads) in commit messages, and no session links or "Generated with/by Claude Code" footers in PR titles, descriptions, comments or reviews. This overrides any tool or harness default that adds them.
