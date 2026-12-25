/* Reads the Google reviews of Students Choice's New Delhi office on the server, so no Google key
   ever reaches the browser.
   Used only by app/api/google-reviews/route.ts.

   Two ways to connect (set the environment variables of ONE of them; see .env.example):
   1. Business Profile API: every review on the profile. Needs Google to approve API access.
      The result is kept for one hour (Google allows keeping it for up to 30 days), so a new
      review shows on the website within about an hour.
   2. Places API (New): works with just an API key, but Google returns at most five reviews.
      Google's terms do not allow storing Places reviews, so this is fetched fresh every time.
   With neither set, the section shows the website's own testimonials and a "Write a review" button. */

import type { PublicReview, ReviewSource, ReviewsPayload } from './google-reviews.types';

const env = (key: string): string => (process.env[key] ?? '').trim();

const MIN_RATING = clamp(Number(env('REVIEWS_MIN_RATING')) || 4, 1, 5);
const MAX_REVIEWS = 24;
const BUSINESS_PROFILE_KEEP_MS = 60 * 60 * 1000;

export type ReviewsMode = 'business-profile' | 'places' | 'none';

export function reviewsMode(): ReviewsMode {
  if (env('GBP_CLIENT_ID') && env('GBP_CLIENT_SECRET') && env('GBP_REFRESH_TOKEN') && env('GBP_LOCATION_ID')) {
    return 'business-profile';
  }
  if (env('GOOGLE_PLACES_API_KEY') && env('GOOGLE_PLACE_ID')) return 'places';
  return 'none';
}

let kept: { at: number; data: ReviewsPayload } | null = null;

export async function getGoogleReviews(): Promise<ReviewsPayload> {
  const mode = reviewsMode();
  if (mode === 'business-profile') {
    if (kept && Date.now() - kept.at < BUSINESS_PROFILE_KEEP_MS) return kept.data;
    const data = await fromBusinessProfile();
    kept = { at: Date.now(), data };
    return data;
  }
  if (mode === 'places') return fromPlaces();
  return {
    connected: false,
    source: null,
    rating: null,
    total: null,
    reviews: [],
    recent: [],
    links: placeLinks(),
    notice: '',
    attribution: null,
    fetchedAt: new Date().toISOString(),
  };
}

/* ---------- Business Profile API ---------- */

interface BusinessReview {
  name?: string;
  reviewId?: string;
  reviewer?: { displayName?: string; profilePhotoUrl?: string; profilePhotoUri?: string; isAnonymous?: boolean };
  starRating?: string | number;
  comment?: string;
  createTime?: string;
  updateTime?: string;
  reviewReply?: { comment?: string; updateTime?: string; reviewReplyState?: string };
}

let token: { value: string; expires: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.expires - Date.now() > 60_000) return token.value;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env('GBP_CLIENT_ID'),
      client_secret: env('GBP_CLIENT_SECRET'),
      refresh_token: env('GBP_REFRESH_TOKEN'),
      grant_type: 'refresh_token',
    }),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) {
    throw new Error(`Google sign-in for the Business Profile API failed (${res.status} ${body.error ?? ''}). Check GBP_CLIENT_ID, GBP_CLIENT_SECRET and GBP_REFRESH_TOKEN.`);
  }
  token = { value: body.access_token, expires: Date.now() + (Number(body.expires_in) || 3600) * 1000 };
  return token.value;
}

async function getJson(url: string, bearer: string): Promise<Record<string, unknown>> {
  const res = await fetch(url, { cache: 'no-store', headers: { Authorization: `Bearer ${bearer}` } });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
  if (!res.ok) throw new Error(`Business Profile API ${res.status}: ${body.error?.message ?? res.statusText}`);
  return body;
}

