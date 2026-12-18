'use client';

import { BAND_LABEL, type ReportInput } from '@/lib/eligibility/report';
import { assess, bandOf } from '@/lib/eligibility/score';
import { snoozeAutoOpen } from '@/components/callback/storage';

/**
 * Hand-off between the chat and the report page. The chat (an iframe on the
 * same origin) writes the student's answers here; the report page reads them.
 * sessionStorage keeps it to this browser tab and clears it when the tab closes.
 */
export const REPORT_KEY = 'sc-eligibility-report';
const statusKey = (id: string) => 'sc-eligibility-sent:' + id;

export function readReportRaw(): string | null {
  try { return sessionStorage.getItem(REPORT_KEY); } catch { return null; }
}

export function parseReport(raw: string | null): ReportInput | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as ReportInput;
    return r && r.reportId && r.contact?.name ? r : null;
  } catch { return null; }
}

export function wasSent(id: string): boolean {
  try { return sessionStorage.getItem(statusKey(id)) === '1'; } catch { return false; }
}

// One request per report, even if React mounts the page twice.
const inflight = new Map<string, Promise<void>>();

const emailedKey = (id: string) => 'sc-eligibility-emailed:' + id;

/** Saves the lead. Returns whether it is kept permanently (a database is connected). */
async function postToApi(r: ReportInput): Promise<{ durable: boolean }> {
  const res = await fetch('/api/lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...r, consent: true }),
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await res.json().catch(() => ({}))) as { ok?: boolean; durable?: boolean; error?: string };
  if (!res.ok || !j.ok) throw new Error('API: ' + (j.error || 'HTTP ' + res.status));
  return { durable: j.durable === true };
}

/**
 * Team alert + the student's confirmation email, via FormSubmit.
 * Sent from the browser: FormSubmit blocks or stalls requests from server
 * IPs (Vercel), so a server-side send does not arrive.
 * Only a confirmed send counts, and it is sent once per report.
 */
async function emailLead(r: ReportInput, apiDown: boolean) {
  try { if (sessionStorage.getItem(emailedKey(r.reportId)) === '1') return; } catch { /* private mode */ }
  const R = assess(r.answers, r.uniPopular);
  const firstName = r.contact.name.split(' ')[0];
  const answers = Object.entries(r.labels).map(([k, v]) => `${k}: ${v}`).join('; ');
  const res = await fetch('https://formsubmit.co/ajax/pankaj@studentschoice.in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      _subject: `New loan eligibility lead – ${r.contact.name} (${R.temp.toUpperCase()}, ${R.overall}/100)`,
      _template: 'table',
      _captcha: 'false',
      _autoresponse:
        `Hi ${firstName}, thank you for checking your education loan eligibility with Students Choice. Your report number is ${r.reportId}. ` +
        `A dedicated loan expert will call you on +91${r.contact.phone} (Monday to Saturday, 10 am to 7 pm, usually within 24 hours) to compare suitable lenders and plan your documents. ` +
        (answers ? `Your answers: ${answers}. ` : '') +
        'This is an indicative check, not a loan offer or approval – the lender decides the final amount, interest rate and terms. Students Choice is not a lender. Questions? WhatsApp us on +91 98018 21680.',
      Source: 'Sia loan eligibility check' + (apiDown ? ' (backup route – API unavailable)' : ''),
      'Report No': r.reportId,
      'Full Name': r.contact.name,
      Phone: '+91' + r.contact.phone,
      'Phone Verified': r.mobileVerified ? 'Yes' : 'No (no OTP)',
      Email: r.contact.email,
      'Lead Temperature': R.temp,
      'Indicative Score': `${R.overall}/100 (${BAND_LABEL[bandOf(R.overall)]})`,
      Urgent: R.urgent ? 'Yes – course starts soon' : 'No',
      ...r.labels,
      'Questions Asked to Sia': r.aiQuestions.join(' | ') || 'None',
      Consent: 'true',
      'Consent At': r.consentAt,
      'Page URL': r.pageUrl,
      ...r.utm,
    }),
    keepalive: true, // finishes even if the student leaves the page
    signal: AbortSignal.timeout(25_000),
  });
  const j = (await res.json().catch(() => ({}))) as { success?: string | boolean; message?: string };
  if (!res.ok || String(j.success) !== 'true') throw new Error('Email: ' + (j.message || 'HTTP ' + res.status));
  try { sessionStorage.setItem(emailedKey(r.reportId), '1'); } catch { /* private mode */ }
}

/**
 * Resolves only when the lead is confirmed received; rejects otherwise.
 * - Saved in the database: "received" at once; the email goes in the background.
 * - Saved only temporarily, or the API is down: the email is the record,
 *   so "received" waits until it is confirmed.
 */
export function submitLead(r: ReportInput): Promise<void> {
  const existing = inflight.get(r.reportId);
  if (existing) return existing;
  const p = (async () => {
    let durable = false, apiDown = false;
    try {
      durable = (await postToApi(r)).durable;
    } catch (apiErr) {
      console.error('[lead] API failed, emailing the lead instead:', apiErr);
      apiDown = true;
    }
    if (durable) emailLead(r, false).catch((e) => console.error('[lead] email failed:', e));
    else await emailLead(r, apiDown);
    try { sessionStorage.setItem(statusKey(r.reportId), '1'); } catch { /* private mode */ }
    snoozeAutoOpen(); // they've just given their details – no call-back popup for a while
  })();
  inflight.set(r.reportId, p);
  p.catch(() => inflight.delete(r.reportId)); // allow "Try again"
  return p;
}
