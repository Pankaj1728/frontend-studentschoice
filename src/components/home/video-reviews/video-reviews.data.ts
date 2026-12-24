import type { VideoReview } from './StudentVideoReviews';

/* Real Students Choice students. Before going live: confirm each name and course with the student, and keep their
   written permission to show their name, face and voice. Remove an entry at once if a student withdraws it. */
export const VIDEO_REVIEWS: VideoReview[] = [
  { id: 'review-1', name: 'Vishwajit Singh Rajput', detail: 'University of Kent · UK', flag: 'gb', mp4: '/videos/reviews/review-1.mp4', poster: '/videos/reviews/review-1.webp', duration: '1:56' }, // Name heard as "Vishwajit Subnath Singh Rajput".
  { id: 'review-2', name: 'Name to confirm', detail: 'University of Birmingham · UK', flag: 'gb', mp4: '/videos/reviews/review-2.mp4', poster: '/videos/reviews/review-2.webp', duration: '1:04' }, // Name not clear in the video (sounds like "Prabh…").
  { id: 'review-3', name: 'Sai Keerthana', detail: 'Studying in France', flag: 'fr', mp4: '/videos/reviews/review-3.mp4', poster: '/videos/reviews/review-3.webp', duration: '2:19' }, // Name heard as "B. V. S. Sai Keerthana".
  { id: 'review-4', name: 'Name to confirm', detail: 'Education loan · Avanse', mp4: '/videos/reviews/review-4.mp4', poster: '/videos/reviews/review-4.webp', duration: '0:51' }, // The student does not say their name.
  { id: 'review-5', name: 'Ramakrishna Chandel', detail: 'MBA abroad', mp4: '/videos/reviews/review-5.mp4', poster: '/videos/reviews/review-5.webp', duration: '0:42' }, // Country not mentioned.
  { id: 'review-6', name: 'Sagar Sanghal', detail: 'Education loan · Auxilo', mp4: '/videos/reviews/review-6.mp4', poster: '/videos/reviews/review-6.webp', duration: '0:28' }, // Shortened: the part about another lender is cut out.
];
