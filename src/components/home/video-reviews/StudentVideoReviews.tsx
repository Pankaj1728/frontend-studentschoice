'use client';

/* Students Choice – "Student video reviews" section for the home page.
   Mouse: pointing at a video plays it silently; a click plays it from the start with sound; a second click pauses.
   Touch: a tap plays it with sound; a second tap pauses. Keyboard: Tab to a video, Enter or Space plays or pauses.
   Only one video plays at a time. Videos load only when the section comes near the screen.
   With an empty list the section renders nothing, so no sample content can reach the live site. */

import { useEffect, useRef } from 'react';
import { openCallbackPopup } from '@/components/callback/open';
import './student-video-reviews.css';

export type VideoReview = {
  id: string;        // unique, e.g. "aditi-ms-usa"
  name: string;      // the student's name, exactly as they agreed to show it
  detail: string;    // e.g. "MS in Data Science · USA"
  flag?: string;     // flag file name in /img/flags, e.g. "us"
  mp4: string;       // e.g. "/videos/reviews/aditi.mp4" (H.264 + AAC, "faststart")
  webm?: string;     // optional VP9 version of the same video
  poster: string;    // e.g. "/videos/reviews/aditi.webp" (720 × 1280)
  duration?: string; // e.g. "0:45"
};

type Props = { reviews: VideoReview[] };

const PlayIcon = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" /></svg>
);
const MutedIcon = () => (
  <svg className="vr-off" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="m22 9-6 6" /><path d="m16 9 6 6" /></svg>
);
const SoundIcon = () => (
  <svg className="vr-on" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M19 5a10 10 0 0 1 0 14" /></svg>
);
const Arrow = ({ left }: { left?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{left ? <path d="m15 18-6-6 6-6" /> : <path d="m9 18 6-6-6-6" />}</svg>
);

export function StudentVideoReviews({ reviews }: Props) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!rootRef.current) return;
    return initVideoReviews(rootRef.current);
  }, [reviews]);

  if (!reviews.length) return null;

  return (
    <section className="vr" aria-labelledby="vr-title" ref={rootRef}>
      <div className="vr-in">
        <div className="vr-head">
          <div>
            <p className="vr-eyebrow">Student video reviews</p>
            <h2 className="vr-title" id="vr-title">Hear it from our students</h2>
            <p className="vr-intro">
              Students we helped with their education loan and admission, in their own words.{' '}
              <span className="vr-hint-mouse">Point at a video to preview it, click to watch with sound.</span>
              <span className="vr-hint-touch">Tap a video to watch it with sound.</span>
            </p>
          </div>
          <div className="vr-arrows">
            <button className="vr-arrow" type="button" data-vr-prev aria-label="Previous videos"><Arrow left /></button>
            <button className="vr-arrow" type="button" data-vr-next aria-label="Next videos"><Arrow /></button>
          </div>
        </div>

        <div className="vr-rail">
          {reviews.map((r) => (
            <button key={r.id} className="vr-card" type="button" data-state="idle" aria-pressed="false"
              aria-label={`Video review: ${r.name}, ${r.detail}`}>
              <video muted playsInline preload="none" data-poster={r.poster}>
                {r.webm && <source data-src={r.webm} type="video/webm" />}
                <source data-src={r.mp4} type="video/mp4" />
              </video>
              {r.duration && <span className="vr-time">{r.duration}</span>}
              <span className="vr-sound" aria-hidden="true"><MutedIcon /><SoundIcon /></span>
              <span className="vr-play" aria-hidden="true"><PlayIcon /></span>
              <span className="vr-shade" aria-hidden="true" />
              <span className="vr-meta">
                <span className="vr-name">{r.name}</span>
                <span className="vr-detail">
                  {r.flag && <img src={`/img/flags/${r.flag}.svg`} alt="" width={20} height={15} />}
                  {r.detail}
                </span>
              </span>
              <span className="vr-bar" aria-hidden="true" />
            </button>
          ))}
        </div>

        <div className="vr-foot">
          <p>Have questions about your own loan or admission? Your first counselling call is free.</p>
          {/* Opens the site's call-back popup (CallbackPopup); /contact-us is only the no-JS fallback. */}
          <a className="vr-cta" href="/contact-us" data-open="callback"
            onClick={(e) => { e.preventDefault(); openCallbackPopup(); }}>
            Book free counselling
          </a>
        </div>
      </div>
    </section>
  );
}

