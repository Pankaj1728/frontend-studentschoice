'use client';

import { landing, type Need } from './storage';

export interface CallbackForm {
  name: string; phone: string; email: string; city: string; need: Need;
  amount: string; country: string; admit: string;
}

const NEED_LABEL: Record<Need, string> = { loan: 'Education loan', abroad: 'Study abroad', both: 'Both' };
const LABELS = {
  amount: { '20': 'Up to ₹20 lakh', '40': '₹20–40 lakh', '75': '₹40–75 lakh', '76': 'Above ₹75 lakh', ns: 'Not sure' } as Record<string, string>,
  country: { usa: 'USA', uk: 'UK', canada: 'Canada', germany: 'Germany', australia: 'Australia', ireland: 'Ireland', other: 'Other' } as Record<string, string>,
  admit: { final: 'Admit received', applied: 'Applied', none: 'Not applied yet' } as Record<string, string>,
};

const device = () => (innerWidth >= 1024 ? 'desktop' : innerWidth >= 640 ? 'tablet' : 'phone');

/**
 * Team alert + confirmation email via FormSubmit, sent from the browser
 * (FormSubmit blocks server-side sends from Vercel). Only a confirmed send counts.
 */
async function emailLead(f: CallbackForm, meta: { pageUrl: string; referrer: string; device: string; utm: Record<string, string>; consentText: string; consentAt: string }) {
  const first = f.name.split(' ')[0];
  const res = await fetch('https://formsubmit.co/ajax/pankaj@studentschoice.in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      _subject: `Free call back request – ${f.name} (${NEED_LABEL[f.need]})`,
      _template: 'table',
      _captcha: 'false',
      ...(f.email ? {
        _autoresponse: `Hi ${first}, thank you for asking Students Choice for a free call back. Our loan expert will call you on +91${f.phone} – Monday to Saturday, 10 am – 7 pm. Our guidance is free for students: ₹0 fee, no commission. Questions? WhatsApp us on +91 98018 21680.`,
      } : {}),
      Source: 'Free call back popup',
      'Full Name': f.name,
      Phone: '+91' + f.phone,
      Email: f.email || '—',
      City: f.city || '—',
      'Help with': NEED_LABEL[f.need],
      'Loan amount': LABELS.amount[f.amount] || '—',
      'Study destination': LABELS.country[f.country] || '—',
      'Admission status': LABELS.admit[f.admit] || '—',
      Consent: 'true',
      'Consent Text': meta.consentText,
      'Consent At': meta.consentAt,
      'Page URL': meta.pageUrl,
      Referrer: meta.referrer || '—',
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
 * Resolves only when the request is confirmed received; rejects otherwise.
 * Saved in the database → confirmed at once, email in the background.
 * No database (or API down) → waits for the email, which is then the record.
 */
export async function sendCallback(f: CallbackForm, opts: { consentText: string; remembered: boolean }) {
  const { utm, referrer } = landing();
  const meta = { pageUrl: location.href, referrer, device: device(), utm, consentText: opts.consentText, consentAt: new Date().toISOString() };

  let durable = false, apiDown = false, duplicate = false;
  try {
    const res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'callback',
        contact: { name: f.name, phone: f.phone, email: f.email },
        city: f.city, need: f.need, amount: f.amount, country: f.country, admit: f.admit,
        consent: true, remembered: opts.remembered, ...meta,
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
    console.error('[callback] API failed, emailing the request instead:', e);
    apiDown = true;
  }

  if (duplicate) return; // same mobile already requested today – the team has it
  if (durable && !apiDown) emailLead(f, meta).catch((e) => console.error('[callback] email failed:', e));
  else await emailLead(f, meta);
}
