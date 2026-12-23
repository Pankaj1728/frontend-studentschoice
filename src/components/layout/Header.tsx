'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { Burger, Drawer, Stack } from '@mantine/core';
import { useDisclosure, useWindowScroll } from '@mantine/hooks';
import { IconArrowRight } from '@tabler/icons-react';
import { useLeadForm } from '@/components/lead/LeadModal';
import { openCallbackPopup } from '@/components/callback/open';
import './study-abroad-menu.css';

/* ─── Icon helpers ───────────────────────────────────────────── */
const ChevronDown = ({ open }: { open?: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`inline-block ml-1 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

/* ─── Study Abroad menu data (desktop dropdown + phone drawer) ─── */
const studyAbroadGroups = [
  {
    id: 'popular',
    heading: 'Popular destinations',
    items: [
      { label: 'USA',       href: '/study-abroad/usa',         flag: 'us' },
      { label: 'UK',        href: '/study-abroad/uk',          flag: 'gb' },
      { label: 'Canada',    href: '/study-abroad/canada',      flag: 'ca' },
      { label: 'Australia', href: '/study-abroad/australia',   flag: 'au' },
    ],
  },
  {
    id: 'europe',
    heading: 'Europe',
    items: [
      { label: 'Germany',     href: '/study-abroad/germany',     flag: 'de' },
      { label: 'France',      href: '/study-abroad/france',      flag: 'fr' },
      { label: 'Ireland',     href: '/study-abroad/ireland',     flag: 'ie' },
      { label: 'Italy',       href: '/study-abroad/italy',       flag: 'it' },
      { label: 'Spain',       href: '/study-abroad/spain',       flag: 'es' },
      { label: 'Switzerland', href: '/study-abroad/switzerland', flag: 'ch' },
    ],
  },
  {
    id: 'asia',
    heading: 'Asia & others',
    items: [
      { label: 'Singapore',   href: '/study-abroad/singapore',   flag: 'sg' },
      { label: 'UAE',         href: '/study-abroad/uae',         flag: 'ae' },
      { label: 'New Zealand', href: '/study-abroad/new-zealand', flag: 'nz' },
      { label: 'India',       href: '/study-abroad/india',       flag: 'in' },
    ],
  },
];

const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
  </svg>
);

/** "Free counselling": opens the site's call-back popup; /contact-us is only the no-JS fallback. */
function counselling(e: React.MouseEvent, before?: () => void) {
  e.preventDefault();
  before?.();
  openCallbackPopup({ need: 'abroad' });
}

/* ─── Study Abroad dropdown (Desktop) ────────────────────────── */
function StudyAbroadMega() {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  const handleMouseEnter = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
  };

  const handleMouseLeave = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 300);
  };

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(false); btnRef.current?.focus(); } }}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center whitespace-nowrap text-black font-sans font-medium text-[15px] transition-colors hover:text-[#6E00E0] focus:outline-none focus-visible:text-[#6E00E0]"
        aria-expanded={open}
        aria-controls="study-abroad-menu"
      >
        Study Abroad
        <ChevronDown open={open} />
      </button>

      {/* Dropdown panel – flag + country name, no animation. Centred under the header bar
          (its positioned parent), so it stays on screen from 1024 px up. */}
      <div className="sa-menu absolute top-[calc(100%+12px)] left-1/2 -translate-x-1/2 z-50" id="study-abroad-menu" hidden={!open}>
        <div className="sa-body">
          <p className="sa-title">Explore study destinations</p>
          <div className="sa-cols">
            {studyAbroadGroups.map((g) => (
              <div key={g.id} className="sa-group" role="group" aria-labelledby={`sa-d-${g.id}`}>
                <p className="sa-group-title" id={`sa-d-${g.id}`}>{g.heading}</p>
                {g.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="sa-link"
                    aria-current={pathname === item.href ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    <span className="sa-flag"><img src={`/img/flags/${item.flag}.svg`} alt="" width={36} height={27} /></span>
                    {item.label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="sa-foot">
          <span><b>Not sure where to study?</b> We’ll help you decide.</span>
          <a className="sa-btn" href="/contact-us" data-open="callback" onClick={(e) => counselling(e, () => setOpen(false))}>
            Free counselling <ArrowIcon />
          </a>
        </div>
      </div>
    </div>
  );
}

/* ─── Mobile accordion ───────────────────────────────────────── */
function MobileAccordion({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-gray-100 pb-2">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center justify-between w-full text-xl font-bold text-gray-900 py-3 focus:outline-none"
      >
        {label}
        <ChevronDown open={open} />
      </button>
      {open && <div className="mt-1">{children}</div>}
    </div>
  );
}

/* ─── Main Header ────────────────────────────────────────────── */
export function Header() {
  const [opened, { toggle, close }] = useDisclosure(false);
  const [scroll] = useWindowScroll();
  const scrolled = (scroll.y ?? 0) > 8;
  const { open: openLead } = useLeadForm();
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 w-full pt-3 px-3 sm:px-4 lg:px-5">
      <div
        className={`relative max-w-[1480px] mx-auto rounded-2xl border border-gray-100 border-t-[3px] border-t-[#6E00E0] px-4 sm:px-6 lg:px-8 transition-all duration-300 ${
          scrolled
            ? 'bg-white/90 backdrop-blur-md shadow-[0_12px_40px_rgba(110,0,224,0.14)]'
            : 'bg-white shadow-[0_6px_24px_rgba(110,0,224,0.08)]'
        }`}
      >
        <div className="flex justify-between items-center h-20">

          {/* Logo */}
          <Link href="/" className="flex items-center">
            <img
              src="/assets/images/header-logo.png"
              alt="Student's Choice"
              className="h-16 md:h-20 w-auto object-contain"
            />
          </Link>

          {/* Right group: Nav + CTA */}
          <div className="hidden lg:flex items-center gap-6 xl:gap-8">
          <nav className="flex items-center gap-4 xl:gap-6">
            <StudyAbroadMega />
            <Link
              href="/beyond-rejection"
              className="relative whitespace-nowrap text-black font-sans font-medium text-[15px] transition-colors after:absolute after:bottom-[-4px] after:left-0 after:h-[2px] after:w-0 after:rounded-full after:bg-[#6E00E0] after:transition-[width] after:duration-300 hover:text-[#6E00E0] hover:after:w-full"
            >
              Beyond Rejection
            </Link>
            <Link
              href="/education-loan"
              className="relative whitespace-nowrap text-black font-sans font-medium text-[15px] transition-colors after:absolute after:bottom-[-4px] after:left-0 after:h-[2px] after:w-0 after:rounded-full after:bg-[#6E00E0] after:transition-[width] after:duration-300 hover:text-[#6E00E0] hover:after:w-full"
            >
              Education Loan
            </Link>
            <div className="flex flex-col items-center justify-center whitespace-nowrap cursor-default select-none">
              <span className="text-black font-sans font-medium text-[15px]">Tools</span>
              <span className="text-[10px] font-light text-gray-400 leading-none mt-0.5">Coming soon</span>
            </div>
            <Link
              href="/contact-us"
              className="relative whitespace-nowrap text-black font-sans font-medium text-[15px] transition-colors after:absolute after:bottom-[-4px] after:left-0 after:h-[2px] after:w-0 after:rounded-full after:bg-[#6E00E0] after:transition-[width] after:duration-300 hover:text-[#6E00E0] hover:after:w-full"
            >
              Contact Us
            </Link>
          </nav>

          {/* CTA */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() => openLead('Apply Now')}
              className="flex items-center gap-2 shrink-0 whitespace-nowrap bg-[#6E00E0] text-white font-semibold text-[14px] px-6 py-2.5 rounded-full shadow-[0_6px_20px_rgba(110,0,224,0.28)] hover:-translate-y-0.5 hover:shadow-[0_8px_26px_rgba(110,0,224,0.38)] transition-all"
            >
              Apply Now
              <IconArrowRight size={17} className="shrink-0" />
            </button>
          </div>
          </div>

          {/* Burger */}
          <Burger
            opened={opened}
            onClick={toggle}
            className="lg:hidden"
            size="sm"
            color="#6E00E0"
          />
        </div>
      </div>

      {/* Mobile Drawer */}
      <Drawer
        opened={opened}
        onClose={close}
        size="100%"
        padding="md"
        title={
          <img
            src="/assets/images/header-logo.png"
            alt="Student's Choice"
            className="h-16 w-auto object-contain"
          />
        }
        className="lg:hidden"
        zIndex={100}
      >
        <Stack gap="xs" mt="md">
          {/* Study Abroad accordion */}
          <MobileAccordion label="Study Abroad">
            <div className="sa-m">
              {studyAbroadGroups.map((g) => (
                <div key={g.id}>
                  <p className="sa-m-title" id={`sa-m-${g.id}`}>{g.heading}</p>
                  <div className="sa-m-grid" role="group" aria-labelledby={`sa-m-${g.id}`}>
                    {g.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={close}
                        className="sa-m-link"
                        aria-current={pathname === item.href ? 'page' : undefined}
                      >
                        <span className="sa-flag"><img src={`/img/flags/${item.flag}.svg`} alt="" width={32} height={24} /></span>
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <a className="sa-btn sa-m-btn" href="/contact-us" data-open="callback" onClick={(e) => counselling(e, close)}>
                Free counselling <ArrowIcon />
              </a>
            </div>
          </MobileAccordion>

          <Link
            href="/beyond-rejection"
            onClick={close}
            className="text-xl font-bold text-gray-900 border-b border-gray-100 pb-4 pt-2"
          >
            Beyond Rejection
          </Link>

          <Link
            href="/education-loan"
            onClick={close}
            className="text-xl font-bold text-gray-900 border-b border-gray-100 pb-4 pt-2"
          >
            Education Loan
          </Link>

          {/* Tools — coming soon (no inner pages) */}
          <div className="flex items-center justify-between text-xl font-bold text-gray-900 border-b border-gray-100 pb-4 pt-2">
            <span>Tools</span>
            <span className="text-[12px] font-light text-gray-400">Coming soon</span>
          </div>

          {/* Contact Us link */}
          <Link
            href="/contact-us"
            onClick={close}
            className="text-xl font-bold text-gray-900 border-b border-gray-100 pb-4 pt-2"
          >
            Contact Us
          </Link>

          <button
            onClick={() => { close(); openLead('Apply Now'); }}
            className="mt-4 flex items-center justify-center gap-2 bg-[#6E00E0] text-white font-bold h-14 rounded-xl shadow-[0_6px_20px_rgba(110,0,224,0.28)]"
          >
            Apply Now <IconArrowRight size={18} />
          </button>
        </Stack>
      </Drawer>
    </header>
  );
}
