import { promises as fs } from 'node:fs';
import path from 'node:path';

/**
 * Lead storage.
 *
 * 1. Redis (Upstash) – used when its REST URL and token are set. This is the
 *    one to use on Vercel: add "Upstash Redis" from the Vercel Marketplace and
 *    it sets KV_REST_API_URL / KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL /
 *    UPSTASH_REDIS_REST_TOKEN) for you. No extra package is needed.
 *    Each lead is stored at  lead:<id>  and its id is pushed onto the  leads  list.
 * 2. A JSON-lines file – on a server with a normal disk (VPS, `next start`):
 *    LEADS_FILE, default ./data/leads.jsonl.
 * 3. On Vercel without Redis, /tmp/leads.jsonl. That disk is temporary, so
 *    `durable` is false and the team email is the only lasting record.
 */

export interface StoredLead {
  id: string;
  receivedAt: string;
  [key: string]: unknown;
}

export type SaveResult = 'saved' | 'duplicate';

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const useRedis = !!(REDIS_URL && REDIS_TOKEN);

const FILE = process.env.LEADS_FILE || (process.env.VERCEL ? '/tmp/leads.jsonl' : path.join(process.cwd(), 'data', 'leads.jsonl'));

/** False when leads would only sit on a temporary disk. */
export const durable = useRedis || !process.env.VERCEL || !!process.env.LEADS_FILE;
export const storeName = useRedis ? 'redis' : FILE;

/* ---------- Redis (Upstash REST) ---------- */
async function redis(commands: (string | number)[][]): Promise<{ result?: unknown; error?: string }[]> {
  const r = await fetch(REDIS_URL!.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error('Redis HTTP ' + r.status);
  const out = (await r.json()) as { result?: unknown; error?: string }[];
  const err = out.find((x) => x.error);
  if (err) throw new Error('Redis: ' + err.error);
  return out;
}

async function saveRedis(lead: StoredLead): Promise<SaveResult> {
  // SET … NX only writes if the id is new, so retries can never duplicate a lead.
  const [set] = await redis([['SET', 'lead:' + lead.id, JSON.stringify(lead), 'NX']]);
  if (set.result !== 'OK') return 'duplicate';
  await redis([['LPUSH', 'leads', lead.id]]);
  return 'saved';
}

/* ---------- file ---------- */
let queue: Promise<unknown> = Promise.resolve();

async function fileHas(id: string): Promise<boolean> {
  try {
    const text = await fs.readFile(FILE, 'utf8');
    return text.includes(`"id":${JSON.stringify(id)}`);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw e;
  }
}

function saveFile(lead: StoredLead): Promise<SaveResult> {
  // Serialised, so the duplicate check and the write can't interleave.
  const run = queue.then(async (): Promise<SaveResult> => {
    if (await fileHas(lead.id)) return 'duplicate';
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.appendFile(FILE, JSON.stringify(lead) + '\n', 'utf8');
    return 'saved';
  });
  queue = run.catch(() => {});
  return run;
}

export function saveLead(lead: StoredLead): Promise<SaveResult> {
  return useRedis ? saveRedis(lead) : saveFile(lead);
}
