// Each state's next statewide election, from that state's own election office or laws. A state is
// listed only when an official page gives a fixed date, and the snippet is that page's exact words
// (npm run check:elections fetches each page and checks them). No date, no line. Candidate names
// never appear here: official lists come only after filing closes.
import { STATES } from './states';

export type NextElection = {
  /** YYYY-MM-DD, the election day. */
  date: string;
  /** The election's official name, e.g. "Presidential Primary Election". */
  name: string;
  /** An official page that gives the date. */
  sourceUrl: string;
  /** Exact words from that page, including the date. */
  snippet: string;
  /** For a calendar grid that prints the year only as a column heading: that heading, which must
   *  also be on the page (see lib/elections-2027.ts). */
  yearHeading?: string;
  /** The snippet is the law that sets the day ("the first Tuesday in March"), not a printed date. */
  law?: true;
  /** YYYY-MM-DD, the day the snippet was last matched on the page. */
  checked: string;
  /** YYYY-MM-DD, the day this line went on the page or last changed. Bump it whenever the date, name
   *  or source changes: it sets the state page's dateModified and sitemap date. */
  since: string;
};

export const NEXT_ELECTIONS: Partial<Record<string, NextElection>> = {
  al: {
    date: '2028-03-07',
    name: 'Primary Election',
    sourceUrl: 'https://www.sos.alabama.gov/sites/default/files/election-data/Alabama%20Election%20Chart%202026-2036%208.7.2026.pdf',
    snippet: '2028 Primary - 3/7/2028; 2028 Runoff - 4/4/2028; 2028 General - 11/7/2028',
    checked: '2026-12-25',
    since: '2026-11-17',
  },
  ca: {
    date: '2028-03-07',
    name: 'Primary Election',
    sourceUrl: 'https://www.sos.ca.gov/elections/political-parties/political-bodies-attempting-qualify',
    snippet: 'March 7, 2028, Primary Election',
    checked: '2026-12-25',
    since: '2026-11-17',
  },
  dc: {
    date: '2027-04-06',
    name: 'Special Election for At-Large Member of the D.C. Council',
    sourceUrl: 'https://dcboe.org/elections/at-large_member_of_the_council_special_election',
    snippet: 'Tuesday, April 6, 2027 - Special Election At-Large Member of the D.C. Council Special Election',
    checked: '2026-12-07',
    since: '2026-11-17',
  },
  fl: {
    date: '2028-03-21',
    name: 'Presidential Preference Primary',
    sourceUrl: 'https://dos.fl.gov/elections/for-voters/quick-facts-presidential-preference-primary/',
    snippet: 'next Presidential Preference Primary Election (PPP) is on March 21, 2028.',
    checked: '2026-12-25',
    since: '2026-11-17',
  },
  il: {
    date: '2028-03-21',
    name: 'General Primary Election',
    // The state board's site closes this file to scripts, so this is a county election office's page.
    sourceUrl: 'https://www.dupagecounty.gov/elected_officials/election_and_voter_information/',
    snippet: 'March 21, 2028 - General Primary',
    checked: '2026-12-25',
    since: '2026-12-25',
  },
  ky: {
    date: '2027-05-18',
    name: 'Primary Election',
    sourceUrl: 'https://elect.ky.gov/Pages/default.aspx',
    snippet: 'May 18, 2027 - Primary Election Day',
    checked: '2026-12-25',
    since: '2026-11-17',
  },
  ms: {
    date: '2027-08-03',
    name: 'Primary Election',
    sourceUrl: 'https://www.sos.ms.gov/sites/default/files/publications/Election%20Calendar_2026.pdf',
    snippet: 'August 3............................................................Primary Election',
    yearHeading: '2027 Election',
    checked: '2026-12-25',
    since: '2026-11-17',
  },
  nv: {
    date: '2028-02-01',
    name: 'Presidential Preference Primary Election',
    sourceUrl: 'https://www.leg.state.nv.us/App/InterimCommittee/REL/Document/33790',
    snippet: 'February 1, 2028 Presidential Preference Primary Election',
    checked: '2026-12-25',
    since: '2026-11-17',
  },
  pa: {
    date: '2027-05-18',
    name: 'Municipal Primary',
    sourceUrl: 'https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/voting-and-elections/running-for-office/2027/2027-election-calendar.pdf',
    snippet: 'Tuesday, May 18, 2027 Municipal Primary',
    checked: '2026-12-25',
    since: '2026-11-17',
  },
  vt: {
    date: '2028-03-07',
    name: 'Major Party Presidential Primary',
    // The Secretary of State's site is closed to Claude agents, so this is the law that sets the day.
    sourceUrl: 'https://legislature.vermont.gov/statutes/section/17/057/02701',
    snippet: 'In presidential election years, a presidential primary for each major political party shall be held in all municipalities on the first Tuesday in March.',
    law: true,
    checked: '2026-12-25',
    since: '2026-12-25',
  },
};

/** Lines taken off a state page, and the day they came off (state code → YYYY-MM-DD). When an entry
 *  is deleted from NEXT_ELECTIONS because its page no longer says the date, add it here. */
export const LINES_REMOVED: Partial<Record<string, string>> = { mn: '2026-12-22' };

export const ELECTION_OVER_SENTENCE = 'This election is over. These pages show where candidates stood before it.';

/** An election stays current through Election Day itself. */
export function electionIsOver(date: string, today: string): boolean {
  return date < today;
}

/** Today as YYYY-MM-DD in Eastern time. Midnight Eastern is about when the last polls close (Hawaii and
 *  Alaska), so an election stays "next" until voting has ended everywhere, and no later. */
export function todayEastern(now = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
}

/** The state's next election, or null when none is listed or the listed one has passed. */
export function nextElection(code: string, today = todayEastern()): NextElection | null {
  const e = NEXT_ELECTIONS[code];
  return e && e.date >= today ? e : null;
}

/** "Tuesday, March 7, 2028". Dates are calendar days, so they are read in UTC to avoid a shift. */
export function electionDay(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/** D.C. is not a state, so its whole-city elections are districtwide. */
export function scope(code: string): string {
  return code === 'dc' ? 'districtwide' : 'statewide';
}

/** "sos.ca.gov", shown as the source's name. */
export function sourceHost(url: string): string {
  return new URL(url).hostname.replace(/^www\./, '');
}

/** The question and answer for a state page, or null when no official date is listed. */
export function nextElectionFaq(code: string, today = todayEastern()): { q: string; a: string } | null {
  const e = nextElection(code, today);
  if (!e) return null;
  const name = code === 'dc' ? 'the District of Columbia' : STATES[code];
  return {
    q: `When is my next election in ${name}?`,
    a: `The next ${scope(code)} election on ${name}’s official calendar is the ${e.name} on ${electionDay(e.date)}, according to ${sourceHost(e.sourceUrl)}. ${code === 'dc' ? 'A special election can be added before then.' : 'A special election can be added before then, and local elections can come sooner, so check your county or city elections office too.'} Official candidate lists are posted after filing closes, and Plain Ballot will quote the candidates then.`,
  };
}

/** The day the next-election line on a state page last changed: the day it went up or was edited,
 *  the day after the election once it has passed (the line drops off), or the day it was removed. */
export function nextElectionChanged(code: string, today = todayEastern()): string | undefined {
  const e = NEXT_ELECTIONS[code];
  if (!e) return LINES_REMOVED[code];
  if (e.date >= today) return e.since;
  const after = new Date(`${e.date}T12:00:00Z`);
  after.setUTCDate(after.getUTCDate() + 1);
  return after.toISOString().slice(0, 10);
}
