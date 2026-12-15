import { bindings, defineConfig } from 'cf/config';

// The Worker entry and its static assets come from @sveltejs/adapter-cloudflare at build time.
// GEMINI_API_KEY is a secret set outside this file (see AGENTS.md); it is read defensively
// rather than declared here, so a deploy never depends on it existing.
export default defineConfig(({ isPreview }) => ({
	worker: {
		name: 'cineplexx-but-good',
		compatibilityDate: '2026-06-05',
		compatibilityFlags: ['nodejs_compat'],
		workersDev: true,
		// Serve Worker Previews (and version URLs) on workers.dev:
		// <branch>-cineplexx-but-good.<subdomain>.workers.dev
		previewUrls: true,
		// Logs and traces, kept in the dashboard (matches the Observability settings there).
		observability: {
			enabled: false,
			headSamplingRate: 1,
			logs: { enabled: true, headSamplingRate: 1, invocationLogs: true, persist: true },
			traces: { enabled: true, headSamplingRate: 1, persist: true }
		},
		env: {
			ASSETS: bindings.assets(),
			// Per-IP limit for /api/ask (natural-language search, which calls Gemini). Previews use
			// their own namespace, so testing one doesn't use up production's per-IP limit.
			ASK_RATE_LIMITER: bindings.rateLimit({
				namespace: isPreview ? '1002' : '1001',
				simple: { limit: 10, period: 60 }
			})
		}
	}
}));
