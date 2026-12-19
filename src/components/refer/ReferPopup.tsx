'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { WA_NUMBER } from '@/components/callback/config';
import { useIsPhone } from '@/components/callback/hooks';
import { readVisitor, snoozeAutoOpen } from '@/components/callback/storage';
import { REFER_OPEN_EVENT } from './open';
import { sendReferral, type Need, type Referral } from './send';

/* ---------- data & rules ---------- */
type Form = Referral & { ok: boolean };
type Key = 'fName' | 'fPhone' | 'yName' | 'yPhone' | 'ok';
type Errors = Partial<Record<Key, string>>;
type View = 'closed' | 'form' | 'terms' | 'sent';

const IMG = '/refer/';
const blank = (keep?: Pick<Form, 'yName' | 'yPhone'>): Form =>
  ({ fName: '', fPhone: '', need: 'loan', yName: keep?.yName ?? '', yPhone: keep?.yPhone ?? '', ok: false });
const cleanPhone = (x: string) => x.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '').slice(0, 10);
const nameOk = (x: string) => /^[\p{L}][\p{L}\p{M} .'-]{1,59}$/u.test(x.trim());
const phoneErr = (x: string) =>
  !/^[6-9]\d{9}$/.test(x) ? 'Please enter a valid 10-digit mobile number.' : /^(\d)\1{9}$/.test(x) ? 'Please enter a real mobile number.' : '';
const first = (x: string) => x.trim().split(/\s+/)[0] || '';
const fmtPhone = (p: string) => p.slice(0, 5) + ' ' + p.slice(5);

function checkFriend(v: Form): Errors {
  const er: Errors = {};
  if (!nameOk(v.fName)) er.fName = 'Please enter your friend’s full name.';
  const p = phoneErr(v.fPhone); if (p) er.fPhone = p;
  return er;
}
function checkYou(v: Form): Errors {
  const er: Errors = {};
  if (!nameOk(v.yName)) er.yName = 'Please enter your full name.';
  const p = phoneErr(v.yPhone);
  if (p) er.yPhone = p; else if (v.yPhone === v.fPhone) er.yPhone = 'Your number can’t be the same as your friend’s.';
  if (!v.ok) er.ok = 'Please tick this to send the referral.';
  return er;
}

const NEEDS: [Need, string][] = [['loan', 'Education loan'], ['abroad', 'Study abroad'], ['both', 'Both']];
const REWARDS = [
  { img: 'reward-cash.png', b: '₹5,000', s: 'every friend' },
  { img: 'reward-airpods.png', b: 'AirPods', s: 'at 3 friends' },
  { img: 'reward-laptop-iphone.png', b: 'iPhone or laptop', bPhone: 'iPhone/laptop', s: 'at 10 friends' },
];
const TERMS = [
  'A referral is successful when your friend takes an education loan through Students Choice and the lender disburses it.',
  'You earn ₹5,000 for each successful referral, up to ₹50,000 in total (10 successful referrals).',
  'You can take your reward as cash by bank transfer or UPI, or as vouchers of the same value.',
  'Instead of cash, you can choose AirPods in place of ₹15,000 (at 3 successful referrals), or an iPhone or a laptop in place of ₹50,000 (at 10 successful referrals). Students Choice chooses the model, which may change with availability.',
  'Rewards are given after the loan is disbursed. We may ask for your PAN and bank or UPI details, and tax (TDS) is deducted where the law requires it, including on gadgets and vouchers.',
  'Your friend must be new to Students Choice. If they are already in touch with us, or someone else referred them first, the referral does not count.',
  'Share a friend’s details only with their permission. By sending the form, you confirm they agreed to be contacted by Students Choice.',
  'Your friend pays nothing for our education loan guidance – no fee and no commission.',
  'Loan approval, amount and terms are decided by the lender. No reward is due if the loan is not disbursed.',
  'Students Choice employees cannot earn referral rewards.',
  'Referrals made through fraud or misuse will not be rewarded.',
  'Students Choice may change or end this programme. Rewards already earned before a change will still be given.',
];

/* ---------- icons ---------- */
const Svg = ({ s = 18, children, className }: { s?: number; children: ReactNode; className?: string }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`flex-none ${className ?? ''}`}>{children}</svg>
);
const IArrowL = ({ s = 18 }: { s?: number }) => <Svg s={s}><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></Svg>;
const IArrowR = () => <Svg s={19}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></Svg>;
const IClose = () => <Svg s={20}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>;
const ISend = () => <Svg><path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" /><path d="m21.854 2.147-10.94 10.939" /></Svg>;
const ISpin = () => <span className="grid animate-spin place-items-center motion-reduce:animate-none"><Svg s={20}><path d="M21 12a9 9 0 1 1-6.219-8.56" /></Svg></span>;
const IGift = () => <Svg s={15}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13" /><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" /><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" /></Svg>;
const ICheck = () => <Svg s={34}><path d="M21.801 10A10 10 0 1 1 17 3.335" /><path d="m9 11 3 3L22 4" /></Svg>;
const IChat = () => <Svg s={19}><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></Svg>;
const IUserPlus = () => <Svg><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" x2="19" y1="8" y2="14" /><line x1="22" x2="16" y1="11" y2="11" /></Svg>;

