/**
 * Builds the eligibility report content from the student's answers.
 * The three example profiles in the design (good / strong / needs work) are
 * reproduced exactly; other answer mixes follow the same rules.
 * Rules: no approval guarantee, no "approval chance", the lender decides.
 */
import { assess, bandOf, courseYears, COUNTRY, FLAG, type Answers, type Band, type CoWho } from './score';

export interface Contact { name: string; phone: string; email: string }

/** What the chat hands to the report page (kept in sessionStorage for this tab). */
export interface ReportInput {
  reportId: string;
  createdAt: string;
  contact: Contact;
  answers: Answers;
  uniPopular: boolean;
  /** Human-readable answers, e.g. { Destination: 'Germany' } – for the team alert. */
  labels: Record<string, string>;
  mobileVerified: boolean;
  aiQuestions: string[];
  consentAt: string;
  pageUrl: string;
  utm: Record<string, string>;
}

export type LenderGroupKey = 'nbfc' | 'pvt' | 'glob' | 'psb';
type Tone = 'best' | 'also' | 'later';
export interface LenderGroupView { key: LenderGroupKey; tag: string; tone: Tone }
export interface Item { t: string; d: string }

export interface ReportView {
  firstName: string;
  score: number;
  band: Band;
  bandLabel: string;
  headline: string;
  lead: string;
  studyChip: string;
  flag: string | null;
  factorsEyebrow: string;
  factorsTitle: string;
  working: Item[];
  checkTitle: string;
  checks: Item[];
  routeShort: string;
  routeTitle: string;
  routeText: string;
  lenderCount: string;
  lenderGroups: LenderGroupView[]; // in display order
  loanLakh: number | null;
  loanLabel: string;
  years: number;
  coTitle: string;
  coDocs: string[];
  docsYou: string[];
  visaFact: string;
}

export const BAND_LABEL: Record<Band, string> = { needs_work: 'Needs work', good: 'Good', strong: 'Strong' };

const first = (n: string) => n.trim().split(/\s+/)[0] || 'there';

export function fmtLakh(L: number): string {
  return L >= 100 ? '₹' + (Math.round(L) / 100).toFixed(2).replace(/\.?0+$/, '') + ' crore' : '₹' + Math.round(L * 10) / 10 + ' lakh';
}

