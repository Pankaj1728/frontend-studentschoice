'use client';

import type { ReportInput } from '@/lib/eligibility/report';

/**
 * Hand-off between the chat and the report page. The chat (an iframe on the
 * same origin) writes the student's answers here; the report page reads them.
 * sessionStorage keeps it to this browser tab and clears it when the tab closes.
 */
export const REPORT_KEY = 'sc-eligibility-report';
const statusKey = (id: string) => 'sc-eligibility-sent:' + id;

export function readReportRaw(): string | null {
  try { return sessionStorage.getItem(REPORT_KEY); } catch { return null; }
}

export function parseReport(raw: string | null): ReportInput | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as ReportInput;
    return r && r.reportId && r.contact?.name ? r : null;
  } catch { return null; }
}

export function wasSent(id: string): boolean {
  try { return sessionStorage.getItem(statusKey(id)) === '1'; } catch { return false; }
}

// One request per report, even if React mounts the page twice.
const inflight = new Map<string, Promise<void>>();

/** Resolves when the API confirms the lead is saved; rejects otherwise. */
export function submitLead(r: ReportInput): Promise<void> {
  const existing = inflight.get(r.reportId);
  if (existing) return existing;
  const p = (async () => {
    const res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...r, consent: true }),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean };
    if (!res.ok || !j.ok) throw new Error('Lead not saved (HTTP ' + res.status + ')');
    try { sessionStorage.setItem(statusKey(r.reportId), '1'); } catch { /* private mode */ }
  })();
  inflight.set(r.reportId, p);
  p.catch(() => inflight.delete(r.reportId)); // allow "Try again"
  return p;
}
