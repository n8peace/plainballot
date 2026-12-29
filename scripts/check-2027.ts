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
import { CITY_CANDIDATE_LISTS, type CityCandidateList } from '../lib/city-candidates';
import { HAND_CHECKS, NEEDS_PERSON, polite, stale, type Gate } from '../lib/election-sources';
import { ELECTIONS_2027, NOTE_FACTS, PARTY_LAWS, type Confirmation, type Election2027 } from '../lib/elections-2027';
import { electionIsOver, todayEastern } from '../lib/next-election';
import { checkEntry, fetchSource, normalize, pageText } from './check-next-elections';
import { checkTerm } from './check-terms';

// One download per scan per run, however many entries cite it.
const prints = new Map<string, Promise<string>>();
function fingerprint(url: string): Promise<string> {
  if (!prints.has(url)) prints.set(url, fetchSource(url).then(async (res) => createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex')));
  return prints.get(url)!;
}

export function ballotOrderProblem(text: string, list: Pick<CityCandidateList, 'ballotStart' | 'ballotEnd' | 'candidates'>): string | null {
  const content = normalize(text.replace(/&(?:ldquo|rdquo|quot);/gi, '"'));
  const start = normalize(list.ballotStart);
  const end = content.indexOf(normalize(list.ballotEnd));
  const from = end === -1 ? -1 : content.lastIndexOf(start, end);
  if (from === -1) return 'the official ballot order section was not found';
  const shown = content.slice(from + start.length, end).trim();
  const expected = normalize(list.candidates.map(({ name }) => name).join(' '));
  return shown === expected ? null : 'the names in the official ballot order do not match';
}

export function pdfCandidateProblem(text: string, list: CityCandidateList): string | null {
  for (const contest of list.contests ?? []) {
    const start = text.toLowerCase().indexOf(contest.sourceStart.toLowerCase());
    const end = text.toLowerCase().indexOf(contest.sourceEnd.toLowerCase(), start + contest.sourceStart.length);
    if (start < 0 || end < 0) return `${contest.label}: the official results section was not found`;
    const section = text.slice(start, end);
    const phoenix = list.slug.startsWith('arizona-');
    const rows = phoenix
      ? [...section.matchAll(/^\s*([A-Z][A-Z, .-]+?)\s+NON\s+([\d,]+)\s+/gm)].map((m) => ({ name: m[1].trim(), votes: Number(m[2].replaceAll(',', '')) }))
      : [...section.matchAll(/^\s*(.+?)\s{2,}(2\d)\s*$/gm)].map((m) => ({ name: m[1].trim(), votes: 0 }));
    if (normalize(rows.map((r) => r.name).join('|')) !== normalize(contest.sourceNames.join('|')))
      return `${contest.label}: the names in the official document changed name or order`;
    if (phoenix) {
      const top = [...rows].sort((a, b) => b.votes - a.votes).slice(0, 2)
        .map(({ name }) => name.split(', ').reverse().map((part) => part.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())).join(' '))
        .sort((a, b) => a.split(' ').at(-1)!.localeCompare(b.split(' ').at(-1)!));
      if (normalize(top.join('|')) !== normalize(contest.candidates.join('|')))
        return `${contest.label}: the top two no longer match the runoff list`;
    }
  }
  return null;
}

export async function checkCandidateList(list: CityCandidateList, gate: Gate): Promise<string | null> {
  const closed = await gate(list.sourceUrl);
  if (closed) return closed;
  try {
    const text = await pageText(list.sourceUrl);
    return list.contests ? pdfCandidateProblem(text, list) : ballotOrderProblem(text, list);
  } catch (err) {
    return `could not read the source (${(err as Error).message})`;
  }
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
  const dated = await checkEntry({ state: '', date, sourceUrl: c.url, snippet: c.snippet, yearHeading: c.yearHeading });
  if (dated) return dated;
  for (const snippet of c.moreSnippets ?? []) {
    const problem = await checkTerm({ sourceUrl: c.url, snippet });
    if (problem) return problem;
  }
  return null;
}

/** PASS, UNREAD (only bot walls, and the hand check is fresh), or FAIL, with the reasons. */
export function verdict(problems: (string | null)[], checked: string, today = new Date()): { status: 'PASS' | 'UNREAD' | 'FAIL'; reasons: string[] } {
  const reasons = problems.filter((p): p is string => !!p);
  if (!reasons.length) return { status: 'PASS', reasons };
  if (!reasons.every((p) => p.includes('could not read the source (bot check') || p.includes(NEEDS_PERSON))) return { status: 'FAIL', reasons };
  if (!stale(checked, today)) return { status: 'UNREAD', reasons };
  return { status: 'FAIL', reasons: [...reasons, `unread since ${checked}; read it by hand and update checked`] };
}

/** What is wrong with an entry, and the day of the oldest hand check it now rests on. */
export async function problemsWith(e: Election2027, gate: Gate, today = todayEastern()): Promise<{ problems: (string | null)[]; checked: string }> {
  const problems: (string | null)[] = [];
  const handDates: string[] = [];
  const skipped = new Set<string>();
  // A page a script may not open is said once, however many of our words are on it.
  const skip = (url: string, why: string) => {
    skipped.add(url);
    problems.push(why);
    handDates.push([e.checked, HAND_CHECKS.find((h) => h.url === url)?.read ?? ''].sort().at(-1)!);
  };
  /** Runs a check on a page, unless robots.txt closes it, or closes a page it redirects to. */
  const on = async (url: string, check: () => Promise<string | null>, label?: string) => {
    if (skipped.has(url)) return;
    const closed = await gate(url);
    if (closed) return skip(url, closed);
    const problem = await check();
    if (problem?.includes(NEEDS_PERSON)) skip(url, problem);
    else problems.push(problem && label ? `${label}: ${problem}` : problem);
  };
  const term = (url: string, snippet: string, label: string) => on(url, () => checkTerm({ sourceUrl: url, snippet }), label);
  await on(e.sourceUrl, () => (e.sourceLaw ? checkTerm({ sourceUrl: e.sourceUrl, snippet: e.snippet }) : checkEntry(e)));
  for (const snippet of e.moreSnippets ?? []) await term(e.sourceUrl, snippet, `"${snippet.slice(0, 40)}..."`);
  if (e.offices.length) {
    // Every office shown, and every snippet that ties the list to 2027, must be on the offices page.
    for (const snippet of [...(e.officesSnippets ?? []), ...e.offices]) await term(e.officesSourceUrl ?? '', snippet, `offices "${snippet}"`);
    if (!e.officesSnippets?.length) problems.push('offices listed with no snippet tying them to 2027');
  }
  for (const c of e.confirm ?? []) {
    await on(c.url, () => checkConfirmation(c, e.date), `second document "${c.label}"`);
  }
  if (e.ifNeededUrl && e.ifNeededSnippet) await term(e.ifNeededUrl, e.ifNeededSnippet, 'if needed');
  for (const item of (e.voterInfo ?? []).flatMap((g) => g.items)) {
    for (const p of item.proof) await term(p.url, p.snippet, `"${item.label}"`);
  }
  // A registration deadline is its own date, and is off the site once it has passed.
  const by = e.registerBy;
  const registrationThrough = by && [by.date, by.laterRegistration?.date, by.otherDeadline?.date].filter((day): day is string => !!day).sort().at(-1);
  if (by && registrationThrough && !electionIsOver(registrationThrough, today)) {
    for (const c of by.confirm) {
      await on(c.url, () => checkConfirmation(c, by.date), `registration "${c.label}"`);
    }
    const later = by.laterRegistration;
    for (const snippet of later ? [later.snippet, ...(later.moreSnippets ?? [])] : []) await term(later!.url, snippet, `later registration "${later!.label}"`);
    for (const p of later?.also ?? []) await term(p.url, p.snippet, 'later registration, second document');
    for (const p of by.cutoff?.proof ?? []) await term(p.url, p.snippet, 'cutoff time');
    for (const snippet of by.guide ? [by.guide.source.snippet, ...(by.guide.source.moreSnippets ?? [])] : []) await term(by.guide!.source.url, snippet, 'registration instructions');
    for (const p of by.otherDeadline?.proof ?? []) await term(p.url, p.snippet, 'other election deadline');
  }
  return { problems, checked: handDates.sort()[0] ?? e.checked };
}

async function main() {
  const { gate, fetch } = polite();
  globalThis.fetch = fetch;
  const asOf = process.argv[2];
  if (asOf && !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) throw new Error('the day must be YYYY-MM-DD');
  const today = asOf ? new Date(`${asOf}T12:00:00Z`) : new Date();
  const current = ELECTIONS_2027.filter((e) => !electionIsOver(e.date, todayEastern(today)));
  let failed = 0;
  let unread = 0;
  // Laws and published ballot lists stay checked after any one election has passed.
  const checks = [
    ...current.map((e) => ({ name: `${e.state} ${e.date}`, run: () => problemsWith(e, gate, todayEastern(today)) })),
    ...CITY_CANDIDATE_LISTS.map((list) => ({
      name: `${list.slug} ballot order`,
      run: async () => ({ problems: [await checkCandidateList(list, gate)], checked: list.checked }),
    })),
    ...[...PARTY_LAWS, ...NOTE_FACTS].map((law) => ({
      name: law.label,
      run: async () => ({ problems: [(await gate(law.url)) ?? (await checkTerm({ sourceUrl: law.url, snippet: law.snippet }))], checked: law.checked }),
    })),
  ];
  // Side by side: a site that asks for long gaps holds up only its own pages.
  const results = await Promise.all(checks.map((c) => c.run()));
  for (const [i, c] of checks.entries()) {
    const { problems, checked } = results[i];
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
