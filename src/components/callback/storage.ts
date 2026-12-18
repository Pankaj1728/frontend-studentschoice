'use client';

import { REMEMBER_DAYS, SNOOZE_AFTER_SUBMIT_DAYS } from './config';

/**
 * Browser storage for the call-back popup.
 * - sc_visitor (localStorage): the visitor's own details, ONLY if they ticked
 *   "Remember my details". Expires after REMEMBER_DAYS. Other forms on the
 *   site can read it with readVisitor() to pre-fill.
 * - Timing flags hold no personal data: sc_cb_auto_count (sessionStorage,
 *   automatic opens this visit) and sc_cb_snooze_until (localStorage, after a request).
 * Mobile numbers and emails are never put in cookies.
 */

export type Need = 'loan' | 'abroad' | 'both';
export interface Visitor { name: string; phone: string; email: string; city: string; need: Need; savedAt: string }

const VISITOR_KEY = 'sc_visitor';
const AUTO_COUNT_KEY = 'sc_cb_auto_count';
const SNOOZE_KEY = 'sc_cb_snooze_until';
const UTM_KEY = 'sc_utm';
const REF_KEY = 'sc_referrer';
const DAY = 86_400_000;

const ls = () => { try { return window.localStorage; } catch { return null; } };
const ss = () => { try { return window.sessionStorage; } catch { return null; } };

export function readVisitor(): Visitor | null {
  try {
    const v = JSON.parse(ls()?.getItem(VISITOR_KEY) || 'null') as Visitor | null;
    if (!v || !v.name || !/^[6-9]\d{9}$/.test(v.phone)) return null;
    if (Date.now() - new Date(v.savedAt).getTime() > REMEMBER_DAYS * DAY) { clearVisitor(); return null; }
    return { ...v, email: v.email || '', city: v.city || '', need: v.need || 'loan' };
  } catch { return null; }
}
export function saveVisitor(v: Omit<Visitor, 'savedAt'>) {
  try { ls()?.setItem(VISITOR_KEY, JSON.stringify({ ...v, savedAt: new Date().toISOString() })); } catch { /* storage off */ }
}
export function clearVisitor() {
  try { ls()?.removeItem(VISITOR_KEY); } catch { /* storage off */ }
}

/** How many times the popup has opened by itself in this visit. */
export const autoOpenCount = () => Number(ss()?.getItem(AUTO_COUNT_KEY) || 0);
export const countAutoOpen = () => { try { ss()?.setItem(AUTO_COUNT_KEY, String(autoOpenCount() + 1)); } catch { /* storage off */ } };

export function isSnoozed() {
  const until = Number(ls()?.getItem(SNOOZE_KEY) || 0);
  return until > Date.now();
}
/** Called after any successful lead (popup or eligibility check). */
export function snoozeAutoOpen() {
  try { ls()?.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_AFTER_SUBMIT_DAYS * DAY)); } catch { /* storage off */ }
}

/** Keep the landing page's UTM tags and referrer for this visit (navigation drops them). */
export function captureLanding() {
  const s = ss();
  if (!s) return;
  try {
    const utm: Record<string, string> = {};
    new URLSearchParams(location.search).forEach((v, k) => { if (k.toLowerCase().startsWith('utm_')) utm[k] = v; });
    if (Object.keys(utm).length) s.setItem(UTM_KEY, JSON.stringify(utm));
    if (!s.getItem(REF_KEY)) s.setItem(REF_KEY, document.referrer || '(direct)');
  } catch { /* storage off */ }
}
export function landing(): { utm: Record<string, string>; referrer: string } {
  try {
    return { utm: JSON.parse(ss()?.getItem(UTM_KEY) || '{}'), referrer: ss()?.getItem(REF_KEY) || document.referrer || '' };
  } catch { return { utm: {}, referrer: '' }; }
}
