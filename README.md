# 🎬 Cineplexx, but good

> ⚠️ This is a vibe coded side project. No architecture diagrams were drawn, no roadmap was written. I just got fed up with Cineplexx's website and fixed it myself.

Vienna's official Cineplexx site makes it way too hard to answer a simple question: "is this movie showing in English tonight?" You end up clicking into every cinema separately, squinting at screen names to guess if something's OV or dubbed. So I built my own showtime browser that just answers that question up front.

## What it does

Pulls live showtimes from Cineplexx's own API for four Vienna cinemas and puts them all in one place:

- **Multi-cinema schedule.** Donauzentrum, Apollo, Millennium City, and Westfield SCS, all in one list, filter by cinema if you only care about one
- **Three views.** By cinema, by movie (one card per film across all cinemas), or "Now & soon" for everything starting in the next few hours
- **OV / OmU detection.** I flag original-version and subtitled screenings (and the spoken language, plus whether the subtitles are English) automatically, no more decoding weird screen names
- **Format filters.** IMAX, Dolby Cinema, 4D, 3D, Dolby Atmos and Suite halls, only shown when that day actually has them
- **Ticket links.** Jump straight to buying tickets on cineplexx.at; showings that have started or closed online sales are marked
- **Date strip.** Flip through the next days in one tap, or pick any date from the calendar; film pages mark which days have screenings
- **Search.** Find a movie by title (accents optional)
- **Cinema pages.** Screens, seats and the day's showtimes for each location
- **Shareable URLs.** Your filters, date, and view get saved in the URL, so a link is an actual link, not just "go set it up yourself"
- **Light/dark theme.** Because obviously

## Tech stack

- [SvelteKit](https://svelte.dev/docs/kit) + [Svelte 5](https://svelte.dev/)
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

### Other scripts

```sh
pnpm build      # production build
pnpm preview    # build, then preview via wrangler dev
pnpm check      # wrangler types + svelte-check
pnpm lint       # prettier + eslint
pnpm format     # prettier --write
pnpm check:halls  # compare hall data in cinemas.ts with live seat plans
pnpm deploy     # build and deploy to Cloudflare Workers
```

## License

Licensed under the [Apache License 2.0](./LICENSE).
