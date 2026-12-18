import type { ReactNode } from 'react';
import { IcChat } from './icons';

export const SC_PHONE = '+91 98018 21680';
export const SC_TEL = 'tel:+919801821680';
export const waLink = (text: string) => 'https://wa.me/919801821680?text=' + encodeURIComponent(text);
export const WA_EXPERT = waLink('Hi Students Choice, I just got my education loan report. Please call me.');
/** Same horizontal rhythm as the home page. */
export const CONTAINER = 'mx-auto max-w-7xl px-6 sm:px-10 lg:px-16';
export const CARD_SHADOW = 'shadow-[0_18px_40px_-28px_rgba(42,12,94,.35)]';

export function WaButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-[#0B7A43] px-[22px] text-base font-bold text-white hover:bg-[#096536]">
      <IcChat size={19} />{children}
    </a>
  );
}

export function SectionHead({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <>
      <p className="text-[13px] font-bold uppercase tracking-[0.08em] text-[#6E00E0]">{eyebrow}</p>
      <h2 className="mt-1.5 text-[26px] font-extrabold leading-tight tracking-[-0.01em] text-[#1D1530] md:text-[32px]">{title}</h2>
      {text && <p className="mt-2.5 max-w-[720px] text-[17px] leading-relaxed text-[#3E3851]">{text}</p>}
    </>
  );
}
