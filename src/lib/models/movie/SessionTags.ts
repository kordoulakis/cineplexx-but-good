/** Canonical screening technologies / premium halls, normalised from Cineplexx's free-form tags. */
export type Tech = 'IMAX' | 'DOLBY CINEMA' | 'ULTIMATE' | '4D' | '3D' | 'ATMOS' | 'SUITE' | '2D';

/** Original version (OV), original with subtitles (OmU), or with English subtitles (OmeU). */
export type OvType = 'OV' | 'OmU' | 'OmeU';

/**
 * Whether a session can still be booked, from Cineplexx's status colour:
 * green/yellow → open, red/grey → closed (online sales ended, shortly before the
 * start), black → soldout (unconfirmed). Green vs yellow is deliberately not
 * distinguished: in live data it does not track how full a session is (e.g.
 * whole weekdays are yellow).
 */
export type Availability = 'open' | 'soldout' | 'closed';
