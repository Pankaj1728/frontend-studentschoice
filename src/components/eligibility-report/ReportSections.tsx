'use client';
/* eslint-disable @next/next/no-img-element -- small static lender logos */

import { useMemo, useState, type ReactNode } from 'react';
import { buildPlan, type LenderGroupKey, type ReportView } from '@/lib/eligibility/report';
import {
  IcArrow, IcCap, IcCheck, IcChevron, IcFileCheck, IcHandCoins, IcInfo, IcPercent, IcPiggy, IcPhone,
  IcPlane, IcReceipt, IcSearch, IcShare, IcShield, IcTrend, IcUser, IcUsers,
} from './icons';
import { CONTAINER, SC_TEL, SectionHead, WaButton } from './ui';

const SECTION = 'py-12 lg:py-14';
const WHITE_BAND = 'bg-white border-y border-[#E7E1F1]';
const LOGO_DIR = '/loan-eligibility/img/lenders/';

const GROUPS: Record<LenderGroupKey, { title: string; text: string; logos: [string, string][] }> = {
  nbfc: {
    title: 'Education-loan specialists (NBFCs)',
    text: 'Secured and collateral-free loans. Your university and course decide the collateral-free limit.',
    logos: [['Credila', 'Credila.svg'], ['Avanse', 'Avanse.svg'], ['Auxilo', 'Auxilo.svg'], ['Tata Capital', 'Tata.svg'], ['InCred Finance', 'Incred.png'], ['Poonawalla Fincorp', 'Poonawalla.svg'], ['Edgro', 'Edgro.svg']],
  },
  pvt: {
    title: 'Private banks',
    text: 'Secured and collateral-free options. Limits depend on your university, course and co-applicant.',
    logos: [['ICICI Bank', 'Icici.svg'], ['Axis Bank', 'Axis.svg'], ['IDFC FIRST Bank', 'Idfc.svg'], ['YES BANK', 'Yes.svg']],
  },
  glob: {
    title: 'Global lenders',
    text: 'Loans in foreign currency for selected universities. Some need no Indian co-applicant or collateral.',
    logos: [['Prodigy Finance', 'Prodigy.svg'], ['Avanse Global', 'Avanse_Global.svg']],
  },
  psb: {
    title: 'Public-sector banks',
    text: 'Usually lower rates. Above ₹7.5 lakh they typically ask for collateral, such as property or a fixed deposit.',
    logos: [['Bank of Baroda', 'Bob.svg'], ['Punjab National Bank', 'Pnb.svg'], ['Union Bank of India', 'Union.svg']],
  },
};
const TONE = {
  best: { tag: 'bg-[#E8F6EE] text-[#0B7A43]', card: 'bg-white' },
  also: { tag: 'bg-[#F3ECFF] text-[#5200B0]', card: 'bg-white' },
  later: { tag: 'bg-[#EFEDF3] text-[#4F4A5E]', card: 'bg-[#FBFAFD]' },
};

export function ReportSections({ view, waHref }: { view: ReportView; waHref: string }) {
  return (
    <>
      <Factors view={view} />
      <BestRoute view={view} />
      <LoanPlan view={view} />
      <NextSteps />
      <OurPromise />
      <Docs view={view} />
      <GoodToKnow view={view} />
      <Faq />
      <FinalCta waHref={waHref} />
    </>
  );
}

