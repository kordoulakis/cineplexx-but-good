/**
 * Minimal Google Gemini `generateContent` client for structured (JSON-schema)
 * output. Server only: the API key comes from the `GEMINI_API_KEY` secret.
 */

/**
 * Default model: Google's alias for the current Flash-Lite model, so it follows
 * new releases without code changes. Measured Dec 2026 on the AI-search prompt:
 * Flash-Lite answers correctly in ~1 s, while `gemini-flash-latest` took ~25 s
 * even at a low thinking level (and was often overloaded with 503s). Pin another
 * model with the `GEMINI_MODEL` variable if needed.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-flash-lite-latest';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
// Flash-Lite answers in about a second; the margin covers a slow moment, not a slow model.
const TIMEOUT_MS = 10000;

export class GeminiError extends Error {
	constructor(
		message: string,
		readonly status?: number
	) {
		super(message);
	}
}

interface GenerateOptions {
	apiKey: string;
	model?: string;
	system: string;
	prompt: string;
	/** OpenAPI-subset schema the response must follow (Gemini `responseSchema`). */
	schema: object;
}

interface GenerateResponse {
	candidates?: { content?: { parts?: { text?: string }[] } }[];
}

async function request({ apiKey, model, system, prompt, schema }: GenerateOptions) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
	try {
		const response = await fetch(
			`${API}/${encodeURIComponent(model ?? DEFAULT_GEMINI_MODEL)}:generateContent`,
			{
				method: 'POST',
				signal: controller.signal,
				headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
				body: JSON.stringify({
					systemInstruction: { parts: [{ text: system }] },
					contents: [{ role: 'user', parts: [{ text: prompt }] }],
					// No temperature: Google advises keeping Gemini 3's default (1.0); lower values can loop.
					generationConfig: {
						responseMimeType: 'application/json',
						responseSchema: schema,
						// Turning text into a few filters needs little reasoning; the default (high) is slow.
						thinkingConfig: { thinkingLevel: 'low' }
					}
				})
			}
		);
		if (!response.ok) {
			// Gemini explains rejected requests (bad schema, unknown model, quota) in `error.message`.
			const detail = await response
				.json()
				.then((body) => (body as { error?: { message?: string } }).error?.message)
				.catch(() => undefined);
			throw new GeminiError(
				`Gemini HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`,
				response.status
			);
		}
		const body = (await response.json()) as GenerateResponse;
		const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
		if (!text) throw new GeminiError('Gemini returned no content');
		return text;
	} catch (err) {
		if (err instanceof GeminiError) throw err;
		throw new GeminiError(controller.signal.aborted ? 'Gemini timed out' : 'Gemini unreachable');
	} finally {
		clearTimeout(timer);
	}
}

/** Generate JSON matching `schema` and parse it. Retries once on 429 / 5xx. */
export async function generateJson(options: GenerateOptions): Promise<unknown> {
	let text: string;
	try {
		text = await request(options);
	} catch (err) {
		const status = err instanceof GeminiError ? err.status : undefined;
		if (status === undefined || (status !== 429 && status < 500)) throw err;
		await new Promise((resolve) => setTimeout(resolve, 500));
		text = await request(options);
	}
	try {
		return JSON.parse(text) as unknown;
	} catch {
		throw new GeminiError('Gemini returned invalid JSON');
	}
}
