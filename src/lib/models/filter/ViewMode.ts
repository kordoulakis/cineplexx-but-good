/** Home page layout: grouped by cinema, merged by movie, or the live "Now & soon" list. */
export type ViewMode = 'cinema' | 'movies' | 'now';

/** Movie ordering: by next upcoming showtime, or alphabetically. */
export type SortMode = 'time' | 'title';
