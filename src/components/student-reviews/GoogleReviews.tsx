'use client';

/* "What Students Say About Us!": Google reviews of the New Delhi office on a slowly moving wall.
   Usage: <GoogleReviews /> (it reads /api/google-reviews). */

import { useEffect, useMemo, useRef } from 'react';
import { mountGoogleReviews, renderGoogleReviewsShell, type ReviewExtra, type SiteTestimonial } from './google-reviews-widget';
import { siteTestimonials } from './site-testimonials.data';
import { reviewExtras } from './review-extras.data';
import { googleReviewLinks, lenders } from './reviews.config';
import './google-reviews.css';

interface Props {
  testimonials?: SiteTestimonial[];
  extras?: ReviewExtra[];
  endpoint?: string;
  /* Show Google's rating once the profile has at least this many reviews. */
  minReviewsForRating?: number;
  /* Lines of review text on a card before "Read more". */
  maxLines?: number;
  /* Phones: how long each card stays before the row moves on, in milliseconds. */
  intervalMs?: number;
}

export default function GoogleReviews({
  testimonials = siteTestimonials,
  extras = reviewExtras,
  endpoint = '/api/google-reviews',
  minReviewsForRating = 1,
  maxLines = 8,
  intervalMs = 5000,
}: Props) {
  const ref = useRef<HTMLElement>(null);
  const html = useMemo(
    () => renderGoogleReviewsShell({ testimonials, links: googleReviewLinks, maxLines }),
    [testimonials, maxLines],
  );

  useEffect(() => {
    if (!ref.current) return;
    return mountGoogleReviews(ref.current, {
      endpoint,
      testimonials,
      extras,
      lenders,
      links: googleReviewLinks,
      minReviewsForRating,
      maxLines,
      intervalMs,
    });
  }, [endpoint, testimonials, extras, minReviewsForRating, maxLines, intervalMs, html]);

  return <section ref={ref} className="gr" id="what-students-say" aria-labelledby="gr-title" dangerouslySetInnerHTML={{ __html: html }} />;
}