async function fromBusinessProfile(): Promise<ReviewsPayload> {
  const bearer = await accessToken();
  const location = env('GBP_LOCATION_ID').replace(/^.*locations\//, '');
  const account = env('GBP_ACCOUNT_ID').replace(/^accounts\//, '');
  const order = encodeURIComponent('updateTime desc');
  let list: BusinessReview[] = [];
  let rating: number | null = null;
  let total: number | null = null;

  if (env('GBP_REVIEWS_API') === 'v1alpha') {
    // The new Business Profile Reviews API (businessprofilereviews.googleapis.com).
    const base = `https://businessprofilereviews.googleapis.com/v1alpha/locations/${location}`;
    const [page, summary] = await Promise.all([
      getJson(`${base}/reviews?pageSize=50&orderBy=${order}`, bearer),
      getJson(`${base}/reviewSummary`, bearer),
    ]);
    list = (page.reviews as BusinessReview[] | undefined) ?? [];
    rating = toNumber(summary.averageRating);
    total = toNumber(summary.reviewCount ?? page.totalSize);
  } else {
    // The stable v4.9 reviews methods of the Google My Business API.
    if (!account) throw new Error('GBP_ACCOUNT_ID is missing. It is needed for the v4.9 reviews API.');
    const page = await getJson(
      `https://mybusiness.googleapis.com/v4/accounts/${account}/locations/${location}/reviews?pageSize=50&orderBy=${order}`,
      bearer,
    );
    list = (page.reviews as BusinessReview[] | undefined) ?? [];
    rating = toNumber(page.averageRating);
    total = toNumber(page.totalReviewCount);
  }

  const all = list.map((r, i): PublicReview => {
    const { text, translated } = readComment(r.comment ?? '');
    const reply = r.reviewReply;
    const replyShown = !!reply?.comment && (!reply.reviewReplyState || reply.reviewReplyState === 'APPROVED');
    return {
      id: r.reviewId ?? r.name ?? `review-${i}`,
      author: r.reviewer?.displayName?.trim() || 'A Google user',
      authorPhoto: r.reviewer?.profilePhotoUri ?? r.reviewer?.profilePhotoUrl,
      rating: starValue(r.starRating),
      text,
      translated,
      time: r.createTime ?? r.updateTime,
      reply: replyShown ? { text: readComment(reply!.comment!).text, time: reply!.updateTime } : undefined,
    };
  });

  return finish('google-business-profile', all, rating, total, placeLinks());
}

/* ---------- Places API (New) ---------- */

interface PlacesText { text?: string; languageCode?: string }
interface PlacesReview {
  name?: string;
  relativePublishTimeDescription?: string;
  rating?: number;
  text?: PlacesText;
  originalText?: PlacesText;
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string };
  publishTime?: string;
  googleMapsUri?: string;
}

async function fromPlaces(): Promise<ReviewsPayload> {
  const id = encodeURIComponent(env('GOOGLE_PLACE_ID'));
  const res = await fetch(`https://places.googleapis.com/v1/places/${id}?languageCode=en&regionCode=IN`, {
    cache: 'no-store',
    headers: {
      'X-Goog-Api-Key': env('GOOGLE_PLACES_API_KEY'),
      'X-Goog-FieldMask': 'rating,userRatingCount,reviews,googleMapsUri,googleMapsLinks',
    },
  });
  const body = (await res.json().catch(() => ({}))) as {
    rating?: number;
    userRatingCount?: number;
    reviews?: PlacesReview[];
    googleMapsUri?: string;
    googleMapsLinks?: { reviewsUri?: string; writeAReviewUri?: string };
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(`Places API ${res.status}: ${body.error?.message ?? res.statusText}`);

  const all = (body.reviews ?? []).map((r, i): PublicReview => {
    const shown = r.text?.text ?? r.originalText?.text ?? '';
    return {
      id: r.name ?? `review-${i}`,
      author: r.authorAttribution?.displayName?.trim() || 'A Google user',
      authorPhoto: r.authorAttribution?.photoUri,
      authorUrl: r.authorAttribution?.uri,
      rating: Number(r.rating) || 0,
      text: shown.trim(),
      translated: !!(r.text?.languageCode && r.originalText?.languageCode && r.text.languageCode !== r.originalText.languageCode),
      time: r.publishTime,
      relativeTime: r.relativePublishTimeDescription,
      reviewUrl: r.googleMapsUri,
    };
  });

  const fallback = placeLinks();
  return finish('google-places', all, toNumber(body.rating), toNumber(body.userRatingCount), {
    readAll: body.googleMapsLinks?.reviewsUri ?? body.googleMapsUri ?? fallback.readAll,
    write: body.googleMapsLinks?.writeAReviewUri ?? fallback.write,
  });
}

/* ---------- shared ---------- */

function finish(
  source: ReviewSource,
  all: PublicReview[],
  rating: number | null,
  total: number | null,
  links: ReviewsPayload['links'],
): ReviewsPayload {
  const newestFirst = [...all].sort((a, b) => (Date.parse(b.time ?? '') || 0) - (Date.parse(a.time ?? '') || 0));
  const positive = newestFirst.filter((r) => r.rating >= MIN_RATING);
  const kinds = MIN_RATING >= 5 ? '5-star' : MIN_RATING === 4 ? '4- and 5-star' : `${MIN_RATING}-star and higher`;
  return {
    connected: true,
    source,
    rating,
    total,
    reviews: positive.filter((r) => r.text.length > 0).slice(0, MAX_REVIEWS),
    recent: positive.slice(0, 5).map((r) => ({ name: r.author, photo: r.authorPhoto })),
    links,
    notice:
      source === 'google-places'
        ? `${cap(kinds)} reviews that include a comment, from the reviews Google shows first for us.`
        : `Newest ${kinds} reviews that include a comment, from our Google Business Profile.`,
    attribution: source === 'google-places' ? 'Google Maps' : 'Google',
    fetchedAt: new Date().toISOString(),
  };
}

function placeLinks(): ReviewsPayload['links'] {
  const id = env('GOOGLE_PLACE_ID');
  return {
    readAll:
      env('GOOGLE_REVIEWS_URL') ||
      (id ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Students Choice Consultancy Pvt Ltd')}&query_place_id=${encodeURIComponent(id)}` : null),
    write: env('GOOGLE_WRITE_REVIEW_URL') || (id ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(id)}` : null),
  };
}

/* A comment Google translated looks like "(Translated by Google) English text (Original) original text".
   We show the English text and label it as translated. */
function readComment(raw: string): { text: string; translated: boolean } {
  const marker = '(Translated by Google)';
  const t = raw.indexOf(marker);
  const o = raw.indexOf('(Original)');
  if (t !== -1 && o > t) return { text: raw.slice(t + marker.length, o).trim(), translated: true };
  if (t !== -1 && o !== -1 && o < t) return { text: raw.slice(t + marker.length).trim(), translated: true };
  if (t > 0 && o === -1) return { text: raw.slice(t + marker.length).trim(), translated: true };
  return { text: raw.trim(), translated: false };
}

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

function starValue(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return STARS[value] ?? (Number(value) || 0);
  return 0;
}

function toNumber(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, Math.round(n)));
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
