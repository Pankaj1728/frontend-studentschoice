'use client';

/* "What Students Say About Us!": Google reviews of the New Delhi office in two slowly moving lanes.
   Usage: <GoogleReviews /> (it reads /api/google-reviews). <GoogleReviews layout="wall" /> shows the
   rating card beside two columns that drift up and down instead. */

import { useEffect, useMemo, useRef } from 'react';
import { mountGoogleReviews, renderGoogleReviewsShell, type Layout, type ReviewExtra, type SiteTestimonial } from './google-reviews-widget';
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
  /* 'lanes': two lanes moving sideways (default). 'wall': two columns drifting up and down. */
  layout?: Layout;
  /* false: no Google key is set, so the short bar shows at once, without grey loading cards. */
  connected?: boolean;
}

export default function GoogleReviews({
  testimonials = siteTestimonials,
  extras = reviewExtras,
  endpoint = '/api/google-reviews',
  minReviewsForRating = 1,
  maxLines = 8,
  intervalMs = 5000,
  layout = 'lanes',
  connected = true,
}: Props) {
  const ref = useRef<HTMLElement>(null);
  const html = useMemo(
    () => renderGoogleReviewsShell({ testimonials, links: googleReviewLinks, maxLines, layout, connected }),
    [testimonials, maxLines, layout, connected],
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
      layout,
    });
  }, [endpoint, testimonials, extras, minReviewsForRating, maxLines, intervalMs, layout, html]);

  return <section ref={ref} className="gr" id="what-students-say" aria-labelledby="gr-title" dangerouslySetInnerHTML={{ __html: html }} />;
}
