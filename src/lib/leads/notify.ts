/**
 * Slow side effects of a new eligibility lead. The API route runs these with
 * after(), once the lead is saved and the student already has their answer.
 *
 * - Team alert + student email: FormSubmit (the service the site already uses).
 *   Its _autoresponse sends the confirmation to the student's email address.
 * - CRM push: POST of the lead as JSON to CRM_WEBHOOK_URL, if set.
 *
 * Env (all optional): LEAD_ALERT_EMAIL, CRM_WEBHOOK_URL, CRM_WEBHOOK_TOKEN, SITE_URL.
 */
import type { StoredLead } from './store';

const ALERT_EMAIL = process.env.LEAD_ALERT_EMAIL || 'pankaj@studentschoice.in';
const SITE = process.env.SITE_URL || 'https://www.studentschoice.in';

export interface LeadNotice extends StoredLead {
  fullName: string;
  mobile: string;
  mobileVerified: boolean;
  email: string;
  score: number;
  band: string;
  temp: 'hot' | 'warm' | 'cold';
  urgent: boolean;
  labels: Record<string, string>;
  aiQuestions: string[];
  consentAt: string;
  pageUrl: string;
  utm: Record<string, string>;
}

async function post(url: string, body: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
}

function emailTeamAndStudent(l: LeadNotice) {
  const firstName = l.fullName.split(' ')[0];
  const answers = Object.entries(l.labels).map(([k, v]) => `${k}: ${v}`).join('; ');
  return post(
    'https://formsubmit.co/ajax/' + ALERT_EMAIL,
    {
      _subject: `New loan eligibility lead – ${l.fullName} (${l.temp.toUpperCase()}, ${l.score}/100)`,
      _template: 'table',
      _captcha: 'false',
      _autoresponse:
        `Hi ${firstName}, thank you for checking your education loan eligibility with Students Choice. ` +
        `Your report number is ${l.id}. A dedicated loan expert will call you on ${l.mobile} (Monday to Saturday, 10 am to 7 pm, usually within 24 hours) to compare suitable lenders and plan your documents. ` +
        `Your answers: ${answers}. ` +
        'This is an indicative check, not a loan offer or approval – the lender decides the final amount, interest rate and terms. Students Choice is not a lender. Questions? WhatsApp us on +91 98018 21680.',
      Source: 'Sia loan eligibility check',
      'Report No': l.id,
      'Full Name': l.fullName,
      Phone: l.mobile,
      'Phone Verified': l.mobileVerified ? 'Yes' : 'No (no OTP)',
      Email: l.email,
      'Lead Temperature': l.temp,
      'Indicative Score': `${l.score}/100 (${l.band})`,
      Urgent: l.urgent ? 'Yes – course starts soon' : 'No',
      ...l.labels,
      'Questions Asked to Sia': l.aiQuestions.join(' | ') || 'None',
      Consent: 'true',
      'Consent At': l.consentAt,
      'Page URL': l.pageUrl,
      ...l.utm,
    },
    // FormSubmit checks where a submission comes from.
    { Origin: SITE, Referer: SITE + '/tools/loan-eligibility' },
  );
}

function pushToCrm(l: LeadNotice) {
  const url = process.env.CRM_WEBHOOK_URL;
  if (!url) return Promise.resolve();
  const token = process.env.CRM_WEBHOOK_TOKEN;
  return post(url, l, token ? { Authorization: `Bearer ${token}` } : {});
}

/** Runs every side effect; one failing does not stop the others. Failures are logged. */
export async function notifyLead(l: LeadNotice) {
  const jobs: [string, () => Promise<unknown>][] = [
    ['email', () => emailTeamAndStudent(l)],
    ['crm', () => pushToCrm(l)],
  ];
  const results = await Promise.allSettled(jobs.map(([, run]) => run()));
  results.forEach((r, i) => {
    if (r.status === 'rejected') console.error(`[lead ${l.id}] ${jobs[i][0]} failed:`, r.reason);
  });
}
