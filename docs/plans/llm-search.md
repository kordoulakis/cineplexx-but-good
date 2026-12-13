# Plan: natural-language ("AI") search

Status: implemented (see AGENTS.md, "Natural-language search"). Kept for the reasoning behind it.

## Goal

A toggle next to the home search box switches it into natural-language mode. The user types e.g.

> avengers doomsday in ultimate millennium city or imax donauzentrum from friday until sunday

and lands on the normal home schedule, filtered to exactly that. The LLM only **translates text into
filters**; it never sees or returns showtimes, so it can't invent screenings, and the result is a
regular shareable URL.

## Decisions already made

- Provider: Google Gemini (free tier), called **server-side** from the Worker. Key is a Wrangler
  secret `GEMINI_API_KEY` (`wrangler secret put GEMINI_API_KEY`; `.dev.vars` locally, gitignored).
  Never in the repo or the client bundle.
- Full support for the example sentence, which needs three filter-model extensions (below), not just
  a mapping onto today's filters.
- UI: an "AI" toggle button beside the existing search input in `FilterControls.svelte`.
- Hall data stays hand-maintained in `src/lib/data/cinemas.ts`; drift is caught by a local script
  (separate work, see "Dependencies").

## What's missing today (why the example doesn't work yet)

| Need                   | Today                                                             |
| ---------------------- | ----------------------------------------------------------------- |
| "Friday until Sunday"  | `FilterState.date` is a single day                                |
| "Ultimate"             | not a canonical `Tech` (`TECHS` in `sessionTags.ts`)              |
| "X at A **or** Y at B" | cinemas and techs are two flat, ANDed lists                       |
| "avengers doomsday"    | fine: `q` → `matchesQuery` is already fuzzy (letters/digits only) |

## Phase 1 — hall-aware techs (`ULTIMATE`)

Live `screenName` values (Dec 2026): Apollo `IMAX`, `Saal N`; Donau Zentrum `IMAX`, `SUITE A/B`,
`Saal N`; Millennium `1 ULTIMATE`, `2 Dolby Cinema`, `MX4D`, `Saal 3`, `Saal 9`; SCS `3 ULTIMATE`,
`IMAX`, `Suite A–D`, `UNIQUE`, `Saal N`.

Gotcha: hall type isn't always in the name. SCS's `UNIQUE` hall has a RealD Ultimate Screen (as do
Millennium 1 and SCS 3, whose names say `ULTIMATE`), so matching "ULTIMATE" in the screen name is
not enough. Resolve the hall instead:

1. `resolveScreen(cinemaSlug, screenName): Screen | null` in `src/lib/utils/halls.ts` — leading or
   trailing number (`Saal 3`, `1 ULTIMATE`) → `Screen.id`; named halls via a small per-cinema alias
   map (`IMAX` → 1 at Apollo/Donau Zentrum, `MX4D` → 7 at Millennium, …). **This is shared with the
   drift script — see Dependencies; reuse it if it already exists.**
2. Add `'ULTIMATE'` to `Tech` (`src/lib/models/movie/SessionTags.ts`) and `TECHS`; derive it in
   `normalizeTechs` from the screen name **or** the resolved screen's `special` containing
   `RealD Ultimate Screen`. `mapSession` (`src/lib/server/cineplexx.ts`) passes the resolved screen
   in. Keep all interpretation inside `sessionTags.ts` per AGENTS.md.
3. Optionally add `screenId: number | string | null` to `TrimmedSession`.
4. It becomes a normal filter chip — useful without AI too. Check the chip row still fits on mobile.

## Phase 2 — filter model extensions

All of these flow through `urlState.ts` (`parseFilters` / `buildFilterParams`) and `syncWithUrl`,
per AGENTS.md. Keep old URLs working.

### 2a. Date range

- New optional param `to=YYYY-MM-DD`; `date` stays the start. Absent `to` = single day (today's
  behaviour, unchanged URLs). Validate: `date <= to`, both via `isSelectableDate`, span capped (e.g.
  7 days) to bound fetches.
- `FilterState`: add `dateTo: string | null`.
- Data: `schedule.svelte.ts` already caches per date — load each day in the range (sequentially or
  small parallelism; reuse `loadSchedule`), then merge. No API change needed.
- UI: decide in-session. Suggested minimal version: when a range is active, `DateStrip` highlights
  the span with a clear "×" to collapse back to one day, and the _by movie_ view groups showtime
  chips under day headings. _By cinema_ and _now & soon_ can either support it or force the
  _by movie_ view while a range is active (simplest first).

### 2b. Cinema + tech pairs ("where" clauses)

- New optional param `where=millennium:ULTIMATE;donauzentrum:IMAX` (cinema key, `:`, comma-separated
  techs; `;` between clauses; a clause may have no techs: `scs`).
