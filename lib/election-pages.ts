// One page per election a voter would search for, grouped from lib/elections-2027.ts. An entry's
// page is its state plus what kind of election it is, so a primary, general, and runoff share a
// page when their scope matches, and no address carries a date: a moved date never moves a page.
import { ELECTIONS_2027, mayNotBeHeld, type Election2027 } from './elections-2027';
import { cityCandidates } from './city-candidates';
import { newest } from './newest';
import { electionIsOver, todayEastern } from './next-election';
import { SITE_URL } from './share';
import { STATES, stateSlug } from './states';

export function pageSlug(e: Pick<Election2027, 'state' | 'name' | 'area' | 'areaKind' | 'localContestOnly'>): string {
  // A local election day keeps that name even when the state calls it a special election.
  const suffix = e.localContestOnly
    ? '-local-election-day'
    : /special/i.test(e.name)
      ? '-special-election'
      : e.areaKind === 'city' || e.areaKind === 'town'
        ? `-${e.area!.toLowerCase().replace(/[^a-z]+/g, '-')}-city-election`
        : e.areaKind === 'county'
          ? '-county-election'
          : '';
  return `${stateSlug(e.state)}${suffix}`;
}

export function pagePath(e: Pick<Election2027, 'state' | 'name' | 'area' | 'areaKind' | 'localContestOnly'>): string {
  return `/elections/2027/${pageSlug(e)}`;
}

/** The words a voter searches. A district number or office here must be in that page's entries
 *  (tests/election-pages.test.ts). A new page without a line gets the plain fallback. */
const HEADINGS: Record<string, string> = {
  'florida-special-election': 'Florida House 111, 112, and Senate 39 special election 2027',
  'florida-miami-dade-special-election': 'Florida Miami-Dade special primary candidates 2027',
  'louisiana-special-election': 'Louisiana Senate 22 and House special election 2027',
  'district-of-columbia-special-election': 'D.C. special election 2027: At-Large and Ward 4 Council',
  'colorado-denver-city-election': 'Denver, Colorado General Municipal Election 2027',
  'illinois-chicago-city-election': 'Chicago, Illinois mayoral election 2027',
  'illinois-evanston-city-election': 'Evanston, Illinois mayor primary 2027',
  'arizona-phoenix-city-election': 'Phoenix, Arizona City Council runoff 2027',
  'georgia-local-election-day': 'Georgia November 2027 local elections',
  'new-york-local-election-day': 'New York primary and general election 2027',
  'north-carolina-charlotte-city-election': 'Charlotte, North Carolina city election 2027',
  'north-carolina-durham-city-election': 'Durham, North Carolina city election 2027',
  'north-carolina-local-election-day': 'North Carolina municipal elections 2027',
  'idaho-local-election-day': 'Idaho May 2027 local elections',
  'indiana-local-election-day': 'Indiana municipal primary election 2027',
  'michigan-local-election-day': 'Michigan May 2027 local elections',
  'missouri-local-election-day': 'Missouri General Municipal Election Day 2027',
  'new-hampshire-local-election-day': 'New Hampshire town elections 2027',
  'ohio-local-election-day': 'Ohio primary and special election 2027',
  'oklahoma-local-election-day': 'Oklahoma school board and city elections 2027',
  'oregon-local-election-day': 'Oregon local elections 2027',
  'texas-local-election-day': 'Texas May 2027 local elections',
  'vermont-local-election-day': 'Vermont Town Meeting Day 2027',
  'washington-local-election-day': 'Washington February special election 2027',
  'virginia-special-election': 'Virginia local special elections 2027',
  'wisconsin-local-election-day': 'Wisconsin Spring Primary 2027',
  wisconsin: 'Wisconsin Spring Election 2027',
  kentucky: 'Kentucky governor election 2027',
  pennsylvania: 'Pennsylvania municipal election 2027',
  'new-jersey': 'New Jersey primary election 2027',
  mississippi: 'Mississippi governor election 2027',
  louisiana: 'Louisiana governor election 2027',
  virginia: 'Virginia House of Delegates and Senate election 2027',
};

export type ElectionPage = { slug: string; code: string; path: string; url: string; heading: string; elections: Election2027[] };

/** Every page, past elections included: an address that was shared keeps working. */
export function electionPages(list = ELECTIONS_2027): ElectionPage[] {
  const by = new Map<string, Election2027[]>();
  for (const e of [...list].sort((a, b) => a.date.localeCompare(b.date))) by.set(pageSlug(e), [...(by.get(pageSlug(e)) ?? []), e]);
  const primary = by.get('florida-special-election')?.filter((e) => e.date === '2027-01-26');
  if (primary?.length) by.set('florida-miami-dade-special-election', primary);
  return [...by.entries()].map(([slug, elections]) => {
    const code = elections[0].state;
    const special = slug.endsWith('-special-election');
    const local = slug.endsWith('-local-election-day');
    const city = slug.endsWith('-city-election');
    const county = slug.endsWith('-county-election');
    const kind = special ? 'special election' : local ? 'local election day' : city ? 'city election' : county ? 'county election' : 'election';
    return {
      slug, code, elections,
      path: `/elections/2027/${slug}`,
      url: `${SITE_URL}/elections/2027/${slug}`,
      heading: HEADINGS[slug] ?? `${STATES[code]} ${kind} 2027`,
    };
  });
}

export function electionPage(slug: string): ElectionPage | undefined {
  return electionPages().find((p) => p.slug === slug);
}

export function pageTitle(p: ElectionPage): string {
  const list = cityCandidates(p.slug);
  if (list) return list.title;
  const full = `${p.heading} · Plain Ballot`;
  return full.length <= 60 ? full : p.heading;
}

export function pageDescription(p: ElectionPage): string {
  const list = cityCandidates(p.slug);
  if (list) return list.description;
  const days = new Map<string, boolean>();
  for (const e of p.elections) {
    const day = new Date(`${e.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
    days.set(day, (days.get(day) ?? true) && mayNotBeHeld(e));
  }
  const names = [...days].map(([day, ifNeeded]) => `${day}${ifNeeded ? ' (if needed)' : ''}`);
  const dates = names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`;
  return `${p.heading}: ${dates}. Official sources, and where to check registration.`;
}

/** The newest change to what the page shows, counting the day after each election, when it turns over. */
export function pageChanged(p: ElectionPage, today = todayEastern()): string {
  const passed = p.elections.filter((e) => electionIsOver(e.date, today)).map((e) => {
    const after = new Date(`${e.date}T12:00:00Z`);
    after.setUTCDate(after.getUTCDate() + 1);
    return after.toISOString().slice(0, 10);
  });
  // The day a registration deadline comes off the page is a change too.
  const deadlines = p.elections.flatMap((e) => e.registerBy
    ? [e.registerBy.date, e.registerBy.laterRegistration?.date, e.registerBy.otherDeadline?.date].filter((day): day is string => !!day)
    : []);
  const closed = deadlines.filter((day) => day < today).map((day) => {
    const after = new Date(`${day}T12:00:00Z`);
    after.setUTCDate(after.getUTCDate() + 1);
    return after.toISOString().slice(0, 10);
  });
  return newest(cityCandidates(p.slug)?.checked, ...p.elections.map((e) => e.since), ...passed, ...closed)!;
}
