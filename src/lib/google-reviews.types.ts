/* Shared types for the Google reviews section (server route + browser widget). */

export type ReviewSource = 'google-business-profile' | 'google-places';

export interface PublicReview {
  id: string;
  author: string;
  authorPhoto?: string;
  authorUrl?: string;
  rating: number; // 1 to 5 stars
  text: string;
  translated?: boolean; // Google translated the text into English
  time?: string; // ISO 8601
  relativeTime?: string; // "a month ago" (Places API only)
  reviewUrl?: string; // this review on Google Maps (Places API only)
  reply?: { text: string; time?: string }; // Students Choice's reply (Business Profile API only)
  excerpt?: boolean; // the text is a short excerpt; the card links to Google for the rest
  note?: string; // preview page only: shown in place of the text
}

export interface ReviewsPayload {
  connected: boolean;
  source: ReviewSource | null;
  rating: number | null; // Google's own average, never worked out by us
  total: number | null; // Google's own review count
  reviews: PublicReview[]; // only reviews that pass the filter, newest first
  recent: { name: string; photo?: string }[]; // newest reviewers, for the row of faces
  links: { readAll: string | null; write: string | null };
  notice: string; // tells visitors how the reviews were picked
  attribution: 'Google' | 'Google Maps' | null;
  fetchedAt: string;
}
