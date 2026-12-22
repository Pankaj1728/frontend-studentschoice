'use client';
/* eslint-disable @next/next/no-img-element -- small static logos */

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  AUTO_OPEN_DELAY_MS, CONSENT_TEXT, MAX_AUTO_OPENS, NO_AUTO_OPEN_PATHS, NO_BUTTON_PATHS, QUICK_CONSENT_TEXT, REOPEN_DELAY_MS,
  WA_NUMBER, matches,
} from './config';
import { useIsPhone, useVisitor, visitorStore } from './hooks';
import { CALLBACK_OPEN_EVENT } from './open';
import { sendCallback, type CallbackForm } from './send';
import { autoOpenCount, captureLanding, countAutoOpen, isSnoozed, snoozeAutoOpen, type Need } from './storage';

/**
 * "Get a free call back" popup + floating button. Mounted once in the root
 * layout, so the auto-open timer keeps running across page changes.
 * Design: claude.ai artifact V74YkKdJqmTT5naV3ZsXbu (project/Main.dc.html).
 */

type View = 'closed' | 'new' | 'returning' | 'success';
type Form = CallbackForm & { consent: boolean; remember: boolean };
type Errors = Partial<Record<'name' | 'phone' | 'email' | 'consent', string>>;

const blank = (): Form => ({ name: '', phone: '', email: '', city: '', need: 'loan', amount: '', country: '', admit: '', consent: false, remember: false });

const NEEDS: [Need, string][] = [['loan', 'Education loan'], ['abroad', 'Study abroad'], ['both', 'Both']];
const AMOUNTS: [string, string][] = [['20', 'Up to ₹20 lakh'], ['40', '₹20–40 lakh'], ['75', '₹40–75 lakh'], ['76', 'Above ₹75 lakh'], ['ns', 'Not sure']];
const COUNTRIES: [string, string][] = [['usa', 'USA'], ['uk', 'UK'], ['canada', 'Canada'], ['germany', 'Germany'], ['australia', 'Australia'], ['ireland', 'Ireland'], ['other', 'Other']];
const ADMITS: [string, string][] = [['final', 'Admit received'], ['applied', 'Applied'], ['none', 'Not applied yet']];
const LOGOS: [string, string][] = [['Credila', 'Credila.svg'], ['Avanse', 'Avanse.svg'], ['Axis Bank', 'Axis.svg'], ['ICICI Bank', 'Icici.svg'], ['Bank of Baroda', 'Bob.svg'], ['IDFC FIRST Bank', 'Idfc.svg']];

const EMAIL_FIX: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com',
  'gnail.com': 'gmail.com', 'yahoo.co': 'yahoo.com', 'yaho.com': 'yahoo.com', 'hotmial.com': 'hotmail.com', 'outlok.com': 'outlook.com',
  'rediffmail.co': 'rediffmail.com',
};

const cleanPhone = (v: string) => v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '').slice(0, 10);
const firstName = (n: string) => n.trim().split(/\s+/)[0] || 'there';
const fmtPhone = (p: string) => p.slice(0, 5) + ' ' + p.slice(5);
const waLink = (text: string) => `https://wa.me/${WA_NUMBER}?text=` + encodeURIComponent(text);

