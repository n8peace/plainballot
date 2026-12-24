// "When do I vote next?" for one voter: the upcoming elections we list for the districts
// lib/address/census.ts found. It only picks from lib/elections-2027.ts and lib/next-election.ts.
// Nothing about the address goes in or out, and nothing is stored or logged.
import { STATE_OFFICES } from './answers';
import { pagePath } from './election-pages';
import { ELECTIONS_2027, isPrimary, mayNotBeHeld, type Election2027, type RulePart } from './elections-2027';
import { NEXT_ELECTIONS, electionIsOver, sourceHost, todayEastern } from './next-election';
import { STATES } from './states';
import type { NextVote, UpcomingElection } from './types';

type District = { key: string; label: string };

/** The state legislative chamber a key belongs to. D.C.'s wards are its "upper chamber" to the
 *  Census (checked Dec 23, 2026: a Ward 4 address gives NAME "Ward 4", BASENAME "4"). */
const chamber = (key: string) => key.match(/\/(sld[ul])-\d/)?.[1];

/** 'yes' when the voter's district is in the election, 'no' when every chamber it uses was found
 *  and none matched, and 'maybe' when we could not tell. */
function reach(e: Election2027, districts: District[]): { match: 'yes' | 'maybe' | 'no'; own: District[] } {
  const own = districts.filter((d) => e.districts?.includes(d.key));
  if (own.length) return { match: 'yes', own };
  const found = new Set(districts.map((d) => chamber(d.key)));
  const ruledOut = !!e.districts?.length && e.districts.every((key) => found.has(chamber(key)));
  return { match: ruledOut ? 'no' : 'maybe', own };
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
  const add = (e: Pick<UpcomingElection, 'date' | 'name' | 'ifNeeded' | 'match' | 'why' | 'districtsOnly' | 'party' | 'registerBy' | 'offices' | 'sources' | 'page'>) =>
    elections.push({ ...e, state, stateName: STATES[state], daysLeft: daysBetween(today, e.date) });

  for (const e of list) {
    if (e.state !== state || electionIsOver(e.date, today)) continue;
    const { match, own } = e.area ? reach(e, districts) : { match: 'yes' as const, own: [] };
    if (match === 'no') continue;
    const where = e.area && `${e.area}${e.areaDetail ? ` (${e.areaDetail})` : ''}`;
    // Special elections have one official document per district: show the voter's own.
    const confirm = (e.confirm ?? []).filter((_, i) => !own.length || e.confirm!.length !== e.districts!.length || own.some((d) => d.key === e.districts![i]));
    add({
      date: e.date,
      name: e.name,
      ifNeeded: mayNotBeHeld(e),
      match,
      districtsOnly: !!e.area,
      party: isPrimary(e) ? partyNote(e.partyRule) : null,
      registerBy: e.registerBy
        ? {
            date: e.registerBy.date,
            passed: e.registerBy.date < today,
            sources: e.registerBy.confirm.map(({ url, label }) => ({ url, label })),
            partyChange: e.registerBy.partyChange ? { text: e.registerBy.partyChange.text, url: e.registerBy.partyChange.url } : null,
          }
        : null,
      why: !e.area
        ? `Your address is in ${place(state)}, and this election is ${state === 'dc' ? 'districtwide' : 'statewide'}.`
        : match === 'yes'
          ? `Your address is in ${own.map((d) => d.label).join(' and ')}.`
          : `This election is only in ${where}. We could not tell which district your address is in, so it might apply to you.`,
      offices: e.offices,
      sources: [
        { url: e.sourceUrl, label: sourceHost(e.sourceUrl) },
        ...confirm.map((c) => ({ url: c.url, label: `${e.confirmBy}: ${c.label}` })),
      ],
      page: pagePath(e),
    });
  }

  const next = NEXT_ELECTIONS[state];
  // A date already listed above for the whole state is the same election.
  if (next && !electionIsOver(next.date, today) && !list.some((e) => e.state === state && !e.area && e.date === next.date)) {
    add({
      date: next.date,
      name: next.name,
      ifNeeded: mayNotBeHeld(next),
      match: 'yes',
      districtsOnly: false,
      party: isPrimary(next) ? partyNote() : null,
      registerBy: null,
      why: `Your address is in ${place(state)}, and this election is ${state === 'dc' ? 'districtwide' : 'statewide'}.`,
      offices: [],
      sources: [{ url: next.sourceUrl, label: sourceHost(next.sourceUrl) }],
      page: null,
    });
  }

  elections.sort((a, b) => a.date.localeCompare(b.date));
  return { status: elections.length ? 'listed' : 'none', elections, officeUrl };
}
