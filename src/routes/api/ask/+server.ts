import type { RequestHandler } from '@sveltejs/kit';
import { json } from '@sveltejs/kit';
import {
	answerToParams,
	ASK_RESPONSE_SCHEMA,
	ASK_SYSTEM_PROMPT,
	buildAskPrompt
} from '$lib/server/ask';
import { GeminiError, generateJson } from '$lib/server/gemini';
import { viennaToday } from '$lib/utils/dates';
import { toQueryString } from '$lib/utils/urlState';

const MAX_TEXT_LENGTH = 200;

const noStore = { 'Cache-Control': 'no-store' };
const fail = (error: string, status: number) => json({ error }, { status, headers: noStore });

/**
 * Natural-language search: `POST { text, showOnlyOv? }` → `{ params }`, a query
 * string for the home page. `showOnlyOv` is the visitor's current OV setting,
 * kept when the text doesn't mention a language.
 */
export const POST: RequestHandler = async ({ request, platform, getClientAddress }) => {
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return fail('Expected a JSON body', 400);
	}
	const { text: rawText, showOnlyOv } = (body ?? {}) as { text?: unknown; showOnlyOv?: unknown };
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

	const today = viennaToday();
	try {
		const answer = await generateJson({
			apiKey,
			model:
				typeof secrets.GEMINI_MODEL === 'string' && secrets.GEMINI_MODEL
					? secrets.GEMINI_MODEL
					: undefined,
			system: ASK_SYSTEM_PROMPT,
			prompt: buildAskPrompt(text, today),
			schema: ASK_RESPONSE_SCHEMA
		});
		const params = answerToParams(answer, {
			today,
			showOnlyOv: typeof showOnlyOv === 'boolean' ? showOnlyOv : true
		});
		return json({ params: toQueryString(params) }, { headers: noStore });
	} catch (err) {
		// Log the failure, never the visitor's text.
		console.error('/api/ask failed:', err instanceof GeminiError ? err.message : err);
		return fail('AI search didn’t work this time. Try again, or use the normal search.', 502);
	}
};
