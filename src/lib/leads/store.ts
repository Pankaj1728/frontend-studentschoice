import { promises as fs } from 'node:fs';
import path from 'node:path';

/**
 * Lead storage.
 *
 * The site has no database yet, so leads are appended to a JSON-lines file
 * (one lead per line). Set LEADS_FILE to choose where; the default is
 * ./data/leads.jsonl (git-ignored). This works on a server with a persistent
 * disk (VPS, `next start`). On serverless hosting (e.g. Vercel) the disk is
 * not persistent: replace saveLead/findLead with a real database there – the
 * API route only depends on these two functions.
 */

export interface StoredLead {
  id: string;
  receivedAt: string;
  [key: string]: unknown;
}

const FILE = process.env.LEADS_FILE || path.join(process.cwd(), 'data', 'leads.jsonl');

// Serialise writes within this process so lines never interleave.
let queue: Promise<unknown> = Promise.resolve();

export async function findLead(id: string): Promise<StoredLead | null> {
  let text: string;
  try {
    text = await fs.readFile(FILE, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
  const needle = `"id":${JSON.stringify(id)}`;
  for (const line of text.split('\n')) {
    if (line.includes(needle)) {
      try { return JSON.parse(line) as StoredLead; } catch { /* skip a damaged line */ }
    }
  }
  return null;
}

export function saveLead(lead: StoredLead): Promise<void> {
  const run = queue.then(async () => {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.appendFile(FILE, JSON.stringify(lead) + '\n', 'utf8');
  });
  queue = run.catch(() => {});
  return run;
}
