'use client';
/* eslint-disable @next/next/no-img-element -- small static logos and flags */

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { buildReport, type ReportInput, type ReportView } from '@/lib/eligibility/report';
import { parseReport, readReportRaw, submitLead, wasSent } from './reportStore';
import { ReportSections } from './ReportSections';
import { IcAlert, IcBank, IcChat, IcCheck, IcCheckCircle, IcHeadset, IcPhone, IcRetry } from './icons';
import { CARD_SHADOW, CONTAINER, SC_PHONE, SC_TEL, WA_EXPERT, WaButton, waLink, waReport } from './ui';

type Status = 'sending' | 'ok' | 'error';

const noop = () => () => {};

export function EligibilityReport() {
  // sessionStorage is only on the client: the server renders the empty state.
  const raw = useSyncExternalStore(noop, readReportRaw, () => null);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const input = useMemo(() => parseReport(raw), [raw]);
  const view = useMemo(() => (input ? buildReport(input) : null), [input]);

  if (!hydrated) return <div className="min-h-[70vh] bg-[#F7F5FB]" aria-busy="true" />;
  if (!input || !view) return <NoReport />;
  return <Report key={input.reportId} input={input} view={view} />;
}

function Report({ input, view }: { input: ReportInput; view: ReportView }) {
  const [status, setStatus] = useState<Status>(() => (wasSent(input.reportId) ? 'ok' : 'sending'));

  const send = useCallback(() => {
    setStatus('sending');
    submitLead(input).then(() => setStatus('ok'), () => setStatus('error'));
  }, [input]);

  useEffect(() => {
    if (wasSent(input.reportId)) return;
    submitLead(input).then(() => setStatus('ok'), () => setStatus('error'));
  }, [input]);

  const phone = '+91 ' + input.contact.phone.slice(0, 5) + ' ' + input.contact.phone.slice(5);
  const waHref = waReport({
    name: input.contact.name,
    reportId: input.reportId,
    study: view.studyChip || undefined,
    loan: view.loanLakh ? view.loanLabel : undefined,
  });
  const date = new Date(input.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className="bg-[#F7F5FB] text-[#1D1530] antialiased">
      {/* breadcrumb + report number */}
      <div className="border-b border-[#E7E1F1] bg-white">
        <div className={`${CONTAINER} flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-2 text-[13.5px] text-[#655F78]`}>
          <nav aria-label="Breadcrumb" className="hidden items-center gap-2 md:flex">
            <Link href="/" className="hover:text-[#6E00E0]">Home</Link><span aria-hidden="true">›</span>
            <Link href="/education-loan" className="hover:text-[#6E00E0]">Education loan</Link><span aria-hidden="true">›</span>
            <span className="font-semibold text-[#1D1530]">Your eligibility report</span>
          </nav>
          <p className="m-0">Report no. <b className="text-[#1D1530]">{input.reportId}</b> · {date}</p>
        </div>
      </div>

      {/* hero */}
      <section className="py-10 lg:py-12">
        <div className={`${CONTAINER} grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]`}>
          <div className="min-w-0">
            <StatusBadge status={status} firstName={view.firstName} onRetry={send} input={input} />
            <h1 className="mt-5 text-[34px] font-extrabold leading-[1.12] tracking-[-0.02em] text-balance lg:text-[44px]">
              Congratulations, {view.firstName}! <span className="text-[#6E00E0]">{view.headline}</span>
            </h1>
            <p className="mt-4 max-w-[640px] text-[17px] leading-relaxed text-[#3E3851] text-pretty lg:text-[18px]">{view.lead}</p>

            <div className={`mt-6 flex flex-col gap-4 rounded-[20px] border border-[#E7E1F1] bg-white p-5 lg:p-[22px] ${CARD_SHADOW}`}>
              <div className="flex items-start gap-4">
                <span className="grid h-[52px] w-[52px] flex-none place-items-center rounded-2xl bg-[#F3ECFF] text-[#6E00E0]"><IcHeadset size={26} /></span>
                <div className="min-w-0">
                  <p className="text-[18px] font-bold leading-snug">Your loan expert will call you on {phone}</p>
                  <p className="mt-1.5 text-[15px] leading-normal text-[#655F78]">
                    Monday to Saturday, 10 am – 7 pm · usually within 24 hours.{' '}
                    {status === 'ok'
                      ? <>A copy of this report is on its way to {input.contact.email}.</>
                      : <>We’ll email a copy to {input.contact.email} once your details are received.</>}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <WaButton href={waHref}>WhatsApp your expert</WaButton>
                <a href={SC_TEL} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border-[1.5px] border-[#D6C8F3] bg-white px-[22px] text-base font-bold text-[#2A0C5E] hover:border-[#6E00E0]">
                  <IcPhone />Call {SC_PHONE}
                </a>
              </div>
            </div>

            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2.5 text-[15px] font-semibold text-[#3E3851]">
              {['₹0 fee – no commission from you', 'One loan expert, start to finish', 'Shared with lenders only with your OK'].map((t) => (
                <li key={t} className="flex items-center gap-2"><span className="text-[#0B7A43]"><IcCheckCircle /></span>{t}</li>
              ))}
            </ul>
          </div>

          <ProfileCard view={view} />
        </div>
      </section>

      <ReportSections view={view} waHref={waHref} />

      {/* mobile quick-contact bar */}
      <div className="sticky bottom-0 z-10 flex gap-2.5 border-t border-[#E7E1F1] bg-white/95 px-4 py-3 shadow-[0_-8px_24px_-16px_rgba(42,12,94,.4)] md:hidden">
        <a href={waHref} target="_blank" rel="noopener" className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#0B7A43] text-base font-bold text-white"><IcChat size={19} />WhatsApp</a>
        <a href={SC_TEL} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] border-[#D6C8F3] bg-white text-base font-bold text-[#2A0C5E]"><IcPhone />Call</a>
      </div>
    </div>
  );
}

function StatusBadge({ status, firstName, onRetry, input }: { status: Status; firstName: string; onRetry: () => void; input: ReportInput }) {
  if (status === 'ok') {
    return (
      <p role="status" className="inline-flex items-center gap-2.5 rounded-full bg-[#E8F6EE] py-2 pl-2 pr-4 text-[15px] font-bold text-[#0B7A43]">
        <span className="sc-pop grid h-7 w-7 place-items-center rounded-full bg-[#0B7A43] text-white"><IcCheck size={17} /></span>
        Details received · thank you, {firstName}
      </p>
    );
  }
  if (status === 'error') {
    const wa = waLink(
      'Hi Students Choice Team,\n\n' +
        'I tried to submit my details for my Study Abroad Education Loan report, but it didn’t go through.\n\n' +
        `Name: ${input.contact.name}\nPhone: +91 ${input.contact.phone}\nReport no.: ${input.reportId}\n\n` +
        'Please call me to discuss the next steps.\n\nThank you!',
    );
    return (
      <div role="alert" className="inline-flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] bg-[#FDEEE4] py-2 pl-2 pr-3 text-[15px] font-bold text-[#8A3B0F]">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-[#8A3B0F] text-white"><IcAlert size={16} /></span>
        <span>We couldn’t send your details.</span>
        <span className="flex flex-wrap gap-2">
          <button type="button" onClick={onRetry} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#8A3B0F] px-3.5 text-[14px] text-white hover:bg-[#6f2f0c]"><IcRetry size={15} />Try again</button>
          <a href={wa} target="_blank" rel="noopener" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#0B7A43] px-3.5 text-[14px] text-white"><IcChat size={15} />WhatsApp us</a>
        </span>
      </div>
    );
  }
  return (
    <p role="status" className="inline-flex items-center gap-2.5 rounded-full bg-[#F3ECFF] py-2 pl-2 pr-4 text-[15px] font-bold text-[#5200B0]">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-white"><span className="h-4 w-4 animate-spin rounded-full border-2 border-[#D6C8F3] border-t-[#6E00E0]" /></span>
      Sending…
    </p>
  );
}

const BAND_COLORS = { strong: ['#E8F6EE', '#0B7A43'], good: ['#F3ECFF', '#5200B0'], needs_work: ['#FDEEE4', '#8A3B0F'] } as const;

function ProfileCard({ view }: { view: ReportView }) {
  const [bg, fg] = BAND_COLORS[view.band];
  return (
    <aside aria-label="Your loan profile" className={`min-w-0 rounded-[20px] border border-[#E7E1F1] bg-white p-6 lg:p-[26px] ${CARD_SHADOW}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[19px] font-bold">Your loan profile</h2>
        {view.studyChip && (
          <span className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#655F78]">
            {view.flag && <img src={`/loan-eligibility/img/flags/${view.flag}.png`} alt="" className="h-4 w-[22px] rounded-[3px] shadow-[0_0_0_1px_rgba(0,0,0,.08)]" />}
            {view.studyChip}
          </span>
        )}
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-semibold text-[#3E3851]">Profile strength</p>
          <span className="rounded-full px-3 py-1 text-[13px] font-extrabold" style={{ background: bg, color: fg }}>{view.bandLabel}</span>
        </div>
        <p className="mt-1.5 text-[48px] font-extrabold leading-none">{view.score}<span className="text-[20px] font-semibold text-[#655F78]"> / 100</span></p>
        <div className="relative mt-[18px]">
          <div className="flex h-2.5 gap-1">
            <span className="rounded-l-full bg-[#F4D8C7]" style={{ flex: '48 1 0' }} />
            <span className="bg-[#D9C6FF]" style={{ flex: '22 1 0' }} />
            <span className="rounded-r-full bg-[#BFE6CF]" style={{ flex: '30 1 0' }} />
          </div>
          <span aria-hidden="true" className="absolute -top-[5px] -ml-2.5 h-5 w-5 rounded-full border-[3px] border-white bg-[#2A0C5E] shadow-[0_2px_6px_rgba(42,12,94,.35)]" style={{ left: `${view.score}%` }} />
          <div className="mt-2 flex gap-1 text-[12px] font-semibold text-[#655F78]">
            <span style={{ flex: '48 1 0' }}>Needs work</span><span style={{ flex: '22 1 0' }}>Good</span><span className="text-right" style={{ flex: '30 1 0' }}>Strong</span>
          </div>
        </div>
        <p className="mt-2.5 text-[13px] text-[#655F78]">Indicative, from your answers – not a loan offer.</p>
      </div>

      <div className="mt-5 border-t border-[#E7E1F1] pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-semibold text-[#3E3851]">Profile completed</p>
          <p className="text-[22px] font-extrabold text-[#0B7A43]">100%</p>
        </div>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-[#E8F6EE]"><span className="block h-full w-full rounded-full bg-[#0B7A43]" /></div>
        <p className="mt-2 text-[13px] text-[#655F78]">All your details are in. Next: one call and your documents.</p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#E7E1F1] pt-5">
        <div><p className="text-[13px] font-semibold text-[#655F78]">Loan you need</p><p className="mt-1 text-[22px] font-extrabold">{view.loanLabel}</p></div>
        <div><p className="text-[13px] font-semibold text-[#655F78]">Lenders to compare</p><p className="mt-1 text-[22px] font-extrabold">{view.lenderCount}</p></div>
      </div>
      <p className="mt-4 flex items-center gap-2.5 rounded-[14px] bg-[#F3ECFF] px-3.5 py-3 text-[14.5px] font-semibold text-[#2A0C5E]">
        <IcBank /><span>Best route: {view.routeShort}</span>
      </p>
    </aside>
  );
}

function NoReport() {
  return (
    <section className="bg-[#F7F5FB] py-16">
      <div className={`${CONTAINER} max-w-3xl text-center`}>
        <h1 className="text-[32px] font-extrabold text-[#1D1530]">Your report isn’t open in this tab</h1>
        <p className="mt-3 text-[17px] leading-relaxed text-[#3E3851]">
          Reports stay private to the browser tab you used. Run the free check again – it takes about 2 minutes – or WhatsApp us and a loan expert will help.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/tools/loan-eligibility" className="inline-flex min-h-12 items-center rounded-full bg-[#6E00E0] px-6 font-bold text-white hover:bg-[#5200B0]">Check my eligibility</Link>
          <WaButton href={WA_EXPERT}>WhatsApp us</WaButton>
        </div>
      </div>
    </section>
  );
}