function validate(f: Form): Errors {
  const e: Errors = {};
  if (!/^[\p{L}][\p{L}\p{M} .'-]{1,59}$/u.test(f.name.trim())) e.name = 'Please enter your full name.';
  if (!/^[6-9]\d{9}$/.test(f.phone)) e.phone = 'Please enter a valid 10-digit mobile number.';
  else if (/^(\d)\1{9}$/.test(f.phone)) e.phone = 'Please enter your own mobile number.';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please check your email address.';
  if (!f.consent) e.consent = 'Please tick this so our loan expert can call you.';
  return e;
}

/** Another popup or form overlay is open (they lock page scroll / are aria-modal). */
const otherFormOpen = () =>
  document.documentElement.style.overflow === 'hidden' || !!document.querySelector('[aria-modal="true"]:not(#sc-cb-dialog)');

export function CallbackPopup() {
  const pathname = usePathname() || '/';
  const saved = useVisitor();
  const isPhone = useIsPhone();

  const [view, setView] = useState<View>('closed');
  const [f, setF] = useState<Form>(blank);
  const [err, setErr] = useState<Errors>({});
  const [more, setMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<{ first: string; phone: string; name: string } | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const pathRef = useRef(pathname);
  const viewRef = useRef(view);
  const savedRef = useRef(saved);
  useEffect(() => { pathRef.current = pathname; viewRef.current = view; savedRef.current = saved; });

  const open = useCallback((auto: boolean) => {
    triggerRef.current = auto ? null : (document.activeElement as HTMLElement | null);
    const v = savedRef.current;
    if (v) setF((x) => ({ ...x, need: v.need }));
    setErr({}); setSending(false); setFailed(false);
    setView(v ? 'returning' : 'new');
  }, []);

  const close = useCallback(() => {
    if (viewRef.current === 'success') { setF(blank()); setMore(false); setDone(null); }
    setView('closed'); setSending(false); setFailed(false); setErr({});
    const back = triggerRef.current && document.contains(triggerRef.current) ? triggerRef.current : pillRef.current;
    setTimeout(() => back?.focus({ preventScroll: true }), 0);
  }, []);

  useEffect(() => { captureLanding(); }, []);

  /* opened by a page button (e.g. the Study in the USA page): openCallbackPopup() */
  useEffect(() => {
    const onOpen = (e: Event) => {
      const { need, country } = (e as CustomEvent<{ need?: Need; country?: string }>).detail || {};
      open(false);
      if (need) setF((x) => ({ ...x, need }));
      if (country) setF((x) => ({ ...x, country }));
    };
    window.addEventListener(CALLBACK_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(CALLBACK_OPEN_EVENT, onOpen);
  }, [open]);

  /* ---- auto-open: AUTO_OPEN_DELAY_MS after the site loads; each time the visitor
     closes it, again REOPEN_DELAY_MS later – up to MAX_AUTO_OPENS times per visit.
     Never again once they've sent a request (snoozed). ---- */
  useEffect(() => {
    if (view !== 'closed') return;
    const done = () => isSnoozed() || autoOpenCount() >= MAX_AUTO_OPENS;
    if (done()) return;
    let poll: ReturnType<typeof setInterval> | undefined;
    const tryOpen = () => {
      if (viewRef.current !== 'closed' || done()) { clearInterval(poll); return; }
      if (matches(pathRef.current, NO_AUTO_OPEN_PATHS)) return; // wait for a page where it may open
      if (otherFormOpen()) return; // wait until the other form is closed
      clearInterval(poll);
      countAutoOpen();
      open(true);
    };
    const delay = autoOpenCount() === 0 ? AUTO_OPEN_DELAY_MS : REOPEN_DELAY_MS;
    const t = setTimeout(() => { tryOpen(); poll = setInterval(tryOpen, 1000); }, delay);
    return () => { clearTimeout(t); clearInterval(poll); };
  }, [view, open]);

  /* ---- while open: lock scroll, move focus in, keep Tab inside, Esc closes ---- */
  const isOpen = view !== 'closed';
  useEffect(() => {
    if (!isOpen) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => { html.style.overflow = prev; };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const id = setTimeout(() => titleRef.current?.focus({ preventScroll: true }), 30);
    return () => clearTimeout(id);
  }, [isOpen, view]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not([disabled])'))
        .filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const firstEl = items[0], lastEl = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === firstEl || document.activeElement === titleRef.current)) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, close]);

  /* ---- sending ---- */
  async function finish(form: Form, remember: boolean, consentText: string) {
    if (sending) return;
    setSending(true); setFailed(false); setErr({});
    try {
      await sendCallback(form, { consentText, remembered: remember });
      snoozeAutoOpen();
      if (remember) visitorStore.save({ name: form.name, phone: form.phone, email: form.email, city: form.city, need: form.need });
      else visitorStore.clear();
      setDone({ first: firstName(form.name), phone: form.phone, name: form.name });
      setView('success');
    } catch (e) {
      const msg = (e as { rejected?: boolean; message?: string }).rejected ? (e as Error).message : '';
      if (msg.startsWith('Please')) setErr({ [msg.includes('mobile') ? 'phone' : msg.includes('email') ? 'email' : 'name']: msg });
      else setFailed(true);
    } finally {
      setSending(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const form = { ...f, name: f.name.trim().replace(/\s+/g, ' '), email: f.email.trim(), city: f.city.trim() };
    const er = validate(form);
    if (er.email && isPhone) setMore(true);
    setErr(er);
    if (Object.keys(er).length) {
      const firstBad = (['name', 'phone', 'email'] as const).find((k) => er[k]);
      if (firstBad) setTimeout(() => document.getElementById('pf-' + firstBad)?.focus(), 0);
      return;
    }
    finish(form, form.remember, CONSENT_TEXT);
  }

  function quick() {
    if (!saved || sending) return;
    const form: Form = { ...blank(), ...saved, need: f.need || saved.need, country: f.country, consent: true, remember: true };
    setF(form);
    finish(form, true, QUICK_CONSENT_TEXT);
  }

  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in err) setErr((x) => { const y = { ...x }; delete y[k as keyof Errors]; return y; });
  };

  const emailMatch = f.email.trim().toLowerCase().match(/^([^@\s]+)@([^@\s]+)$/);
  const emailFix = emailMatch && EMAIL_FIX[emailMatch[2]] ? emailMatch[1] + '@' + EMAIL_FIX[emailMatch[2]] : '';

  /* ---- floating button ---- */
  const savedFirst = saved ? firstName(saved.name) : '';
  const pillText = saved ? (isPhone ? `Call me back, ${savedFirst}` : `Welcome back, ${savedFirst} – call me back`) : 'Get a free call back';
  const showPill = !isOpen && !matches(pathname, NO_BUTTON_PATHS);

  return (
    <>
      {showPill && (
        <button ref={pillRef} type="button" onClick={() => open(false)}
          className="fixed bottom-5 right-4 z-[95] inline-flex min-h-[52px] max-w-[calc(100vw-32px)] cursor-pointer items-center gap-2.5 rounded-full border-0 bg-[#2A0C5E] py-0 pl-2 pr-[22px] text-[15.5px] font-bold text-white shadow-[0_18px_36px_-18px_rgba(23,8,52,.8)] hover:bg-[#3a1580] sm:bottom-7 sm:right-8">
          <span className="grid h-[38px] w-[38px] flex-none place-items-center rounded-full bg-[#FFD66B] text-[#2A0C5E]"><IcPhoneRing /></span>
          <span className="truncate">{pillText}</span>
        </button>
      )}

      {isOpen && (
        <div className="sc-cb-overlay fixed inset-0 z-[120] flex items-end justify-center bg-[rgba(23,8,52,.62)] font-sans text-[#1D1530] antialiased sm:items-center sm:p-8"
          onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div ref={dialogRef} id="sc-cb-dialog" role="dialog" aria-modal="true" aria-labelledby="pf-title"
            className="sc-cb-dialog relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[24px] bg-white shadow-[0_40px_80px_-30px_rgba(23,8,52,.7)] sm:max-h-[calc(100dvh-64px)] sm:w-[680px] sm:rounded-[28px] lg:w-[940px] lg:flex-row">

            <Panel />

            <div className="min-h-0 min-w-0 flex-[1_1_auto] overflow-y-auto px-5 pt-2.5 sm:px-8 sm:pt-7 lg:flex-1 lg:px-10 lg:pt-[34px]">
              <div aria-hidden="true" className="mx-auto mb-3.5 h-[5px] w-11 rounded-full bg-[#D6C8F3] sm:hidden" />

              {view === 'new' && (
                <form onSubmit={submit} noValidate className="flex flex-col gap-4 sm:gap-[18px]">
                  <div className="pr-12">
                    <h2 id="pf-title" ref={titleRef} tabIndex={-1} className="text-[24px] font-extrabold leading-tight outline-none sm:text-[28px]">Get a free call back</h2>
                    {isPhone ? (
                      <>
                        <p className="mt-1.5 text-[15px] leading-snug text-[#655F78]">Our loan expert will call you. No spam.</p>
                        <ul className="-mr-12 mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1.5 text-[13px] font-bold text-[#0B7A43]">
                          {['₹0 fee', 'No commission', '15+ lenders'].map((t) => <li key={t} className="flex items-center gap-1"><IcCheck size={15} />{t}</li>)}
                        </ul>
                      </>
                    ) : (
                      <p className="mt-1.5 text-[15px] leading-normal text-[#655F78]">A loan expert will call you Mon–Sat, 10 am – 7 pm. No fee, no spam.</p>
                    )}
                  </div>

                  {!isPhone && <Chips legend="I need help with" options={NEEDS} value={f.need} onPick={(v) => set('need')(v as Need)} />}

                  <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 sm:grid-cols-2">
                    <Field id="pf-name" label="Full name" error={err.name}>
                      <input id="pf-name" type="text" name="name" autoComplete="name" placeholder="Your full name" maxLength={60}
                        value={f.name} onChange={(e) => set('name')(e.target.value)} aria-invalid={!!err.name} aria-describedby={err.name ? 'pf-name-err' : undefined}
                        className={inputCls(!!err.name)} />
                    </Field>
                    <Field id="pf-phone" label="Mobile number" error={err.phone}>
                      <div className={`flex h-[50px] items-center overflow-hidden rounded-xl border-[1.5px] bg-white focus-within:border-[#6E00E0] focus-within:shadow-[0_0_0_4px_rgba(110,0,224,.12)] ${err.phone ? 'border-[#B3261E]' : 'border-[#D6C8F3]'}`}>
                        <span className="grid h-full place-items-center border-r border-[#E7E1F1] bg-[#F7F5FB] px-3 text-[15px] font-bold text-[#3E3851]">+91</span>
                        <input id="pf-phone" type="tel" name="phone" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile"
                          value={f.phone} onChange={(e) => set('phone')(cleanPhone(e.target.value))} aria-invalid={!!err.phone} aria-describedby={err.phone ? 'pf-phone-err' : undefined}
                          className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-base text-[#1D1530] outline-none placeholder:text-[#757088]" />
                      </div>
                    </Field>
                    {!isPhone && <EmailCity f={f} err={err} set={set} fix={emailFix} />}
                  </div>

                  <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 self-start border-0 bg-transparent p-0 text-[15px] font-bold text-[#6E00E0]">
                    {more ? <IcMinus /> : <IcPlus />}Add more details <span className="font-medium text-[#655F78]">(optional)</span>
                  </button>
                  {more && (
                    <div className="flex flex-col gap-3.5 rounded-2xl border border-[#E7E1F1] bg-[#FBFAFD] p-4">
                      {isPhone && (
                        <>
                          <Chips legend="I need help with" options={NEEDS} value={f.need} onPick={(v) => set('need')(v as Need)} />
                          <EmailCity f={f} err={err} set={set} fix={emailFix} />
                        </>
                      )}
                      <Chips legend="Loan amount" options={AMOUNTS} value={f.amount} toggle onPick={set('amount')} />
                      <Chips legend="Where do you want to study?" options={COUNTRIES} value={f.country} toggle onPick={set('country')} />
                      <Chips legend="Admission status" options={ADMITS} value={f.admit} toggle onPick={set('admit')} />
                    </div>
                  )}

                  <div className="flex flex-col gap-2.5">
                    <label className="flex cursor-pointer items-start gap-3 text-[14.5px] leading-snug text-[#3E3851]">
                      <input type="checkbox" name="consent" checked={f.consent} onChange={(e) => set('consent')(e.target.checked)} aria-invalid={!!err.consent}
                        aria-describedby={err.consent ? 'pf-consent-err' : undefined} className="mt-px h-5 w-5 flex-none accent-[#6E00E0]" />
                      <span>{CONSENT_TEXT}</span>
                    </label>
                    {err.consent && <p id="pf-consent-err" role="alert" className="text-[13px] font-semibold text-[#B3261E]">{err.consent}</p>}
                    <label className="flex cursor-pointer items-start gap-3 rounded-[14px] border border-[#E7E1F1] bg-[#FBFAFD] px-3.5 py-3 text-[14.5px] leading-snug text-[#3E3851]">
                      <input type="checkbox" name="remember" checked={f.remember} onChange={(e) => set('remember')(e.target.checked)} className="mt-px h-5 w-5 flex-none accent-[#6E00E0]" />
                      <span><b className="text-[#1D1530]">Remember my details on this device</b>
                        <span className="block text-[13px] text-[#655F78]">Next time this form fills itself. Saved only in this browser – clear it any time.</span></span>
                    </label>
                  </div>

                  <div className="sticky bottom-0 -mx-5 flex flex-col gap-2.5 bg-white px-5 pb-4 pt-3 shadow-[0_-14px_18px_-16px_rgba(23,8,52,.25)] sm:-mx-8 sm:px-8 sm:pb-6 sm:pt-3.5 lg:-mx-10 lg:px-10 lg:pb-[26px]">
                    {failed && <SendFailed name={f.name} phone={f.phone} />}
                    <SubmitButton sending={sending} label="Get my free call back" type="submit" />
                    <p className="flex items-center justify-center gap-2 text-center text-[13px] text-[#655F78]"><IcLock />Your details are safe – never shared without your OK.</p>
                  </div>
                </form>
              )}

              {view === 'returning' && saved && (
                <div className="flex flex-col gap-[18px] pb-[22px] sm:pb-[30px]">
                  <div className="pr-12">
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0B7A43]"><IcUserCheck size={15} />Details filled in for you</p>
                    <h2 id="pf-title" ref={titleRef} tabIndex={-1} className="mt-1.5 text-[24px] font-extrabold leading-tight outline-none sm:text-[28px]">Welcome back, {savedFirst}</h2>
                    <p className="mt-1.5 text-[15px] leading-normal text-[#655F78]">Your details from your last visit on this device are ready. One tap and our loan expert will call you.</p>
                  </div>
                  <div className="flex items-center gap-3.5 rounded-[18px] border border-[#E7E1F1] bg-[#FBFAFD] p-4">
                    <span className="grid h-[52px] w-[52px] flex-none place-items-center rounded-full bg-[#6E00E0] text-lg font-extrabold text-white">
                      {saved.name.trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase()}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                      <b className="text-[17px]">{saved.name}</b>
                      <span className="text-[14.5px] text-[#3E3851]">+91 {saved.phone.slice(0, 2)}••• ••{saved.phone.slice(7)}</span>
                      {(saved.email || saved.city) && (
                        <span className="truncate text-[14.5px] text-[#3E3851]">
                          {[maskEmail(saved.email), saved.city].filter(Boolean).join(' · ')}
                        </span>
                      )}
                    </div>
                    <button type="button" onClick={() => { setF({ ...blank(), ...saved, remember: true }); setErr({}); setFailed(false); setView('new'); }}
                      className="min-h-11 cursor-pointer self-start border-0 bg-transparent p-0 text-[14.5px] font-bold text-[#6E00E0] underline underline-offset-[3px]">Edit</button>
                  </div>
                  <Chips legend="What do you need today?" options={NEEDS} value={f.need} onPick={(v) => set('need')(v as Need)} />
                  <p className="text-[13.5px] leading-normal text-[#655F78]">{QUICK_CONSENT_TEXT}</p>
                  {failed && <SendFailed name={saved.name} phone={saved.phone} />}
                  <SubmitButton sending={sending} label="Request my call back" type="button" onClick={quick} />
                  <button type="button" onClick={() => { visitorStore.clear(); setF(blank()); setErr({}); setFailed(false); setView('new'); }}
                    className="min-h-11 cursor-pointer self-center border-0 bg-transparent p-0 text-[14.5px] font-bold text-[#6E00E0] underline underline-offset-[3px]">Not you? Clear my details</button>
                </div>
              )}

              {view === 'success' && done && (
                <div className="flex flex-col gap-[18px] pb-[22px] sm:pb-[30px]">
                  <span className="sc-pop grid h-16 w-16 place-items-center rounded-full bg-[#E8F6EE] text-[#0B7A43]"><IcCheckCircle /></span>
                  <div className="pr-12">
                    <h2 id="pf-title" ref={titleRef} tabIndex={-1} className="text-[24px] font-extrabold leading-tight outline-none sm:text-[28px]">Thank you, {done.first}! Request received.</h2>
                    <p className="mt-2 text-base leading-relaxed text-[#3E3851]">
                      Your Students Choice loan expert will call you on <b className="whitespace-nowrap text-[#1D1530]">+91 {fmtPhone(done.phone)}</b> – Monday to Saturday, 10 am – 7 pm.
                    </p>
                  </div>
                  <ol className="flex flex-col gap-3 rounded-[18px] border border-[#E7E1F1] bg-[#FBFAFD] p-4">
                    {[['Expert call', 'we understand your plan and answer your questions'], ['Lender shortlist', '15+ lenders compared for your profile'], ['Documents to disbursal', 'we handle the follow-ups']].map(([t, d], i) => (
                      <li key={t} className="flex items-start gap-3">
                        <span className={`grid h-7 w-7 flex-none place-items-center rounded-full text-sm font-extrabold ${i === 0 ? 'bg-[#6E00E0] text-white' : 'bg-[#F3ECFF] text-[#2A0C5E]'}`}>{i + 1}</span>
                        <span className="text-[15px] leading-snug text-[#3E3851]"><b className="text-[#1D1530]">{t}</b> – {d}</span>
                      </li>
                    ))}
                  </ol>
                  {saved && (
                    <div className="flex items-center gap-2.5 rounded-[14px] bg-[#E8F6EE] px-3.5 py-2.5 text-sm text-[#0B5E35]">
                      <IcShield /><span className="min-w-0 flex-1">Your details are saved on this device for next time.</span>
                      <button type="button" onClick={() => visitorStore.clear()} className="min-h-11 cursor-pointer border-0 bg-transparent p-0 text-sm font-bold text-[#0B5E35] underline underline-offset-[3px]">Clear</button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2.5">
                    <a href={waLink(`Hi Students Choice Team,\n\nI just requested a free call back on your website.\n\nName: ${done.name}\nMobile: +91 ${fmtPhone(done.phone)}\n\nThank you!`)}
                      target="_blank" rel="noopener"
                      className="inline-flex min-h-[52px] flex-[1_1_200px] items-center justify-center gap-2 rounded-[14px] bg-[#0B7A43] text-base font-bold text-white hover:bg-[#096536]"><IcChat />WhatsApp us now</a>
                    <button type="button" onClick={close}
                      className="min-h-[52px] flex-[1_1_200px] cursor-pointer rounded-[14px] border-[1.5px] border-[#D6C8F3] bg-white text-base font-bold text-[#2A0C5E] hover:border-[#6E00E0]">Back to the website</button>
                  </div>
                </div>
              )}
            </div>

            <button type="button" aria-label="Close" onClick={close}
              className="absolute right-3.5 top-3.5 grid h-11 w-11 cursor-pointer place-items-center rounded-xl border border-[#E7E1F1] bg-white text-[#3E3851] hover:border-[#6E00E0]">
              <IcX />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- pieces ---------- */

function Panel() {
  const points: [ReactNode, string, string][] = [
    [<IcHandCoins key="i" />, '₹0 fee', ' – no commission from students'],
    [<IcBank key="i" />, '15+ lenders', ' compared – with or without collateral'],
    [<IcUserCheck key="i" />, 'One loan expert', ' from first call to disbursal'],
    [<IcScale key="i" />, 'Transparent', ' – rate, fees and terms explained upfront'],
  ];
  return (
    <div className="hidden flex-none flex-col gap-4 bg-[#2A0C5E] px-8 pb-[22px] pt-6 text-white sm:flex lg:w-[360px] lg:gap-[18px] lg:overflow-y-auto lg:px-[30px] lg:pb-[26px] lg:pt-[30px]">
      <div className="flex items-center gap-2.5 pr-[52px] lg:pr-0">
        <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-white"><img src="/loan-eligibility/img/mark.png" alt="" className="block h-[30px] w-[30px]" /></span>
        <b className="text-[17px]">Students Choice</b>
      </div>
      <div>
        <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#FFD66B]">Education loans for study abroad</p>
        <p className="mt-2.5 text-[26px] font-extrabold leading-[1.18] text-white lg:text-[28px]">Expert education loan help – at ₹0 fee</p>
      </div>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-3 text-[15px] leading-[1.4] text-[#E4D9FF] lg:grid-cols-1">
        {points.map(([icon, b, rest]) => (
          <li key={b} className="flex items-start gap-3">
            <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] bg-white/10 text-[#FFD66B]">{icon}</span>
            <span><b className="text-white">{b}</b>{rest}</span>
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-6 gap-2 lg:grid-cols-3">
        {LOGOS.map(([name, file]) => (
          <span key={name} className="grid h-10 place-items-center rounded-[10px] bg-white">
            <img src={'/assets/images/' + file} alt={name} className="max-h-[26px] max-w-[80%]" />
          </span>
        ))}
      </div>
      <div className="flex items-start gap-3 rounded-[14px] border border-[rgba(255,214,107,.35)] bg-white/[0.08] px-3.5 py-3 lg:mt-auto">
        <span className="mt-px flex-none text-[#FFD66B]"><IcShield size={20} /></span>
        <p className="text-[13px] leading-normal text-[#E4D9FF]"><b className="mb-0.5 block text-[14.5px] text-white">Your trusted education loan advisor</b>Final approval and loan terms come from the lender you choose.</p>
      </div>
    </div>
  );
}

const inputCls = (bad: boolean) =>
  `h-[50px] w-full rounded-xl border-[1.5px] bg-white px-3.5 text-base text-[#1D1530] outline-none placeholder:text-[#757088] focus:border-[#6E00E0] focus:shadow-[0_0_0_4px_rgba(110,0,224,.12)] ${bad ? 'border-[#B3261E]' : 'border-[#D6C8F3]'}`;

function Field({ id, label, optional, error, children }: { id: string; label: string; optional?: boolean; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-[#3E3851]">
        {label}{optional && <span className="font-medium text-[#655F78]"> (optional)</span>}
      </label>
      {children}
      {error && <p id={id + '-err'} role="alert" className="mt-1.5 text-[13px] font-semibold text-[#B3261E]">{error}</p>}
    </div>
  );
}

function EmailCity({ f, err, set, fix }: { f: Form; err: Errors; set: <K extends keyof Form>(k: K) => (v: Form[K]) => void; fix: string }) {
  return (
    <>
      <Field id="pf-email" label="Email" optional error={err.email}>
        <input id="pf-email" type="email" name="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false}
          placeholder="you@example.com" maxLength={120} value={f.email} onChange={(e) => set('email')(e.target.value)}
          aria-invalid={!!err.email} aria-describedby={err.email ? 'pf-email-err' : undefined} className={inputCls(!!err.email)} />
        {fix && (
          <button type="button" onClick={() => set('email')(fix)}
            className="mt-1.5 min-h-8 cursor-pointer border-0 bg-transparent p-0 text-left text-[13.5px] font-bold text-[#6E00E0]">Did you mean {fix}?</button>
        )}
      </Field>
      <Field id="pf-city" label="City" optional>
        <input id="pf-city" type="text" name="city" autoComplete="address-level2" placeholder="e.g. Delhi" maxLength={60}
          value={f.city} onChange={(e) => set('city')(e.target.value)} className={inputCls(false)} />
      </Field>
    </>
  );
}

function Chips({ legend, options, value, onPick, toggle }: { legend: string; options: [string, string][]; value: string; onPick: (v: string) => void; toggle?: boolean }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-semibold text-[#3E3851]">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, label]) => {
          const on = value === v;
          return (
            <button key={v} type="button" aria-pressed={on} onClick={() => onPick(toggle && on ? '' : v)}
              className={`min-h-11 cursor-pointer rounded-full border-[1.5px] px-3.5 text-sm font-bold ${on ? 'border-[#2A0C5E] bg-[#2A0C5E] text-white' : 'border-[#D6C8F3] bg-white text-[#2A0C5E] hover:border-[#6E00E0]'}`}>
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function SubmitButton({ sending, label, type, onClick }: { sending: boolean; label: string; type: 'submit' | 'button'; onClick?: () => void }) {
  return (
    <button type={type} onClick={onClick} disabled={sending} aria-busy={sending}
      className="inline-flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[14px] border-0 bg-[#6E00E0] text-[17px] font-bold text-white shadow-[0_14px_28px_-16px_rgba(110,0,224,.9)] hover:bg-[#5200B0] disabled:cursor-wait disabled:opacity-90">
      {sending ? <><span className="animate-spin motion-reduce:animate-none"><IcSpinner /></span>Sending…</> : <>{label}<IcArrow /></>}
    </button>
  );
}

function SendFailed({ name, phone }: { name: string; phone: string }) {
  const wa = waLink(`Hi Students Choice Team,\n\nI tried to request a free call back on your website, but it didn't go through.\n\nName: ${name}\nMobile: +91 ${phone}\n\nPlease call me.\n\nThank you!`);
  return (
    <p role="alert" className="rounded-xl bg-[#FDEEE4] px-3.5 py-2.5 text-center text-sm font-semibold text-[#8A3B0F]">
      Couldn’t send. Please try again.{' '}
      <a href={wa} target="_blank" rel="noopener" className="whitespace-nowrap font-bold text-[#0B7A43] underline underline-offset-2">Or WhatsApp us</a>
    </p>
  );
}

function maskEmail(e: string) {
  const at = e.indexOf('@');
  return at > 0 ? e.slice(0, 2) + '•••••' + e.slice(at) : e;
}

/* ---------- icons (from the design) ---------- */
function Svg({ size = 18, sw = 2, children }: { size?: number; sw?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
      {children}
    </svg>
  );
}
const IcPhoneRing = () => <Svg><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /><path d="M14.05 2a9 9 0 0 1 8 7.94" /><path d="M14.05 6A5 5 0 0 1 18 10" /></Svg>;
const IcCheck = ({ size = 15 }: { size?: number }) => <Svg size={size} sw={3}><path d="M20 6 9 17l-5-5" /></Svg>;
const IcCheckCircle = () => <Svg size={34}><path d="M21.801 10A10 10 0 1 1 17 3.335" /><path d="m9 11 3 3L22 4" /></Svg>;
const IcX = () => <Svg size={20}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>;
const IcPlus = () => <Svg sw={2.5}><path d="M5 12h14" /><path d="M12 5v14" /></Svg>;
const IcMinus = () => <Svg sw={2.5}><path d="M5 12h14" /></Svg>;
const IcArrow = () => <Svg size={19}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></Svg>;
const IcSpinner = () => <Svg size={20}><path d="M21 12a9 9 0 1 1-6.219-8.56" /></Svg>;
const IcLock = () => <Svg size={15}><rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></Svg>;
const IcChat = () => <Svg size={19}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></Svg>;
const IcShield = ({ size = 18 }: { size?: number }) => <Svg size={size}><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></Svg>;
const IcUserCheck = ({ size = 18 }: { size?: number }) => <Svg size={size}><path d="M2 21a8 8 0 0 1 13.292-6" /><circle cx="10" cy="8" r="5" /><path d="m16 19 2 2 4-4" /></Svg>;
const IcHandCoins = () => <Svg><path d="M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17" /><path d="m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9" /><path d="m2 16 6 6" /><circle cx="16" cy="9" r="2.9" /><circle cx="6" cy="5" r="3" /></Svg>;
const IcBank = () => <Svg><line x1="3" x2="21" y1="22" y2="22" /><line x1="6" x2="6" y1="18" y2="11" /><line x1="10" x2="10" y1="18" y2="11" /><line x1="14" x2="14" y1="18" y2="11" /><line x1="18" x2="18" y1="18" y2="11" /><polygon points="12 2 20 7 4 7" /></Svg>;
const IcScale = () => <Svg><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" /><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" /><path d="M7 21h10" /><path d="M12 3v18" /><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" /></Svg>;
