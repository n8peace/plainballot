// The daily election watch. It reads the official pages in lib/election-sources.ts, once each and
// politely, and reports new, moved, and canceled elections, pages it could not read, and hand checks
// older than 30 days. It never changes election data: every find waits for a person.
//   npm run watch:elections                        read the pages and report
//   npm run watch:elections -- --accept <report>   a person has dealt with that report's finds
//   npm run watch:elections -- --hand <id>         a person opened that hand-check place today
//   npm run watch:elections -- --health            did a run finish in the last 26 hours?
// Exit 0: nothing new. 1: something waits for a person. 2: something could not be read, or a run did
// not happen. Saved copies live in PLAINBALLOT_WATCH_DIR (default ~/.plainballot-watch).
// Run it on a Mac with scripts/watch-elections.sh. It needs pdftotext.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ELECTIONS_2027, type Election2027 } from '../lib/elections-2027';
import {
  AGENT, HAND_CHECKS, SOURCES, allowed, compareOrders, compareRows, htmlLines, ourWords, readOrder, readRobots, retryingFetch, rowsFrom, say,
  type Copy, type Find, type HandCheck, type Source,
} from '../lib/election-sources';
import { NEXT_ELECTIONS, todayEastern } from '../lib/next-election';
import { htmlText, normalize } from './check-next-elections';

/** How many past reports can still be accepted. */
const REPORTS = 30;
const HAND_DAYS = 30;

export type State = {
  /** The last run that got to the end. */
  lastRun?: { finished: string; code: number };
  saved: Record<string, Copy>;
  /** For each report with finds, by its fingerprint: what was read, until a person accepts it. */
  reports: Record<string, Record<string, Copy>>;
  /** The day a person last opened a place, by hand-check id or "state date". */
  hand: Record<string, string>;
};

export function loadState(file: string): State {
  const empty: State = { saved: {}, reports: {}, hand: {} };
  // A saved copy that cannot be parsed throws: starting over would hide what changed.
  return existsSync(file) ? { ...empty, ...(JSON.parse(readFileSync(file, 'utf8')) as Partial<State>) } : empty;
}

function saveState(file: string, state: State) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(state, null, 1));
  renameSync(`${file}.tmp`, file);
}

export function pdfText(bytes: Buffer): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'pb-watch-'));
  try {
    const file = path.join(dir, 'source.pdf');
    writeFileSync(file, bytes);
    return execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8', timeout: 30_000 });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export type Options = {
  sources?: Source[];
  hand?: HandCheck[];
  elections?: Election2027[];
  fetch?: typeof fetch;
  pdf?: (bytes: Buffer) => string;
  now?: Date;
  state: string;
  /** Milliseconds between requests, and before the one retry. */
  pause?: number;
};

type Page = { bytes: Buffer; html: string } | { unread: string };

async function read(source: Source, get: typeof fetch): Promise<Page> {
  try {
    const res = await get(source.url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(20_000) });
    if ([202, 403, 429].includes(res.status)) return { unread: `the site refused (HTTP ${res.status})` };
    if (!res.ok) return { unread: `HTTP ${res.status}` };
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!bytes.length) return { unread: 'empty page' };
    const html = bytes.subarray(0, 4).toString() === '%PDF' ? '' : bytes.toString('utf8');
    const title = /<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? '';
    if (/captcha|robot|access denied|just a moment|attention required/i.test(title)) return { unread: `robot check page: ${title.trim()}` };
    return { bytes, html };
  } catch (err) {
    return { unread: (err as Error).message };
  }
}

