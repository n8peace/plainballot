// "When do I vote next?" for one voter: the upcoming elections we list for the districts
// lib/address/census.ts found. It only picks from lib/elections-2027.ts and lib/next-election.ts.
// Nothing about the address goes in or out, and nothing is stored or logged.
import { STATE_OFFICES } from './answers';
import { deadlineZone } from './deadlines';
import { pagePath } from './election-pages';
import { dayIn } from './state-time';
import { ELECTIONS_2027, HELD, countyLines, isPrimary, showsPartyNote, mayNotBeHeld, type Election2027, type RulePart } from './elections-2027';
import { NEXT_ELECTIONS, electionIsOver, sourceHost, todayEastern } from './next-election';
import { STATES } from './states';
import type { NextVote, UpcomingElection } from './types';

type District = { key: string; label: string };

/** A numbered district layer that can safely rule another numbered district out. A custom district
 *  key stays uncertain, as it did before place matching was added. */
const numberedLayer = (key: string) => key.match(/\/(sld[ul])-\d+$/)?.[1];

/** 'yes' when the voter's district is in the election, 'no' when every address layer it uses was found
 *  and none matched, and 'maybe' when we could not tell. */
function reach(e: Election2027, districts: District[]): { match: 'yes' | 'maybe' | 'no'; own: District[] } {
  const own = districts.filter((d) => e.districts?.includes(d.key));
  if (own.length) return { match: 'yes', own };
  if (e.areaKind === 'city' || e.areaKind === 'town') {
    if (districts.some((d) => /\/place-/.test(d.key))) return { match: 'no', own };
    const counties = districts.filter((d) => /\/county-/.test(d.key));
    if (counties.length && !counties.some((d) => e.containingCounties?.includes(d.key))) return { match: 'no', own };
    return { match: 'maybe', own };
  }
  if (e.areaKind === 'county') {
    return { match: districts.some((d) => /\/county-/.test(d.key)) ? 'no' : 'maybe', own };
  }
  const needed = new Set(e.districts?.map(numberedLayer).filter(Boolean));
  const found = new Set(districts.map((d) => numberedLayer(d.key)).filter(Boolean));
  const ruledOut = !!needed.size && [...needed].every((key) => found.has(key));
  return { match: ruledOut ? 'no' : 'maybe', own };
}

/** What we have not confirmed for this address: a sentence for each held seat it is in, and one for
 *  the seats it might be in because the lookup did not return that kind of numbered district. A held
 *  county counts only when it was found. */
function heldAnswer(state: string, districts: District[]): string[] {
  const layers = new Set(districts.map((d) => numberedLayer(d.key)));
  const here = HELD.filter((h) => h.key.startsWith(`${state}/`));
  const own = here.filter((h) => districts.some((d) => d.key === h.key));
  const might = here.filter((h) => !layers.has(numberedLayer(h.key)));
  const sentences = own.map((h) => h.unread ?? `${h.seat} ${h.expected ? 'may need' : 'needs'} a special election, and we have not confirmed the date.`);
  if (might.length) {
    const seats = might.map((h) => h.seat);
    const need = might.some((h) => h.expected) ? 'may need' : seats.length > 1 ? 'need' : 'needs';
    const names = seats.length < 3 ? seats.join(' or ') : `${seats.slice(0, -1).join(', ')}, or ${seats.at(-1)}`;
    sentences.push(`Your address may be in ${names}, which ${seats.length > 1 ? 'each ' : ''}${need} a special election, and we have not confirmed the ${seats.length > 1 ? 'dates' : 'date'}.`);
  }
  return sentences.map((x, i) => (i === sentences.length - 1 ? `${x} Ask your local election office.` : x));
}

/** What a county says about a held seat this address is in, or might be in. An address found in
 *  another county gets nothing. With more than one held sentence, the line names its seat. */
