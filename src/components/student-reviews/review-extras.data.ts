import type { ReviewExtra } from './google-reviews-widget';

/* Loan details shown on a Google review card: lender logo, loan amount and days to disbursal.
   Google reviews don't include these, so add them here only from your own records, and only
   when that student agrees. `reviewer` must match the name shown on Google.
   `lender` is a key from `lenders` in reviews.config.ts.

   Example (fill in with a real student's details):
   { reviewer: 'Full name as on Google', lender: 'credila', loanAmount: '₹35 Lakhs', disbursedIn: '7 days' }, */
export const reviewExtras: ReviewExtra[] = [];
