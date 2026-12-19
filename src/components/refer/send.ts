'use client';

import { landing } from '@/components/callback/storage';

export type Need = 'loan' | 'abroad' | 'both';
export interface Referral { fName: string; fPhone: string; need: Need; yName: string; yPhone: string }

export const REFER_CONSENT_TEXT = 'My friend has agreed to share their details, and I accept the referral terms.';
const NEED_LABEL: Record<Need, string> = { loan: 'Education loan', abroad: 'Study abroad', both: 'Both' };
const device = () => (innerWidth >= 1024 ? 'desktop' : innerWidth >= 640 ? 'tablet' : 'phone');

/** Team alert via FormSubmit, sent from the browser (FormSubmit blocks server-side sends from Vercel). */
async function emailReferral(r: Referral, meta: { pageUrl: string; device: string; consentAt: string; utm: Record<string, string> }) {
  const res = await fetch('https://formsubmit.co/ajax/pankaj@studentschoice.in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      _subject: `New referral – ${r.fName} (referred by ${r.yName})`,
      _template: 'table',
      _captcha: 'false',
      Source: 'Refer & Earn popup',
      "Friend's Name": r.fName,
      "Friend's Phone": '+91' + r.fPhone,
      'Friend needs help with': NEED_LABEL[r.need],
      'Referred by': r.yName,
      "Referrer's Phone": '+91' + r.yPhone,
      Consent: 'true',
      'Consent Text': REFER_CONSENT_TEXT,
      'Consent At': meta.consentAt,
      'Page URL': meta.pageUrl,
      Device: meta.device,
      ...meta.utm,
    }),
    keepalive: true,
    signal: AbortSignal.timeout(25_000),
  });
  const j = (await res.json().catch(() => ({}))) as { success?: string | boolean };
  if (!res.ok || String(j.success) !== 'true') throw new Error('Email: HTTP ' + res.status);
}

/**
 * Resolves only when the referral is confirmed received; rejects otherwise.
 * A 4xx from the API (bad input) rejects with { rejected: true, message }.
 */
export async function sendReferral(r: Referral) {
  const { utm } = landing();
  const meta = { pageUrl: location.href, device: device(), consentAt: new Date().toISOString(), utm };

  let durable = false, apiDown = false, duplicate = false;
  try {
    const res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'referral',
        friend: { name: r.fName, phone: r.fPhone },
        referrer: { name: r.yName, phone: r.yPhone },
        need: r.need,
        consent: true,
        consentText: REFER_CONSENT_TEXT,
        ...meta,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; durable?: boolean; duplicate?: boolean; error?: string };
    if (res.status >= 400 && res.status < 500) throw Object.assign(new Error(j.error || 'Rejected'), { rejected: true });
    if (!res.ok || !j.ok) throw new Error('API: HTTP ' + res.status);
    durable = j.durable === true;
    duplicate = j.duplicate === true;
  } catch (e) {
    if ((e as { rejected?: boolean }).rejected) throw e;
    console.error('[referral] API failed, emailing it instead:', e);
    apiDown = true;
  }

  if (duplicate) return; // this friend was already referred – the team has it
  if (durable && !apiDown) emailReferral(r, meta).catch((e) => console.error('[referral] email failed:', e));
  else await emailReferral(r, meta);
}
