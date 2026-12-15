/**
 * Normalisation of Cineplexx's free-form session metadata.
 *
 * This is the ONLY place that interprets raw technology tags (e.g.
 * "DOLBY ATMOS", "MX4D", "OV (Englisch)", "OmeU"), screen names, concept attributes
 * and status colours. The API maps every session through it, and the client only
 * reads the normalised fields (`techs`, `ovType`, `language`, `availability`).
 * Matching uses word boundaries so titles/screens such as "Overlord" or
 * "Saal Nova" are not mistaken for OV.
 */
import type { Availability, OvType, Tech } from '#lib/models/movie/SessionTags.ts';

/** Canonical technologies in display / filter order. */
export const TECHS: readonly Tech[] = [
	'IMAX',
	'DOLBY CINEMA',
	'ULTIMATE',
	'4D',
	'3D',
	'ATMOS',
	'SUITE',
	'2D'
];

// Matched against tags ("DOLBY ATMOS", "MX4D"), concept attributes ("Suite") and,
// for the hall-based ones, the screen name ("IMAX", "2 Dolby Cinema", "SUITE A",
// "1 ULTIMATE") and the resolved hall's features ("RealD Ultimate Screen").
const TECH_PATTERNS: Record<Tech, RegExp> = {
	IMAX: /\bIMAX\b/,
	'DOLBY CINEMA': /\bDOLBY CINEMA\b/,
	ULTIMATE: /\bULTIMATE\b/, // RealD Ultimate Screen halls
	'4D': /\b(?:MX4D|4DX|4D)\b/,
	'3D': /\b3D\b/, // also matches "IMAX 3D", "REALD 3D"
	ATMOS: /\bATMOS\b/, // "DOLBY ATMOS"
	SUITE: /\bSUITE\b/,
	'2D': /\b2D\b/
};

/** Techs that are a kind of hall, so the screen name (or the hall itself) is enough evidence. */
const HALL_TECHS: readonly Tech[] = ['IMAX', 'DOLBY CINEMA', 'ULTIMATE', 'SUITE'];

/**
 * Hall features in `cinemas.ts` (`Screen.special`) that make the hall itself a
 * premium format. Matched exactly: features like "Cinegold Suite" (a seat type)
 * or "IMAX Immersive Sound" don't make a Suite or IMAX hall.
 */
const HALL_FEATURE_TECHS: Record<string, Tech> = {
	'REALD ULTIMATE SCREEN': 'ULTIMATE',
	IMAX: 'IMAX',
	'DOLBY CINEMA': 'DOLBY CINEMA'
};

/** Old / alternative URL values that map onto a canonical tech (keeps shared links working). */
export const TECH_ALIASES: Record<string, Tech> = {
	'4DX': '4D',
	MX4D: '4D',
	DOLBY: 'DOLBY CINEMA',
	DOLBYCINEMA: 'DOLBY CINEMA',
	'DOLBY-CINEMA': 'DOLBY CINEMA',
	'REALD ULTIMATE': 'ULTIMATE',
	'REALD ULTIMATE SCREEN': 'ULTIMATE',
	'ULTIMATE SCREEN': 'ULTIMATE'
};

/**
 * Reduce raw tags / concept attributes + screen name to the canonical techs, in
 * display order. `hallFeatures` is the resolved hall's `special` list from
 * `cinemas.ts` (see `resolveScreen`), for halls whose name doesn't say what they are.
 */
export function normalizeTechs(
	tags: string[],
	screenName = '',
	hallFeatures: string[] = []
): Tech[] {
	const upper = tags.map((t) => t.toUpperCase());
	const screen = screenName.toUpperCase();
	const features = hallFeatures.map((f) => f.trim().toUpperCase());
	return TECHS.filter(
		(tech) =>
			upper.some((tag) => TECH_PATTERNS[tech].test(tag)) ||
			(HALL_TECHS.includes(tech) && TECH_PATTERNS[tech].test(screen)) ||
			features.some((feature) => HALL_FEATURE_TECHS[feature] === tech)
	);
}

const OMEU_RE = /\bOMEU\b/i; // original with English subtitles
const OMU_RE = /\bOMD?U\b/i; // OmU, OmdU (German subtitles)
const OV_RE = /\bOV\b/i;

/**
 * Detect an original-version screening from its tags, concept attributes and
 * screen name. Subtitled screenings are reported separately from plain OV, and
 * English subtitles (OmeU) separately from German ones (OmU).
 */
export function detectOv(tags: string[], screenName = ''): OvType | null {
	for (const tag of tags) {
		if (OMEU_RE.test(tag)) return 'OmeU';
		if (OMU_RE.test(tag)) return 'OmU';
		if (OV_RE.test(tag)) return 'OV';
	}
	if (OMEU_RE.test(screenName)) return 'OmeU';
	if (OMU_RE.test(screenName)) return 'OmU';
	if (OV_RE.test(screenName) || /\benglisch\b/i.test(screenName)) return 'OV';
	return null;
}

const isOvTag = (tag: string) => OV_RE.test(tag) || OMU_RE.test(tag) || OMEU_RE.test(tag);

/** Title-level OV marker such as "Dune (OV)" or "Dune OmU" (not "Overlord"). */
export function titleIndicatesOv(title: string | null | undefined): boolean {
	return !!title && /(?:^|[\s(])(?:OV|OM[ED]?U)(?:$|[\s)])/i.test(title);
}

