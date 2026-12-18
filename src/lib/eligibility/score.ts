/**
 * Indicative eligibility scoring – a straight port of assess() and years() from
 * public/loan-eligibility/index.html, so the report page, the lead API and the
 * chat all agree on the same number. Tunable heuristic, not a lender rule.
 */

export type Course = 'ms_stem' | 'ms_oth' | 'mba' | 'ug' | 'phd' | 'dip';
export type Admit = 'final' | 'applied' | 'none';
export type CoWho = 'father' | 'mother' | 'parents' | 'sibling' | 'spouse' | 'relative' | 'none';
export type CoIncome = '30' | '75' | '150' | '151';

/** Raw answers from the chat (no contact details). */
export interface Answers {
  dest?: string;
  uni?: string | null;
  course?: Course;
  admit?: Admit;
  intake?: string;
  /** L is the loan in lakh; null means "not sure yet". */
  amount?: { L: number | null };
  coll?: 'yes' | 'no';
  cowho?: CoWho;
  coinc?: CoIncome;
}

export type RouteStatus = 'strong' | 'possible' | 'review' | 'na' | 'pending';

export interface Assessment {
  u: number;
  overall: number;
  uStatus: RouteStatus;
  sStatus: RouteStatus;
  nStatus: RouteStatus;
  urgent: boolean;
  temp: 'hot' | 'warm' | 'cold';
  L: number | null | undefined;
}

export const TOP_DEST = ['usa', 'uk', 'canada', 'australia', 'germany', 'ireland'];

export const COUNTRY: Record<string, string> = {
  usa: 'the USA', uk: 'the UK', canada: 'Canada', australia: 'Australia', germany: 'Germany',
  ireland: 'Ireland', france: 'France', nz: 'New Zealand', italy: 'Italy', spain: 'Spain',
  switzerland: 'Switzerland', singapore: 'Singapore', uae: 'the UAE',
};

export const FLAG: Record<string, string> = {
  usa: 'us', uk: 'gb', canada: 'ca', australia: 'au', germany: 'de', ireland: 'ie', france: 'fr',
  nz: 'nz', italy: 'it', spain: 'es', switzerland: 'ch', singapore: 'sg', uae: 'ae',
};

/** `uniPopular` comes from the chat, which holds the university list. */
export function assess(A: Answers, uniPopular: boolean): Assessment {
  const { dest, uni, course, admit, amount, coll, cowho, coinc } = A;
  const L = amount ? amount.L : undefined;
  let u = 0;
  if (dest) u += TOP_DEST.includes(dest) ? 12 : 6;
  if (uni) u += uniPopular ? 6 : 2;
  if (course) u += { ms_stem: 24, ms_oth: 18, mba: 21, ug: 12, phd: 18, dip: 6 }[course] ?? 0;
  if (admit) u += { final: 16, applied: 6, none: 0 }[admit] ?? 0;
  if (amount) u += L === null || L === undefined ? 2 : L <= 20 ? 6 : L <= 40 ? 5 : L <= 60 ? 3 : L <= 80 ? 0 : L <= 100 ? -4 : -8;
  if (cowho && cowho !== 'none' && coinc) u += { '30': 3, '75': 8, '150': 14, '151': 19 }[coinc] ?? 0;
  u = Math.max(0, Math.min(100, Math.round(u)));
  const coDone = cowho === 'none' || (!!cowho && !!coinc);
  const uStatus: RouteStatus = !(dest && course && admit && amount && coDone)
    ? 'pending'
    : cowho === 'none' ? 'review' : u >= 70 ? 'strong' : u >= 48 ? 'possible' : 'review';
  const sStatus: RouteStatus = !coll ? 'pending' : coll === 'no' ? 'na' : cowho === 'none' || coinc === '30' ? 'possible' : 'strong';
  const nStatus: RouteStatus = !cowho
    ? 'pending'
    : cowho !== 'none'
      ? 'na'
      : !!dest && TOP_DEST.includes(dest) && ['ms_stem', 'ms_oth', 'mba', 'phd'].includes(course ?? '') && admit === 'final'
        ? 'possible'
        : 'review';
  const overall = Math.max(0, Math.min(100, u + (sStatus === 'strong' ? 12 : sStatus === 'possible' ? 6 : 0)));
  const urgent = A.intake === 'w0';
  const temp = overall >= 70 || (urgent && admit === 'final') ? 'hot' : overall >= 48 ? 'warm' : 'cold';
  return { u, overall, uStatus, sStatus, nStatus, urgent, temp, L };
}

/** Typical course length in years. */
export function courseYears(A: Answers): number {
  const c = A.course, d = A.dest ?? '';
  if (c === 'ug') return ['uk', 'australia', 'italy', 'switzerland'].includes(d) ? 3 : 4;
  if (c === 'phd') return 4;
  if (c === 'dip') return 1;
  if (c === 'mba') return d === 'usa' ? 2 : ['uk', 'ireland', 'spain', 'singapore'].includes(d) ? 1 : 1.5;
  return ['uk', 'ireland', 'spain', 'singapore'].includes(d) ? 1 : d === 'nz' ? 1.5 : 2;
}

export type Band = 'needs_work' | 'good' | 'strong';
export const bandOf = (score: number): Band => (score >= 70 ? 'strong' : score >= 48 ? 'good' : 'needs_work');