function heldLines(state: string, districts: District[], sentences: number, today: string): NonNullable<NextVote['heldLines']> {
  const layers = new Set(districts.map((d) => numberedLayer(d.key)));
  const counties = districts.filter((d) => /\/county-/.test(d.key));
  return HELD.flatMap((h) => {
    const own = districts.some((d) => d.key === h.key);
    if (!h.says || !h.key.startsWith(`${state}/`)) return [];
    if (!own && (layers.has(numberedLayer(h.key)) || (counties.length && !counties.some((d) => d.key === h.says!.countyKey)))) return [];
    return countyLines(h.seat, h.says, own && sentences === 1);
  }).filter((line) => line.through >= today);
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const place = (code: string) => (code === 'dc' ? 'the District of Columbia' : STATES[code]);

/** The same words for every voter and every primary: an address does not tell us a party, and the
 *  rules differ, so this never says who can or can't take part. */
export function partyNote(rule: RulePart[] = []): NonNullable<UpcomingElection['party']> {
  return { note: 'This is a primary. Who can vote in it depends on state rules. Ask your election office.', rule };
}

export function nextVote(
  districts: District[],
  today = todayEastern(),
  list: Election2027[] = ELECTIONS_2027,
): NextVote {
  const officeUrl = STATE_OFFICES[0].url;
  const state = districts.map((d) => d.key.split('/')[0]).find(Boolean);
  if (!state) return { status: 'unknown-place', elections: [], officeUrl };

  const elections: UpcomingElection[] = [];
  const add = (e: Pick<UpcomingElection, 'date' | 'name' | 'place' | 'ifNeeded' | 'match' | 'why' | 'districtsOnly' | 'contestOnly' | 'statewideQuestion' | 'mixedBallot' | 'note' | 'officialOfficeUrl' | 'officialOfficeText' | 'party' | 'nonpartisan' | 'registerBy' | 'offices' | 'sources' | 'page'>) =>
    elections.push({ ...e, state, stateName: STATES[state], daysLeft: daysBetween(today, e.date) });

  for (const e of list) {
    if (e.state !== state || electionIsOver(e.date, today)) continue;
    // A matching city card is the useful version of a conditional state local-election day on the
    // same date. Do not show both to that voter.
    if (e.localContestOnly && list.some((other) => other !== e && other.state === state && other.date === e.date && !!other.area && reach(other, districts).match === 'yes')) continue;
    const reached = e.area ? reach(e, districts) : { match: 'yes' as const, own: [] };
    const match = e.localContestOnly || (e.unresolvedArea && reached.match === 'yes') ? 'maybe' as const : reached.match;
    const { own } = reached;
    if (match === 'no') continue;
    const where = e.area && `${e.area}${e.unresolvedArea ? `, ${e.unresolvedArea}` : ''}${e.areaDetail ? ` (${e.areaDetail})` : ''}`;
    // Special elections have one official document per district: show the voter's own.
    const confirm = (e.confirm ?? []).filter((_, i) => !own.length || e.confirm!.length !== e.districts!.length || own.some((d) => d.key === e.districts![i]));
    add({
      date: e.date,
      name: e.name,
      place: e.area ? `${e.area}${e.unresolvedArea ? `, ${e.unresolvedArea}` : ''}` : null,
      ifNeeded: mayNotBeHeld(e),
      match,
      districtsOnly: !!e.area && (!e.areaKind || e.areaKind === 'district' || !!e.unresolvedArea),
      contestOnly: !!e.localContestOnly,
      statewideQuestion: !!e.statewideQuestion,
      mixedBallot: !!e.mixedBallot,
      note: e.note ?? null,
      officialOfficeUrl: e.officialOfficeUrl ?? null,
      officialOfficeText: e.officialOfficeText ?? null,
      party: showsPartyNote(e) ? partyNote(e.partyRule) : null,
      nonpartisan: e.nonpartisan ? { text: 'This primary is nonpartisan under Wisconsin law.', url: e.nonpartisan.url } : null,
      registerBy: e.registerBy
        ? {
            date: e.registerBy.date,
            // Read in the state's own zone when `today` is today: its day can end after Eastern's.
            passed: e.registerBy.date < (today === todayEastern() ? dayIn(deadlineZone(e)) : today),
            zone: deadlineZone(e),
            cutoff: e.registerBy.cutoff ? { text: e.registerBy.cutoff.text, source: e.registerBy.cutoff.source ?? null } : null,
            guide: e.registerBy.guide ? { source: e.registerBy.guide.source, options: e.registerBy.guide.options } : null,
            otherDeadline: e.registerBy.otherDeadline ? { date: e.registerBy.otherDeadline.date, text: e.registerBy.otherDeadline.text, url: e.registerBy.otherDeadline.url } : null,
            method: e.registerBy.method ?? null,
            calendarUnconfirmed: e.registerBy.calendarUnconfirmed ?? null,
            sources: e.registerBy.confirm.map(({ url, label }) => ({ url, label })),
            partyChange: e.registerBy.partyChange ? { text: e.registerBy.partyChange.text, url: e.registerBy.partyChange.url } : null,
            laterRegistration: e.registerBy.laterRegistration ? { text: e.registerBy.laterRegistration.text, url: e.registerBy.laterRegistration.url, date: e.registerBy.laterRegistration.date, passedText: e.registerBy.laterRegistration.passedText } : null,
          }
        : null,
      why: e.statewideQuestion
        ? 'Your area might have a contest that day, and a statewide question is also set for it.'
        : e.localContestOnly
        ? 'You have something to vote on only if your area has a contest that day.'
        : e.unresolvedArea && own.length
          ? `Your address is in ${own.map((d) => d.label).join(' and ')}. You have something to vote on only if you live in ${e.unresolvedArea}.`
        : !e.area
        ? `Your address is in ${place(state)}, and this election is ${state === 'dc' ? 'districtwide' : 'statewide'}.`
        : match === 'yes'
          ? `Your address is in ${own.map((d) => d.label).join(' and ')}.`
          : `This election is only in ${where}. We could not tell which district your address is in, so it might apply to you.`,
      offices: e.offices,
      sources: [
        { url: e.sourceUrl, label: e.sourceLabel ?? sourceHost(e.sourceUrl) },
        ...confirm.map((c) => ({ url: c.url, label: `${e.confirmBy}: ${c.label}` })),
      ],
      page: pagePath(e),
    });
  }

  const next = NEXT_ELECTIONS[state];
  // A date already listed above for the whole state is the same election.
  if (next && !electionIsOver(next.date, today) && !list.some((e) => e.state === state && !e.area && !e.localContestOnly && e.date === next.date)) {
    add({
      date: next.date,
      name: next.name,
      place: null,
      ifNeeded: mayNotBeHeld(next),
      match: 'yes',
      districtsOnly: false,
      contestOnly: false,
      statewideQuestion: false,
      mixedBallot: false,
      note: null,
      officialOfficeUrl: null,
      officialOfficeText: null,
      party: isPrimary(next) ? partyNote() : null,
      nonpartisan: null,
      registerBy: null,
      why: `Your address is in ${place(state)}, and this election is ${state === 'dc' ? 'districtwide' : 'statewide'}.`,
      offices: [],
      sources: [{ url: next.sourceUrl, label: sourceHost(next.sourceUrl) }],
      page: null,
    });
  }

  elections.sort((a, b) => a.date.localeCompare(b.date));
  const held = heldAnswer(state, districts);
  if (held.length) {
    const lines = heldLines(state, districts, held.length, today);
    return { status: 'held', held, ...(lines.length ? { heldLines: lines } : {}), elections, officeUrl };
  }
  return { status: elections.length ? 'listed' : 'none', elections, officeUrl };
}
