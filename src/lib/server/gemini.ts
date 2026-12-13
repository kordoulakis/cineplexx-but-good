/**
 * Minimal Google Gemini `generateContent` client for structured (JSON-schema)
 * output. Server only: the API key comes from the `GEMINI_API_KEY` secret.
 */

/**
 * Default model: Google's alias for the current Flash model, so it follows new
 * releases without code changes. Pin a specific model with the `GEMINI_MODEL`
 * variable if a new release misbehaves.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-flash-latest';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 8000;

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
					generationConfig: {
						temperature: 0,
						responseMimeType: 'application/json',
						responseSchema: schema
					}
				})
			}
		);
		if (!response.ok) throw new GeminiError(`Gemini HTTP ${response.status}`, response.status);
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
