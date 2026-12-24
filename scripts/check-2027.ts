// Checks every 2027 election against its official pages: the date snippet (and, for a calendar
// grid, the year heading), each office shown and its snippets, and the second document must appear
// word for word. So must both documents of a registration deadline, and each law behind a party rule. A scanned order is compared by file fingerprint. A page behind a bot wall is
// reported, not failed, until its hand check is more than 45 days old. An election whose day has
// passed is off the site, so it is skipped.
//   npm run check:2027
//   npm run check:2027 -- 2027-01-04        (as if it were that day)
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ELECTIONS_2027, PARTY_LAWS, type Confirmation, type Election2027 } from '../lib/elections-2027';
import { electionIsOver, todayEastern } from '../lib/next-election';
import { checkEntry, fetchSource } from './check-next-elections';
import { checkTerm } from './check-terms';

const STALE_DAYS = 45;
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
  if (c.sha256) {
    try {
      return (await fingerprint(c.url)) === c.sha256 ? null : 'the scanned file changed; read it again by hand';
    } catch (err) {
      return `could not read the source (${(err as Error).message})`;
    }
  }
  if (c.law) return checkTerm({ sourceUrl: c.url, snippet: c.snippet });
  return checkEntry({ state: '', date, sourceUrl: c.url, snippet: c.snippet, yearHeading: c.yearHeading });
}

/** PASS, UNREAD (only bot walls, and the hand check is fresh), or FAIL, with the reasons. */
export function verdict(problems: (string | null)[], checked: string, today = new Date()): { status: 'PASS' | 'UNREAD' | 'FAIL'; reasons: string[] } {
  const reasons = problems.filter((p): p is string => !!p);
  if (!reasons.length) return { status: 'PASS', reasons };
  if (!reasons.every((p) => p.includes('could not read the source (bot check'))) return { status: 'FAIL', reasons };
  if (!stale(checked, today)) return { status: 'UNREAD', reasons };
  return { status: 'FAIL', reasons: [...reasons, `unread since ${checked}; read it by hand and update checked`] };
}

export async function problemsWith(e: Election2027, today = todayEastern()): Promise<(string | null)[]> {
  const problems = [await checkEntry(e)];
  for (const snippet of e.moreSnippets ?? []) problems.push(await checkTerm({ sourceUrl: e.sourceUrl, snippet }).then((p) => p && `"${snippet.slice(0, 40)}...": ${p}`));
  if (e.offices.length) {
    const src = e.officesSourceUrl ?? '';
    // Every office shown, and every snippet that ties the list to 2027, must be on the offices page.
    for (const snippet of [...(e.officesSnippets ?? []), ...e.offices]) problems.push(await checkTerm({ sourceUrl: src, snippet }).then((p) => p && `offices "${snippet}": ${p}`));
    if (!e.officesSnippets?.length) problems.push('offices listed with no snippet tying them to 2027');
  }
  for (const c of e.confirm ?? []) problems.push(await checkConfirmation(c, e.date).then((p) => p && `second document "${c.label}": ${p}`));
  if (e.ifNeededUrl && e.ifNeededSnippet) problems.push(await checkTerm({ sourceUrl: e.ifNeededUrl, snippet: e.ifNeededSnippet }).then((p) => p && `if needed: ${p}`));
  // A registration deadline is its own date, and is off the site once it has passed.
  const by = e.registerBy;
  if (by && !electionIsOver(by.date, today)) {
    for (const c of by.confirm) problems.push(await checkConfirmation(c, by.date).then((p) => p && `registration "${c.label}": ${p}`));
  }
  return problems;
}

async function main() {
  const asOf = process.argv[2];
  if (asOf && !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error('the day must be YYYY-MM-DD');
  const today = asOf ? new Date(`${asOf}T12:00:00Z`) : new Date();
  const current = ELECTIONS_2027.filter((e) => !electionIsOver(e.date, todayEastern(today)));
  let failed = 0;
  let unread = 0;
  // The laws are checked on their own, so they stay checked after any one election has passed.
  const checks = [
    ...current.map((e) => ({ name: `${e.state} ${e.date}`, checked: e.checked, problems: () => problemsWith(e, todayEastern(today)) })),
    ...PARTY_LAWS.map((law) => ({ name: law.label, checked: law.checked, problems: async () => [await checkTerm({ sourceUrl: law.url, snippet: law.snippet })] })),
  ];
  for (const c of checks) {
    const { status, reasons } = verdict(await c.problems(), c.checked, today);
    console.log(`${status} ${c.name}${reasons.length ? ` ${reasons.join('; ')}` : ''}`);
    if (status === 'UNREAD') unread += 1;
    else if (status === 'FAIL') failed += 1;
  }
  console.log(`${checks.length - failed - unread} of ${checks.length} match their official pages; ${unread} could not be read; ${failed} failed.`);
  if (failed || (checks.length && unread === checks.length)) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void main();
