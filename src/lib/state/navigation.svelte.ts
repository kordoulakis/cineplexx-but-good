/**
 * Where the visitor was before the current page, within this app. Updated by the
 * root layout (which stays mounted across navigations, unlike page components),
 * so a page can offer a "Back" that returns to the previous view with its filters
 * instead of a fixed link.
 */
export const navigation = $state<{ previous: URL | null }>({ previous: null });