// German (as used in Cineplexx tags) and English language names → short display codes.
const LANGUAGE_CODES: Record<string, string> = {
	englisch: 'EN',
	english: 'EN',
	deutsch: 'DE',
	german: 'DE',
	französisch: 'FR',
	franzoesisch: 'FR',
	french: 'FR',
	spanisch: 'ES',
	spanish: 'ES',
	italienisch: 'IT',
	italian: 'IT',
	japanisch: 'JA',
	japanese: 'JA',
	koreanisch: 'KO',
	korean: 'KO',
	chinesisch: 'ZH',
	chinese: 'ZH',
	mandarin: 'ZH',
	hindi: 'HI',
	türkisch: 'TR',
	tuerkisch: 'TR',
	turkish: 'TR',
	russisch: 'RU',
	russian: 'RU',
	ukrainisch: 'UA',
	ukrainian: 'UA',
	polnisch: 'PL',
	polish: 'PL',
	serbisch: 'SR',
	serbian: 'SR',
	kroatisch: 'HR',
	croatian: 'HR',
	bosnisch: 'BS',
	bosnian: 'BS',
	arabisch: 'AR',
	arabic: 'AR',
	albanisch: 'SQ',
	albanian: 'SQ',
	persisch: 'FA',
	persian: 'FA',
	farsi: 'FA',
	hebräisch: 'HE',
	hebrew: 'HE',
	tamil: 'TA',
	telugu: 'TE',
	malayalam: 'ML',
	thailändisch: 'TH',
	thai: 'TH',
	portugiesisch: 'PT',
	portuguese: 'PT',
	niederländisch: 'NL',
	dutch: 'NL',
	dänisch: 'DA',
	danish: 'DA',
	schwedisch: 'SV',
	swedish: 'SV',
	norwegisch: 'NO',
	norwegian: 'NO',
	finnisch: 'FI',
	finnish: 'FI',
	griechisch: 'EL',
	greek: 'EL',
	ungarisch: 'HU',
	hungarian: 'HU',
	tschechisch: 'CS',
	czech: 'CS',
	rumänisch: 'RO',
	romanian: 'RO'
};

/** Full English names for the codes above (tooltips / screen readers). */
export const LANGUAGE_NAMES: Record<string, string> = {
	EN: 'English',
	DE: 'German',
	FR: 'French',
	ES: 'Spanish',
	IT: 'Italian',
	JA: 'Japanese',
	KO: 'Korean',
	ZH: 'Chinese',
	HI: 'Hindi',
	TR: 'Turkish',
	RU: 'Russian',
	UA: 'Ukrainian',
	PL: 'Polish',
	SR: 'Serbian',
	HR: 'Croatian',
	BS: 'Bosnian',
	AR: 'Arabic',
	SQ: 'Albanian',
	FA: 'Persian',
	HE: 'Hebrew',
	TA: 'Tamil',
	TE: 'Telugu',
	ML: 'Malayalam',
	TH: 'Thai',
	PT: 'Portuguese',
	NL: 'Dutch',
	DA: 'Danish',
	SV: 'Swedish',
	NO: 'Norwegian',
	FI: 'Finnish',
	EL: 'Greek',
	HU: 'Hungarian',
	CS: 'Czech',
	RO: 'Romanian'
};

/** Map a language name ("Englisch", "English") to its code, or null if unknown. */
export function languageCode(name: string | null | undefined): string | null {
	if (!name) return null;
	return LANGUAGE_CODES[name.trim().toLowerCase()] ?? null;
}

/**
 * Spoken language worth labelling: for OV/OmU the original language (from a tag
 * like "OV (Englisch)", falling back to the film's origin language); otherwise a
 * non-German dub flagged by a tag/concept attribute such as "Ukrainisch".
 */
export function detectLanguage(
	tags: string[],
	ovType: OvType | null,
	originLanguage?: string | null
): string | null {
	if (ovType) {
		for (const tag of tags) {
			if (!isOvTag(tag)) continue;
			const inParens = tag.match(/\(([^)]+)\)/)?.[1];
			const code = languageCode(inParens);
			if (code) return code;
		}
		return languageCode(originLanguage);
	}
	for (const tag of tags) {
		const code = languageCode(tag);
		if (code && code !== 'DE') return code;
	}
	return null;
}

/** Display label for a session's language badge, e.g. "OV EN", "OmU", "UA". */
export function languageBadgeLabel(ovType: OvType | null, language: string | null): string | null {
	if (ovType) return language ? `${ovType} ${language}` : ovType;
	return language;
}

/** Human-readable description for the language badge's tooltip. */
export function languageBadgeTitle(ovType: OvType | null, language: string | null): string {
	const name = language ? (LANGUAGE_NAMES[language] ?? language) : null;
	if (ovType === 'OmeU') return `Original with English subtitles${name ? ` · ${name}` : ''}`;
	if (ovType === 'OmU') return `Original with German subtitles${name ? ` · ${name}` : ''}`;
	if (ovType === 'OV') return `Original version${name ? ` · ${name}` : ''}`;
	return name ? `${name} version` : '';
}

// Observed in live data: red and grey appear on every session in the last minutes
// before (and just after) its start, i.e. when online sales close.
const STATUS_AVAILABILITY: Record<string, Availability> = {
	green: 'open',
	yellow: 'open',
	red: 'closed',
	black: 'soldout',
	grey: 'closed',
	gray: 'closed'
};

/** Seat availability from Cineplexx's status colour. */
export function availabilityFromStatus(status: string | undefined): Availability | null {
	return status ? (STATUS_AVAILABILITY[status.toLowerCase()] ?? null) : null;
}

/**
 * Can this session be booked on the website? It must list the WWW sales channel
 * and not be sold out or closed for sale.
 */
export function isOnlinePurchasable(
	salesChannels: string | undefined,
	availability: Availability | null
): boolean {
	const hasWWWChannel =
		typeof salesChannels === 'string' && salesChannels.split(';').includes('WWW');
	return hasWWWChannel && availability !== 'soldout' && availability !== 'closed';
}
