/* GET /api/google-reviews: the Google reviews shown on the home page.
   The browser asks this route; only this route talks to Google, with keys kept on the server. */

import { getGoogleReviews, reviewsMode } from '@/lib/google-reviews';

export async function GET(): Promise<Response> {
  const mode = reviewsMode();
  try {
    const data = await getGoogleReviews();
    return Response.json(data, {
      headers: {
        // Business Profile reviews may be kept for a while (Google allows up to 30 days): Vercel keeps
        // this answer for an hour. Places reviews may not be stored, so that answer is never kept.
        'Cache-Control': mode === 'business-profile' ? 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' : 'no-store',
      },
    });
  } catch (error) {
    console.error('[google-reviews]', error);
    return Response.json(
      { connected: false, error: 'Google reviews could not be loaded.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
