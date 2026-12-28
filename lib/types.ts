import type { Importance, IssueId, Position } from './issues';

/** One sourced claim about where a candidate or measure stands on one issue. */
export interface Stance {
  pos: Position;
  /** One neutral sentence a voter can read. */
  text: string;
  /** The exact passage from the source that backs this claim. */
  quote?: string;
  sourceUrl?: string;
  /** How many independent research agents agreed, e.g. "3/3". */
  agreement?: string;
  /** Whose words the quote is, when independent checks agreed. Absent means not labeled. */
  voice?: Voice;
}

export type Voice = 'own' | 'record' | 'reported';

/** Shown after "Quoted from <site>". Same style for all three, so none reads as better. */
export const VOICE_LABEL: Record<Voice, string> = {
  own: 'Their own words',
  record: 'Official record',
  reported: 'A description, not their words',
};

/** Why a position is held: its quote left the source page, or a recheck could not confirm it. */
export const HOLD_REASONS = ['source-changed', 'agents-disagreed', 'no-source-found'] as const;

/**
 * A position we took down while it is under review. It carries no
 * side and no quote, so nothing can score or repeat it. See "Held positions" in docs/ARCHITECTURE.md.
 */
export interface Held {
  reason: (typeof HOLD_REASONS)[number];
  /** The page the quote came from. Absent when the data's hold could not be read in full. */
  sourceUrl?: string;
}

/** Shown in place of a held position. It says why it is held, and nothing about the candidate. */
export const HELD_LABELS: Record<Held['reason'], string> = {
  'source-changed': 'Source changed. We are rechecking this.',
  'agents-disagreed': 'Under review. A recheck did not agree on this position.',
  'no-source-found': 'Under review. A recheck did not find a source for this.',
};

/** Shown where a race's fit and leader would be, when a held position is on one of the voter's issues. */
export const NO_MATCH_LABEL = 'No best match shown. A position in this race is under review.';

export interface Choice {
  id: string;
  name: string;
  party?: string;
  url?: string;
  stances: Partial<Record<IssueId, Stance>>;
  /** Issues whose position is held. Never also in `stances`. Absent when nothing is held. */
  held?: Partial<Record<IssueId, Held>>;
  /** The data holds a position here without naming a known issue, so this race shows no match at all. */
  holdUnclear?: true;
}

export interface Fact {
  value: string;
  label: string;
}

export type ContestKind = 'candidate' | 'measure' | 'retention';

export interface Contest {
  id: string;
  /** Research division key used only to link this contest, never the voter's other districts. */
  division?: string;
  kind: ContestKind;
  office: string;
  sub: string;
  summary?: string;
  /** Issues this office or measure actually decides. */
  issues: IssueId[];
  choices: Choice[];
  /** False when we have the contest but haven't researched positions yet. */
  researched: boolean;
  /** A person checked this research in addition to the agents. */
  reviewedByPerson?: boolean;
  sources?: string;
  /** Day the research for this contest was last checked (YYYY-MM-DD). */
  checkedAt?: string;
  /** Retention only: the judge's record on the one issue we can measure, plus facts to weigh. */
  record?: { issue: IssueId; stance: Stance; facts: Fact[] };
}

/** One upcoming election we list for a voter's districts. */
export interface UpcomingElection {
  state: string; // two-letter, lowercase
  stateName: string;
  date: string; // YYYY-MM-DD
  name: string;
  /** The city, town, county, or district named by a local election. */
  place: string | null;
  /** Held only if an earlier round leaves the race open. */
  ifNeeded: boolean;
  /** Days from today, in Eastern time. 0 is election day. */
  daysLeft: number;
  /** 'maybe' when it covers only some districts and we could not tell the voter's. */
  match: 'yes' | 'maybe';
  why: string;
  /** True when only some districts vote in it. */
  districtsOnly: boolean;
  /** True when the date is used across the state, but only areas with a contest vote that day. */
  contestOnly: boolean;
  /** True when official documents also set a statewide question for a local election day. */
  statewideQuestion: boolean;
  /** True when a primary shares its day and ballot with local questions or special elections. */
  mixedBallot: boolean;
  /** More to know, in pieces, each fact linked to its official page. */
  note: { text: string; url: string | null }[] | null;
  /** The official office page for a conditional local election day. */
  officialOfficeUrl: string | null;
  /** Specific link words for that office, or null for the standard wording. */
  officialOfficeText: string | null;
  /** Set for a party primary. `rule` is the state's own rule in pieces, each with the law behind it
   *  where it has one; empty where we have not confirmed one. */
  party: { note: string; rule: { text: string; url: string | null }[] } | null;
  /** Present only when an official law calls this primary nonpartisan. */
  nonpartisan: { text: string; url: string } | null;
  /** The last day to register. Calendar dates have two official documents; law-only arithmetic is labeled. */
  registerBy: {
    date: string;
    passed: boolean;
    /** The time zone whose midnight ends that day. */
    zone: string;
    /** Cutoff times within the day, by method. */
    cutoff: { text: string; source: { text: string; url: string } | null } | null;
    guide: { source: { url: string; label: string }; options: { text: string; url?: string }[] } | null;
    otherDeadline: { date: string; text: string; url: string } | null;
    method: string | null;
    calendarUnconfirmed: { text: string; url: string } | null;
    sources: { url: string; label: string }[];
    /** What a party change after that day means, with the law. */
    partyChange: { text: string; url: string } | null;
    laterRegistration: { text: string; url: string; date?: string; passedText?: string } | null;
  } | null;
  offices: string[];
  sources: { url: string; label: string }[];
  /** This election's page on plainballot.com, when there is one. */
  page: string | null;
}

export interface NextVote {
  /** 'none': we list nothing, which is not the same as no election. 'unknown-place': no districts.
   *  'held': the voter may have an earlier election whose date we have not confirmed. Read `held`
   *  first, and never call the first of `elections` the voter's next election. */
  status: 'listed' | 'held' | 'none' | 'unknown-place';
  /** Only with 'held': whole sentences that say what is not confirmed. */
  held?: string[];
  /** Only with 'held': what a county, not Plain Ballot, says about a held election. Say only the
   *  first whose `through` day (Eastern time) has not passed. */
  heldLines?: { parts: { text: string; url: string | null }[]; through: string }[];
  elections: UpcomingElection[];
  /** Where to find an official election office. */
  officeUrl: string;
}

export interface Ballot {
  electionName: string;
  /** The voter's districts, when their address was found. */
  districts?: { key: string; label: string }[];
  /** True when the address was found but none of its races are researched yet. */
  needsResearch?: boolean;
  /** True when only some of the ballot is covered (outside California: federal races only). */
  partial?: boolean;
  electionDate: string; // YYYY-MM-DD
  /** True beginning the day after this ballot's election, in Eastern time. */
  electionPassed?: boolean;
  /** Officially sourced 2027 dates. This list is not every election. */
  nextElections?: string;
  place: string;
  sample: boolean;
  notice?: string;
  /** When the voter votes next, from official dates. Added to address lookups. */
  nextVote?: NextVote;
  contests: Contest[];
}

export interface Prefs {
  sel: IssueId[];
  pos: Partial<Record<IssueId, Position>>;
  imp: Partial<Record<IssueId, Importance>>;
}
