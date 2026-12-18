import { after } from 'next/server';
import { durable, saveLead, storeName } from './store';
import { notifyLead, type LeadNotice } from './notify';

/**
 * "Free call back" popup lead (kind: 'callback'), handled by POST /api/lead.
 * Deduped by mobile number: one lead per mobile per day (India time), so a
 * double tap, a retry or a second request the same day never creates a
 * second lead. The id is CB-<mobile>-<yyyymmdd>.
 */

const NEEDS: Record<string, string> = { loan: 'Education loan', abroad: 'Study abroad', both: 'Both' };
const AMOUNTS: Record<string, string> = { '20': 'Up to ₹20 lakh', '40': '₹20–40 lakh', '75': '₹40–75 lakh', '76': 'Above ₹75 lakh', ns: 'Not sure' };
const COUNTRIES: Record<string, string> = { usa: 'USA', uk: 'UK', canada: 'Canada', germany: 'Germany', australia: 'Australia', ireland: 'Ireland', other: 'Other' };
const ADMITS: Record<string, string> = { final: 'Admit received', applied: 'Applied', none: 'Not applied yet' };
const DEVICES = ['desktop', 'tablet', 'phone'];

const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const pick = (v: unknown, map: Record<string, string>) => (typeof v === 'string' && map[v] ? map[v] : '');
const bad = (error: string, status = 400) => Response.json({ ok: false, error }, { status });

function istDay() {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10).replace(/-/g, '');
}

export async function handleCallback(body: Record<string, unknown>, request: Request) {
  const contact = (body.contact ?? {}) as Record<string, unknown>;
  const name = str(contact.name, 60).replace(/\s+/g, ' ');
  const phone = str(contact.phone, 10);
  const email = str(contact.email, 120);

  if (!/^[\p{L}][\p{L}\p{M} .'-]{1,59}$/u.test(name)) return bad('Please enter your full name.');
  if (!/^[6-9]\d{9}$/.test(phone) || /^(\d)\1{9}$/.test(phone)) return bad('Please enter a valid 10-digit mobile number.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad('Please check your email address.');
  if (body.consent !== true) return bad('Consent required');

  const need = pick(body.need, NEEDS) || NEEDS.loan;
  const labels: Record<string, string> = { 'Help with': need };
  const city = str(body.city, 60);
  if (city) labels.City = city;
  const amount = pick(body.amount, AMOUNTS);
  if (amount) labels['Loan amount'] = amount;
  const country = pick(body.country, COUNTRIES);
  if (country) labels['Study destination'] = country;
  const admit = pick(body.admit, ADMITS);
  if (admit) labels['Admission status'] = admit;

  const utm = Object.fromEntries(
    Object.entries((body.utm && typeof body.utm === 'object' ? body.utm : {}) as Record<string, unknown>)
      .filter(([k, v]) => k.toLowerCase().startsWith('utm_') && typeof v === 'string')
      .slice(0, 10)
      .map(([k, v]) => [k.slice(0, 40), (v as string).slice(0, 200)]),
  );

  const id = `CB-${phone}-${istDay()}`;
  const lead: LeadNotice = {
    id,
    receivedAt: new Date().toISOString(),
    formType: 'callback-popup-v1',
    fullName: name,
    mobile: '+91' + phone,
    mobileVerified: false,
    email,
    // the popup has no score; these keep the shared lead shape
    score: 0,
    band: '',
    temp: 'warm',
    urgent: false,
    labels,
    aiQuestions: [],
    consentText: str(body.consentText, 400),
    consentAt: str(body.consentAt, 40) || new Date().toISOString(),
    pageUrl: str(body.pageUrl, 500),
    referrer: str(body.referrer, 500),
    device: DEVICES.includes(str(body.device)) ? str(body.device) : '',
    remembered: body.remembered === true,
    utm,
    userAgent: str(request.headers.get('user-agent'), 300),
  };

  let saved;
  try {
    saved = await saveLead(lead);
  } catch (e) {
    console.error(`[lead ${id}] save failed (${storeName}):`, e);
    return bad('Could not save your details', 500);
  }
  if (saved === 'duplicate') return Response.json({ ok: true, id, durable, duplicate: true });

  after(() => notifyLead(lead));
  return Response.json({ ok: true, id, durable });
}