export async function run(options: Options): Promise<{ code: 0 | 1 | 2; finds: Find[]; report?: string }> {
  const { sources = SOURCES, hand = HAND_CHECKS, elections = ELECTIONS_2027, now = new Date(), pause = 5_000, pdf = pdfText } = options;
  const today = todayEastern(now);
  const state = loadState(options.state);
  const plain = options.fetch ?? fetch;
  const get = retryingFetch(plain, pause);
  const finds: Find[] = [];

  const last = state.lastRun?.finished;
  if (last && now.getTime() - Date.parse(last) > 36 * 3_600_000) finds.push({ type: 'missed', id: 'run', text: `no run finished between ${last} and now` });

  const listed = new Set([
    ...elections.map((e) => `${e.state} ${e.date}`),
    ...Object.entries(NEXT_ELECTIONS).flatMap(([code, e]) => (e ? [`${code} ${e.date}`] : [])),
  ]);
  const robots = new Map<string, string | null>();
  const confirmed = new Set<string>();
  const orders: Parameters<typeof compareOrders>[0] = [];
  const wait = () => new Promise((done) => setTimeout(done, pause));
  const pending: Record<string, Copy> = {};

  for (const source of sources) {
    const unread = (why: string) => finds.push({ type: 'unread', id: source.id, text: `could not read: ${why}. ${source.url}` });
    const origin = new URL(source.url).origin;
    if (!robots.has(origin)) {
      robots.set(origin, await readRobots(origin, plain, { 'user-agent': AGENT }, pause));
      await wait();
    }
    if (robots.get(origin) === null) {
      unread('robots.txt could not be read, so the site was not fetched');
      continue;
    }
    if (!allowed(robots.get(origin)!, source.url)) {
      unread('needs a person: robots.txt disallows scripts, so it was not fetched; move it to the hand checks');
      continue;
    }
    const page = await read(source, get);
    await wait();
    if ('unread' in page) {
      unread(page.unread);
      continue;
    }

    const saved = state.saved[source.id];
    const own: Find[] = [];
    const copy: Copy = {};
    const words = ourWords(source.url, elections, today);
    if (source.kind === 'scan') {
      copy.hash = createHash('sha256').update(page.bytes).digest('hex');
      const ours = elections.flatMap((e) => e.confirm ?? []).find((c) => c.url === source.url)?.sha256;
      if (!page.bytes.subarray(0, 4).equals(Buffer.from('%PDF'))) {
        unread('expected a PDF and got something else');
        continue;
      }
      // Like our words: accepting never clears this, only reading the new file and updating our list.
      if (ours && copy.hash !== ours) finds.push({ type: 'ours', id: source.id, text: `our scanned order changed, a person reads it: ${source.url}` });
      else if (ours) for (const e of elections) if (e.confirm?.some((c) => c.url === source.url)) confirmed.add(`${e.state} ${e.date}${e.area ? ` (${e.area})` : ''} ${source.url}`);
      if (!ours && saved?.hash && saved.hash !== copy.hash) own.push({ type: 'changed', id: source.id, text: `scanned file changed, a person reads it: ${source.url}` });
    } else {
      let text: string;
      try {
        text = page.html ? htmlText(page.html) : pdf(page.bytes);
      } catch (err) {
        unread(`the PDF could not be turned into text (${(err as Error).message.split('\n')[0]})`);
        continue;
      }
      const flat = normalize(text);
      if (!flat) {
        unread('no words on the page (a scan or an empty page)');
        continue;
      }
      const missing = (source.anchors ?? []).filter((a) => !flat.includes(normalize(a)));
      if (missing.length) {
        unread(`layout changed, "${missing[0]}" is gone`);
        continue;
      }
      if (source.kind === 'rows') {
        const rows = rowsFrom(source, htmlLines(page.html, source.table));
        if (!rows?.length) {
          unread('layout changed, no election lines found');
          continue;
        }
        copy.rows = rows;
        own.push(...compareRows(source, saved?.rows, rows, today, listed));
      } else if (source.kind === 'links') {
        const files = [...page.html.matchAll(/href="([^"]*proclamation[^"]*\.pdf)"/gi)].map((m) => m[1]);
        if (!files.length) {
          unread('layout changed, no files listed');
          continue;
        }
        copy.rows = [...new Set(files)].map((label) => ({ label, date: '' }));
        own.push(...compareRows(source, saved?.rows, copy.rows, today, listed));
      } else if (source.kind === 'text') {
        copy.hash = createHash('sha256').update(flat).digest('hex');
        if (saved?.hash && saved.hash !== copy.hash) own.push({ type: 'changed', id: source.id, text: `the document's words changed, a person reads it: ${source.url}` });
      } else if (source.kind === 'order') {
        const order = readOrder(htmlLines(page.html));
        if (!order) {
          unread('layout changed, no seat and election day found');
          continue;
        }
        orders.push({ source, ...order });
      }
      const lost = new Set(words.filter((w) => !flat.includes(normalize(w.words))).map((w) => w.entry));
      // Kept apart from `own`: accepting a copy never clears this. Only fixing our list does.
      for (const entry of lost) finds.push({ type: 'ours', id: source.id, text: `our words for ${entry} are not on the page (moved or canceled?): ${source.url}` });
      for (const w of words) if (!lost.has(w.entry)) confirmed.add(`${w.entry} ${source.url}`);
    }
    if (own.length) pending[source.id] = copy;
    else state.saved[source.id] = copy;
    finds.push(...own);
  }
  finds.push(...compareOrders(orders, today));

  const age = (day: string) => Math.floor((Date.parse(today) - Date.parse(day)) / 86_400_000);
  for (const h of hand) {
    const seen = state.hand[h.id] ?? h.read;
    if (age(seen ?? h.since) > HAND_DAYS) finds.push({ type: 'hand', id: h.id, text: `hand check due: ${h.what} (${h.why}), ${seen ? `last opened ${say(seen)}` : 'never opened by a person'}${h.url ? `. ${h.url}` : ''}` });
  }
  // Our own entries: an old check matters when a page it rests on could not be confirmed today.
  const blind = new Set([...hand.flatMap((h) => h.url ?? []), ...finds.filter((f) => f.type === 'unread').map((f) => sources.find((s) => s.id === f.id)!.url)]);
  for (const e of elections.filter((e) => e.date >= today)) {
    const name = `${e.state} ${e.date}${e.area ? ` (${e.area})` : ''}`;
    const rests = [e.sourceUrl, e.officesSourceUrl, e.ifNeededUrl, ...(e.confirm ?? []).map((c) => c.url)];
    const open = rests.some((url) => url && blind.has(url) && !confirmed.has(`${name} ${url}`));
    const read = rests.map((url) => hand.find((h) => h.url === url)?.read ?? '');
    const checked = [e.checked, state.hand[`${e.state} ${e.date}`] ?? '', ...read].sort().at(-1)!;
    if (open && age(checked) > HAND_DAYS) finds.push({ type: 'hand', id: `${e.state} ${e.date}`, text: `hand check due: our entry ${name} was last checked ${say(checked)}` });
  }

  const code = finds.some((f) => f.type === 'unread' || f.type === 'missed') ? 2 : finds.length ? 1 : 0;
  state.lastRun = { finished: now.toISOString(), code };
  let report: string | undefined;
  if (Object.keys(pending).length) {
    report = createHash('sha256').update(JSON.stringify(pending)).digest('hex').slice(0, 12);
    delete state.reports[report];
    state.reports[report] = pending;
    for (const old of Object.keys(state.reports).slice(0, -REPORTS)) delete state.reports[old];
  }
  saveState(options.state, state);
  return { code, finds, report };
}

