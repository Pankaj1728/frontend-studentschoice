'use client';

import { useSyncExternalStore } from 'react';
import { clearVisitor, readVisitor, saveVisitor, type Visitor } from './storage';

/* ---- remembered visitor, shared by every component that shows it ---- */
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let cache: { raw: string | null | undefined; v: Visitor | null } = { raw: undefined, v: null };

function snapshot(): Visitor | null {
  let raw: string | null = null;
  try { raw = localStorage.getItem('sc_visitor'); } catch { /* storage off */ }
  if (raw !== cache.raw) cache = { raw, v: readVisitor() };
  return cache.v;
}
function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === 'sc_visitor') l(); };
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage); };
}

export function useVisitor() {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
export const visitorStore = {
  save(v: Parameters<typeof saveVisitor>[0]) { saveVisitor(v); emit(); },
  clear() { clearVisitor(); emit(); },
};

/* ---- breakpoints: phone < 640 ≤ tablet < 1024 ≤ desktop ---- */
function useMedia(query: string, server: boolean) {
  return useSyncExternalStore(
    (l) => { const m = matchMedia(query); m.addEventListener('change', l); return () => m.removeEventListener('change', l); },
    () => matchMedia(query).matches,
    () => server,
  );
}
export const useIsPhone = () => !useMedia('(min-width: 640px)', true);
export const useIsDesktop = () => useMedia('(min-width: 1024px)', true);