/* ---------- small parts ---------- */
const errText = (id: string, msg?: string) =>
  msg ? <p id={id + '-err'} role="alert" className="mt-1.5 text-[13px] font-semibold text-[#B3261E]">{msg}</p> : null;
const labelCls = 'mb-1.5 block text-[14px] font-semibold text-[#3E3851]';
const border = (bad?: string) => (bad ? 'border-[#B3261E]' : 'border-[#D6C8F3]');

function NameField({ id, label, placeholder, auto, value, err, onChange }: {
  id: string; label: string; placeholder: string; auto: string; value: string; err?: string; onChange: (v: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <input id={id} type="text" autoComplete={auto} placeholder={placeholder} value={value} maxLength={60}
        aria-invalid={!!err} aria-describedby={err ? id + '-err' : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`h-[50px] w-full rounded-xl border-[1.5px] bg-white px-3.5 text-[16px] text-[#1D1530] outline-none placeholder:text-[#757088] focus:border-[#6E00E0] focus:shadow-[0_0_0_4px_rgba(110,0,224,.12)] ${border(err)}`} />
      {errText(id, err)}
    </div>
  );
}
function PhoneField({ id, label, auto, value, err, onChange }: {
  id: string; label: string; auto: string; value: string; err?: string; onChange: (v: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <div className={`flex h-[50px] items-center overflow-hidden rounded-xl border-[1.5px] bg-white focus-within:border-[#6E00E0] focus-within:shadow-[0_0_0_4px_rgba(110,0,224,.12)] ${border(err)}`}>
        <span className="grid h-full place-items-center border-r border-[#E7E1F1] bg-[#F7F5FB] px-3 text-[15px] font-bold text-[#3E3851]">+91</span>
        <input id={id} type="tel" inputMode="numeric" autoComplete={auto} placeholder="10-digit mobile" value={value}
          aria-invalid={!!err} aria-describedby={err ? id + '-err' : undefined}
          onChange={(e) => onChange(cleanPhone(e.target.value))}
          className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-[16px] text-[#1D1530] outline-none placeholder:text-[#757088]" />
      </div>
      {errText(id, err)}
    </div>
  );
}
function Needs({ value, onPick }: { value: Need; onPick: (n: Need) => void }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-[14px] font-semibold text-[#3E3851]">Your friend needs help with <span className="font-medium text-[#655F78]">(optional)</span></legend>
      <div className="flex flex-wrap gap-2">
        {NEEDS.map(([k, label]) => {
          const on = value === k;
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => onPick(k)}
              className={`min-h-[44px] cursor-pointer rounded-full border-[1.5px] px-3.5 text-[14px] font-bold sm:min-h-[40px] ${on ? 'border-[#2A0C5E] bg-[#2A0C5E] text-white' : 'border-[#D6C8F3] bg-white text-[#2A0C5E] hover:border-[#6E00E0]'}`}>
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
const Highlight = ({ children, className }: { children: ReactNode; className: string }) => (
  <span className={`-ml-1 px-1 leading-[1.02] ${className}`} style={{ background: 'linear-gradient(180deg, transparent 60%, #FFD66B 60%, #FFD66B 90%, transparent 90%)' }}>{children}</span>
);

/* ---------- side panel (PC) and banner (tablet, phone form) ---------- */
function Panel() {
  return (
    <div className="relative hidden w-[340px] flex-none overflow-hidden bg-[#C29FFA] lg:block">
      <img src={IMG + 'refer-student.jpg'} alt="" className="absolute bottom-0 left-0 block h-auto w-[340px]" />
      <div className="relative z-[1] px-7 pt-[34px]">
        <p className="m-0 text-[38px] font-extrabold leading-[1.05] tracking-[-0.025em] text-[#2A0C5E]">Refer &amp; Earn</p>
        <p className="mt-2 flex items-baseline gap-2 font-extrabold tracking-[-0.02em] text-[#6E00E0]">
          <span className="text-[22px]">up to</span><Highlight className="text-[54px]">₹5,000</Highlight>
        </p>
        <p className="mt-3 max-w-[250px] text-[15px] font-medium leading-[1.45] text-[#3B2370]">for every friend whose education loan is disbursed.</p>
      </div>
      <img src={IMG + 'reward-airpods.png'} alt="" className="sc-rf-flo absolute bottom-[296px] right-3 z-[1] h-[92px] w-[92px] drop-shadow-[0_12px_14px_rgba(42,12,94,.28)]" />
      <img src={IMG + 'reward-iphone.png'} alt="" className="sc-rf-flo2 absolute bottom-[186px] right-3 z-[1] h-[76px] w-[76px] drop-shadow-[0_12px_14px_rgba(42,12,94,.28)]" />
      <img src={IMG + 'reward-cash.png'} alt="" className="sc-rf-flo absolute bottom-[112px] right-4 z-[1] h-16 w-16 drop-shadow-[0_12px_14px_rgba(42,12,94,.28)]" />
    </div>
  );
}
function Banner() {
  return (
    <div className={`relative mb-3 h-[120px] overflow-hidden rounded-[20px] bg-[#C29FFA] sm:mb-[22px] sm:h-[204px] lg:hidden`}>
      <img src={IMG + 'refer-student.jpg'} alt=""
        className="absolute -right-6 -top-[153px] block h-auto w-[198px] sm:-right-[60px] sm:-top-[221px] sm:w-[300px]"
        style={{ WebkitMaskImage: 'linear-gradient(to right, transparent 0, #000 44px)', maskImage: 'linear-gradient(to right, transparent 0, #000 44px)' }} />
      <div className="relative z-[1] px-4 py-[22px] sm:px-7 sm:py-[30px]">
        <p className="m-0 text-[24px] font-extrabold leading-[1.05] tracking-[-0.025em] text-[#2A0C5E] sm:text-[34px]">Refer &amp; Earn</p>
        <p className="mt-1.5 flex items-baseline gap-1.5 font-extrabold tracking-[-0.02em] text-[#6E00E0]">
          <span className="text-[15px] sm:text-[20px]">up to</span><Highlight className="text-[36px] sm:text-[52px]">₹5,000</Highlight>
        </p>
        <p className="mt-2.5 hidden max-w-[300px] text-[15px] font-medium leading-[1.45] text-[#3B2370] sm:block">for every friend whose education loan is disbursed.</p>
      </div>
      <img src={IMG + 'reward-airpods.png'} alt="" className="sc-rf-flo absolute right-[18px] top-[26px] z-[1] h-[42px] w-[42px] drop-shadow-[0_10px_12px_rgba(42,12,94,.28)] sm:right-6 sm:top-9 sm:h-[60px] sm:w-[60px]" />
    </div>
  );
}

/* ---------- popup ---------- */
export function ReferPopup() {
  const isPhone = useIsPhone();
  const [view, setView] = useState<View>('closed');
  const [f, setF] = useState<Form>(() => blank());
  const [err, setErr] = useState<Errors>({});
  const [step, setStep] = useState<1 | 2>(1);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<{ yFirst: string; fFirst: string; fPhone: string; wa: string } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  /* open from any "Refer a Friend" button; pre-fill "your details" if the visitor asked us to remember them */
  useEffect(() => {
    const onOpen = () => {
      opener.current = document.activeElement as HTMLElement | null;
      const saved = readVisitor();
      setF((x) => (x.yName || x.yPhone || !saved ? x : { ...x, yName: saved.name, yPhone: saved.phone }));
      setErr({}); setFailed(false); setStep(1);
      setView('form');
    };
    window.addEventListener(REFER_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(REFER_OPEN_EVENT, onOpen);
  }, []);

  const close = useCallback(() => {
    if (view === 'sent') { setF((x) => blank({ yName: x.yName, yPhone: x.yPhone })); setStep(1); setDone(null); }
    setView('closed');
    setErr({}); setFailed(false); setSending(false);
    setTimeout(() => opener.current?.focus?.({ preventScroll: true }), 0);
  }, [view]);

  /* while open: lock scroll, move focus in, keep Tab inside, Esc closes */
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
  }, [isOpen, view, step]);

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

  const set = <K extends keyof Form>(k: K) => (v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    if (k in err) setErr((x) => { const y = { ...x }; delete y[k as Key]; return y; });
  };
  const focusFirst = (er: Errors) => {
    const k = (['fName', 'fPhone', 'yName', 'yPhone', 'ok'] as const).find((x) => er[x]);
    if (k) setTimeout(() => document.getElementById('rf-' + k.toLowerCase())?.focus(), 0);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    const v: Form = { ...f, fName: f.fName.trim().replace(/\s+/g, ' '), yName: f.yName.trim().replace(/\s+/g, ' ') };
    if (isPhone && step === 1) {
      const er = checkFriend(v);
      setErr(er);
      if (Object.keys(er).length) focusFirst(er); else setStep(2);
      return;
    }
    const er = { ...checkFriend(v), ...checkYou(v) };
    if (Object.keys(er).length) {
      setErr(er);
      if (isPhone && (er.fName || er.fPhone)) setStep(1);
      focusFirst(er);
      return;
    }
    setErr({}); setFailed(false); setSending(true);
    try {
      await sendReferral(v);
      snoozeAutoOpen(); // they just gave us their number – don't follow up with the call-back popup
      const msg = `Hi ${first(v.fName)}, I have referred you to Students Choice for free education loan guidance. Their loan expert will call you soon on this number. – ${first(v.yName)}`;
      setDone({ yFirst: first(v.yName), fFirst: first(v.fName), fPhone: v.fPhone, wa: `https://wa.me/91${v.fPhone}?text=${encodeURIComponent(msg)}` });
      setView('sent');
    } catch (ex) {
      const x = ex as { rejected?: boolean; message?: string };
      const m = x.rejected ? x.message ?? '' : '';
      const key: Key | null = !m.startsWith('Please') && !m.includes('same') ? null
        : m.includes('friend’s full name') ? 'fName' : m.includes('for your friend') ? 'fPhone'
        : m.includes('your full name') ? 'yName' : m.includes('mobile') || m.includes('same') ? 'yPhone' : null;
      if (key) {
        setErr({ [key]: key === 'fPhone' ? 'Please enter a valid 10-digit mobile number.' : m });
        if (isPhone && (key === 'fName' || key === 'fPhone')) setStep(1);
        focusFirst({ [key]: m });
      } else setFailed(true);
    } finally {
      setSending(false);
    }
  }

  function another() {
    setF((x) => blank({ yName: x.yName, yPhone: x.yPhone }));
    setErr({}); setFailed(false); setStep(1); setDone(null);
    setView('form');
  }

  if (!isOpen) return null;

  const showFriend = !isPhone || step === 1;
  const showYou = !isPhone || step === 2;
  const titleId = view === 'sent' ? 'rf-title-done' : view === 'terms' ? 'rf-terms-title' : 'rf-title';
  const footer = 'sticky bottom-0 -mx-5 bg-white px-5 pb-4 pt-3 sm:-mx-[30px] sm:px-[30px] sm:pb-[22px] sm:pt-3.5 lg:-mx-8 lg:px-8 lg:pb-6';
  const waUs = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent('Hi Students Choice Team, I want to refer a friend for an education loan.')}`;

  return (
    <div className="sc-cb-overlay fixed inset-0 z-[130] flex items-end justify-center bg-[rgba(23,8,52,.62)] font-sans text-[#1D1530] antialiased sm:items-center sm:p-8"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={dialogRef} id="sc-rf-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}
        className="sc-cb-dialog relative flex max-h-[94dvh] w-full overflow-hidden rounded-t-[24px] bg-white shadow-[0_40px_80px_-30px_rgba(23,8,52,.7)] sm:max-h-[calc(100dvh-64px)] sm:w-[640px] sm:rounded-[28px] lg:min-h-[min(640px,calc(100dvh-64px))] lg:w-[880px]">
        <Panel />
        <div className="relative flex min-h-0 min-w-0 flex-auto flex-col">
          <div className="min-h-0 flex-auto overflow-y-auto px-5 pt-2.5 sm:px-[30px] sm:pt-7 lg:px-8 lg:pt-[26px]">
            {isPhone && <div aria-hidden="true" className="mx-auto mb-3.5 h-[5px] w-11 rounded-full bg-[#D6C8F3]" />}
            {/* banner: tablet always, phone only on the form (PC has the side panel) */}
            {(view === 'form' || !isPhone) && <Banner />}

            {view === 'form' && (
              <div className="flex flex-col gap-3 sm:gap-[18px]">
                {!isPhone ? (
                  <>
                    <div className="pr-[52px]">
                      <h2 id="rf-title" ref={titleRef} tabIndex={-1} className="m-0 text-[26px] font-extrabold leading-[1.2] tracking-[-0.01em] text-[#1D1530]">Refer a friend now</h2>
                      <p className="mt-1.5 text-[15px] leading-normal text-[#655F78]">They get free expert loan help – you get rewarded.</p>
                    </div>
                    <ol className="m-0 flex list-none justify-between gap-3 rounded-2xl border border-[#EDE4FB] bg-[#F7F3FF] px-4 py-3">
                      {REWARDS.map((r) => (
                        <li key={r.b} className="flex items-center gap-2.5">
                          <img src={IMG + r.img} alt="" className="block h-[46px] w-[46px] flex-none" />
                          <span className="flex flex-col">
                            <b className="whitespace-nowrap text-[15px] leading-[1.2] text-[#1D1530]">{r.b}</b>
                            <span className="whitespace-nowrap text-[12.5px] leading-[1.35] text-[#655F78]">{r.s}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </>
                ) : (
                  <>
                    <ol className="m-0 grid list-none grid-cols-3 gap-1 rounded-2xl border border-[#EDE4FB] bg-[#F7F3FF] px-1.5 py-2">
                      {REWARDS.map((r) => (
                        <li key={r.b} className="flex flex-col items-center text-center">
                          <img src={IMG + r.img} alt="" className="mb-0.5 block h-[34px] w-[34px]" />
                          <b className="whitespace-nowrap text-[13.5px] leading-[1.25] text-[#1D1530]">{r.bPhone ?? r.b}</b>
                          <span className="whitespace-nowrap text-[11.5px] leading-[1.35] text-[#655F78]">{r.s}</span>
                        </li>
                      ))}
                    </ol>
                    <div>
                      <div className="flex items-baseline justify-between gap-3">
                        <h2 id="rf-title" ref={titleRef} tabIndex={-1} className="m-0 text-[18px] font-extrabold leading-[1.3] text-[#1D1530]">Refer a friend</h2>
                        <span className="text-[13px] font-bold text-[#655F78]">Step {step} of 2</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EEE8F8]" role="progressbar" aria-label={step === 1 ? 'Your friend' : 'Your details'} aria-valuemin={1} aria-valuemax={2} aria-valuenow={step}>
                        <div className="h-full rounded-full bg-[#6E00E0] transition-[width] duration-300" style={{ width: step === 1 ? '50%' : '100%' }} />
                      </div>
                    </div>
                  </>
                )}

                <form onSubmit={submit} noValidate className="flex flex-col gap-[18px]">
                  <div className="grid grid-cols-1 gap-x-7 gap-y-5 sm:grid-cols-2">
                    {showFriend && (
                      <fieldset className="m-0 min-w-0 border-0 p-0">
                        <legend className="sr-only">Your friend</legend>
                        <div className="flex flex-col gap-3">
                          <NameField id="rf-fname" label="Friend’s full name" placeholder="Your friend’s name" auto="off" value={f.fName} err={err.fName} onChange={set('fName')} />
                          <PhoneField id="rf-fphone" label="Friend’s mobile number" auto="off" value={f.fPhone} err={err.fPhone} onChange={set('fPhone')} />
                          {isPhone && <Needs value={f.need} onPick={set('need')} />}
                        </div>
                      </fieldset>
                    )}
                    {showYou && (
                      <fieldset className="m-0 min-w-0 border-0 p-0">
                        <legend className="sr-only">Your details</legend>
                        <div className="flex flex-col gap-3">
                          <NameField id="rf-yname" label="Your full name" placeholder="Your name" auto="name" value={f.yName} err={err.yName} onChange={set('yName')} />
                          <PhoneField id="rf-yphone" label="Your mobile number" auto="tel-national" value={f.yPhone} err={err.yPhone} onChange={set('yPhone')} />
                        </div>
                      </fieldset>
                    )}
                  </div>
                  {!isPhone && <Needs value={f.need} onPick={set('need')} />}
                  {showYou && (
                    <div>
                      <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-normal text-[#3E3851]">
                        <input id="rf-ok" type="checkbox" checked={f.ok} onChange={(e) => set('ok')(e.target.checked)}
                          aria-invalid={!!err.ok} aria-describedby={err.ok ? 'rf-ok-err' : undefined}
                          className="mt-px h-5 w-5 flex-none accent-[#6E00E0]" />
                        <span>My friend has agreed to share their details, and I accept the{' '}
                          <button type="button" onClick={() => setView('terms')}
                            className="cursor-pointer border-0 bg-transparent p-0 font-bold text-[#6E00E0] underline underline-offset-2">referral terms</button>.</span>
                      </label>
                      {errText('rf-ok', err.ok)}
                    </div>
                  )}

                  <div className={`${footer} flex flex-col gap-2.5`}>
                    {failed && (
                      <p role="alert" className="m-0 text-center text-[13.5px] font-semibold text-[#B3261E]">
                        Couldn’t send. Please try again{' '}or <a href={waUs} target="_blank" rel="noopener" className="font-bold text-[#0B7A43] underline">WhatsApp us</a>.
                      </p>
                    )}
                    <div className="flex gap-2.5">
                      {isPhone && step === 2 && (
                        <button type="button" onClick={() => { setStep(1); setErr({}); }}
                          className="inline-flex min-h-[54px] flex-none cursor-pointer items-center gap-1.5 rounded-[14px] border-[1.5px] border-[#D6C8F3] bg-white px-[18px] text-[16px] font-bold text-[#2A0C5E]">
                          <IArrowL />Back
                        </button>
                      )}
                      <button type="submit" disabled={sending}
                        className="inline-flex min-h-[54px] flex-auto cursor-pointer items-center justify-center gap-2.5 rounded-[14px] border-0 bg-[#6E00E0] text-[17px] font-bold text-white shadow-[0_14px_28px_-16px_rgba(110,0,224,.9)] hover:bg-[#5200B0] disabled:cursor-wait disabled:opacity-90">
                        {sending ? <><ISpin />Sending…</> : isPhone && step === 1 ? <>Next<IArrowR /></> : <>Send referral<ISend /></>}
                      </button>
                    </div>
                    <p className="m-0 flex items-center justify-center gap-2 text-center text-[13px] leading-[1.4] text-[#655F78]"><IGift />Free for your friend · Reward after loan disbursal</p>
                  </div>
                </form>
              </div>
            )}

            {view === 'terms' && (
              <div className="flex flex-col gap-3.5">
                <div className="flex items-center gap-3 pr-[52px]">
                  <button type="button" aria-label="Back to the form" onClick={() => setView('form')}
                    className="grid h-11 w-11 flex-none cursor-pointer place-items-center rounded-xl border border-[#E7E1F1] bg-white text-[#2A0C5E]"><IArrowL s={20} /></button>
                  <h2 id="rf-terms-title" ref={titleRef} tabIndex={-1} className="m-0 text-[22px] font-extrabold leading-[1.25] text-[#1D1530]">Referral terms</h2>
                </div>
                <ol className="m-0 flex list-decimal flex-col gap-2.5 pl-[22px] text-[14px] leading-[1.55] text-[#3E3851]">
                  {TERMS.map((t) => <li key={t}>{t}</li>)}
                  <li>Questions? Write to <a href="mailto:info@studentschoice.in" className="font-semibold text-[#6E00E0]">info@studentschoice.in</a> or call <a href="tel:+919801821680" className="whitespace-nowrap font-semibold text-[#6E00E0]">+91 98018 21680</a>, Monday to Saturday, 10 am – 7 pm.</li>
                </ol>
                <div className={`${footer} border-t border-[#EEE8F8]`}>
                  <button type="button" onClick={() => setView('form')}
                    className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border-0 bg-[#6E00E0] text-[16px] font-bold text-white hover:bg-[#5200B0]">
                    <IArrowL />Back to the form
                  </button>
                </div>
              </div>
            )}

            {view === 'sent' && done && (
              <div role="status" className="flex flex-col gap-4 pb-[22px] sm:pb-[30px]">
                <span className="sc-pop grid h-16 w-16 place-items-center rounded-full bg-[#E8F6EE] text-[#0B7A43]"><ICheck /></span>
                <div className="pr-[52px]">
                  <h2 id="rf-title-done" ref={titleRef} tabIndex={-1} className="m-0 text-[24px] font-extrabold leading-[1.2] text-[#1D1530] sm:text-[26px]">Thank you, {done.yFirst}! Referral sent.</h2>
                  <p className="mt-2 text-[16px] leading-[1.6] text-[#3E3851]">Our loan expert will call {done.fFirst} on <b className="whitespace-nowrap text-[#1D1530]">+91 {fmtPhone(done.fPhone)}</b> – Monday to Saturday, 10 am – 7 pm.</p>
                </div>
                <div className="flex items-start gap-3 rounded-2xl border border-[#E7E1F1] bg-[#F7F3FF] px-4 py-3.5 text-[15px] leading-normal text-[#3E3851]">
                  <img src={IMG + 'reward-cash.png'} alt="" className="-my-1 -ml-1 block h-10 w-10 flex-none" />
                  <span>You earn <b className="text-[#1D1530]">₹5,000</b> once {done.fFirst}’s education loan is disbursed. Refer more friends to unlock AirPods, an iPhone or a laptop.</span>
                </div>
                <a href={done.wa} target="_blank" rel="noopener"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-[14px] bg-[#0B7A43] text-[16px] font-bold text-white no-underline hover:bg-[#096b3a] hover:text-white">
                  <IChat /><span>Let {done.fFirst} know on WhatsApp</span>
                </a>
                <button type="button" onClick={another}
                  className="inline-flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-[#D6C8F3] bg-white text-[16px] font-bold text-[#2A0C5E]">
                  <IUserPlus />Refer another friend
                </button>
                <button type="button" onClick={close}
                  className="min-h-[44px] cursor-pointer border-0 bg-transparent p-0 text-[15px] font-bold text-[#6E00E0] underline underline-offset-[3px]">Done</button>
              </div>
            )}
          </div>
        </div>
        <button type="button" aria-label="Close" onClick={close}
          className="absolute right-3.5 top-3.5 z-[2] grid h-11 w-11 cursor-pointer place-items-center rounded-xl border border-[#E7E1F1] bg-white text-[#3E3851] hover:bg-[#F7F3FF]"><IClose /></button>
      </div>
    </div>
  );
}
