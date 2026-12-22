'use client';

import { useEffect } from 'react';
import { openCallbackPopup } from '@/components/callback/open';

/**
 * Interactions for the country pages (/study-abroad/<slug>), ported from the hand-off script
 * (source/country-page.js) and written like UsaPageBehaviour: section tabs, the generic cost
 * calculator (calcStd), university filter, course / intake tabs, city map, document checklist,
 * FAQ search and the destinations scroller.
 * Every "form" button ([data-open]) opens the site's existing CallbackPopup, which saves the lead
 * and shows success only once it is saved. Header, footer, popup and back-to-top are the site's own.
 */
type Num = number;
type PerDeg<T> = T | Record<string, T>;
type Deg = { k: string; l: string; yrs?: string; t: PerDeg<Num>; note?: string };
type Area = { k: string; n: string; t?: PerDeg<PerDeg<Num>>; m: PerDeg<Num>; acc?: Record<string, Num>; once?: Num; only?: string; note?: string };
type Item = { l: string; v: Num; ug?: Num };
export type CalcData = {
  sym: string; loc?: string; fx: Num; fxMin: Num; fxMax: Num;
  degs: Deg[]; defDeg: string; types?: { k: string }[]; typesFor?: string[];
  areas: Area[]; accs?: { k: string }[]; months?: Num; yearly?: Item[]; once?: Item[];
  renew?: Num; ihs?: { year: Num; half: Num; extra: Num };
  after?: string; livingNote?: string; ownMin: Num; ownMax: Num; tuitionLabel?: string; livingLabel?: string;
};
type City = { k: string; n: string; s: string; u: string[]; v: string; i: string[]; tiles?: [string, string][]; dl?: string[]; img?: string; alt?: string; cr?: string };
export type CountryPageData = {
  slug: string; calc?: CalcData; unotes?: Record<string, string>; unoun?: [string, string];
  cities?: City[]; chkKey?: string;
};

/** "Where do you want to study?" choices in the call-back popup; any other country is "Other". */
const POPUP_COUNTRIES = ['uk', 'canada', 'germany', 'australia', 'ireland'];

