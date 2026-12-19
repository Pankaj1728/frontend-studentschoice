import { after } from 'next/server';
import { assess, bandOf, type Answers } from '@/lib/eligibility/score';
import { BAND_LABEL } from '@/lib/eligibility/report';
import { durable, saveLead, storeName } from '@/lib/leads/store';
import { notifyLead, type LeadNotice } from '@/lib/leads/notify';
import { handleCallback } from '@/lib/leads/callback';
import { handleReferral } from '@/lib/leads/referral';

/**
 * POST /api/lead – eligibility-check lead, or (kind: 'callback') a free
 * call-back popup lead (see src/lib/leads/callback.ts).
 * Saves the lead and answers at once; the student email, team alert and CRM
 * push run after the response (after()). The report id is the idempotency
 * key, so a retry or a page refresh never creates a second lead.
 */

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const strMap = (v: unknown, maxKeys = 30): Record<string, string> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  return Object.fromEntries(
    Object.entries(v as Record<string, unknown>)
      .slice(0, maxKeys)
      .filter(([, x]) => typeof x === 'string')
      .map(([k, x]) => [k.slice(0, 60), (x as string).slice(0, 200)]),
  );
};
const bad = (error: string, status = 400) => Response.json({ ok: false, error }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return bad('Invalid JSON');
  }

  // "Free call back" popup – same API, its own fields and dedupe (by mobile).
  if (body.kind === 'callback') return handleCallback(body, request);
  // Refer & Earn popup – dedupe by the friend's mobile.
  if (body.kind === 'referral') return handleReferral(body, request);

  const id = str(body.reportId, 20);
  const contact = (body.contact ?? {}) as Record<string, unknown>;
  const name = str(contact.name, 60).replace(/\s+/g, ' ');
  const phone = str(contact.phone, 10);
  const email = str(contact.email, 120);

  if (!/^SC-[A-Z0-9]{6}$/.test(id)) return bad('Invalid report id');
  if (!/^[\p{L}\p{M} .'-]{2,60}$/u.test(name)) return bad('Invalid name');
  if (!/^[6-9]\d{9}$/.test(phone)) return bad('Invalid phone');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad('Invalid email');
  if (body.consent !== true) return bad('Consent required');

  const answers = (body.answers && typeof body.answers === 'object' ? body.answers : {}) as Answers;
  const R = assess(answers, body.uniPopular === true);
  const band = BAND_LABEL[bandOf(R.overall)];

  const lead: LeadNotice = {
    id,
    receivedAt: new Date().toISOString(),
    formType: 'loan-eligibility-v5',
    fullName: name,
    mobile: '+91' + phone,
    mobileVerified: body.mobileVerified === true,
    email,
    score: R.overall,
    band,
    temp: R.temp,
    urgent: R.urgent,
    routes: { collateralFree: R.uStatus, secured: R.sStatus, noCoApplicant: R.nStatus },
    answers,
    labels: strMap(body.labels),
    aiQuestions: Array.isArray(body.aiQuestions) ? body.aiQuestions.slice(0, 20).map((q) => str(q)).filter(Boolean) : [],
    consentAt: str(body.consentAt, 40) || new Date().toISOString(),
    pageUrl: str(body.pageUrl, 500),
    utm: strMap(body.utm, 10),
    userAgent: str(request.headers.get('user-agent'), 300),
  };

  let saved;
  try {
    saved = await saveLead(lead);
  } catch (e) {
    console.error(`[lead ${id}] save failed (${storeName}):`, e);
    return bad('Could not save your details', 500);
  }
  // Already saved (retry or refresh): confirm without notifying again.
  if (saved === 'duplicate') return Response.json({ ok: true, id, durable, duplicate: true });
  if (!durable) console.warn(`[lead ${id}] saved to a temporary disk – connect Upstash Redis so leads are kept.`);

  after(() => notifyLead(lead));

  // durable tells the page whether the email must be confirmed before "received".
  return Response.json({ ok: true, id, durable });
}
