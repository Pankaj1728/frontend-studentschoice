import { after } from 'next/server';
import { durable, saveLead, storeName } from './store';
import { notifyLead, type LeadNotice } from './notify';

/**
 * Refer & Earn popup lead (kind: 'referral'), handled by POST /api/lead.
 * One lead per friend's mobile number (id RF-<friend mobile>): under the
 * referral terms the first referral of a friend is the one that counts, so a
 * repeat or a retry never creates a second lead.
 */

const NEEDS: Record<string, string> = { loan: 'Education loan', abroad: 'Study abroad', both: 'Both' };
const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const bad = (error: string, status = 400) => Response.json({ ok: false, error }, { status });
const nameOk = (x: string) => /^[\p{L}][\p{L}\p{M} .'-]{1,59}$/u.test(x);
const phoneOk = (x: string) => /^[6-9]\d{9}$/.test(x) && !/^(\d)\1{9}$/.test(x);

export async function handleReferral(body: Record<string, unknown>, request: Request) {
  const friend = (body.friend ?? {}) as Record<string, unknown>;
  const you = (body.referrer ?? {}) as Record<string, unknown>;
  const fName = str(friend.name, 60).replace(/\s+/g, ' ');
  const fPhone = str(friend.phone, 10);
  const yName = str(you.name, 60).replace(/\s+/g, ' ');
  const yPhone = str(you.phone, 10);

  if (!nameOk(fName)) return bad('Please enter your friend’s full name.');
  if (!phoneOk(fPhone)) return bad('Please enter a valid 10-digit mobile number for your friend.');
  if (!nameOk(yName)) return bad('Please enter your full name.');
  if (!phoneOk(yPhone)) return bad('Please enter a valid 10-digit mobile number.');
  if (yPhone === fPhone) return bad('Your number can’t be the same as your friend’s.');
  if (body.consent !== true) return bad('Consent required');

  const need = NEEDS[str(body.need)] || NEEDS.loan;
  const utm = Object.fromEntries(
    Object.entries((body.utm && typeof body.utm === 'object' ? body.utm : {}) as Record<string, unknown>)
      .filter(([k, v]) => k.toLowerCase().startsWith('utm_') && typeof v === 'string')
      .slice(0, 10)
      .map(([k, v]) => [k.slice(0, 40), (v as string).slice(0, 200)]),
  );

  const id = `RF-${fPhone}`;
  const lead: LeadNotice = {
    id,
    receivedAt: new Date().toISOString(),
    formType: 'refer-earn-popup-v1',
    // The lead to call is the friend; the referrer is kept for the reward.
    fullName: fName,
    mobile: '+91' + fPhone,
    mobileVerified: false,
    email: '',
    score: 0,
    band: '',
    temp: 'warm',
    urgent: false,
    labels: { 'Friend needs help with': need, 'Referred by': yName, 'Referrer mobile': '+91' + yPhone },
    referrer: { name: yName, mobile: '+91' + yPhone },
    aiQuestions: [],
    consentText: str(body.consentText, 400),
    consentAt: str(body.consentAt, 40) || new Date().toISOString(),
    pageUrl: str(body.pageUrl, 500),
    device: str(body.device, 10),
    utm,
    userAgent: str(request.headers.get('user-agent'), 300),
  };

  let saved;
  try {
    saved = await saveLead(lead);
  } catch (e) {
    console.error(`[lead ${id}] save failed (${storeName}):`, e);
    return bad('Could not save the referral', 500);
  }
  if (saved === 'duplicate') return Response.json({ ok: true, id, durable, duplicate: true });

  after(() => notifyLead(lead));
  return Response.json({ ok: true, id, durable });
}