function initVideoReviews(root: HTMLElement): () => void {
  const rail = root.querySelector<HTMLElement>('.vr-rail')!;
  const cards = Array.from(root.querySelectorAll<HTMLButtonElement>('.vr-card'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let active: HTMLButtonElement | null = null;
  const observers: IntersectionObserver[] = [];

  const videoOf = (card: HTMLElement) => card.querySelector('video')!;

  const load = (card: HTMLElement) => {
    const v = videoOf(card);
    if (v.dataset.loaded) return v;
    if (v.dataset.poster) v.poster = v.dataset.poster;
    v.querySelectorAll<HTMLSourceElement>('source[data-src]').forEach((s) => { s.src = s.dataset.src!; });
    v.preload = 'metadata';
    v.load();
    v.dataset.loaded = '1';
    return v;
  };

  const setState = (card: HTMLElement, state: 'idle' | 'preview' | 'playing' | 'paused') => {
    card.dataset.state = state;
    card.setAttribute('aria-pressed', state === 'playing' ? 'true' : 'false');
  };

  const stop = (card: HTMLButtonElement, reset: boolean) => {
    const v = videoOf(card);
    v.pause();
    v.muted = true;
    if (reset) {
      try { v.currentTime = 0; } catch { /* not loaded yet */ }
      card.style.setProperty('--p', '0');
    }
    setState(card, reset ? 'idle' : 'paused');
    if (active === card) active = null;
  };

  const start = (card: HTMLButtonElement, withSound: boolean, fromStart: boolean) => {
    if (active && active !== card) stop(active, true);
    const v = load(card);
    if (fromStart) { try { v.currentTime = 0; } catch { /* not loaded yet */ } }
    v.muted = !withSound;
    v.loop = !withSound; // a silent preview repeats; a video with sound plays once
    active = card;
    setState(card, withSound ? 'playing' : 'preview');
    v.play().catch(() => {
      if (active !== card) return;
      if (withSound) { // the browser refused sound: play silently instead
        v.muted = true;
        setState(card, 'preview');
        v.play().catch(() => stop(card, true));
      } else {
        stop(card, true); // silent play refused too (e.g. power saving)
      }
    });
  };

  const onEnter = (e: PointerEvent) => {
    const card = e.currentTarget as HTMLButtonElement;
    if (e.pointerType !== 'mouse' || reduceMotion) return;
    if (card.dataset.state === 'idle') start(card, false, true);
  };
  const onLeave = (e: PointerEvent) => {
    const card = e.currentTarget as HTMLButtonElement;
    if (e.pointerType !== 'mouse') return;
    if (card.dataset.state === 'preview') stop(card, true);
  };
  const onClick = (e: MouseEvent) => {
    const card = e.currentTarget as HTMLButtonElement;
    const s = card.dataset.state;
    if (s === 'playing') stop(card, false);
    else start(card, true, s !== 'paused'); // from a preview or idle: start over with sound
  };

  const unbind: Array<() => void> = [];
  cards.forEach((card) => {
    const v = videoOf(card);
    setState(card, 'idle');
    const onTime = () => { if (v.duration) card.style.setProperty('--p', (v.currentTime / v.duration).toFixed(4)); };
    const onEnded = () => { if (!v.loop) stop(card, true); };
    card.addEventListener('pointerenter', onEnter);
    card.addEventListener('pointerleave', onLeave);
    card.addEventListener('click', onClick);
    v.addEventListener('timeupdate', onTime);
    v.addEventListener('ended', onEnded);
    unbind.push(() => {
      card.removeEventListener('pointerenter', onEnter);
      card.removeEventListener('pointerleave', onLeave);
      card.removeEventListener('click', onClick);
      v.removeEventListener('timeupdate', onTime);
      v.removeEventListener('ended', onEnded);
    });
  });

  const near = new IntersectionObserver((entries) => {
    if (entries.some((en) => en.isIntersecting)) { cards.forEach(load); near.disconnect(); }
  }, { rootMargin: '400px 0px' });
  near.observe(root);
  const inView = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (!en.isIntersecting && en.target === active) stop(en.target as HTMLButtonElement, false); });
  }, { threshold: 0.35 });
  cards.forEach((c) => inView.observe(c));
  observers.push(near, inView);

  const onHidden = () => { if (document.hidden && active) stop(active, false); };
  document.addEventListener('visibilitychange', onHidden);

  const prev = root.querySelector<HTMLButtonElement>('[data-vr-prev]');
  const next = root.querySelector<HTMLButtonElement>('[data-vr-next]');
  const step = (dir: number) => {
    if (!cards.length) return;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
    rail.scrollBy({ left: dir * (cards[0].getBoundingClientRect().width + gap), behavior: reduceMotion ? 'auto' : 'smooth' });
  };
  const updateArrows = () => {
    if (!prev || !next) return;
    prev.disabled = rail.scrollLeft < 4;
    next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 4;
  };
  const goPrev = () => step(-1);
  const goNext = () => step(1);
  prev?.addEventListener('click', goPrev);
  next?.addEventListener('click', goNext);
  rail.addEventListener('scroll', updateArrows, { passive: true });
  window.addEventListener('resize', updateArrows);
  updateArrows();

  return () => {
    if (active) stop(active, false);
    observers.forEach((o) => o.disconnect());
    unbind.forEach((fn) => fn());
    document.removeEventListener('visibilitychange', onHidden);
    window.removeEventListener('resize', updateArrows);
    rail.removeEventListener('scroll', updateArrows);
    prev?.removeEventListener('click', goPrev);
    next?.removeEventListener('click', goNext);
  };
}