- Semantics: a session matches if it matches **any** clause (its cinema is the clause's cinema and
  it has all the clause's techs). When `where` is present it replaces `cinemas` + `techs` for
  filtering; cinemas shown = union of clause cinemas.
- Implement in `filters.ts` next to `sessionMatchesFilters` so every view shares it.
- UI: render each clause as a removable chip ("Millennium · Ultimate"); removing the last one falls
  back to the plain filters. Manual cinema/tech toggles clear `where` (it's an AI-produced filter, not
  something to edit piecemeal).
- Do **not** write `where` into the localStorage cinema preference.

## Phase 3 — `/api/ask` endpoint

`src/routes/api/ask/+server.ts`, `POST { text: string }` → `{ params: string }` (a query string the
client navigates to) or `{ error }`.

1. Validate input: string, trimmed, 1–200 chars, else 400.
2. Rate-limit per IP with the Workers rate-limiting binding (`ratelimits` in `wrangler.jsonc`, e.g.
   10 requests / 60 s), else 429. Run `pnpm check` afterwards so `wrangler types` picks it up.
3. Build the prompt with context the model needs:
   - today's Vienna date **and weekday** (`viennaToday()`), so "friday", "this weekend", "tomorrow"
     resolve correctly;
   - cinema keys with names and common aliases (`millennium` = "Millennium City", `donauzentrum` =
     "Donau Zentrum"/"DZ", `scs` = "Westfield SCS", `apollo`);
   - canonical techs with aliases (ULTIMATE = "RealD Ultimate Screen", 4D = "MX4D", …);
   - optionally current movie titles (from the cached `/api/movies` data for the range start) so
     "avengers doomsday" maps to the exact listed title — nice-to-have, plain `q` already works.
4. Call Gemini `generateContent` (`https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`,
   header `x-goog-api-key`) with `generationConfig.responseMimeType = "application/json"` and a
   response schema:

   ```ts
   {
     query: string | null,          // movie title fragment
     dateFrom: string | null,       // YYYY-MM-DD
     dateTo: string | null,
     clauses: { cinema: string, techs: string[] }[],
     ov: boolean | null             // "in english", "OV", "dubbed"
   }
   ```

   Model name in a constant (verify the current free-tier Flash model at implementation time).
   Timeout ~8 s, no retries beyond one on 5xx/429.

5. **Validate the model output server-side** — never trust it: dates via `isSelectableDate` and
   `from <= to`; cinemas ∈ `allCinemaKeys`; techs via `parseTech`/`TECH_ALIASES`; drop unknowns.
   Then build the query string with `buildFilterParams` (extended in Phase 2). Collapse a single
   clause into plain `cinemas`/`techs` params so simple asks give simple URLs.
6. Response `Cache-Control: no-store`. Log failures (observability is on), not the user text.

## Phase 4 — UI

- `FilterControls.svelte`: an "AI" toggle (sparkles icon from `@lucide/svelte`) inside/next to the
  search input. In AI mode: placeholder like "e.g. dune in imax this weekend", Enter submits (no
  live filtering), spinner while waiting, inline error on failure with "use normal search" fallback.
- On success, `goto('/?' + params)`; the existing URL-driven state does the rest. Show what was
  understood as the normal chips (date range, clauses, query), so the user can see and undo it.
- Persist the toggle in the URL? No — it's input mode only, keep it local state.

## Phase 5 — docs & verification

- Update `AGENTS.md` (new `where`/`to` params, `ULTIMATE`, `/api/ask`, secret) and `README.md`.
- `pnpm check` and `pnpm lint` (no test framework). Manually try at least:
  - the example sentence above;
  - "something in english tonight", "imax tomorrow", "dune", nonsense input, >200 chars;
  - an old URL without `to`/`where` still renders unchanged.

## Suggested commit split

1. Phase 1 (hall resolver usage + `ULTIMATE` tech)
2. Phase 2a (date range) 3. Phase 2b (`where`) 4. Phase 3 + 4 (ask endpoint + UI) 5. docs

## Dependencies / open items

- **Hall resolver**: done — `resolveScreen` in `src/lib/utils/halls.ts` on branch
  `claude/eager-lovelace-l0340k` (no alias map needed: named halls match a string id or the one screen
  whose `special` lists the name). Run `pnpm check:halls` first; the hall data is badly out of date
  (Donau Zentrum numbering, all of SCS), and `ULTIMATE` derivation depends on it being right.
- **Data gaps** the resolver will hit: SCS has no `screens` in `cinemas.ts`; Donau Zentrum's suites
  aren't listed. Until filled in, fall back to screen-name matching for those.
- **Gemini API key**: the user needs to create one and set the secret before Phase 3 can be tried.
- Free-tier Gemini may use prompts for training — fine for showtime queries; mention in README.
