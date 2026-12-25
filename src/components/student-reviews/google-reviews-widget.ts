/* Students Choice: "What Students Say About Us!", Google reviews in a purple box.

   - Asks /api/google-reviews (our own server route) for the reviews of the New Delhi office when the
     section comes near the screen, so new 4- and 5-star Google reviews appear on the website by themselves.
   - layout 'lanes' (default): a white bar with Google's rating, review count and buttons, and below it two
     lanes of review cards that move slowly sideways, one left and one right.
     layout 'wall': the rating card on the left and two columns of cards drifting up and down beside it.
   - Pointing at the cards, focusing one, an open review or the Pause button stops them; with "reduce
     motion" switched on they stand still. On phones the cards sit in one row that moves on by itself and
     can be swiped.
   - Each card shows up to 8 lines of the review; "Read more" opens the rest. Lender logo, loan amount and
     days to disbursal show only where the team has added that student's real details.

   renderGoogleReviewsShell() returns the HTML to show first (works on the server too);
   mountGoogleReviews() loads the reviews and adds the behaviour, and returns a clean-up function. */

import type { PublicReview, ReviewsPayload } from '../../lib/google-reviews.types';

export interface LoanDetails {
  lender?: string; // a key of `lenders`, e.g. "axis"
  loanAmount?: string; // "₹55 Lakhs"
  disbursedIn?: string; // "12 days"
}

/* Real loan details for a student whose Google review is shown. Add only with the student's OK. */
export interface ReviewExtra extends LoanDetails {
  reviewer: string; // the name exactly as it shows on Google
}

/* A testimonial a real student gave Students Choice directly (not on Google), shared with permission. */
export interface SiteTestimonial extends LoanDetails {
  name: string;
  detail?: string; // "MS in Computer Science, Canada"
  text: string;
  photo?: string;
}

export interface GoogleReviewsOptions {
  endpoint?: string | null; // null: don't ask the server (use `data`)
  data?: ReviewsPayload | null; // reviews you already have (the preview page uses this)
  testimonials?: SiteTestimonial[];
  extras?: ReviewExtra[];
  lenders?: Record<string, { name: string; logo: string }>;
  links?: { readAll?: string | null; write?: string | null };
  minReviewsForRating?: number; // show the rating once Google has at least this many reviews
  office?: string; // "New Delhi office"
  maxLines?: number; // lines of review text on a card before "Read more"
  intervalMs?: number; // phones: time each card stays before the row moves on
  layout?: Layout; // 'lanes' (default) or 'wall'
  connected?: boolean; // false: Google isn't set up, so show the short bar at once instead of grey loading cards
}

export type Layout = 'lanes' | 'wall';

type Item =
  | { kind: 'google'; r: PublicReview; extra?: LoanDetails }
  | { kind: 'story'; t: SiteTestimonial; i: number }
  | { kind: 'ask' };
type Mode = 'lanes' | 'drift' | 'still' | 'rail';
interface Links { readAll: string | null; write: string | null }

const DEFAULTS = {
  endpoint: '/api/google-reviews',
  minReviewsForRating: 1,
  office: 'New Delhi office',
  maxLines: 8,
  intervalMs: 5000,
  layout: 'lanes' as Layout,
};
const STILL_MAX = { lanes: 6, wall: 4 }; // cards shown when the cards stand still
const SPEED = [14, 11]; // wall: speed of the two columns, pixels a second
const LANE_SPEED = [24, 20]; // lanes: speed of the two lanes, pixels a second

const ICON = {
  ext: '<svg class="gr-ext" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5h5v5M19 5l-8.5 8.5M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5h3v14h-3zM13.5 5h3v14h-3z" fill="currentColor"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z" fill="currentColor"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6.5 6.5 11 11m0-11-11 11" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>',
};

let uid = 0;

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

function avatar(name: string, photo?: string): string {
  const initial = esc((name.trim().replace(/^\W+/, '').charAt(0) || '?').toUpperCase());
  return photo
    ? `<span class="gr-av" data-initial="${initial}"><img src="${esc(photo)}" alt="" width="50" height="50" loading="lazy" referrerpolicy="no-referrer"></span>`
    : `<span class="gr-av" aria-hidden="true">${initial}</span>`;
}

function stars(value: number, cls = 'gr-s'): string {
  const v = Math.max(0, Math.min(5, value));
  return `<span class="${cls}" role="img" aria-label="${v} out of 5 stars"><i style="width:${(v / 5) * 100}%"></i></span>`;
}

