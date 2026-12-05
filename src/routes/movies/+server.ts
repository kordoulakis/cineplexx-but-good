import { redirect, type RequestHandler } from '@sveltejs/kit';

// The old "All movies" page is now the home page's "By movie" view. Keep old links working.
export const GET: RequestHandler = ({ url }) => {
	const params = new URLSearchParams(url.searchParams);
	params.set('view', 'movies');
	redirect(308, `/?${params}`);
};
