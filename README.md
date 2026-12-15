# 🎬 Cineplexx, but good

> ⚠️ This is a vibe coded side project. No architecture diagrams were drawn, no roadmap was written. I just got fed up with Cineplexx's website and fixed it myself.

Vienna's official Cineplexx site makes it way too hard to answer a simple question: "is this movie showing in English tonight?" You end up clicking into every cinema separately, squinting at screen names to guess if something's OV or dubbed. So I built my own showtime browser that just answers that question up front.

## What it does

Pulls live showtimes from Cineplexx's own API for four Vienna cinemas and puts them all in one place:

- **Multi-cinema schedule.** Donauzentrum, Apollo, Millennium City, and Westfield SCS, all in one list, filter by cinema if you only care about one
- **Three views.** By cinema, by movie (one card per film across all cinemas), or "Now & soon" for everything starting in the next few hours
- **OV / OmU detection.** I flag original-version and subtitled screenings (and the spoken language, plus whether the subtitles are English) automatically, no more decoding weird screen names
- **Format filters.** IMAX, Dolby Cinema, RealD Ultimate Screen, 4D, 3D, Dolby Atmos and Suite halls, only shown when that day actually has them (Ultimate is worked out from the hall, since Cineplexx doesn't always say so in the screen name)
- **Ticket links.** Jump straight to buying tickets on cineplexx.at; showings that have started or closed online sales are marked
- **Date strip.** Flip through the next days in one tap, or pick any date from the calendar; film pages mark which days have screenings
- **Search.** Find a movie by title (accents optional)
- **AI search.** Flip the ✨ AI toggle and just type what you want, like "avengers doomsday in ultimate millennium city or imax donauzentrum from friday until sunday". Gemini turns it into the normal filters (date range, cinema + format combos, OV), so you land on a regular, shareable page and can see and undo what it understood. It never makes up showtimes.
- **Cinema pages.** Screens, seats and the day's showtimes for each location
- **Shareable URLs.** Your filters, date, and view get saved in the URL, so a link is an actual link, not just "go set it up yourself"
- **Light/dark theme.** Because obviously

## Tech stack

- [SvelteKit 3](https://svelte.dev/docs/kit) + [Svelte 5](https://svelte.dev/)
- [Tailwind CSS 4](https://tailwindcss.com/) with [shadcn-svelte](https://www.shadcn-svelte.com/) / [bits-ui](https://bits-ui.com/) components
- [Lucide](https://lucide.dev/) icons
- Deployed as a [Cloudflare Worker](https://developers.cloudflare.com/workers/) via `wrangler`

## Getting started

This project uses [pnpm](https://pnpm.io/).

```sh
pnpm install
pnpm dev
```

Then open whatever URL shows up in your terminal.

### AI search setup

AI search calls Google Gemini from the Worker. Get an API key from [Google AI Studio](https://aistudio.google.com/apikey), then:

```sh
pnpm wrangler secret put GEMINI_API_KEY   # for the deployed Worker
echo 'GEMINI_API_KEY=your-key' > .dev.vars  # for local dev (gitignored)
```

Without a key everything else works and the AI toggle just reports that it's unavailable. It uses `gemini-flash-lite-latest` (Google's alias for the current Flash-Lite model, which answers in about a second), set in `src/lib/server/gemini.ts`; pin a specific model with a `GEMINI_MODEL` var. Note that on Gemini's free tier, Google may use prompts to improve its products; the only thing sent is what you type into the AI search box (plus today's date and the cinema/format list).

### Other scripts

```sh
pnpm build      # production build
pnpm preview    # build, then preview via wrangler dev
pnpm check      # wrangler types + svelte-check
pnpm lint       # prettier + eslint
pnpm format     # prettier --write
pnpm check:halls  # compare hall data in cinemas.ts with live seat plans
pnpm deploy     # build and deploy to Cloudflare Workers
pnpm deploy:preview  # build and deploy a Worker Preview named after the current git branch
```

### Previews

Every push to a branch other than `main` is built by Workers Builds and deployed as a
[Worker Preview](https://developers.cloudflare.com/workers/previews/) (`wrangler preview`).
The Preview URL is `<branch>-cineplexx-but-good.<subdomain>.workers.dev`, and Cloudflare posts it on
the pull request. Previews don't inherit production vars, bindings or secrets: put Preview settings in
the `previews` block of `wrangler.jsonc`, and Preview secrets in the base config with
`pnpm wrangler preview base-config secret put <NAME>`.

## License

Licensed under the [Apache License 2.0](./LICENSE).
