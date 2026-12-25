import type { SiteTestimonial } from './google-reviews-widget';

/* Testimonials that real students gave Students Choice directly (not on Google), shown on the wall
   after the Google reviews with a "Shared with us" label. Add only students who agreed to be shown,
   in their own words. They can carry loan details too, for example:
   { name: 'Full name', detail: 'MS in Data Science, Germany', text: 'Their own words…',
     lender: 'avanse', loanAmount: '₹40 Lakhs', disbursedIn: '9 days' },
   `lender` is a key from `lenders` in reviews.config.ts.

   The old website testimonials are not carried over:
   - Hans Nizam Shmiski, Ayushi Bansal and Chandra Sekhar: the same text is published as reviews on
     another education-loan company's website.
   - Siddharth Rao and Ramandeep Kaur: not found anywhere else, but not confirmed either. Add them here
     only if they are your students and agreed to be shown, with their real loan details. */
export const siteTestimonials: SiteTestimonial[] = [];