function ago(iso?: string): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  const units: [string, number][] = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
  ];
  for (const [unit, size] of units) {
    const n = Math.floor(s / size);
    if (n >= 1) return n === 1 ? `a ${unit} ago` : `${n} ${unit}s ago`;
  }
  return 'today';
}

function paragraphs(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((part) => `<p>${esc(part).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

const hasLoan = (d?: LoanDetails) => !!d && !!(d.lender || d.loanAmount || d.disbursedIn);

/* ---------- cards ---------- */

function loanFoot(d: LoanDetails, o: GoogleReviewsOptions, side: string): string {
  const lender = d.lender ? o.lenders?.[d.lender] : undefined;
  const logo = lender
    ? `<img class="gr-lender" src="${esc(lender.logo)}" alt="${esc(lender.name)}" height="36" loading="lazy">`
    : '<span></span>';
  const chips = [
    d.loanAmount ? `<span class="gr-chip">Loan Amount: ${esc(d.loanAmount)}</span>` : '',
    d.disbursedIn ? `<span class="gr-chip gr-chip--green">Disbursed in ${esc(d.disbursedIn)}</span>` : '',
  ].join('');
  return `<div class="gr-lender-row">${logo}${side}</div>${chips ? `<div class="gr-chips">${chips}</div>` : ''}`;
}

function googleCard(r: PublicReview, extra: LoanDetails | undefined, o: GoogleReviewsOptions, readAll: string | null): string {
  const name = r.authorUrl
    ? `<a class="gr-name" href="${esc(r.authorUrl)}" target="_blank" rel="noopener nofollow">${esc(r.author)}</a>`
    : `<span class="gr-name">${esc(r.author)}</span>`;
  const when = r.relativeTime || ago(r.time);
  const link = r.reviewUrl || readAll;
  const read = link
    ? `<a class="gr-read" href="${esc(link)}" target="_blank" rel="noopener" aria-label="Read ${esc(r.author)}'s review on Google">Read on Google</a>`
    : '';
  const text = r.note
    ? `<p class="gr-text gr-text--note">${esc(r.note)}</p>`
    : `<p class="gr-text">${r.excerpt ? `“${esc(r.text)} …”` : esc(r.text)}</p>${r.excerpt ? '' : '<button type="button" class="gr-more" hidden>Read more</button>'}`;
  const foot = hasLoan(extra) ? loanFoot(extra!, o, read) : `<div class="gr-src-row"><span class="gr-chip">Google review</span>${read}</div>`;
  return `<article class="gr-card" data-id="${esc(r.id)}">
<header class="gr-card-head">${avatar(r.author, r.authorPhoto)}<div class="gr-who">${name}<span class="gr-sub">${when ? `<time${r.time ? ` datetime="${esc(r.time)}"` : ''}>${esc(when)}</time>` : 'On Google'}</span></div></header>
${stars(r.rating)}${text}${r.translated ? '<p class="gr-tr">Translated by Google</p>' : ''}
<footer class="gr-card-foot">${foot}</footer>
</article>`;
}

function storyCard(t: SiteTestimonial, i: number, o: GoogleReviewsOptions): string {
  const foot = hasLoan(t)
    ? loanFoot(t, o, '<span class="gr-shared">Shared with us</span>')
    : '<div class="gr-src-row"><span class="gr-chip">Shared with us</span></div>';
  return `<article class="gr-card" data-id="story-${i}">
<header class="gr-card-head">${avatar(t.name, t.photo)}<div class="gr-who"><span class="gr-name">${esc(t.name)}</span>${t.detail ? `<span class="gr-sub">${esc(t.detail)}</span>` : ''}</div></header>
${stars(5)}<p class="gr-text">${esc(t.text)}</p><button type="button" class="gr-more" hidden>Read more</button>
<footer class="gr-card-foot">${foot}</footer>
</article>`;
}

function askCard(write: string): string {
  return `<article class="gr-card gr-card--ask" data-id="ask">
<p class="gr-ask-title">Did we help with your loan or admission?</p>
<p class="gr-ask-text">Tell other students how it went. It takes a minute on Google.</p>
<a class="gr-btn gr-btn--primary" href="${esc(write)}" target="_blank" rel="noopener">Write a review</a>
</article>`;
}

const skeleton = () =>
  '<div class="gr-card gr-card--skel" aria-hidden="true"><span class="gr-sk gr-sk--av"></span><span class="gr-sk"></span><span class="gr-sk"></span><span class="gr-sk gr-sk--short"></span></div>';

/* ---------- the rating card ---------- */

function actions(links: Links, readLabel: string): string {
  const write = links.write ? `<a class="gr-btn gr-btn--primary" href="${esc(links.write)}" target="_blank" rel="noopener">Write a review</a>` : '';
  const read = links.readAll
    ? `<a class="gr-btn gr-btn--ghost" href="${esc(links.readAll)}" target="_blank" rel="noopener">${esc(readLabel)}${ICON.ext}</a>`
    : '';
  return write || read ? `<div class="gr-actions">${write}${read}</div>` : '';
}

function summaryLoading(links: Links): string {
  return `<div class="gr-sum-main"><p class="gr-src">Rating on Google</p><div class="gr-skel" aria-hidden="true"><span></span><span></span></div></div>${actions(links, 'Read all reviews on Google')}`;
}

function summaryAsk(links: Links): string {
  return `<div class="gr-sum-main"><p class="gr-src">Google reviews</p><p class="gr-lead">Did Students Choice help with your loan or admission? Your review helps the next student decide.</p></div>${actions(links, 'Read our reviews on Google')}`;
}

function summaryRating(p: ReviewsPayload, links: Links, o: GoogleReviewsOptions, aboutId: string, stories: boolean, loans: boolean): string {
  const rating = p.rating ?? 0;
  const total = p.total ?? 0;
  const faces = p.recent.length
    ? `<ul class="gr-faces" aria-label="Recent reviewers">${p.recent
        .slice(0, 4)
        .map((f) => `<li title="${esc(f.name)}">${avatar(f.name, f.photo)}<span class="gr-sr">${esc(f.name)}</span></li>`)
        .join('')}</ul>`
    : '';
  const more = [
    stories ? 'Cards marked “Shared with us” are stories students gave us directly.' : '',
    loans ? 'Lender and loan details come from our records, shown with the student’s OK.' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<div class="gr-sum-main"><p class="gr-src">Rating on Google</p>
<div class="gr-score"><span class="gr-num">${rating.toFixed(1)}</span>${stars(rating, 'gr-stars')}</div>
<div class="gr-count-row"><p class="gr-count">${total} ${total === 1 ? 'review' : 'reviews'}, ${esc(o.office ?? DEFAULTS.office)}</p>${faces}</div></div>
${actions(links, 'Read all reviews on Google')}
<div class="gr-sum-foot"><p class="gr-notice">${esc(p.notice)}${more ? ` ${esc(more)}` : ''} <button type="button" class="gr-about" aria-expanded="false" aria-controls="${aboutId}">About these reviews</button></p>
<div class="gr-about-panel" id="${aboutId}" hidden><p>Reviews come straight from Google and are not edited. Google checks for and removes fake content, but it doesn't verify every review.</p></div>
${p.attribution === 'Google Maps' ? '<p class="gr-attr">Google Maps</p>' : ''}</div>`;
}

/* ---------- HTML shown first ---------- */

export function renderGoogleReviewsShell(options: GoogleReviewsOptions = {}): string {
  const o = { ...DEFAULTS, ...options };
  const links = { readAll: o.links?.readAll ?? null, write: o.links?.write ?? null };
  const intro = o.testimonials?.length
    ? `Reviews from our ${o.office} on Google, and stories our students shared with us.`
    : `Reviews from our ${o.office} on Google.`;
  const waiting = o.connected !== false;
  const solo = !waiting && !o.testimonials?.length;
  return `<div class="gr-in" style="--gr-lines:${Math.max(3, Math.round(o.maxLines))}">
<h2 class="gr-title" id="gr-title">What <span>Students Say</span> About Us!</h2>
<p class="gr-intro">${esc(intro)}</p>
<div class="gr-box gr-box--${o.layout === 'wall' ? 'wall' : 'lanes'}${solo ? ' is-solo' : ''}"><aside class="gr-summary" data-state="${waiting ? 'loading' : 'ask'}" aria-label="Our Google rating">${waiting ? summaryLoading(links) : summaryAsk(links)}</aside>
<div class="gr-wall" data-mode="still"><div class="gr-cols">${skeleton()}${skeleton()}${o.layout === 'wall' ? '' : skeleton()}</div>
<div class="gr-wall-foot"><div class="gr-railbar" aria-hidden="true" hidden><i></i></div><button type="button" class="gr-pause" aria-pressed="false" hidden>${ICON.pause}<span>Pause</span></button></div></div></div>
</div>`;
}

/* ---------- behaviour ---------- */

export function mountGoogleReviews(root: HTMLElement, options: GoogleReviewsOptions = {}): () => void {
  const o = { ...DEFAULTS, ...options };
  const q = <T extends Element>(sel: string) => root.querySelector(sel) as T | null;
  const box = q<HTMLElement>('.gr-box');
  const summary = q<HTMLElement>('.gr-summary');
  const wall = q<HTMLElement>('.gr-wall');
  const colsEl = q<HTMLElement>('.gr-cols');
  const pauseBtn = q<HTMLButtonElement>('.gr-pause');
  const railbar = q<HTMLElement>('.gr-railbar');
  const railfill = q<HTMLElement>('.gr-railbar i');
  if (!box || !summary || !wall || !colsEl || !pauseBtn || !railbar || !railfill) return () => {};

  const ac = new AbortController();
  const signal = ac.signal;
  const on = (t: EventTarget, type: string, fn: (e: Event) => void, opts: AddEventListenerOptions = {}) =>
    t.addEventListener(type, fn, { ...opts, signal });
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phone = window.matchMedia('(max-width: 699px)');
  const testimonials = o.testimonials ?? [];
  const extras = new Map((o.extras ?? []).map((x) => [norm(x.reviewer), x]));
  const aboutId = `gr-about-${++uid}`;
  let cardEls: HTMLElement[] = [];
  let items = new Map<string, Item>();
  let lastLinks: Links = { readAll: o.links?.readAll ?? null, write: o.links?.write ?? null };
  let mode: Mode | null = null;
  const lanesLayout = o.layout !== 'wall';
  let laneCover = Infinity; // lanes: widest screen the lanes can fill without a gap
  let tooFew = false; // the cards don't fill the wall, so it stands still
  let loaded = false;
  let starsIO: IntersectionObserver | null = null;
  let dialog: HTMLDialogElement | null = null;
  // phones: reasons the row should not move on by itself
  let userPaused = false;
  let touching = false;
  let inView = false;
  let lastHand = 0;
  let selfScroll = 0;

  function render(p: ReviewsPayload | null) {
    const links = { readAll: p?.links?.readAll ?? o.links?.readAll ?? null, write: p?.links?.write ?? o.links?.write ?? null };
    lastLinks = links;
    tooFew = false;
    const showRating = !!p && p.connected && p.rating != null && (p.total ?? 0) >= o.minReviewsForRating;

    const list: Item[] = [
      ...(p?.reviews ?? []).map((r): Item => ({ kind: 'google', r, extra: extras.get(norm(r.author)) })),
      ...testimonials.map((t, i): Item => ({ kind: 'story', t, i })),
    ];
    const loans = list.some((it) => it.kind === 'google' && hasLoan(it.extra));
    if (list.length && showRating && links.write) list.push({ kind: 'ask' });

    summary!.dataset.state = showRating ? 'rating' : 'ask';
    summary!.innerHTML = showRating ? summaryRating(p!, links, o, aboutId, testimonials.length > 0, loans) : summaryAsk(links);

    items = new Map();
    const html = list
      .map((it) => {
        if (it.kind === 'google') {
          items.set(it.r.id, it);
          return googleCard(it.r, it.extra, o, links.readAll);
        }
        if (it.kind === 'story') {
          items.set(`story-${it.i}`, it);
          return storyCard(it.t, it.i, o);
        }
        return askCard(links.write as string);
      })
      .join('');
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    cardEls = Array.from(tmp.children) as HTMLElement[];
    box!.classList.toggle('is-solo', cardEls.length === 0);
    layout(true);
    watchStars();
  }

  /* ----- placing the cards ----- */

  function wantedMode(): Mode {
    if (phone.matches) return 'rail';
    if (reduce.matches || tooFew || cardEls.length < 4) return 'still';
    return lanesLayout ? 'lanes' : 'drift';
  }

  // A card's stand-in for the endless loop: seen, but skipped by keyboards and screen readers.
  function copyOf(card: Element): HTMLElement {
    const copy = card.cloneNode(true) as HTMLElement;
    copy.classList.add('is-copy');
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
    copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    return copy;
  }

  // lanes: each lane holds its cards as often as needed to fill the screen, then all of that once more,
  // so moving it by half its width loops without a jump
  function buildLanes() {
    const sets: HTMLElement[][] = [[], []];
    cardEls.forEach((card, i) => sets[i % 2]?.push(card));
    const tracks = sets.map((set) => {
      const lane = document.createElement('div');
      lane.className = 'gr-lane';
      const track = document.createElement('div');
      track.className = 'gr-track';
      track.append(...set);
      lane.appendChild(track);
      colsEl!.appendChild(lane);
      return track;
    });
    requestAnimationFrame(() => {
      markLongText();
      const view = colsEl!.clientWidth;
      laneCover = Infinity;
      tracks.forEach((track, k) => {
        const set = sets[k] ?? [];
        const unit = Math.max(1, track.scrollWidth);
        const cardW = set[0]?.offsetWidth ?? 0;
        const reps = Math.max(1, Math.ceil((view + cardW) / unit));
        const copies: HTMLElement[] = [];
        for (let r = 1; r < reps * 2; r++) set.forEach((card) => copies.push(copyOf(card)));
        track.append(...copies);
        track.style.setProperty('--dur', `${Math.round((unit * reps) / (LANE_SPEED[k] ?? 20))}s`);
        laneCover = Math.min(laneCover, unit * reps - cardW);
      });
    });
  }

  function layout(force = false) {
    const next = wantedMode();
    if (!force && next === mode) return;
    mode = next;
    laneCover = Infinity;
    wall!.dataset.mode = mode;
    colsEl!.replaceChildren();
    colsEl!.scrollLeft = 0;
    colsEl!.scrollTop = 0;
    pauseBtn!.hidden = mode === 'still' || cardEls.length === 0 || (mode === 'rail' && reduce.matches);
    railbar!.hidden = mode !== 'rail' || cardEls.length < 2;

    if (mode === 'rail') {
      colsEl!.append(...cardEls);
      requestAnimationFrame(() => {
        markLongText();
        syncRailbar();
      });
      return;
    }
    if (mode === 'lanes') return buildLanes();
    if (mode === 'still' && lanesLayout) {
      colsEl!.append(...cardEls.slice(0, STILL_MAX.lanes));
      requestAnimationFrame(markLongText);
      return;
    }

    const shown = mode === 'still' ? cardEls.slice(0, STILL_MAX.wall) : cardEls;
    const tracks = [0, 1].map(() => {
      const col = document.createElement('div');
      col.className = 'gr-col';
      const track = document.createElement('div');
      track.className = 'gr-track';
      col.appendChild(track);
      colsEl!.appendChild(col);
      return track;
    });
    shown.forEach((card, i) => tracks[i % 2]?.appendChild(card));
    if (mode === 'still') {
      requestAnimationFrame(markLongText);
      return;
    }

    // drift: each column holds its cards twice, so moving it by half its height loops without a jump
    tracks.forEach((track) => Array.from(track.children).forEach((card) => track.appendChild(copyOf(card))));
    requestAnimationFrame(() => {
      markLongText();
      const halves = tracks.map((t) => t.scrollHeight / 2);
      if (Math.min(...halves) < colsEl!.clientHeight + 40) {
        tooFew = true;
        layout(true);
        return;
      }
      tracks.forEach((t, k) => t.style.setProperty('--dur', `${Math.round((halves[k] ?? 0) / (SPEED[k] ?? 12))}s`));
    });
  }

  function markLongText() {
    root.querySelectorAll<HTMLElement>('.gr-card').forEach((card) => {
      const text = card.querySelector<HTMLElement>('.gr-text');
      const more = card.querySelector<HTMLButtonElement>('.gr-more');
      if (text && more) more.hidden = text.scrollHeight <= text.clientHeight + 2;
    });
  }

  function syncRailbar() {
    if (mode !== 'rail' || railbar!.hidden) return;
    const total = colsEl!.scrollWidth;
    const shown = colsEl!.clientWidth;
    if (!total) return;
    railfill!.style.width = `${Math.min(100, (shown / total) * 100)}%`;
    railfill!.style.transform = `translateX(${(colsEl!.scrollLeft / shown) * 100}%)`;
  }

  /* ----- phones: the row moves on by itself ----- */

  const stepSize = () => {
    const s = Array.from(colsEl!.children) as HTMLElement[];
    const [a, b] = s;
    return a && b ? b.offsetLeft - a.offsetLeft : colsEl!.clientWidth;
  };
  const timer = window.setInterval(() => {
    if (mode !== 'rail' || reduce.matches || userPaused || touching || !inView || document.hidden || dialog?.open) return;
    if (colsEl!.matches(':focus-within') || Date.now() - lastHand < o.intervalMs + 1500) return;
    if (colsEl!.scrollWidth <= colsEl!.clientWidth + 4) return;
    selfScroll = Date.now() + 1200;
    const atEnd = colsEl!.scrollLeft + colsEl!.clientWidth >= colsEl!.scrollWidth - 4;
    if (atEnd) colsEl!.scrollTo({ left: 0, behavior: 'smooth' });
    else colsEl!.scrollBy({ left: stepSize(), behavior: 'smooth' });
  }, o.intervalMs);

  on(colsEl, 'pointerdown', (e) => {
    if ((e as PointerEvent).pointerType !== 'mouse') touching = true;
  });
  const release = () => {
    if (touching) {
      touching = false;
      lastHand = Date.now();
    }
  };
  on(colsEl, 'pointerup', release);
  on(colsEl, 'pointercancel', release);
  on(colsEl, 'scroll', () => {
    if (mode === 'rail' && Date.now() > selfScroll) lastHand = Date.now();
    syncRailbar();
  }, { passive: true });

  function setPaused(paused: boolean) {
    userPaused = paused;
    wall!.classList.toggle('is-paused', paused);
    pauseBtn!.setAttribute('aria-pressed', String(paused));
    pauseBtn!.setAttribute('aria-label', paused ? 'Start moving the reviews' : 'Stop moving the reviews');
    pauseBtn!.innerHTML = `${paused ? ICON.play : ICON.pause}<span>${paused ? 'Play' : 'Pause'}</span>`;
  }
  on(pauseBtn, 'click', () => setPaused(!userPaused));
  setPaused(false);

  /* ----- the stars fill once when the rating comes into view ----- */

  function watchStars() {
    starsIO?.disconnect();
    const row = summary!.querySelector<HTMLElement>('.gr-stars');
    const fill = row?.querySelector<HTMLElement>('i');
    if (!row || !fill || reduce.matches) return;
    const width = fill.style.width;
    let first = true;
    // Empties the stars only if they are out of sight when the rating arrives, so they are never seen empty.
    starsIO = new IntersectionObserver((entries) => {
      const en = entries[entries.length - 1];
      if (!en) return;
      if (first) {
        first = false;
        if (en.isIntersecting) starsIO?.disconnect();
        else {
          fill.style.transition = 'none';
          fill.style.width = '0%';
        }
        return;
      }
      if (en.intersectionRatio >= 0.5) {
        starsIO?.disconnect();
        void fill.offsetWidth;
        fill.style.transition = 'width 1.1s cubic-bezier(.2,.8,.2,1) .15s';
        fill.style.width = width;
      }
    }, { threshold: [0, 0.5] });
    starsIO.observe(row);
  }

  /* ----- full review ----- */

  function openDialog(id: string) {
    const it = items.get(id);
    if (!it || it.kind === 'ask') return;
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'gr-dialog';
      dialog.addEventListener('click', (e) => {
        const t = e.target as Element;
        if (t === dialog || t.closest('.gr-d-close')) dialog!.close();
      }, { signal });
      dialog.addEventListener('close', () => wall!.classList.remove('is-reading'), { signal });
      document.body.appendChild(dialog);
    }
    let inner: string;
    if (it.kind === 'google') {
      const r = it.r;
      const when = r.relativeTime || ago(r.time);
      const link = r.reviewUrl || lastLinks.readAll;
      inner = `<header class="gr-card-head">${avatar(r.author, r.authorPhoto)}<div class="gr-who"><span class="gr-name" id="gr-d-name">${esc(r.author)}</span><span class="gr-sub">${when ? esc(when) : 'On Google'}</span></div></header>
${stars(r.rating)}<div class="gr-d-text">${paragraphs(r.text)}</div>${r.translated ? '<p class="gr-tr">Translated by Google</p>' : ''}
${r.reply ? `<div class="gr-reply"><p class="gr-reply-k">Reply from Students Choice</p>${paragraphs(r.reply.text)}</div>` : ''}
<footer class="gr-d-foot"><span>Google review</span>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">Read on Google${ICON.ext}</a>` : ''}</footer>`;
    } else {
      const t = it.t;
      inner = `<header class="gr-card-head">${avatar(t.name, t.photo)}<div class="gr-who"><span class="gr-name" id="gr-d-name">${esc(t.name)}</span>${t.detail ? `<span class="gr-sub">${esc(t.detail)}</span>` : ''}</div></header>
${stars(5)}<div class="gr-d-text">${paragraphs(t.text)}</div><footer class="gr-d-foot"><span>Shared with us</span></footer>`;
    }
    dialog.setAttribute('aria-labelledby', 'gr-d-name');
    dialog.innerHTML = `<div class="gr-d-in"><button type="button" class="gr-d-close" aria-label="Close">${ICON.close}</button>${inner}</div>`;
    wall!.classList.add('is-reading');
    dialog.showModal();
    if (!reduce.matches) {
      dialog.animate([{ opacity: 0, transform: 'translateY(12px) scale(.98)' }, { opacity: 1, transform: 'none' }], {
        duration: 260,
        easing: 'cubic-bezier(.2,.8,.2,1)',
      });
    }
  }

  on(root, 'click', (e) => {
    const t = e.target as Element;
    const more = t.closest('.gr-more');
    if (more) {
      const id = more.closest<HTMLElement>('.gr-card')?.dataset.id;
      if (id) openDialog(id);
      return;
    }
    const about = t.closest<HTMLButtonElement>('.gr-about');
    if (about) {
      const panel = root.querySelector<HTMLElement>(`#${about.getAttribute('aria-controls')}`);
      const open = about.getAttribute('aria-expanded') !== 'true';
      about.setAttribute('aria-expanded', String(open));
      if (panel) panel.hidden = !open;
    }
  });

  // A Google profile photo that fails to load is replaced by the reviewer's initial.
  on(root, 'error', (e) => {
    const img = e.target as HTMLElement;
    if (img.tagName !== 'IMG' || !img.parentElement?.classList.contains('gr-av')) return;
    const av = img.parentElement;
    av.textContent = av.dataset.initial ?? '';
  }, { capture: true });

  /* ----- loading ----- */

  async function load() {
    if (loaded) return;
    loaded = true;
    if (o.data !== undefined || !o.endpoint) return render(o.data ?? null);
    const ctl = new AbortController();
    const stop = window.setTimeout(() => ctl.abort(), 9000);
    signal.addEventListener('abort', () => ctl.abort());
    try {
      const res = await fetch(o.endpoint, { signal: ctl.signal, headers: { Accept: 'application/json' } });
      const json = (await res.json()) as ReviewsPayload;
      if (!signal.aborted) render(res.ok && json.connected ? json : null);
    } catch {
      if (!signal.aborted) render(null);
    } finally {
      window.clearTimeout(stop);
    }
  }

  const near = new IntersectionObserver((entries) => {
    if (entries.some((en) => en.isIntersecting)) {
      near.disconnect();
      void load();
    }
  }, { rootMargin: '400px 0px' });
  near.observe(root);

  const seen = new IntersectionObserver((entries) => {
    for (const en of entries) {
      inView = en.isIntersecting;
      wall!.classList.toggle('is-off', !en.isIntersecting);
    }
  });
  seen.observe(wall);

  let measure = 0;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(measure);
    measure = requestAnimationFrame(() => {
      if (mode === 'lanes' && colsEl!.clientWidth > laneCover) return layout(true);
      markLongText();
      syncRailbar();
    });
  });
  ro.observe(colsEl);
  on(phone, 'change', () => {
    tooFew = false;
    layout(true);
  });
  on(reduce, 'change', () => layout(true));
  document.fonts?.ready.then(() => {
    if (!signal.aborted) markLongText();
  });

  // Until Google's answer arrives, the real testimonials (if there are any) show in place of the grey cards.
  if (testimonials.length) {
    const first = document.createElement('div');
    first.innerHTML = testimonials.map((t, i) => storyCard(t, i, o)).join('');
    cardEls = Array.from(first.children) as HTMLElement[];
    testimonials.forEach((t, i) => items.set(`story-${i}`, { kind: 'story', t, i }));
    layout(true);
  }

  return () => {
    ac.abort();
    window.clearInterval(timer);
    near.disconnect();
    seen.disconnect();
    starsIO?.disconnect();
    ro.disconnect();
    cancelAnimationFrame(measure);
    dialog?.remove();
  };
}