/** A person has dealt with a report's finds: what that run read, and nothing newer, becomes the
 *  saved copy. `only` narrows it to one source. */
export function accept(file: string, report: string, only?: string): string[] {
  const state = loadState(file);
  const read = Object.hasOwn(state.reports, report) ? state.reports[report] : {};
  const ids = Object.keys(read).filter((id) => !only || id === only);
  for (const id of ids) state.saved[id] = read[id];
  if (ids.length) saveState(file, state);
  return ids;
}

/** Null when a run finished in the last 26 hours. A skipped run is never OK. */
export function health(file: string, now = new Date()): string | null {
  const last = loadState(file).lastRun;
  if (!last) return 'the election watch has never finished a run';
  const hours = (now.getTime() - Date.parse(last.finished)) / 3_600_000;
  return hours > 26 ? `the election watch did not run: last finished ${last.finished}` : null;
}

async function main() {
  const file = path.join(process.env.PLAINBALLOT_WATCH_DIR || path.join(homedir(), '.plainballot-watch'), 'state.json');
  const [flag, value, only] = process.argv.slice(2);
  if (flag === '--health') {
    const problem = health(file);
    const code = problem ? 2 : loadState(file).lastRun!.code;
    console.log(problem ?? `last run finished ${loadState(file).lastRun!.finished} with exit ${code}`);
    process.exitCode = code;
  } else if (flag === '--accept' && value) {
    const ids = accept(file, value, only);
    console.log(ids.length ? `accepted from report ${value}: ${ids.join(', ')}` : `no report ${value}${only ? ` with ${only}` : ''}`);
    if (!ids.length) process.exitCode = 1;
  } else if (flag === '--hand' && value) {
    if (!HAND_CHECKS.some((h) => h.id === value) && !ELECTIONS_2027.some((e) => `${e.state} ${e.date}` === value)) throw new Error(`no hand check called ${value}`);
    const state = loadState(file);
    state.hand[value] = todayEastern();
    saveState(file, state);
    console.log(`recorded: ${value} opened ${todayEastern()}`);
  } else if (flag) {
    throw new Error(`unknown option ${flag}`);
  } else {
    const { code, finds, report } = await run({ state: file });
    for (const f of finds) console.log(`${f.type.toUpperCase()} [${f.id}] ${f.text}`);
    console.log(finds.length ? `election watch: ${finds.length} for a person. Nothing was published or changed.` : `election watch: ${SOURCES.length} pages read, nothing new.`);
    if (report) console.log(`report ${report}: once dealt with, --accept ${report} (or --accept ${report} <id>)`);
    process.exitCode = code;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.log(`UNREAD [run] the election watch stopped: ${(err as Error).message}`);
    process.exitCode = 2;
  });
}
