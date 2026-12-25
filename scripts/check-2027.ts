// Checks every 2027 election against its official pages: the date snippet (and, for a calendar
// grid, the year heading), each office shown and its snippets, and the second document must appear
// word for word. So must both documents of a registration deadline, and each law behind a party
// rule. A scanned order is compared by file fingerprint. A page behind a bot wall is reported, not
// failed, until its hand check is more than 45 days old. A page that robots.txt closes to scripts
// (or whose robots.txt cannot be read) is not fetched: it needs a person, under the same age limit.
// An election whose day has passed is off the site, so it is skipped.
//   npm run check:2027
//   npm run check:2027 -- 2027-01-04        (as if it were that day)
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT, HAND_CHECKS, allowed, readRobots, retryingFetch } from '../lib/election-sources';
import { ELECTIONS_2027, NOTE_FACTS, PARTY_LAWS, type Confirmation, type Election2027 } from '../lib/elections-2027';
import { electionIsOver, todayEastern } from '../lib/next-election';
import { checkEntry, fetchSource } from './check-next-elections';
import { checkTerm } from './check-terms';

const STALE_DAYS = 45;
const NEEDS_PERSON = 'needs a person';
export function stale(checked: string, today = new Date()): boolean {
  return (today.getTime() - Date.parse(`${checked}T00:00:00Z`)) / 86_400_000 > STALE_DAYS;
}

