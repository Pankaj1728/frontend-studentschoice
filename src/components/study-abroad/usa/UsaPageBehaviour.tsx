'use client';

import { useEffect } from 'react';
import { openCallbackPopup } from '@/components/callback/open';
import content from '@/data/usa-page-content.json';

/**
 * Interactions for the Study in the USA page (ported from the approved design's script):
 * section tabs, cost calculator, university filter, course / intake tabs, city map,
 * visa checklist, FAQ search and the destinations scroller.
 * Every "form" button ([data-open]) opens the site's existing CallbackPopup.
 * The site header, footer, call-back popup, floating button and back-to-top are the site's own.
 */
type Area = { k: string; n: string; rpp: number; f0: number; f2: number };
type City = { k: string; n: string; s: string; u: string[]; v: string; i: string[]; f0: number; f2: number; lvl: string; img: string; cr: string };
const D = content.costData as {
  cb: Record<'pub' | 'pri', { tuition: number; hf: number; books: number; transport: number; other: number }>;
  areas: Area[]; food: number; ship: { low: number; high: number }; once: { sevis: number; mrv: number }; mba: { low: number; high: number }; fx: number;
};
const CITIES = content.cities as City[];
const UNI_NOTES = content.uniNotes as Record<string, string>;

export function UsaPageBehaviour() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>('.usa-page');
    if (!page) return;
    const ac = new AbortController();
    const on = <K extends keyof HTMLElementEventMap>(el: EventTarget | null, ev: K | string, fn: (e: HTMLElementEventMap[K]) => void) =>
      el?.addEventListener(ev, fn as EventListener, { signal: ac.signal });
    const cleanups: (() => void)[] = [];

    const $$ = <T extends HTMLElement = HTMLElement>(s: string) => Array.from(page.querySelectorAll<T>(s));
    const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const num = (v: string) => { const n = parseFloat(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : NaN; };
    const fmt$ = (v: number) => '$' + Math.round(v).toLocaleString('en-US');
    const fmtINR = (v: number) => (v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' crore' : '₹' + (v / 1e5).toFixed(1) + ' lakh');
    const setText = (id: string, t: string) => { const el = byId(id); if (el) el.textContent = t; };

    /* mobile tables: label each cell with its column heading */
    $$<HTMLTableCellElement>('.stack td:not([data-l])').forEach((c) => {
      let i = 0, p: Element | null = c;
      while ((p = p.previousElementSibling)) i += (p as HTMLTableCellElement).colSpan;
      c.dataset.l = c.closest('table')?.rows[0].cells[i]?.textContent || '';
    });

    /* ---------- form buttons → the site's call-back popup ---------- */
    $$('[data-open]').forEach((el) => on(el, 'click', (e) => {
      e.preventDefault();
      const from = el.dataset.open;
      openCallbackPopup(from === 'loans' || from === 'calc' ? { need: 'loan' } : {});
    }));

    /* ---------- section tabs: highlight the section in view ---------- */
    const tabLinks = $$<HTMLAnchorElement>('#tabs a');
    let curTab: string | null = null;
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) curTab = en.target.id; });
      tabLinks.forEach((a) => {
        const isOn = a.getAttribute('href') === '#' + curTab;
        a.classList.toggle('on', isOn);
        if (isOn) {
          a.setAttribute('aria-current', 'true');
          const sc = a.parentElement!;
          sc.scrollTo({ left: a.offsetLeft - sc.clientWidth / 2 + a.clientWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
        } else a.removeAttribute('aria-current');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    tabLinks.map((a) => byId(a.getAttribute('href')!.slice(1))).forEach((s) => s && spy.observe(s));
    cleanups.push(() => spy.disconnect());

    /* ---------- cost calculator ---------- */
    const C = { deg: 'ms', type: 'pub' as 'pub' | 'pri', durTouched: false };
    const DEF_DUR: Record<string, string> = { ug: '4', ms: '2', mba: '2' };
    const areaSel = byId<HTMLSelectElement>('c-area'), accSel = byId<HTMLSelectElement>('c-acc'), durSel = byId<HTMLSelectElement>('c-dur');
    const ownIn = byId<HTMLInputElement>('c-own'), fxIn = byId<HTMLInputElement>('c-fx'), fundIn = byId<HTMLInputElement>('c-fund');
    const calc = () => {
      if (!areaSel || !accSel || !durSel || !ownIn || !fxIn || !fundIn) return;
      const cb = D.cb[C.type], area = D.areas.find((a) => a.k === areaSel.value) || D.areas[D.areas.length - 1], f = area.rpp / 100;
      const own = num(ownIn.value), ownOK = own >= 1000 && own <= 250000;
      ownIn.closest('.fld')?.classList.toggle('bad', ownIn.value.trim() !== '' && !ownOK);
      const tuition = ownOK ? own : (C.deg === 'mba' ? (D.mba.low + D.mba.high) / 2 : cb.tuition);
      const food = D.food * 9 * f;
      const living = accSel.value === 'campus' ? cb.hf * f : (accSel.value === 'shared' ? area.f2 / 2 * 9 + food : area.f0 * 9 + food);
      const other = cb.books + (cb.transport + cb.other) * f;
      const ins = (D.ship.low + D.ship.high) / 2;
      const year = tuition + living + other + ins, yrs = parseFloat(durSel.value) || 1, once = D.once.sevis + D.once.mrv, total = year * yrs + once;
      let fx = num(fxIn.value); if (!(fx >= 50 && fx <= 200)) fx = D.fx;
      const r10 = (v: number) => Math.round(v / 10) * 10;
      setText('o-total-l', 'Estimated total for ' + yrs + ' year' + (yrs === 1 ? '' : 's'));
      setText('o-total', fmt$(r10(total)));
      setText('o-total-inr', 'about ' + fmtINR(total * fx));
      setText('o-year', fmt$(r10(year)) + ' a year');
      setText('o-year-inr', 'about ' + fmtINR(year * fx) + ' a year');
      setText('o-once-inr', '₹' + Math.round(once * fx).toLocaleString('en-IN'));
      const parts: [string, number][] = [['Tuition & fees', tuition], [accSel.value === 'campus' ? 'Housing & food' : 'Rent & food', living], ['Books, travel', other], ['Health insurance', ins]];
      const bars = byId('o-bars');
      if (bars) {
        bars.textContent = '';
        parts.forEach(([label, v]) => {
          const row = document.createElement('div'); row.className = 'obar';
          const a = document.createElement('span'); a.textContent = label;
          const tr = document.createElement('span'); tr.className = 'tr';
          const i = document.createElement('i'); i.style.width = (v / year * 100).toFixed(1) + '%'; tr.appendChild(i);
          const n = document.createElement('span'); n.className = 'n'; n.textContent = fmt$(r10(v));
          row.append(a, tr, n); bars.appendChild(row);
        });
      }
      const funds = num(fundIn.value), have = funds > 0 ? funds * 1e5 : 0, need = Math.max(0, total * fx - have);
      setText('o-loan-l', have ? 'After your ₹' + funds.toLocaleString('en-IN') + ' lakh, you may need to fund' : 'Total to fund (savings, scholarships or a loan)');
      setText('o-loan', need > 0 ? fmtINR(need) : 'Nothing more – your funds cover it');
      const place = area.k === 'us' ? 'an average US city' : area.n.split('–').pop()!.trim();
      let note = ownOK ? 'Using your programme’s tuition. '
        : C.deg === 'ms' ? 'Tuition uses the ' + (C.type === 'pub' ? 'public' : 'private') + ' university average – enter your programme’s fee for a sharper estimate. '
        : C.deg === 'mba' ? 'MBA tuition is the midpoint of the top-30 US programmes ($82,734–$93,908). ' : '';
      note += 'Living costs cover a 9-month academic year in ' + place + '.';
      setText('o-note', note);
    };
    const degBtns = $$('[data-deg]'), typeBtns = $$('[data-type]');
    degBtns.forEach((b) => on(b, 'click', () => {
      C.deg = b.dataset.deg!; degBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      if (!C.durTouched && durSel) durSel.value = DEF_DUR[C.deg];
      calc();
    }));
    typeBtns.forEach((b) => on(b, 'click', () => { C.type = b.dataset.type as 'pub' | 'pri'; typeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); calc(); }));
    on(durSel, 'change', () => { C.durTouched = true; calc(); });
    [areaSel, accSel].forEach((el) => on(el, 'change', calc));
    [ownIn, fxIn, fundIn].forEach((el) => on(el, 'input', calc));
    calc();

    /* ---------- universities: filter + search ---------- */
    const uq = byId<HTMLInputElement>('uni-q'), ucards = $$('.uni'), uchips = $$('#universities .utool .chip'), uMore = byId('uni-more');
    const narrow = matchMedia('(max-width: 640px)');
    let uf = 'all', uAll = false;
    const filterUnis = () => {
      if (!uq || !uMore) return;
      const q = uq.value.trim().toLowerCase(); let n = 0;
      ucards.forEach((c) => {
        const ok = (uf === 'all' || (c.dataset.tags || '').split(' ').includes(uf)) && (!q || (c.dataset.name || '').includes(q));
        c.hidden = !ok; if (ok) n++;
        c.classList.toggle('cut', ok && !uAll && narrow.matches && n > 6);
      });
      uMore.classList.toggle('on', !uAll && n > 6); uMore.textContent = 'Show all ' + n + ' universities';
      setText('uni-count', n === 1 ? 'Showing 1 university' : 'Showing ' + n + ' universities');
      setText('uni-note', UNI_NOTES[uf] || '');
      const empty = byId('uni-empty'); if (empty) empty.style.display = n ? 'none' : 'block';
    };
    uchips.forEach((b) => on(b, 'click', () => { uf = b.dataset.f!; uchips.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); filterUnis(); }));
    on(uq, 'input', filterUnis);
    on(uMore, 'click', () => { uAll = true; filterUnis(); });
    narrow.addEventListener('change', filterUnis, { signal: ac.signal });
    on(byId('uni-reset'), 'click', () => {
      if (uq) uq.value = ''; uf = 'all';
      uchips.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === 'all')));
      filterUnis(); uq?.focus();
    });
    filterUnis();

    /* ---------- tab groups (courses, intake plan) ---------- */
    const tabGroup = (tabs: HTMLElement[]) => {
      const sel = (i: number, focus?: boolean) => {
        tabs.forEach((t, j) => {
          const isOn = i === j;
          t.setAttribute('aria-selected', String(isOn));
          if (t.hasAttribute('aria-pressed')) t.setAttribute('aria-pressed', String(isOn));
          t.tabIndex = isOn ? 0 : -1;
          const p = byId(t.getAttribute('aria-controls') || ''); if (p) p.hidden = !isOn;
        });
        if (focus) tabs[i].focus();
      };
      tabs.forEach((t, i) => {
        on(t, 'click', () => sel(i));
        on(t, 'keydown', (e) => {
          const n = tabs.length, k = (e as KeyboardEvent).key;
          if (k === 'ArrowRight') { e.preventDefault(); sel((i + 1) % n, true); }
          else if (k === 'ArrowLeft') { e.preventDefault(); sel((i - 1 + n) % n, true); }
          else if (k === 'Home') { e.preventDefault(); sel(0, true); }
          else if (k === 'End') { e.preventDefault(); sel(n - 1, true); }
        });
      });
    };
    tabGroup($$('#courses [role=tab]'));
    tabGroup($$('#intakes [role=tab]'));

    /* ---------- cities: map pins + panel ---------- */
    const cityBtns = $$('#pins .pin, #cities .clist .chip');
    const showCity = (k: string) => {
      const d = CITIES.find((c) => c.k === k); if (!d) return;
      cityBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
      const img = byId<HTMLImageElement>('cp-img'); if (img) { img.src = d.img; img.alt = d.n + ' skyline'; }
      setText('cp-name', d.n); setText('cp-state', d.s);
      setText('cp-f0', '$' + d.f0.toLocaleString('en-US'));
      setText('cp-f2', '$' + Math.round(d.f2 / 2).toLocaleString('en-US'));
      setText('cp-lvl', d.lvl); setText('cp-unis', d.u.join(', ')); setText('cp-vibe', d.v);
      const ind = byId('cp-ind');
      if (ind) { ind.textContent = ''; d.i.forEach((x) => { const s = document.createElement('span'); s.className = 'tag'; s.textContent = x; ind.appendChild(s); }); }
      setText('cp-cr', 'Photo: ' + d.cr);
    };
    cityBtns.forEach((b) => on(b, 'click', () => showCity(b.dataset.k!)));

    /* ---------- visa checklist (saved on this device) ---------- */
    const KEY = 'sc-usa-visa-checklist';
    const chks = $$<HTMLInputElement>('[data-chk]');
    let saved: Record<string, number> = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* storage unavailable */ }
    const chkCount = () => {
      const n = chks.filter((c) => c.checked).length;
      setText('chk-n', n + ' of ' + chks.length + ' ready');
      const bar = byId('chk-bar'); if (bar) bar.style.width = (n / chks.length * 100) + '%';
    };
    chks.forEach((c) => {
      if (saved[c.id]) c.checked = true;
      on(c, 'change', () => {
        const s: Record<string, number> = {}; chks.forEach((x) => { if (x.checked) s[x.id] = 1; });
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
        chkCount();
      });
    });
    chkCount();

    /* ---------- FAQ search ---------- */
    const faqs = $$<HTMLDetailsElement>('#faqlist details');
    on(byId('faq-q'), 'input', (e) => {
      const q = (e.target as HTMLInputElement).value.trim().toLowerCase(); let n = 0;
      faqs.forEach((d) => {
        const ok = !q || (d.textContent || '').toLowerCase().includes(q);
        d.hidden = !ok; if (ok) n++;
        if (q && ok) d.open = true; if (!q) d.open = false;
      });
      const none = byId('faq-none'); if (none) none.style.display = n ? 'none' : 'block';
    });

    /* ---------- destinations scroller ---------- */
    const dests = byId('dests');
    if (dests) {
      const step = () => Math.max(240, dests.clientWidth * 0.8);
      on(byId('d-prev'), 'click', () => dests.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }));
      on(byId('d-next'), 'click', () => dests.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }));
      on(dests, 'keydown', (e) => {
        const k = (e as KeyboardEvent).key;
        if (k === 'ArrowRight') { e.preventDefault(); dests.scrollBy({ left: step(), behavior: 'smooth' }); }
        if (k === 'ArrowLeft') { e.preventDefault(); dests.scrollBy({ left: -step(), behavior: 'smooth' }); }
      });
    }
    $$('[data-noop]').forEach((a) => on(a, 'click', (e) => e.preventDefault()));

    return () => { ac.abort(); cleanups.forEach((f) => f()); };
  }, []);

  return null;
}