function Factors({ view }: { view: ReportView }) {
  return (
    <section className="pb-12 lg:pb-14">
      <div className={CONTAINER}>
        <SectionHead eyebrow={view.factorsEyebrow} title={view.factorsTitle} />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-[20px] border border-[#E7E1F1] bg-white p-6">
            <h3 className="flex items-center gap-2.5 text-[18px] font-bold"><span className="text-[#0B7A43]"><IcTrend size={20} /></span>Working in your favour</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {view.working.map((w) => (
                <li key={w.t} className="flex items-start gap-3 text-base leading-normal text-[#3E3851]">
                  <span className="mt-px grid h-6 w-6 flex-none place-items-center rounded-full bg-[#E8F6EE] text-[#0B7A43]"><IcCheck size={14} /></span>
                  <span><b className="text-[#1D1530]">{w.t}</b> – {w.d}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[20px] border border-[#E7E1F1] bg-white p-6">
            <h3 className="flex items-center gap-2.5 text-[18px] font-bold"><span className="text-[#6E00E0]"><IcSearch size={20} /></span>{view.checkTitle}</h3>
            <ul className="mt-4 flex flex-col gap-3">
              {view.checks.map((c) => (
                <li key={c.t} className="flex items-start gap-3 text-base leading-normal text-[#3E3851]">
                  <span className="mt-px grid h-6 w-6 flex-none place-items-center rounded-full bg-[#F3ECFF] text-[#6E00E0]"><IcArrow size={14} /></span>
                  <span><b className="text-[#1D1530]">{c.t}</b> – {c.d}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-normal text-[#655F78]">Your loan expert sorts these out with you on the call – you don’t need to do anything yet.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function BestRoute({ view }: { view: ReportView }) {
  return (
    <section className={`${SECTION} ${WHITE_BAND}`}>
      <div className={CONTAINER}>
        <SectionHead eyebrow="Your best route" title={view.routeTitle} text={view.routeText} />
        <div className="mt-7 grid gap-5 lg:grid-cols-2">
          {view.lenderGroups.map((g) => {
            const G = GROUPS[g.key], t = TONE[g.tone];
            return (
              <div key={g.key} className={`rounded-[20px] border border-[#E7E1F1] p-[22px] ${t.card}`}>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <h3 className="text-[18px] font-bold">{G.title}</h3>
                  <span className={`rounded-full px-3 py-1 text-[12.5px] font-extrabold ${t.tag}`}>{g.tag}</span>
                </div>
                <p className="mt-2 text-[14.5px] leading-normal text-[#655F78]">{G.text}</p>
                <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(112px,1fr))] sm:gap-2.5">
                  {G.logos.map(([name, file]) => (
                    <li key={name} className="grid h-[58px] place-items-center rounded-xl border border-[#E7E1F1] bg-white px-2.5 py-2">
                      <img src={LOGO_DIR + file} alt={name} loading="lazy" className="block max-h-[38px] max-w-full object-contain" />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        <p className="mt-5 flex items-start gap-2.5 text-sm leading-normal text-[#655F78]">
          <span className="mt-0.5"><IcInfo size={17} /></span>
          <span>Students Choice is not a lender. Your loan expert compares these lenders for you and shows you each offer – the lender decides the final amount, interest rate and terms after its own checks.</span>
        </p>
      </div>
    </section>
  );
}

const RATES = [9.5, 10.5, 12];

function LoanPlan({ view }: { view: ReportView }) {
  const [rate, setRate] = useState(10.5);
  const L = view.loanLakh;
  const plan = useMemo(() => (L ? buildPlan(L, view.years, rate) : null), [L, view.years, rate]);
  const y = view.years;

  if (!plan) {
    return (
      <section className={SECTION}>
        <div className={CONTAINER}>
          <SectionHead eyebrow="Your loan plan" title="Let’s work out the amount together"
            text="You haven’t decided the amount yet – your loan expert will work it out with you from your university’s cost of attendance, then show you the EMI for each lender." />
        </div>
      </section>
    );
  }

  const th = 'text-left px-5 py-4 border-b border-[#E7E1F1] font-semibold text-[#3E3851] max-md:px-2.5 max-md:py-3 max-md:text-sm';
  const td = 'px-5 py-4 border-b border-l border-[#E7E1F1] text-[#1D1530] max-md:px-2.5 max-md:py-3 max-md:text-sm';
  const rows: [string, ReactNode, ReactNode, boolean][] = [
    [`During the ${y}-year course`, plan.during, '₹0', true],
    ['EMI after the course, for 10 years', plan.emiA, plan.emiB, true],
    ['Interest added to the loan', 'None', plan.added, false],
    ['Total you repay', plan.totalA, plan.totalB, false],
  ];

  return (
    <section className={SECTION}>
      <div className={CONTAINER}>
        <SectionHead eyebrow="Your loan plan" title={`Two ways to repay ${view.loanLabel}`}
          text={`An illustration for a ${y}-year course and a 10-year repayment. Choose a rate to see how the numbers move.`} />
        <div role="group" aria-label="Interest rate" className="mt-5 flex flex-wrap gap-2.5">
          {RATES.map((r) => {
            const on = r === rate;
            return (
              <button key={r} type="button" aria-pressed={on} onClick={() => setRate(r)}
                className={`min-h-11 cursor-pointer rounded-full border-[1.5px] px-5 text-[15px] font-bold ${on ? 'border-[#2A0C5E] bg-[#2A0C5E] text-white' : 'border-[#D6C8F3] bg-white text-[#2A0C5E] hover:border-[#6E00E0]'}`}>
                {r}% a year
              </button>
            );
          })}
        </div>
        <div className="mt-5 overflow-x-auto rounded-[20px]">
          <table className="w-full min-w-[340px] border-separate border-spacing-0 overflow-clip rounded-[20px] border border-[#E7E1F1] bg-white text-base">
            <thead>
              <tr>
                <th scope="col" className={`${th} w-[34%] bg-[#FBFAFD] text-sm text-[#655F78]`}>Per month</th>
                <th scope="col" className={`${th} w-[33%] border-l bg-[#E8F6EE] align-top`}>
                  <span className="flex flex-col gap-1.5"><span className="text-base font-extrabold text-[#1D1530] max-md:text-sm">Pay interest while you study</span><span className="text-[13px] font-extrabold text-[#0B7A43]">Saves about {plan.save}</span></span>
                </th>
                <th scope="col" className={`${th} w-[33%] border-l bg-[#FBFAFD] align-top text-base font-extrabold text-[#1D1530]`}>Pay nothing while you study</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, a, b, bold], i) => {
                const last = i === rows.length - 1 ? ' border-b-0' : '';
                return (
                  <tr key={label}>
                    <th scope="row" className={th + last}>{label}</th>
                    <td className={td + last + (bold ? ' font-extrabold' : '')}>{a}</td>
                    <td className={td + last + (bold ? ' font-extrabold' : '')}>{b}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3.5 text-[13.5px] leading-normal text-[#655F78]">
          Illustration only, at {plan.rate} a year: simple interest during the course, the full amount paid out at the start, EMIs rounded. Your lender confirms the real rate, fees and payout schedule.
        </p>
      </div>
    </section>
  );
}

const STEPS = [
  { h: 'Call with your loan expert', p: 'We go through your plan and answer every question you and your parents have.' },
  { h: 'Documents', p: 'Your personal checklist on WhatsApp. We check every page before it goes to a lender.' },
  { h: 'Compare and apply', p: 'See each lender’s rate, fees and terms side by side. We apply only where you say yes, and follow up for you.' },
  { h: 'Sanction and disbursal', p: 'Your sanction letter supports your visa. Then the lender pays your university.' },
];

function NextSteps() {
  return (
    <section className={`${SECTION} ${WHITE_BAND}`}>
      <div className={CONTAINER}>
        <SectionHead eyebrow="What happens next" title="We take it from here – step by step"
          text="Your loan expert handles the rest of the process with you, and stays with you until the money reaches your university." />
        <ol className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <li className="flex flex-wrap items-start gap-3.5 rounded-[18px] border border-[#BFE6CF] bg-[#E8F6EE] p-5">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[#0B7A43] text-white"><IcCheck size={18} /></span>
            <div className="min-w-0 flex-[1_1_170px]">
              <p className="mb-1.5 text-[12.5px] font-extrabold text-[#0B7A43]">Done · just now</p>
              <h3 className="text-[17px] font-bold">Eligibility check</h3>
              <p className="mt-1.5 text-[14.5px] leading-normal text-[#3E3851]">Your details and loan profile are with us.</p>
            </div>
          </li>
          {STEPS.map((s, i) => {
            const next = i === 0;
            return (
              <li key={s.h} className={`flex flex-wrap items-start gap-3.5 rounded-[18px] bg-white p-5 ${next ? 'border-2 border-[#6E00E0] shadow-[0_14px_30px_-22px_rgba(110,0,224,.55)]' : 'border border-[#E7E1F1]'}`}>
                <span className={`grid h-9 w-9 flex-none place-items-center rounded-full font-extrabold ${next ? 'bg-[#6E00E0] text-white' : 'bg-[#F3ECFF] text-[#2A0C5E]'}`}>{i + 2}</span>
                <div className="min-w-0 flex-[1_1_170px]">
                  {next && <p className="mb-1.5 text-[12.5px] font-extrabold text-[#6E00E0]">Next · usually within 24 hours</p>}
                  <h3 className="text-[17px] font-bold">{s.h}</h3>
                  <p className="mt-1.5 text-[14.5px] leading-normal text-[#3E3851]">{s.p}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function OurPromise() {
  const items = [
    { i: <IcHandCoins size={24} />, green: true, h: '₹0 fee, no commission', p: 'Our guidance is free for students. You never pay us a fee or a commission.' },
    { i: <IcUser size={24} />, h: 'One expert, start to finish', p: 'The same loan expert handles your file from the first call to disbursal.' },
    { i: <IcReceipt size={24} />, h: 'Everything in the open', p: 'Each lender’s interest rate, processing fee and terms – before you decide.' },
    { i: <IcShield size={24} />, h: 'Your data stays private', p: 'We share your file with a lender only after you say yes.' },
  ];
  return (
    <section className={SECTION}>
      <div className={CONTAINER}>
        <SectionHead eyebrow="Our promise to you" title="Stress-free, transparent – and free for you" />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((x) => (
            <div key={x.h} className="flex flex-wrap items-start gap-4 rounded-[20px] border border-[#E7E1F1] bg-white p-6">
              <span className={`grid h-12 w-12 flex-none place-items-center rounded-[14px] ${x.green ? 'bg-[#E8F6EE] text-[#0B7A43]' : 'bg-[#F3ECFF] text-[#6E00E0]'}`}>{x.i}</span>
              <div className="min-w-0 flex-[1_1_200px]">
                <h3 className="text-[18px] font-bold">{x.h}</h3>
                <p className="mt-2 text-[15px] leading-normal text-[#3E3851]">{x.p}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function DocList({ icon, title, items }: { icon: ReactNode; title: string; items: string[] }) {
  return (
    <div className="rounded-[20px] border border-[#E7E1F1] bg-[#F7F5FB] p-[22px]">
      <h3 className="flex items-center gap-2.5 text-[17px] font-bold"><span className="text-[#6E00E0]">{icon}</span>{title}</h3>
      <ul className="mt-3.5 flex flex-col gap-2.5">
        {items.map((d) => (
          <li key={d} className="flex items-start gap-2.5 text-[15px] leading-snug text-[#3E3851]"><span className="text-[#6E00E0]"><IcFileCheck /></span><span>{d}</span></li>
        ))}
      </ul>
    </div>
  );
}

function Docs({ view }: { view: ReportView }) {
  return (
    <section className={`${SECTION} ${WHITE_BAND}`}>
      <div className={`${CONTAINER} grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`}>
        <div>
          <SectionHead eyebrow="Before your call" title="Keep these ready"
            text="Photos on your phone are fine for now. Your expert will send the complete checklist on WhatsApp." />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <DocList icon={<IcCap size={20} />} title="You" items={view.docsYou} />
          <DocList icon={<IcUsers size={20} />} title={view.coTitle} items={view.coDocs} />
        </div>
      </div>
    </section>
  );
}

function GoodToKnow({ view }: { view: ReportView }) {
  const facts = [
    { i: <IcPercent size={22} />, h: 'No TCS on loan-funded fees', p: 'Money you send abroad from an education loan attracts no TCS. From your own funds, 2% TCS applies above ₹10 lakh a year (from 1 April 2026).', src: ['IDFC FIRST Bank – TCS details', 'https://www.idfcfirst.bank.in/content/dam/idfcfirstbank/pdf/TCS-Details.pdf'] },
    { i: <IcPiggy size={22} />, h: 'Tax deduction on the interest', p: 'Whoever repays the loan can deduct the interest for up to 8 years – Section 129 of the Income-tax Act, 2025 (earlier 80E), under the old tax regime.', src: ['Income Tax Department – Section 129', 'https://www.incometaxindia.gov.in/w/section-129-94'] },
    { i: <IcPlane size={22} />, h: 'Proof of funds for your visa', p: view.visaFact },
  ];
  return (
    <section className={SECTION}>
      <div className={CONTAINER}>
        <SectionHead eyebrow="Good to know" title="Three things that save you money and stress" />
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {facts.map((f) => (
            <div key={f.h} className="flex flex-col rounded-[20px] border border-[#E7E1F1] bg-white p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#F3ECFF] text-[#6E00E0]">{f.i}</span>
              <h3 className="mt-4 text-[18px] font-bold">{f.h}</h3>
              <p className="mt-2 text-[15px] leading-normal text-[#3E3851]">{f.p}</p>
              {f.src && (
                <p className="mt-auto pt-3.5 text-[13px] text-[#655F78]">
                  Source: <a href={f.src[1]} target="_blank" rel="noopener" className="text-[#6E00E0] underline hover:text-[#5200B0]">{f.src[0]}</a>
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  ['Do I pay Students Choice anything?', 'No. Our guidance is free for students – you don’t pay us any fee or commission.'],
  ['Is my loan approval guaranteed?', 'No one can honestly promise that – the lender decides after checking your documents. What we do: match you with lenders that fit your profile, prepare your file properly and follow up, so you apply where you have the best chance.'],
  ['Will this check affect my credit score?', 'No – this check doesn’t look at your credit report. When lenders check credit later, many enquiries close together can lower the score, so we apply only with the lenders you choose.'],
  ['How long does it take to get the loan?', 'It depends on the lender and on how quickly your documents are ready. Your loan expert will give you a realistic timeline on the call.'],
];

function Faq() {
  return (
    <section className={`${SECTION} bg-white border-t border-[#E7E1F1]`}>
      <div className={`${CONTAINER} grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`}>
        <div>
          <SectionHead eyebrow="Questions" title="Straight answers" text="Something else on your mind? Ask your loan expert on the call." />
        </div>
        <div className="flex flex-col gap-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group rounded-2xl border border-[#E7E1F1] bg-[#F7F5FB]">
              <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 px-5 text-[17px] font-bold [&::-webkit-details-marker]:hidden">
                {q}<span className="text-[#6E00E0] transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"><IcChevron size={20} /></span>
              </summary>
              <p className="px-5 pb-5 text-[15.5px] leading-relaxed text-[#3E3851]">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta({ waHref }: { waHref: string }) {
  const share = 'https://wa.me/?text=' + encodeURIComponent('My education loan report from Students Choice is ready. A loan expert will call us to compare lenders. studentschoice.in');
  return (
    <>
      <section className="bg-[#2A0C5E]">
        <div className={`${CONTAINER} flex flex-wrap items-center justify-between gap-6 py-12`}>
          <div className="min-w-0 flex-[1_1_420px]">
            <h2 className="text-[26px] font-extrabold leading-tight text-white md:text-[32px]">Your loan expert is ready when you are</h2>
            <p className="mt-2.5 text-[17px] leading-normal text-[#E4D9FF]">Monday to Saturday, 10 am – 7 pm. Prefer WhatsApp? Message us any time – we reply in working hours.</p>
            <a href={share} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-2 text-[15px] font-bold text-white underline-offset-4 hover:underline"><IcShare size={17} />Share this report with your parents</a>
          </div>
          <div className="flex flex-wrap gap-3">
            <WaButton href={waHref}>WhatsApp your expert</WaButton>
            <a href={SC_TEL} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-white px-[22px] text-base font-bold text-[#2A0C5E]"><IcPhone />Call us</a>
          </div>
        </div>
      </section>
      <div className="bg-white">
        <p className={`${CONTAINER} py-5 text-[13px] leading-relaxed text-[#655F78]`}>
          Students Choice is not a lender. Loan approval, amount, interest rate and terms are decided by the lender. The profile strength and EMIs on this page are indicative, based on your answers.
        </p>
      </div>
    </>
  );
}
