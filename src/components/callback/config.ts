/** Free call-back popup – all timings in one place. */
export const AUTO_OPEN_DELAY_MS = 10_000;
/** After the visitor closes it, it opens again this long later… */
export const REOPEN_DELAY_MS = 10_000;
/** …up to this many automatic opens per visit. Then only the floating button. */
export const MAX_AUTO_OPENS = 3;
/** After a successful request, no auto-open for this long (the floating button stays). */
export const SNOOZE_AFTER_SUBMIT_DAYS = 30;
/** "Remember my details" keeps them in this browser for this long. */
export const REMEMBER_DAYS = 90;

/** Pages where the popup never opens by itself (prefix match). */
export const NO_AUTO_OPEN_PATHS = [
  '/tools/loan-eligibility', // eligibility check and its report
  '/contact-us',
  '/partner',
  '/privacy',
  '/privacy-policy',
  '/terms',
  '/terms-and-conditions',
];

/** Pages where the floating button is hidden too (they have their own call-to-action bar). */
export const NO_BUTTON_PATHS = ['/tools/loan-eligibility', '/partner'];

export const WA_NUMBER = '919801821680';
export const CONSENT_TEXT = 'I agree that Students Choice can contact me by call, WhatsApp or email about my query.';
export const QUICK_CONSENT_TEXT = 'By tapping the button, you agree that Students Choice can contact you by call, WhatsApp or email about this request.';

export const matches = (path: string, list: string[]) => list.some((p) => path === p || path.startsWith(p + '/'));
