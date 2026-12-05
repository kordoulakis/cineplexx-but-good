/**
 * Normalisation of Cineplexx's free-form session metadata.
 *
 * This is the ONLY place that interprets raw technology tags (e.g.
 * "DOLBY ATMOS", "IMAX 3D", "OV (Englisch)"), screen names, concept attributes
 * and status colours. The API maps every session through it, and the client only
 * reads the normalised fields (`techs`, `ovType`, `language`, `availability`).
 * Matching uses word boundaries so titles/screens such as "Overlord" or
 * "Saal Nova" are not mistaken for OV.
 */
import type { Availability, OvType, Tech } from '$lib/models/movie/SessionTags';

/** Canonical technologies in display / filter order. */
export const TECHS: readonly Tech[] = ['IMAX', '4D', '3D', 'ATMOS', '2D', 'VIP', 'D-BOX'];

const TECH_PATTERNS: Record<Tech, RegExp> = {
	IMAX: /\bIMAX\b/,
	'4D': /\b(?:MX4D|4DX|4D)\b/,
	'3D': /\b3D\b/, // also matches "IMAX 3D", "REALD 3D"
	ATMOS: /\bATMOS\b/, // "DOLBY ATMOS"
	'2D': /\b2D\b/,
	VIP: /\bVIP\b/,
	'D-BOX': /\bD-?BOX\b/
};

/** Old URL values that map onto a canonical tech (keeps previously shared links working). */
export const TECH_ALIASES: Record<string, Tech> = { '4DX': '4D', MX4D: '4D', DBOX: 'D-BOX' };

/** Reduce raw technology tags + screen name to the canonical techs, in display order. */
export function normalizeTechs(tags: string[], screenName = ''): Tech[] {
	const upper = tags.map((t) => t.toUpperCase());
	const screen = screenName.toUpperCase();
	return TECHS.filter(
		(tech) =>
			upper.some((tag) => TECH_PATTERNS[tech].test(tag)) ||
			(tech === 'IMAX' && TECH_PATTERNS.IMAX.test(screen))
	);
}

const OMU_RE = /\bOM[EDU]?U\b/i; // OmU, OmeU, OmdU
const OV_RE = /\bOV\b/i;

/**
 * Detect an original-version screening from its tags, concept attributes and
 * screen name. OmU (original with subtitles) is reported separately from OV.
 */
export function detectOv(tags: string[], screenName = ''): OvType | null {
	for (const tag of tags) {
		if (OMU_RE.test(tag)) return 'OmU';
		if (OV_RE.test(tag)) return 'OV';
	}
	if (OMU_RE.test(screenName)) return 'OmU';
	if (OV_RE.test(screenName) || /\benglisch\b/i.test(screenName)) return 'OV';
	return null;
}

/** Title-level OV marker such as "Dune (OV)" or "Dune OmU" (not "Overlord"). */
export function titleIndicatesOv(title: string | null | undefined): boolean {
	return !!title && /(?:^|[\s(])(?:OV|OM[EDU]?U)(?:$|[\s)])/i.test(title);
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
	bosnian: 'BS'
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
	BS: 'Bosnian'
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
			if (!OV_RE.test(tag) && !OMU_RE.test(tag)) continue;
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
	if (ovType === 'OmU') return `Original with subtitles${name ? ` · ${name}` : ''}`;
	if (ovType === 'OV') return `Original version${name ? ` · ${name}` : ''}`;
	return name ? `${name} version` : '';
}

const STATUS_AVAILABILITY: Record<string, Availability> = {
	green: 'good',
	yellow: 'filling',
	red: 'few',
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
 * and not be sold out or closed for sale. "red" (few seats left) stays bookable —
 * that's exactly when a direct ticket link matters most.
 */
export function isOnlinePurchasable(
	salesChannels: string | undefined,
	availability: Availability | null
): boolean {
	const hasWWWChannel =
		typeof salesChannels === 'string' && salesChannels.split(';').includes('WWW');
	return hasWWWChannel && availability !== 'soldout' && availability !== 'closed';
}

export const AVAILABILITY_LABELS: Record<Availability, string> = {
	good: 'Plenty of seats',
	filling: 'Filling up',
	few: 'Few seats left',
	soldout: 'Sold out',
	closed: 'Online sales closed'
};