// One download per scan per run, however many entries cite it.
const prints = new Map<string, Promise<string>>();
function fingerprint(url: string): Promise<string> {
  if (!prints.has(url)) prints.set(url, fetchSource(url).then(async (res) => createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex')));
  return prints.get(url)!;
}

async function checkConfirmation(c: Confirmation, date: string): Promise<string | null> {
  const terms = async () => {
    for (const snippet of [c.snippet, ...(c.moreSnippets ?? [])]) {
      const problem = await checkTerm({ sourceUrl: c.url, snippet });
      if (problem) return problem;
    }
    return null;
  };
  if (c.sha256) {
    try {
      return (await fingerprint(c.url)) === c.sha256 ? null : 'the scanned file changed; read it again by hand';
    } catch (err) {
      return `could not read the source (${(err as Error).message})`;
    }
  }
  if (c.monthHeading) {
    const expected = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    if (c.monthHeading !== expected) return `calendar heading ${c.monthHeading} does not establish ${date}`;
    const heading = await checkTerm({ sourceUrl: c.url, snippet: c.monthHeading });
    return heading ?? terms();
  }
  if (c.law) return terms();
  return checkEntry({ state: '', date, sourceUrl: c.url, snippet: c.snippet, yearHeading: c.yearHeading });
}

/** PASS, UNREAD (only bot walls, and the hand check is fresh), or FAIL, with the reasons. */
export function verdict(problems: (string | null)[], checked: string, today = new Date()): { status: 'PASS' | 'UNREAD' | 'FAIL'; reasons: string[] } {
  const reasons = problems.filter((p): p is string => !!p);
  if (!reasons.length) return { status: 'PASS', reasons };
  if (!reasons.every((p) => p.includes('could not read the source (bot check') || p.includes(NEEDS_PERSON))) return { status: 'FAIL', reasons };
  if (!stale(checked, today)) return { status: 'UNREAD', reasons };
  return { status: 'FAIL', reasons: [...reasons, `unread since ${checked}; read it by hand and update checked`] };
}

/** Why a script may not open a page, or null when it may. */
export type Gate = (url: string) => Promise<string | null>;

/** Reads each site's robots.txt once. */
export function robotsGate(get: typeof fetch = fetch, wait = 5_000): Gate {
  const sites = new Map<string, Promise<string | null>>();
  return async (url) => {
    const { origin } = new URL(url);
    if (!sites.has(origin)) sites.set(origin, readRobots(origin, get, { 'user-agent': AGENT }, wait));
    const robots = await sites.get(origin)!;
    if (robots === null) return `${NEEDS_PERSON}: robots.txt could not be read, so the page was not fetched (${url})`;
    return allowed(robots, url) ? null : `${NEEDS_PERSON}: robots.txt disallows scripts (${url})`;
  };
}

/** What is wrong with an entry, and the day of the oldest hand check it now rests on. */
export async function problemsWith(e: Election2027, gate: Gate, today = todayEastern()): Promise<{ problems: (string | null)[]; checked: string }> {
  const problems: (string | null)[] = [];
  const handDates: string[] = [];
  const skipped = new Map<string, string>();
  const open = async (url: string) => {
    const why = skipped.get(url) ?? (await gate(url));
    if (why && !skipped.has(url)) {
      skipped.set(url, why);
      problems.push(why);
      handDates.push([e.checked, HAND_CHECKS.find((h) => h.url === url)?.read ?? ''].sort().at(-1)!);
    }
    return !why;
  };
  const term = async (url: string, snippet: string, label: string) => {
    if (await open(url)) problems.push(await checkTerm({ sourceUrl: url, snippet }).then((p) => p && `${label}: ${p}`));
  };
  if (await open(e.sourceUrl)) problems.push(e.sourceLaw
    ? await checkTerm({ sourceUrl: e.sourceUrl, snippet: e.snippet })
    : await checkEntry(e));
  for (const snippet of e.moreSnippets ?? []) await term(e.sourceUrl, snippet, `"${snippet.slice(0, 40)}..."`);
  if (e.offices.length) {
    // Every office shown, and every snippet that ties the list to 2027, must be on the offices page.
    for (const snippet of [...(e.officesSnippets ?? []), ...e.offices]) await term(e.officesSourceUrl ?? '', snippet, `offices "${snippet}"`);
    if (!e.officesSnippets?.length) problems.push('offices listed with no snippet tying them to 2027');
  }
  for (const c of e.confirm ?? []) {
    if (await open(c.url)) problems.push(await checkConfirmation(c, e.date).then((p) => p && `second document "${c.label}": ${p}`));
  }
  if (e.ifNeededUrl && e.ifNeededSnippet) await term(e.ifNeededUrl, e.ifNeededSnippet, 'if needed');
  // A registration deadline is its own date, and is off the site once it has passed.
  const by = e.registerBy;
  if (by && !electionIsOver(by.date, today)) {
    for (const c of by.confirm) {
      if (await open(c.url)) problems.push(await checkConfirmation(c, by.date).then((p) => p && `registration "${c.label}": ${p}`));
    }
    if (by.laterRegistration && await open(by.laterRegistration.url)) {
      problems.push(await checkTerm({ sourceUrl: by.laterRegistration.url, snippet: by.laterRegistration.snippet }).then((p) => p && `later registration "${by.laterRegistration!.label}": ${p}`));
    }
  }
  return { problems, checked: handDates.sort()[0] ?? e.checked };
}

async function main() {
  const gate = robotsGate(globalThis.fetch);
  // One retry before a page counts as unread. Refusals are not retried.
  globalThis.fetch = retryingFetch(globalThis.fetch);
  const asOf = process.argv[2];
  if (asOf && !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error('the day must be YYYY-MM-DD');
  const today = asOf ? new Date(`${asOf}T12:00:00Z`) : new Date();
  const current = ELECTIONS_2027.filter((e) => !electionIsOver(e.date, todayEastern(today)));
  let failed = 0;
  let unread = 0;
  // The laws are checked on their own, so they stay checked after any one election has passed.
  const checks = [
    ...current.map((e) => ({ name: `${e.state} ${e.date}`, run: () => problemsWith(e, gate, todayEastern(today)) })),
    ...[...PARTY_LAWS, ...NOTE_FACTS].map((law) => ({
      name: law.label,
      run: async () => ({ problems: [(await gate(law.url)) ?? (await checkTerm({ sourceUrl: law.url, snippet: law.snippet }))], checked: law.checked }),
    })),
  ];
  for (const c of checks) {
    const { problems, checked } = await c.run();
    const { status, reasons } = verdict(problems, checked, today);
    const person = status === 'UNREAD' && reasons.some((r) => r.includes(NEEDS_PERSON));
    console.log(`${person ? 'NEEDS A PERSON' : status} ${c.name}${reasons.length ? ` ${reasons.join('; ')}` : ''}`);
    if (status === 'UNREAD') unread += 1;
    else if (status === 'FAIL') failed += 1;
  }
  console.log(`${checks.length - failed - unread} of ${checks.length} match their official pages; ${unread} could not be read or need a person; ${failed} failed.`);
  if (failed || (checks.length && unread === checks.length)) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void main();
