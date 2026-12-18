/**
 * Server-side side effects of a new eligibility lead, run with after() once
 * the lead is saved and the student already has their answer.
 *
 * - CRM push: POST of the lead as JSON to CRM_WEBHOOK_URL, if set
 *   (Authorization: Bearer CRM_WEBHOOK_TOKEN, if set).
 *
 * The team alert and the student's confirmation email are sent from the
 * student's browser (see src/components/eligibility-report/reportStore.ts):
 * FormSubmit blocks or stalls requests from server IPs such as Vercel's,
 * so sending them from here did not arrive.
 */
import type { StoredLead } from './store';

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

export async function notifyLead(l: LeadNotice) {
  const url = process.env.CRM_WEBHOOK_URL;
  if (!url) return;
  const token = process.env.CRM_WEBHOOK_TOKEN;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(l),
      signal: AbortSignal.timeout(20_000),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
  } catch (e) {
    console.error(`[lead ${l.id}] CRM push failed:`, e);
  }
}
