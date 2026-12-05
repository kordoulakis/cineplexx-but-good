/**
 * Turn Cineplexx's German age ratings into short English labels:
 * "Ab 12 Jahren" / "ab 16" → "12+" / "16+", "jugendfrei" → "All ages".
 * Unknown formats are returned unchanged.
 */
export function formatRating(rating: string | null | undefined): string | null {
	const value = rating?.trim();
	if (!value) return null;
	if (/jugendfrei|ohne\s+alters/i.test(value)) return 'All ages';
	const age = value.match(/\b(\d{1,2})\b/)?.[1];
	return age ? `${age}+` : value;
}