const COURSE_CHIP: Record<string, string> = {
  ms_stem: 'STEM master’s', ms_oth: 'Master’s', mba: 'MBA', ug: 'Bachelor’s', phd: 'PhD', dip: 'Diploma',
};
const COURSE_PHRASE: Record<string, string> = {
  ms_stem: 'a STEM master’s', ms_oth: 'a master’s', mba: 'an MBA', ug: 'a bachelor’s degree', phd: 'a PhD', dip: 'a diploma',
};
const COURSE_WORKING: Record<string, Item> = {
  ms_stem: { t: 'STEM master’s', d: 'a course lenders are keen to fund' },
  ms_oth: { t: 'Master’s degree', d: 'often eligible for higher collateral-free limits' },
  mba: { t: 'MBA', d: 'lenders often fund well-ranked MBA programmes' },
  phd: { t: 'PhD', d: 'it may come with a stipend or fee waiver, so you may need less' },
};
/** "your father’s", used mid-sentence. */
const CO_POSS: Record<string, string> = {
  father: 'your father’s', mother: 'your mother’s', parents: 'your parents’', sibling: 'your sibling’s',
  spouse: 'your spouse’s', relative: 'your co-applicant’s',
};
const CO_TITLE: Record<string, string> = {
  father: 'Your father (co-applicant)', mother: 'Your mother (co-applicant)', parents: 'Your parents (co-applicants)',
  sibling: 'Your sibling (co-applicant)', spouse: 'Your spouse (co-applicant)', relative: 'Your co-applicant',
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const joinAnd = (a: string[]) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

const VISA: Record<string, string> = {
  usa: 'Your I-20 lists the cost of attendance. A loan sanction letter is commonly used to show funds for the F-1 visa.',
  uk: 'For your UK visa you show course fees plus living costs. A sanction letter from a regulated lender is commonly used.',
  canada: 'Canada asks for first-year tuition plus a set living-cost amount. An education loan letter is an accepted proof of funds.',
  australia: 'An education loan is accepted evidence of funds for the Australian student visa.',
  germany: 'Plan the loan to cover your blocked account – most students need one for the German student visa. Your expert will check the current amount with you.',
  ireland: 'Show you can cover living costs for your first year in Ireland – a loan letter can help.',
  france: 'France asks for proof of funds for each month of your stay – a loan letter can help.',
  nz: 'New Zealand asks for proof of funds for living costs – a loan letter can help.',
  italy: 'Italy’s student visa asks for proof of funds for your stay – a loan letter can help.',
  spain: 'Spain’s student visa asks you to show enough funds for your stay – a loan letter can help.',
  switzerland: 'Switzerland asks you to show you can cover living costs – a loan letter can help.',
  singapore: 'Singapore’s Student’s Pass process asks how you’ll fund your studies – a loan letter can help.',
  uae: 'UAE student visas are usually arranged through your university – the loan can cover tuition and living costs.',
};

export function buildReport(input: ReportInput): ReportView {
  const A = input.answers;
  const R = assess(A, input.uniPopular);
  const score = R.overall;
  const band = bandOf(score);
  const cowho = A.cowho as CoWho | undefined;
  const hasCo = !!cowho && cowho !== 'none';
  const noCo = cowho === 'none';
  const highInc = A.coinc === '150' || A.coinc === '151';
  const lowInc = A.coinc === '30';
  const coll = A.coll === 'yes';
  const admitFinal = A.admit === 'final';
  const country = A.dest && COUNTRY[A.dest] ? COUNTRY[A.dest] : null;
  const countryPlain = country?.replace(/^the /, 'The ') ?? null; // as a list heading
  const coPoss = cowho && CO_POSS[cowho] ? CO_POSS[cowho] : 'your co-applicant’s';

  /* ---- what's working in their favour ---- */
  const working: Item[] = [];
  if (admitFinal) working.push({ t: 'Admit confirmed', d: 'lenders can issue a final sanction letter' });
  if (A.course && COURSE_WORKING[A.course]) working.push(COURSE_WORKING[A.course]);
  if (A.uni && input.uniPopular) working.push({ t: 'University lenders know well', d: 'it’s on most approved lists' });
  if (hasCo && highInc) working.push({ t: 'Strong co-applicant income', d: 'it supports a higher collateral-free amount' });
  else if (hasCo && A.coinc === '75') working.push({ t: 'Earning co-applicant', d: coPoss + ' income supports the loan' });
  else if (hasCo) working.push({ t: 'Co-applicant in place', d: 'most Indian lenders need one' });
  if (coll) working.push({ t: 'Collateral available', d: 'it opens bank loans with lower rates and higher limits' });
  if (countryPlain) working.push({ t: countryPlain, d: 'a destination most lenders cover' });
  if (!working.length) working.push({ t: 'Your answers are in', d: 'your expert has what they need to start' });

  /* ---- what to strengthen (used for needs-work, and to fill checks) ---- */
  const fixes: Item[] = [];
  const fixWords: string[] = [];
  if (noCo) { fixes.push({ t: 'Add a co-applicant', d: 'most Indian banks and NBFCs need one, usually a parent' }); fixWords.push('a co-applicant (usually a parent)'); }
  if (!admitFinal) { fixes.push({ t: 'Get your admit letter', d: 'lenders give the final sanction after it arrives' }); fixWords.push('your admit letter'); }
  if (hasCo && lowInc && !coll) { fixes.push({ t: 'Consider collateral', d: 'a property or fixed deposit opens more bank loans' }); fixWords.push('collateral, such as a property or fixed deposit'); }
  if (R.L && R.L > 100 && !coll) fixes.push({ t: 'Your loan amount', d: 'large amounts usually need collateral or a strong co-applicant' });

  /* ---- headline, lead and the checks list ---- */
  const studyPhrase =
    (admitFinal ? 'a confirmed admit for ' : '') + (COURSE_PHRASE[A.course ?? ''] ?? 'your course') + (country ? ' in ' + country : '');
  let headline: string, lead: string, factorsEyebrow: string, factorsTitle: string, checkTitle: string, checks: Item[];

  if (band === 'needs_work') {
    headline = 'Your loan profile is ready – let’s make it stronger.';
    const n = fixWords.length;
    lead = n >= 2
      ? (n === 2 ? 'Two' : 'A few') + ' changes can open many more lenders: ' + joinAnd(fixWords.slice(0, 3)) + '. Your loan expert will walk you through ' + (n === 2 ? 'both' : 'them') + '.'
      : n === 1
        ? 'One change can open many more lenders: ' + fixWords[0] + '. Your loan expert will walk you through it.'
        : 'A few checks can open more lenders for you. Your loan expert will walk you through them.';
    factorsEyebrow = 'Where your profile stands';
    factorsTitle = 'A good start – with a clear way forward';
    checkTitle = 'How we’ll strengthen it';
    checks = fixes.length ? fixes.slice(0, 3) : [{ t: 'Your documents', d: 'we check every page before it goes to a lender' }];
  } else {
    const strengths: string[] = [];
    if (band === 'strong') {
      strengths.push(admitFinal ? 'A confirmed admit' : '');
      strengths.push(COURSE_PHRASE[A.course ?? ''] ?? '');
      if (hasCo) strengths.push(highInc || A.coinc === '75' ? 'a co-applicant earning well' : 'a co-applicant');
      if (coll) strengths.push('collateral to offer');
      const s = strengths.filter(Boolean);
      headline = 'Your profile looks strong.';
      lead = cap(joinAnd(s.length ? s : ['your answers'])) + ' put you in a strong position. Your loan expert will help you pick the best offer.';
      factorsTitle = 'You’re in a strong position';
      checks = [{ t: 'The best offer for you', d: 'rate, processing fee and terms, side by side' }];
      if (hasCo) checks.push({ t: cap(coPoss) + ' income papers and credit score', d: 'quick to confirm on the call' });
      if (coll) checks.push({ t: 'Collateral valuation', d: 'the lender values your property or fixed deposit' });
      checks.push(...fixes);
    } else {
      strengths.push(studyPhrase);
      if (hasCo) strengths.push(lowInc ? 'a co-applicant' : 'an earning co-applicant');
      if (coll) strengths.push('collateral to offer');
      headline = 'Your education loan profile is ready.';
      lead = 'Your answers show what lenders look for – ' + joinAnd(strengths) + '. Your loan expert will take it from here.';
      factorsTitle = 'You’re in a good position';
      checks = [];
      if (coll) checks.push({ t: 'Collateral valuation', d: 'the lender values your property or fixed deposit – it takes a little longer' });
      else checks.push({ t: 'Collateral-free limit', d: 'it depends on your university and course, and varies by lender' });
      if (hasCo) checks.push({ t: cap(coPoss) + ' income papers and credit score', d: 'these decide your final amount' });
      checks.push(...fixes);
    }
    factorsEyebrow = 'Why lenders will like your profile';
    checkTitle = 'What your expert will check';
    checks = checks.slice(0, 3);
  }

  /* ---- best route and lender groups ---- */
  let routeShort: string, routeTitle: string, routeText: string, lenderCount: string, lenderGroups: LenderGroupView[];
  if (noCo) {
    routeShort = 'global lender, or add a co-applicant';
    routeTitle = 'A global lender – or add a co-applicant';
    routeText = 'Some global lenders fund master’s courses at selected universities without an Indian co-applicant or collateral. Add a co-applicant and Indian lenders open up too.';
    lenderCount = '2 now';
    lenderGroups = [
      { key: 'glob', tag: 'Best fit for you', tone: 'best' },
      { key: 'nbfc', tag: 'Needs a co-applicant', tone: 'later' },
      { key: 'pvt', tag: 'Needs a co-applicant', tone: 'later' },
      { key: 'psb', tag: 'Needs a co-applicant', tone: 'later' },
    ];
  } else if (coll) {
    routeShort = 'secured loan';
    routeTitle = 'Secured education loan';
    routeText = 'Your collateral opens bank loans with lower rates and higher limits. Banks lead here, and education-loan specialists are worth comparing too – here are the lenders your expert will compare for you.';
    lenderCount = '16';
    lenderGroups = [
      { key: 'psb', tag: 'Best fit for you', tone: 'best' },
      { key: 'pvt', tag: 'Best fit for you', tone: 'best' },
      { key: 'nbfc', tag: 'Also worth comparing', tone: 'also' },
      { key: 'glob', tag: 'Also worth comparing', tone: 'also' },
    ];
  } else {
    routeShort = 'collateral-free loan';
    routeTitle = 'Collateral-free education loan';
    routeText = 'No property needed. Education-loan specialists and private banks lend on your admission and your co-applicant’s income – here are the lenders your expert will compare for you.';
    lenderCount = '13';
    lenderGroups = [
      { key: 'nbfc', tag: 'Best fit for you', tone: 'best' },
      { key: 'pvt', tag: 'Best fit for you', tone: 'best' },
      { key: 'glob', tag: 'Also worth comparing', tone: 'also' },
      { key: 'psb', tag: 'If you add collateral', tone: 'later' },
    ];
  }

  /* ---- documents ---- */
  const docsYou = [
    'Passport', 'Aadhaar card and PAN card', 'Class 10, 12 and degree mark sheets', 'Test scores – IELTS, TOEFL, GRE or GMAT, if taken',
    admitFinal ? 'Admit letter from your university' : 'University shortlist – add the admit letter when it arrives',
  ];
  const coDocs = ['PAN card and Aadhaar card', 'Income proof – last 3 months’ salary slips, or 2 years’ ITRs if self-employed', 'Bank statements – last 6 months'];
  if (coll) coDocs.push('Collateral papers – property title or fixed deposit receipts');

  const L = R.L ?? null;
  return {
    firstName: first(input.contact.name),
    score, band, bandLabel: BAND_LABEL[band], headline, lead,
    studyChip: [A.dest === 'other' ? 'Abroad' : countryPlain, COURSE_CHIP[A.course ?? '']].filter(Boolean).join(' · '),
    flag: A.dest && FLAG[A.dest] ? FLAG[A.dest] : null,
    factorsEyebrow, factorsTitle, working, checkTitle, checks,
    routeShort, routeTitle, routeText, lenderCount, lenderGroups,
    loanLakh: L,
    loanLabel: L ? fmtLakh(L) + (L >= 150 ? '+' : '') : 'To be worked out',
    years: courseYears(A),
    coTitle: hasCo && cowho ? CO_TITLE[cowho] : 'Your co-applicant (once added)',
    coDocs, docsYou,
    visaFact: (A.dest && VISA[A.dest]) || 'Most student visas ask for proof of funds – a loan sanction letter is commonly used.',
  };
}

/* ---- EMI illustration: simple interest during the course, 10-year EMI ---- */
export interface PlanView { rate: string; during: string; emiA: string; emiB: string; added: string; totalA: string; totalB: string; save: string }

export function buildPlan(lakh: number, years: number, rate: number): PlanView {
  const principal = lakh * 1e5, n = 120;
  const emi = (amt: number) => { const i = rate / 1200, f = Math.pow(1 + i, n); return (amt * i * f) / (f - 1); };
  const during = (principal * rate) / 1200, added = (principal * rate / 100) * years;
  const ea = emi(principal), eb = emi(principal + added);
  const totA = during * 12 * years + ea * n, totB = eb * n, save = totB - totA;
  const rs = (v: number) => '₹' + (Math.round(v / 100) * 100).toLocaleString('en-IN');
  const lk = (v: number) => (v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' crore' : '₹' + (v / 1e5).toFixed(1).replace(/\.0$/, '') + ' lakh');
  return {
    rate: rate + '%', during: rs(during) + ' a month', emiA: rs(ea) + ' a month', emiB: rs(eb) + ' a month',
    added: lk(added), totalA: lk(totA), totalB: lk(totB), save: lk(save),
  };
}
