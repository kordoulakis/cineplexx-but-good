/** Canonical screening technologies, normalised from Cineplexx's free-form tags. */
export type Tech = 'IMAX' | '4D' | '3D' | 'ATMOS' | '2D' | 'VIP' | 'D-BOX';

/** Original version (OV) or original with subtitles (OmU). */
export type OvType = 'OV' | 'OmU';

/**
 * Seat availability derived from Cineplexx's session status colour:
 * green → good, yellow → filling, red → few, black → soldout, grey → closed (sales ended).
 */
export type Availability = 'good' | 'filling' | 'few' | 'soldout' | 'closed';
