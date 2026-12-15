import type { Cinema } from '#lib/models/cinema/Cinema.ts';
import type { CinemaLocation } from '#lib/models/cinema/CinemaLocation.ts';

/**
 * Single source of truth for every cinema the app knows about: static location
 * data (screens/seats) for all of them, plus the Cineplexx API id for the ones
 * whose showtimes we fetch (`cineplexx`).
 */
export const cinemaLocations: CinemaLocation[] = [
	{
		slug: 'apollo',
		cineplexx: { id: 1001, shortName: 'Apollo', webSlug: 'Apollo-Das-Kino' },
		name: 'Apollo – Das Kino',
		address: 'Gumpendorferstraße 63, 1060 Wien',
		hallInfoId: 234,
		screens: [
			{
				id: 1,
				seats: 299,
				rows: 16,
				screen_m2: 226,
				special: ['IMAX', 'Laser', 'IMAX Immersive Sound', 'Cinegold']
			},
			{ id: 2, seats: 274, rows: 11, screen_m2: 90, special: ['RealD 3D', '4K', 'Laser', 'HFR'] },
			{ id: 3, seats: 183, rows: 12, screen_m2: 64, special: ['RealD 3D', 'Laser', 'HFR'] },
			{ id: 4, seats: 64, rows: 10, screen_m2: 13, special: ['Laser', 'HFR'] },
			{ id: 5, seats: 64, rows: 10, screen_m2: 13, special: ['Laser', 'HFR'] },
			{ id: 6, seats: 83, rows: 10, screen_m2: 22, special: ['Laser', 'HFR'] },
			{ id: 7, seats: 62, rows: 11, screen_m2: 13, special: ['Laser', 'HFR'] },
			{ id: 8, seats: 63, rows: 10, screen_m2: 14, special: ['Laser', 'HFR'] },
			{ id: 9, seats: 141, rows: 12, screen_m2: 41, special: ['RealD 3D', 'Laser', 'HFR'] },
			{ id: 10, seats: 85, rows: 7, screen_m2: 19, special: ['RealD 3D', 'Laser', 'HFR'] },
			{ id: 11, seats: 204, rows: 13, screen_m2: 70, special: ['RealD 3D', 'Laser', 'HFR', '4K'] },
			{ id: 12, seats: 215, rows: 13, screen_m2: 66, special: ['RealD 3D', 'Laser', 'HFR', '4K'] }
		]
	},
	{
		slug: 'artis',
		name: 'Artis International',
		address: 'Schultergasse 5, 1010 Wien',
		notes: 'OV-only',
		hallInfoId: 112,
		screens: [
			{
				id: 1,
				seats: 256,
				rows: 16,
				screen_m2: 60,
				special: ['RealD Ultimate Screen', 'JBL Blu Link', '4K', 'HFR', 'RealD 3D']
			},
			{ id: 2, seats: 100, rows: 11, screen_m2: 13, special: ['JBL Blu Link', 'RealD 3D'] },
			{ id: 3, seats: 119, rows: 9, screen_m2: 31, special: ['JBL Blu Link', 'RealD 3D'] },
			{ id: 4, seats: 95, rows: 14, screen_m2: 11, special: ['JBL Blu Link'] },
			{ id: 5, seats: 56, rows: 11, screen_m2: 10, special: ['JBL Blu Link'] }
		]
	},
	{
		slug: 'donauzentrum',
		cineplexx: {
			id: 1003,
			shortName: 'Donauzentrum',
			webSlug: 'Cineplexx-Westfield-Donau-Zentrum'
		},
		name: 'Cineplexx Donau Zentrum',
		address: 'Wagramerstraße 79, 1220 Wien',
		hallInfoId: 245,
		screens: [
			{ id: 1, seats: 367, rows: 16, screen_m2: 226, special: ['IMAX', 'IMAX Immersive Sound'] },
			{ id: 2, seats: 282, rows: 16, screen_m2: 124, special: ['Laser', 'HFR', 'Cinegold Luxury'] },
			{ id: 3, seats: 108, rows: 8, screen_m2: 75, special: ['Cinegold Deluxe', '3D'] },
			{
				id: 4,
				seats: 62,
				rows: 7,
				screen_m2: 38,
				special: ['RealD 3D', 'Laser', 'HFR', 'Cinegold Deluxe']
			},
			{
				id: 'Suite A',
				seats: 30,
				rows: 5,
				screen_m2: 53,
				special: ['Dolby 7.1', 'RealD 3D', 'Laser', 'HFR', 'Cinegold Suite', 'Cinegold Lovesuite']
			},
			{
				id: 6,
				seats: 189,
				rows: 11,
				screen_m2: 137,
				special: [
					'Dolby Atmos',
					'RealD 3D',
					'Laser',
					'HFR',
					'Cinegold Deluxe',
					'Cinegold Suite',
					'Cinegold Lovesuite'
				]
			},
			{
				id: 7,
				seats: 248,
				rows: 13,
				screen_m2: 178,
				special: [
					'Dolby Atmos',
					'RealD 3D',
					'Laser',
					'HFR',
					'Cinegold Deluxe',
					'Cinegold Suite',
					'Cinegold Lovesuite'
				]
			},
			{
				id: 'Suite B',
				seats: 29,
				rows: 5,
				screen_m2: 45,
				special: ['Dolby 7.1', 'RealD 3D', 'Laser', 'HFR', 'Cinegold Suite', 'Cinegold Lovesuite']
			},
			{
				id: 9,
				seats: 105,
				rows: 11,
				screen_m2: 41,
				special: ['Dolby 7.1', 'RealD 3D', 'Laser', 'HFR']
			},
			{
				id: 10,
				seats: 108,
				rows: 9,
				screen_m2: 61,
				special: ['Dolby 7.1', 'RealD 3D', 'Laser', 'HFR', 'Cinegold']
			},
			{
				id: 11,
				seats: 109,
				rows: 9,
				screen_m2: 61,
				special: ['Laser', 'Cinegold Deluxe', 'OPERA']
			},
			{ id: 12, seats: 84, rows: 8, screen_m2: 27, special: ['Laser', 'HFR'] },
			{ id: 13, seats: 88, rows: 8, screen_m2: 34, special: ['Laser', 'HFR'] }
		]
	},
	{
		slug: 'millennium',
		cineplexx: { id: 1004, shortName: 'Millennium', webSlug: 'Cineplexx-Millennium-City' },
		name: 'Cineplexx Millennium City',
		address: 'Handelskai, 1200 Wien',
		hallInfoId: 135,
		screens: [
			{
				id: 1,
				seats: 565,
				rows: 23,
				screen_m2: 256,
				special: [
					'RealD Ultimate Screen',
					'RGB Laser',
					'Dolby Atmos',
					'4K',
					'HFR',
					'RealD 3D',
					'Cinegold',
					'Cinegold Deluxe',
					'Cinegold Luxury',
					'Cinegold Lounge',
					'Infinity Vision'
				]
			},
			{
				id: 2,
				seats: 322,
				rows: 17,
				screen_m2: 167,
				special: [
					'Dolby Vision',
					'Laser',
					'HFR',
					'4K',
					'Dolby 3D',
					'Dolby Atmos',
					'Cinegold',
					'Infinity Vision'
				]
			},
			{
				id: 3,
				seats: 298,
				rows: 18,
				screen_m2: 130,
				special: [
					'Laser',
					'HFR',
					'4K',
					'Dolby Atmos',
					'RealD 3D',
					'Cinegold',
					'Cinegold Luxury',
					'Infinity Vision'
				]
			},
			{
				id: 4,
				seats: 119,
				rows: 10,
				screen_m2: 65,
				special: ['RealD 3D', 'Laser', 'HFR', 'Cinegold']
			},
			{ id: 5, seats: 119, rows: 10, screen_m2: 65, special: ['Laser', 'HFR', 'Cinegold'] },
			{
				id: 6,
				seats: 119,
				rows: 10,
				screen_m2: 65,
				special: ['RealD 3D', 'Laser', 'HFR', 'Cinegold']
			},
			{ id: 7, seats: 99, rows: 10, screen_m2: 65, special: ['MX4D', 'RealD 3D', 'Laser', 'HFR'] },
			{
				id: 8,
				seats: 135,
				rows: 10,
				screen_m2: 65,
				special: ['RealD 3D', 'Laser', 'HFR', 'Cinegold']
			},
			{
				id: 9,
				seats: 178,
				rows: 15,
				screen_m2: 70,
				special: ['RealD 3D', 'Laser', 'HFR', 'Cinegold', 'Cinegold Luxury']
			},
			{
				id: 10,
				seats: 174,
				rows: 15,
				screen_m2: 70,
				special: ['RealD 3D', 'Laser', 'HFR', 'Cinegold', 'Cinegold Luxury']
			},
			{
				id: 11,
				seats: 174,
				rows: 15,
				screen_m2: 70,
				special: ['RealD 3D', 'Laser', 'HFR', 'Cinegold', 'Cinegold Luxury']
			},
			{
				id: 12,
				seats: 178,
				rows: 15,
				screen_m2: 70,
				special: ['Laser', 'HFR', 'Cinegold', 'Cinegold Luxury']
			},
			{ id: 13, seats: 135, rows: 10, screen_m2: 65, special: ['Laser', 'HFR', 'Cinegold'] }
		]
	},
	{
		slug: 'scs',
		name: 'Cineplexx Westfield SCS',
		address: 'Westfield SCS, 2351 Wiener Neudorf',
		cineplexx: { id: 1010, shortName: 'SCS', webSlug: 'Cineplexx-Westfield-SCS' },
		hallInfoId: 545,
		screens: [
			{
				id: 'IMAX',
				seats: 227,
				rows: 12,
				screen_m2: 157,
				special: [
					'IMAX',
					'IMAX 3D',
					'IMAX Immersive Sound',
					'Laser',
					'4K',
					'HFR',
					'Cinegold',
					'Cinegold Deluxe',
					'Cinegold Luxury'
				]
			},
			{
				id: 'Unique',
				seats: 251,
				rows: 15,
				screen_m2: 153,
				special: [
					'RealD Ultimate Screen',
					'Dolby Atmos',
					'RealD 3D',
					'Laser',
					'4K',
					'HFR',
					'Cinegold',
					'Cinegold Deluxe',
					'Cinegold Luxury',
					'Infinity Vision'
				]
			},
			{
				id: 3,
				seats: 268,
				rows: 14,
				screen_m2: 149,
				special: [
					'RealD Ultimate Screen',
					'Dolby Atmos',
					'RealD 3D',
					'Laser',
					'4K',
					'HFR',
					'Cinegold Deluxe',
					'Cinegold Luxury',
					'Infinity Vision'
				]
			},
			{
				id: 4,
				seats: 112,
				rows: 10,
				screen_m2: 51,
				special: ['Dolby Atmos', 'RealD 3D', 'Laser', 'HFR', 'Cinegold', 'Cinegold Deluxe']
			},
			{
				id: 5,
				seats: 116,
				rows: 10,
				screen_m2: 51,
				special: ['Dolby Atmos', 'RealD 3D', 'Laser', '4K', 'HFR', 'Cinegold', 'Cinegold Deluxe']
			},
			{
				id: 6,
				seats: 116,
				rows: 10,
				screen_m2: 51,
				special: ['Dolby Atmos', 'RealD 3D', 'Laser', 'HFR', 'Cinegold', 'Cinegold Deluxe']
			},
			{
				id: 7,
				seats: 112,
				rows: 10,
				screen_m2: 51,
				special: ['Dolby Atmos', 'RealD 3D', 'Laser', 'HFR', 'Cinegold', 'Cinegold Deluxe']
			},
			{
				id: 'Suite A',
				seats: 22,
				rows: 4,
				screen_m2: 32,
				special: ['Dolby 7.1', 'RealD 3D', 'Laser', 'HFR', 'Cinegold Suite', 'Cinegold Lovesuite']
			},
			{
				id: 'Suite B',
				seats: 22,
				rows: 4,
				screen_m2: 32,
				special: ['Dolby 7.1', 'RealD 3D', 'Laser', 'HFR', 'Cinegold Suite', 'Cinegold Lovesuite']
			},
			{
				id: 'Suite C',
				seats: 22,
				rows: 4,
				screen_m2: 32,
				special: ['Dolby 7.1', 'Laser', 'HFR', 'Cinegold Suite', 'Cinegold Lovesuite']
			},
			{
				id: 'Suite D',
				seats: 22,
				rows: 4,
				screen_m2: 32,
				special: ['Dolby 7.1', 'Laser', 'HFR', 'Cinegold Suite', 'Cinegold Lovesuite']
			}
		]
	},
	{
		slug: 'auhof',
		name: 'Cineplexx Wien Auhof',
		address: 'Albert-Schweitzer-Gasse 6, 1140 Wien',
		hallInfoId: 241,
		screens: [
			{ id: 1, seats: 277, rows: 16, screen_m2: 92, special: ['RealD 3D'] },
			{ id: 2, seats: 261, rows: 15, screen_m2: 81, special: ['RealD 3D'] },
			{ id: 3, seats: 155, rows: 10, screen_m2: 41, special: ['RealD 3D'] },
			{ id: 4, seats: 155, rows: 10, screen_m2: 41, special: [] },
			{ id: 5, seats: 148, rows: 13, screen_m2: 33, special: ['RealD 3D'] },
			{ id: 6, seats: 148, rows: 13, screen_m2: 33, special: [] },
			{ id: 7, seats: 142, rows: 12, screen_m2: 36, special: [] }
		]
	},
	{
		slug: 'wienerberg',
		name: 'Cineplexx Wienerberg',
		address: 'Wienerbergstraße 11, 1100 Wien',
		hallInfoId: 342,
		screens: [
			{
				id: 1,
				seats: 339,
				rows: 15,
				screen_m2: 164,
				special: [
					'RealD Ultimate Screen',
					'RGB Laser',
					'Dolby Atmos',
					'4K',
					'HFR',
					'RealD 3D',
					'Cinegold',
					'Cinegold Luxury',
					'Cinegold Lounge'
				]
			},
			{
				id: 2,
				seats: 219,
				rows: 10,
				screen_m2: 65,
				special: ['RealD Ultimate Screen', 'Cinegold']
			},
			{
				id: 3,
				seats: 218,
				rows: 11,
				screen_m2: 89,
				special: ['OPERA', 'JBL Blu Link', 'RealD 3D', 'Cinegold', 'Cinegold Luxury']
			},
			{
				id: 4,
				seats: 205,
				rows: 10,
				screen_m2: 119,
				special: ['JBL Blu Link', 'RealD 3D', 'Cinegold', 'Cinegold Luxury']
			},
			{
				id: 5,
				seats: 196,
				rows: 10,
				screen_m2: 91,
				special: ['JBL Blu Link', 'Cinegold', 'Cinegold Luxury']
			},
			{
				id: 6,
				seats: 193,
				rows: 12,
				screen_m2: 55,
				screen_type: 'LED',
				special: ['Onyx Cinema LED', 'Dolby Atmos', 'Cinegold']
			},
			{ id: 7, seats: 147, rows: 8, screen_m2: 70, special: ['Cinegold'] },
			{ id: 8, seats: 129, rows: 7, screen_m2: 78, special: ['Cinegold'] },
			{
				id: 9,
				seats: 127,
				rows: 8,
				screen_m2: 52,
				special: ['JBL Blu Link', 'RealD 3D', 'Cinegold']
			},
			{ id: 10, seats: 125, rows: 8, screen_m2: 50, special: ['Cinegold'] }
		]
	},
	{
		slug: 'urania',
		name: 'Urania Kino',
		address: 'Uraniastraße 1, 1010 Wien',
		notes: 'Single-screen arthouse, cultural/documentary focus',
		hallInfoId: 264,
		screens: [{ id: 'Großer Saal', seats: 268, rows: 11, screen_m2: 36, special: [] }]
	},
	{
		slug: 'village',
		name: 'Village Cinema Wien Mitte',
		address: 'Landstraßer Hauptstraße 2a, 1030 Wien',
		notes: 'Screen sizes for Säle 1-9 not published',
		hallInfoId: 362,
		screens: [
			{ id: 1, seats: 117, screen_m2: null, special: ['RealD 3D', 'Laser', 'HFR'] },
			{ id: 2, seats: 123, screen_m2: null, special: ['RealD 3D', 'Laser', 'HFR'] },
			{ id: 3, seats: 123, screen_m2: null, special: ['Laser', 'HFR'] },
			{ id: 4, seats: 117, screen_m2: null, special: ['4K', 'Laser', 'HFR'] },
			{ id: 5, seats: 367, screen_m2: null, special: ['4K', 'RealD 3D', 'Laser', 'HFR'] },
			{ id: 6, seats: 117, screen_m2: null, special: ['Laser', 'HFR'] },
			{ id: 7, seats: 123, screen_m2: null, special: ['RealD 3D', 'Laser', 'HFR'] },
			{ id: 8, seats: 123, screen_m2: null, special: ['RealD 3D', 'Laser', 'HFR'] },
			{ id: 9, seats: 117, screen_m2: null, special: ['Laser', 'HFR'] },
			{
				id: 'Dolby Cinema',
				seats: 287,
				rows: 16,
				screen_m2: 101,
				special: ['Dolby Vision', 'Dolby 3D', 'Dolby Atmos', 'Laser', '4K', 'HFR', 'Cinegold']
			}
		]
	}
];

/** Look up a single cinema by its URL slug (used by the /cinemas/[slug] route). */
export function getCinemaBySlug(slug: string): CinemaLocation | undefined {
	return cinemaLocations.find((c) => c.slug === slug);
}

/** Order in which schedule cinemas appear in filters and on the home page. */
const SCHEDULE_ORDER = ['donauzentrum', 'apollo', 'millennium', 'scs'];

/** The cinemas with showtime data, derived from `cinemaLocations`. */
export const cinemas: Cinema[] = SCHEDULE_ORDER.map((key) => {
	const location = getCinemaBySlug(key);
	if (!location?.cineplexx) throw new Error(`Schedule cinema "${key}" has no Cineplexx id`);
	const { id, shortName, webSlug } = location.cineplexx;
	return { id, key, name: shortName, webSlug };
});

export const allCinemaKeys = cinemas.map((c) => c.key);

/** Find a schedule cinema by our key. */
export function getScheduleCinema(key: string): Cinema | undefined {
	return cinemas.find((c) => c.key === key);
}

/** Find a schedule cinema by its Cineplexx API id (sessions carry it as a string). */
export function getCinemaByApiId(id: string | number): Cinema | undefined {
	return cinemas.find((c) => String(c.id) === String(id));
}
