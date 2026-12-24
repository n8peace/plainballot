// One page per election a voter would search for, built only from lib/elections-2027.ts. An entry's
// page is its state plus whether it is a special election, so a primary, general, and runoff share a
// page, and no address carries a date: a moved date never moves a page.
import { ELECTIONS_2027, type Election2027 } from './elections-2027';
import { newest } from './newest';
import { electionIsOver, todayEastern } from './next-election';
import { SITE_URL } from './share';
import { STATES, stateSlug } from './states';

export function pageSlug(e: Pick<Election2027, 'state' | 'name'>): string {
  return `${stateSlug(e.state)}${/special/i.test(e.name) ? '-special-election' : ''}`;
}

export function pagePath(e: Pick<Election2027, 'state' | 'name'>): string {
  return `/elections/2027/${pageSlug(e)}`;
}

/** The words a voter searches. A district number or office here must be in that page's entries
 *  (tests/election-pages.test.ts). A new page without a line gets the plain fallback. */
const HEADINGS: Record<string, string> = {
  'florida-special-election': 'Florida House 111, 112, and Senate 39 special election 2027',
  'louisiana-special-election': 'Louisiana House 22, 61, 77, 94, 99, and 103 special election 2027',
  'district-of-columbia-special-election': 'D.C. special election 2027: At-Large and Ward 4 Council',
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
  return [...by.entries()].map(([slug, elections]) => {
    const code = elections[0].state;
    const special = slug.endsWith('-special-election');
    return {
      slug, code, elections,
      path: `/elections/2027/${slug}`,
      url: `${SITE_URL}/elections/2027/${slug}`,
      heading: HEADINGS[slug] ?? `${STATES[code]} ${special ? 'special ' : ''}election 2027`,
    };
  });
}

export function electionPage(slug: string): ElectionPage | undefined {
  return electionPages().find((p) => p.slug === slug);
}

export function pageTitle(p: ElectionPage): string {
  const full = `${p.heading} · Plain Ballot`;
  return full.length <= 60 ? full : p.heading;
}

export function pageDescription(p: ElectionPage): string {
  const days = new Map<string, boolean>();
  for (const e of p.elections) {
    const day = new Date(`${e.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
    days.set(day, (days.get(day) ?? true) && !!e.ifNeeded);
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
  const closed = p.elections.filter((e) => e.registerBy && e.registerBy.date < today).map((e) => {
    const after = new Date(`${e.registerBy!.date}T12:00:00Z`);
    after.setUTCDate(after.getUTCDate() + 1);
    return after.toISOString().slice(0, 10);
  });
  return newest(...p.elections.map((e) => e.since), ...passed, ...closed)!;
}
