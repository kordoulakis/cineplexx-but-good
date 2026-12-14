import type { RequestHandler } from '@sveltejs/kit';
import { json } from '@sveltejs/kit';
import { dev } from '$app/environment';
import {
	answerToFilters,
	ASK_RESPONSE_SCHEMA,
	ASK_SYSTEM_PROMPT,
	buildAskPrompt,
	filtersToParams,
	resolveTitle
} from '$lib/server/ask';
import { DEFAULT_GEMINI_MODEL, GeminiError, generateJson } from '$lib/server/gemini';
import { viennaToday } from '$lib/utils/dates';
import { toQueryString } from '$lib/utils/urlState';

const MAX_TEXT_LENGTH = 200;

/**
 * Time budget for one search, from the first model call to the answer. The
 * first call gets most of it; title resolution (listings, then maybe a second
 * call) only what's left, and is skipped when nothing is.
 */
const DEADLINE_MS = 20000;
/** The optional title-pick call never gets more than this. */
const PICK_TIMEOUT_MS = 6000;

/** The Worker's name, as it appears in its preview URLs (`<version>-<name>.<account>.workers.dev`). */
const WORKER_NAME = 'cineplexx-but-good';

const noStore = { 'Cache-Control': 'no-store' };
const fail = (error: string, status: number, debug?: unknown) =>
	json({ error, debug }, { status, headers: noStore });

/**
 * Local dev (`vite dev`, `wrangler dev`) and Workers preview URLs get the model's
 * raw answers back as `debug`, for the browser console. Production never does.
 */
function isDebugHost(url: URL): boolean {
	if (dev || url.hostname === 'localhost' || url.hostname === '127.0.0.1') return true;
	const [label] = url.hostname.split('.');
	return url.hostname.endsWith('.workers.dev') && label.endsWith(`-${WORKER_NAME}`);
}

/**
 * Natural-language search: `POST { text, showOnlyOv?, cinemas? }` → `{ params }`,
 * a query string for the home page. `showOnlyOv` and `cinemas` are the visitor's
 * current settings, kept when the text doesn't mention a language or a cinema.
 */
export const POST: RequestHandler = async ({ request, url, platform, getClientAddress }) => {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return fail('Expected a JSON body', 400);
	}
	const {
		text: rawText,
		showOnlyOv,
		cinemas
	} = (body ?? {}) as { text?: unknown; showOnlyOv?: unknown; cinemas?: unknown };
	const text = typeof rawText === 'string' ? rawText.trim() : '';
	if (!text || text.length > MAX_TEXT_LENGTH) {
		return fail(`text must be 1–${MAX_TEXT_LENGTH} characters`, 400);
	}

	const env = platform?.env;
	const limiter = env?.ASK_RATE_LIMITER;
	if (limiter) {
		const ip = request.headers.get('cf-connecting-ip') ?? getClientAddress();
		const { success } = await limiter.limit({ key: ip });
		if (!success) return fail('Too many searches. Please wait a minute.', 429);
	}

	// Secrets aren't in the generated `Env` type unless a local .dev.vars defines them, and
	// declaring them as required (`secrets.required`) would block deploys until they're set.
	const secrets = (env ?? {}) as { GEMINI_API_KEY?: unknown; GEMINI_MODEL?: unknown };
	const apiKey = typeof secrets.GEMINI_API_KEY === 'string' ? secrets.GEMINI_API_KEY : '';
	if (!apiKey) {
		console.error('/api/ask: GEMINI_API_KEY is not set');
		return fail('AI search isn’t available right now.', 503);
	}
	const model =
		typeof secrets.GEMINI_MODEL === 'string' && secrets.GEMINI_MODEL
			? secrets.GEMINI_MODEL
			: DEFAULT_GEMINI_MODEL;

	const today = viennaToday();
	const deadline = Date.now() + DEADLINE_MS;
	try {
		const answer = await generateJson({
			apiKey,
			model,
			system: ASK_SYSTEM_PROMPT,
			prompt: buildAskPrompt(text, today),
			schema: ASK_RESPONSE_SCHEMA,
			deadline
		});
		const filters = answerToFilters(answer, {
			today,
			showOnlyOv: typeof showOnlyOv === 'boolean' ? showOnlyOv : true,
			cinemas: Array.isArray(cinemas) ? cinemas.filter((c) => typeof c === 'string') : []
		});

		// Point the title at a film that's actually showing (typos, partial or translated titles).
		const pick = async (system: string, prompt: string, schema: object) => {
			try {
				return await generateJson({
					apiKey,
					model,
					system,
					prompt,
					schema,
					deadline: Math.min(deadline, Date.now() + PICK_TIMEOUT_MS),
					retry: false
				});
			} catch (err) {
				// Not fatal: the search goes ahead with the title as first understood.
				console.error(
					'/api/ask title pick failed:',
					err instanceof GeminiError ? err.message : err
				);
				return null;
			}
		};
		const title = await resolveTitle(text, filters, pick, deadline);
		filters.query = title.to;

		const params = toQueryString(filtersToParams(filters, today));
		const debug = isDebugHost(url) ? { model, answer, title, params } : undefined;
		return json({ params, debug }, { headers: noStore });
	} catch (err) {
		// Log the failure, never the visitor's text.
		const reason = err instanceof Error ? err.message : String(err);
		console.error('/api/ask failed:', reason);
		return fail(
			'AI search didn’t work this time. Try again, or use the normal search.',
			502,
			isDebugHost(url) ? { model, error: reason } : undefined
		);
	}
};