export function CountryPageBehaviour({ data }: { data: CountryPageData }) {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>('.country-page');
    if (!page) return;
    const ac = new AbortController();
    const on = <K extends keyof HTMLElementEventMap>(el: EventTarget | null | undefined, ev: K | string, fn: (e: HTMLElementEventMap[K]) => void) =>
      el?.addEventListener(ev, fn as EventListener, { signal: ac.signal });
    const cleanups: (() => void)[] = [];

    const $$ = <T extends HTMLElement = HTMLElement>(s: string) => Array.from(page.querySelectorAll<T>(s));
    const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const num = (v: string) => { const n = parseFloat(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : NaN; };
    const fmtINR = (v: number) => (v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' crore' : '₹' + (v / 1e5).toFixed(1) + ' lakh');
    const setText = (id: string, t: string) => { const el = byId(id); if (el) el.textContent = t; };

    /* mobile tables: label each cell with its column heading */
    $$<HTMLTableCellElement>('.stack td:not([data-l])').forEach((c) => {
      let i = 0, p: Element | null = c;
      while ((p = p.previousElementSibling)) i += (p as HTMLTableCellElement).colSpan;
      c.dataset.l = c.closest('table')?.rows[0].cells[i]?.textContent || '';
    });

    /* ---------- form buttons → the site's call-back popup ---------- */
    const country = POPUP_COUNTRIES.includes(data.slug) ? data.slug : 'other';
    $$('[data-open]').forEach((el) => on(el, 'click', (e) => {
      e.preventDefault();
      const from = el.dataset.open;
      openCallbackPopup(from === 'loans' || from === 'calc' ? { need: 'loan', country } : { country });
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

    /* ---------- cost calculator: generic model (reads data.calc) ---------- */
    const K = data.calc;
    const areaSel = byId<HTMLSelectElement>('c-area'), accSel = byId<HTMLSelectElement>('c-acc'), durSel = byId<HTMLSelectElement>('c-dur');
    const ownIn = byId<HTMLInputElement>('c-own'), fxIn = byId<HTMLInputElement>('c-fx'), fundIn = byId<HTMLInputElement>('c-fund');
    if (K && byId('calc') && areaSel && durSel && ownIn && fundIn) {
      const S = { deg: K.defDeg, type: K.types && K.types.length ? K.types[0].k : '', durTouched: false };
      const money = (v: number) => K.sym + Math.round(v).toLocaleString(K.loc || 'en-GB');
      const pick = <T,>(o: PerDeg<T> | undefined, d: string): T => {
        if (o && typeof o === 'object') { const r = o as Record<string, T>; return r[d] ?? r.pg ?? r.ug ?? Object.values(r)[0]; }
        return o as T;
      };
      const run = () => {
        const deg = K.degs.find((d) => d.k === S.deg) || K.degs[0];
        const area = K.areas.find((a) => a.k === areaSel.value) || K.areas[K.areas.length - 1];
        const level = S.deg === 'ug' ? 'ug' : 'pg';
        const own = num(ownIn.value), ownOK = own >= K.ownMin && own <= K.ownMax;
        ownIn.closest('.fld')?.classList.toggle('bad', ownIn.value.trim() !== '' && !ownOK);
        // a university-level list carries its own fees
        const tuition = ownOK ? own : (area.t !== undefined ? pick<Num>(pick<PerDeg<Num>>(area.t, S.deg), S.type) : pick<Num>(deg.t, S.type));
        const typesBox = byId('c-types');   // a fee-type choice shows only where it changes the fee
        if (typesBox) {
          const at = area.t as Record<string, unknown> | undefined;
          typesBox.style.display = ((!K.typesFor || K.typesFor.includes(S.deg)) && (area.t === undefined || (at && typeof at[S.deg] === 'object'))) ? '' : 'none';
        }
        const acc = accSel && K.accs ? (K.accs.find((a) => a.k === accSel.value) || K.accs[0]) : null;
        const month = acc && area.acc ? area.acc[acc.k] : pick<Num>(area.m, level);
        const living = month * (K.months || 12);
        const yearly: [string, number][] = (K.yearly || []).map((x) => [x.l, x.ug !== undefined && S.deg === 'ug' ? x.ug : x.v]);
        const yrs = parseFloat(durSel.value) || 1;
        let onceTotal = (K.once || []).reduce((s, x) => s + x.v, 0) + (area.once || 0);   // some institutes add their own one-time fees
        if (K.ihs) {   // UK immigration health surcharge
          const L = yrs + K.ihs.extra / 12, full = Math.floor(L + 1e-9), part = L - full;
          onceTotal += K.ihs.year * full + (part > 1e-6 ? (part <= 0.5 ? K.ihs.half : K.ihs.year) : 0);
        }
        if (K.renew) onceTotal += K.renew * Math.max(0, Math.ceil(yrs - 1e-9) - 1);   // a visa renewed each year after the first
        const year = tuition + living + yearly.reduce((s, x) => s + x[1], 0), total = year * yrs + onceTotal;
        let fx = fxIn ? num(fxIn.value) : K.fx; if (!(fx >= K.fxMin && fx <= K.fxMax)) fx = K.fx;
        const r10 = (v: number) => Math.round(v / 10) * 10;
        setText('o-total-l', 'Estimated total for ' + yrs + ' year' + (yrs === 1 ? '' : 's'));
        setText('o-total', money(r10(total)));
        setText('o-total-inr', 'about ' + fmtINR(total * fx));
        setText('o-year', money(r10(year)) + ' a year');
        setText('o-year-inr', 'about ' + fmtINR(year * fx) + ' a year');
        setText('o-once', money(onceTotal));
        setText('o-once-inr', '₹' + Math.round(onceTotal * fx).toLocaleString('en-IN'));
        const parts: [string, number][] = [[K.tuitionLabel || 'Tuition & fees', tuition], [K.livingLabel || 'Living costs', living], ...yearly];
        const bars = byId('o-bars');
        if (bars) {
          bars.textContent = '';
          parts.forEach(([label, v]) => {
            const row = document.createElement('div'); row.className = 'obar';
            const a = document.createElement('span'); a.textContent = label;
            const tr = document.createElement('span'); tr.className = 'tr';
            const i = document.createElement('i'); i.style.width = (v / year * 100).toFixed(1) + '%'; tr.appendChild(i);
            const n = document.createElement('span'); n.className = 'n'; n.textContent = money(v < 1000 || Number.isInteger(v) ? v : r10(v));
            row.append(a, tr, n); bars.appendChild(row);
          });
        }
        const funds = num(fundIn.value), have = funds > 0 ? funds * 1e5 : 0, need = Math.max(0, total * fx - have);
        setText('o-loan-l', have ? 'After your ₹' + funds.toLocaleString('en-IN') + ' lakh, you may need to fund' : 'Total to fund (savings, scholarships or a loan)');
        setText('o-loan', need > 0 ? fmtINR(need) : 'Nothing more – your funds cover it');
        let note = ownOK ? 'Using your programme’s tuition. ' : (deg.note ? deg.note + ' ' : '');
        note += (area.note || K.livingNote || '') + (K.after ? ' ' + K.after : '');
        setText('o-note', note.trim());
      };
      const syncAreas = () => {   // institutes that teach only some degrees are hidden for the others
        let first: HTMLOptionElement | null = null, keep = false;
        Array.from(areaSel.options).forEach((o) => {
          const only = o.dataset.only, show = !only || only.split(' ').includes(S.deg);
          o.hidden = !show; o.disabled = !show;
          if (show && !first) first = o;
          if (show && o.selected) keep = true;
        });
        if (!keep && first) areaSel.value = (first as HTMLOptionElement).value;
      };
      const degBtns = $$('[data-deg]'), typeBtns = $$('[data-type]');
      degBtns.forEach((b) => on(b, 'click', () => {
        S.deg = b.dataset.deg!; degBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        if (!S.durTouched) { const d = K.degs.find((x) => x.k === S.deg); if (d && d.yrs) durSel.value = d.yrs; }
        syncAreas(); run();
      }));
      typeBtns.forEach((b) => on(b, 'click', () => { S.type = b.dataset.type!; typeBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); run(); }));
      on(durSel, 'change', () => { S.durTouched = true; run(); });
      [areaSel, accSel].forEach((el) => on(el, 'change', run));
      [ownIn, fxIn, fundIn].forEach((el) => on(el, 'input', run));
      syncAreas();
      run();
    }

    /* ---------- universities: filter + search ---------- */
    const uq = byId<HTMLInputElement>('uni-q'), uMore = byId('uni-more');
    if (uq && uMore) {
      const ucards = $$('.uni'), uchips = $$('#universities .utool .chip'), unotes = data.unotes || {};
      const [many, one] = data.unoun || ['universities', 'university'];
      const narrow = matchMedia('(max-width: 640px)');
      let uf = 'all', uAll = false;
      const filterUnis = () => {
        const q = uq.value.trim().toLowerCase(); let n = 0;
        ucards.forEach((c) => {
          const ok = (uf === 'all' || (c.dataset.tags || '').split(' ').includes(uf)) && (!q || (c.dataset.name || '').includes(q));
          c.hidden = !ok; if (ok) n++;
          c.classList.toggle('cut', ok && !uAll && narrow.matches && n > 6);
        });
        uMore.classList.toggle('on', !uAll && n > 6 && narrow.matches); uMore.textContent = 'Show all ' + n + ' ' + many;
        setText('uni-count', n === 1 ? 'Showing 1 ' + one : 'Showing ' + n + ' ' + many);
        setText('uni-note', unotes[uf] || '');
        const empty = byId('uni-empty'); if (empty) empty.style.display = n ? 'none' : 'block';
      };
      uchips.forEach((b) => on(b, 'click', () => { uf = b.dataset.f!; uchips.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); filterUnis(); }));
      on(uq, 'input', filterUnis);
      on(uMore, 'click', () => { uAll = true; filterUnis(); });
      narrow.addEventListener('change', filterUnis, { signal: ac.signal });
      on(byId('uni-reset'), 'click', () => {
        uq.value = ''; uf = 'all';
        uchips.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === 'all')));
        filterUnis(); uq.focus();
      });
      filterUnis();
    }

    /* ---------- tab groups (courses, intake plan, …) ---------- */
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
    $$('.tgroup').forEach((g) => tabGroup(Array.from(g.querySelectorAll<HTMLElement>('[role=tab]'))));

    /* ---------- cities: map pins + panel ---------- */
    const cities = data.cities;
    if (cities && byId('cpan')) {
      const cityBtns = $$('#pins .pin, #cities .clist .chip');
      const showCity = (k: string) => {
        const d = cities.find((c) => c.k === k); if (!d) return;
        cityBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
        const img = byId<HTMLImageElement>('cp-img'); if (img && d.img) { img.src = d.img; img.alt = d.alt || d.n; }
        setText('cp-name', d.n); setText('cp-state', d.s);
        (d.tiles || []).forEach((t, i) => { setText('cp-t' + i + 'v', t[0]); setText('cp-t' + i + 'l', t[1]); });
        (d.dl || []).forEach((r, i) => setText('cp-d' + i, r));
        setText('cp-unis', d.u.join(', ')); setText('cp-vibe', d.v);
        const ind = byId('cp-ind');
        if (ind) { ind.textContent = ''; d.i.forEach((x) => { const s = document.createElement('span'); s.className = 'tag'; s.textContent = x; ind.appendChild(s); }); }
        if (d.cr) setText('cp-cr', 'Photo: ' + d.cr);
      };
      cityBtns.forEach((b) => on(b, 'click', () => showCity(b.dataset.k!)));
    }

    /* ---------- visa / document checklist (saved on this device) ---------- */
    const chks = $$<HTMLInputElement>('[data-chk]');
    if (chks.length) {
      const KEY = data.chkKey || 'sc-' + data.slug + '-visa-checklist';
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
    }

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
  }, [data]);

  return null;
}
