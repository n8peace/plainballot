// Elections in 2027 from official government pages: statewide ones (districtwide for D.C.), local
// election days that apply only where an area has a contest, and elections in named areas. A new
// entry needs two official documents that independently establish the date (see confirm below).
// An order that calls an election never counts alone: a later order can move the date.
// Same rules as lib/next-election.ts: a date is listed only when an official page prints it, the
// snippet is that page's exact words, and npm run check:2027 rechecks them every Monday. Offices
// are listed only as the official page lists them. Candidate names never appear here.
import { SITE_URL } from './share';
import { newest } from './newest';
import { NEXT_ELECTIONS, electionDay, electionIsOver, sourceHost, todayEastern } from './next-election';
import { STATES, stateSlug } from './states';

/** A second official document that gives the same date. */
export type Confirmation = {
  url: string;
  /** The link's words on the page. */
  label: string;
  /** Exact words from the document, including the date (or, for a law, the rule that sets it). */
  snippet: string;
  /** Additional exact pieces needed when a law or calendar cell is split by the document layout. */
  moreSnippets?: string[];
  /** As on Election2027: the year, when the document prints it only as a heading. */
  yearHeading?: string;
  /** A calendar-grid cell whose month and year are printed in its heading, not in the cell. */
  monthHeading?: string;
  /** The document is a law that sets the day by rule, so the snippet has no calendar date. */
  law?: true;
  /** For a scan with no readable text: the snippet was read once from the image, on `checked`, and
   *  the weekly check compares the file's SHA-256 fingerprint instead of its words. */
  sha256?: string;
};

/** Exact words from a law. npm run check:2027 reads each page again, so a changed law fails. */
export type LawFact = { url: string; label: string; snippet: string; checked: string };

/** One line in a city's dates box. `proof` is the exact words behind the line, checked every week.
 *  It is empty only for a line that states no fact from a source, such as what we have not confirmed. */
export type VoterItem = { label: string; text: string; links: { url: string; label: string }[]; proof: Proof[] };
export type VoterInfo = { id: string; heading: string; items: VoterItem[] };

/** A sentence in pieces, so that its words can link to the law behind them. */
export type RulePart = { text: string; url: string | null };

export type Election2027 = {
  state: string;
  /** For an election held in only part of the state: where, in plain words. */
  area?: string;
  /** What the named area is. Never infer this from the election name. */
  areaKind?: 'city' | 'town' | 'county' | 'district';
  /** The official page for a registration deadline we have looked for and not confirmed. */
  deadlineUnconfirmed?: string;
  /** Counties or parishes, shown after the area where there is room. */
  areaDetail?: string;
  /** The same area as lib/address/census.ts district keys. In the order of `confirm` when there is
   *  one document per district. */
  districts?: string[];
  /** County keys containing a city or town. A known different county rules the place out when the
   *  address lookup returns no place; a containing county alone is still not enough to say yes. */
  containingCounties?: string[];
  /** A smaller voting district that the address lookup does not return. A match to `districts`
   *  remains uncertain and uses these words to say what the voter must live in. */
  unresolvedArea?: string;
  /** The date is used across the state, but a voter has something to vote on only where an area
   *  has a contest that day. This is not a statewide election. */
  localContestOnly?: true;
  /** The official office page voters should check for a local contest, not a calendar download. */
  officialOfficeUrl?: string;
  /** More specific link words when the kind of local office matters. */
  officialOfficeText?: string;
  /** A primary the linked law or election office calls nonpartisan, and the words that say so.
   *  Suppresses the generic party note. */
  nonpartisan?: LawFact & { text: string };
  /** The state's party rule, only where we have read the law. */
  partyRule?: RulePart[];
  /** The name says "primary", but the same ballot day also holds local questions or special
   *  elections. No words may suggest that the whole day is a primary. */
  mixedBallot?: true;
  /** On a local election day, official documents also set a statewide question for the date. */
  statewideQuestion?: true;
  /** On the election's own page: the other dates and questions a voter there has. */
  voterInfo?: VoterInfo[];
  /** Sentences shown with the election everywhere, each fact linked to its official page. */
  note?: RulePart[];
  /** On the state's page only: other seats whose election dates we have not confirmed (see HELD). */
  heldNote?: string;
  /** Shown after heldNote: dates a county gives for one of those seats. */
  heldLines?: DatedLine[];
  /** The last day to register. Confirmed calendar dates have two official documents. A date
   *  calculated only from state law is labeled and kept off the sitewide deadline list. */
  registerBy?: {
    date: string;
    confirm: Confirmation[];
    checked: string;
    partyChange?: LawFact & { text: string };
    /** A second document for the same words goes in `also`. */
    laterRegistration?: LawFact & { text: string; date?: string; passedText?: string; moreSnippets?: string[]; also?: Proof[] };
    /** Cutoff times within the day, said for the method each covers. */
    cutoff?: { text: string; source?: { text: string; url: string }; proof: Proof[] };
    /** A method named in the main deadline, such as in person or by mail. */
    method?: string;
    /** Registration instructions shown only while the main deadline is open. */
    guide?: { source: Confirmation; options: { text: string; url?: string }[] };
    /** Another election deadline shown only through its own day. */
    otherDeadline?: { date: string; text: string; url: string; proof: Proof[] };
    /** The calendar has not published these dates; they are arithmetic from the linked law. */
    calendarUnconfirmed?: { text: string; url: string };
    /** Where these districts sit in an earlier time zone than the state's latest. */
    zone?: string;
  };
  /** The election is held only if an earlier round leaves the race open. The words that say so are
   *  in a confirm snippet, or on the page below. False for a runoff that an official page says will
   *  be held: the earlier round is over. */
  ifNeeded?: boolean;
  ifNeededUrl?: string;
  ifNeededSnippet?: string;
  /** YYYY-MM-DD */
  date: string;
  /** The election's name as the official page gives it. */
  name: string;
  sourceUrl: string;
  /** The government office behind the source, when its hostname does not say that clearly. */
  sourceLabel?: string;
  /** The source is a law that sets the day by rule, so its snippet has no calendar date. */
  sourceLaw?: true;
  /** Exact words from the source, including the date. */
  snippet: string;
  /** More exact words that must be on the source page, such as each other district's own dates. */
  moreSnippets?: string[];
  /** For a calendar grid that prints the year only as a column heading: that heading, which must
   *  also be on the page. The snippet then needs only the month and day. */
  yearHeading?: string;
  /** What is on the ballot, only as an official page lists it. Empty when the state hasn't said. */
  offices: string[];
  officesSourceUrl?: string;
  /** Exact words from the offices page that tie the list to 2027 (a heading or a grid row). Each
   *  office above must also appear on that page, in the same words. In a calendar grid, the match
   *  of each office to the 2027 column was read by hand on `checked`. */
  officesSnippets?: string[];
  /** The second official document, or one per district. Missing only on entries listed in
   *  ONE_SOURCE, which were on the page before this rule. */
  confirm?: Confirmation[];
  /** What the confirming documents are, shown before their links. */
  confirmBy?: string;
  /** When both documents come from the office that administers its own election. */
  sameOffice?: string;
  /** YYYY-MM-DD, the day the snippets were last matched. */
  checked: string;
  /** YYYY-MM-DD, the day this entry went up or last changed. Bump it on any change. */
  since: string;
};

// The Florida Senate's copy: the Legislature's joint site is closed to Claude agents. A new edition
// comes out each summer, after both elections that cite it.
const FL_LAW = (section: string) => `https://www.flsenate.gov/Laws/Statutes/2026/${section}`;
const FL_PRIMARY_LAW: LawFact = {
  url: FL_LAW('101.021'), label: 'Florida law, section 101.021', checked: '2026-12-25',
  snippet: 'In a primary election a qualified elector is entitled to vote the official primary election ballot of the political party designated in the elector’s registration, and no other.',
};
const FL_OPEN_PRIMARY_LAW: LawFact = {
  url: 'https://www.flsenate.gov/Laws/Constitution#A6S05', label: 'Florida Constitution, Article VI, section 5(b)', checked: '2026-12-25',
  snippet: 'If all candidates for an office have the same party affiliation and the winner will have no opposition in the general election, all qualified electors, regardless of party affiliation, may vote in the primary elections for that office.',
};
/** A party change after the books close waits for a later election when this one picks a nominee. */
const FL_PARTY_CHANGE_LAW = {
  url: FL_LAW('97.055'), label: 'Florida law, section 97.055(1)(c)', checked: '2026-12-25',
  text: 'A change of party after this date does not count for this primary.',
  snippet: 'When the registration books are closed for an upcoming election, an update or change to a voter’s party affiliation made pursuant to s. 97.1031 shall be permitted for that upcoming election unless such election is for the purpose of nominating a political party nominee, in which case the update or change shall be permitted only for the purpose of subsequent elections.',
};
const OH_ISSUE_ONLY_LAW: LawFact = {
  url: 'https://codes.ohio.gov/ohio-revised-code/section-3513.18', label: 'Ohio law, section 3513.18', checked: '2026-12-24',
  snippet: 'It shall not be necessary for electors desiring to vote only on the question or issue to declare their political affiliation.',
};
const IN_CALENDAR = 'https://www.in.gov/sos/elections/files/2026-Election-Calendar-Election-Administrators-Edition-Revised-March-2026.pdf';
const IN_LOCAL_QUESTION: LawFact = {
  url: IN_CALENDAR, label: 'Indiana Election Division, local questions', checked: '2026-12-24',
  snippet: 'a local public question permitted to be printed on the primary election ballot',
};
export const PARTY_LAWS = [FL_PRIMARY_LAW, FL_OPEN_PRIMARY_LAW, FL_PARTY_CHANGE_LAW, OH_ISSUE_ONLY_LAW];

const NH_CITY_LAW: LawFact = {
  url: 'https://gc.nh.gov/rsa/html/III/44/44-11.htm', label: 'New Hampshire law, RSA 44:11', checked: '2026-12-24',
  snippet: 'The meeting of the voters of each ward for the election of city and ward officers shall be held on such day as may be fixed by law or by ordinance of the city council',
};
const OK_QUESTION: LawFact = {
  url: 'https://oklahoma.gov/sos/executive-legislative-records/legislative-branch/statewide-petitions-state-questions/proposed-questions.html',
  label: 'Oklahoma Secretary of State, State Question 848', checked: '2026-12-24',
  snippet: 'Question of whether the Legislature shall call a State Constitutional Convention ELECTION DATE: 04/06/2027',
};
const OK_QUESTION_ORDER: LawFact = {
  url: 'https://oklahoma.gov/governor/newsroom/newsroom/2026/governor-stitt-sends-constitutional-convention-to-vote-of-the-pe1.html',
  label: 'Oklahoma Governor, State Question 848', checked: '2026-12-24',
  snippet: 'The Executive Proclamation sets a special election for April 6, 2027',
};
const NY_VILLAGES: LawFact = {
  url: 'https://www.monroecounty.gov/files/boe/Calendars/VM27%20LEGAL%20NOTICE.pdf', label: 'Monroe County, village elections', checked: '2026-12-24',
  snippet: 'The March Village General Election will be held on Tuesday, March 16, 2027.',
};
const NC_LAW = 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_163';
const NC_PRIMARIES: LawFact = {
  url: `${NC_LAW}/GS_163-279.html`, label: 'North Carolina law, section 163-279', checked: '2026-12-24',
  snippet: 'If the election is nonpartisan and the election and runoff election method of election is used, the election shall be held on the fourth Tuesday before the Tuesday after the first Monday in November',
};
/** Facts beside an election that are not party laws, checked every week like the party laws. */
export const NOTE_FACTS = [IN_LOCAL_QUESTION, NH_CITY_LAW, OK_QUESTION, OK_QUESTION_ORDER, NY_VILLAGES, NC_PRIMARIES];

/** Exact words on an official page. npm run check:2027 reads them again. */
export type Proof = { url: string; snippet: string };

/** A seat with an election called or expected, whose date two official documents do not give yet. */
export type Held = {
  /** The lib/address/census.ts key: a numbered legislative district, or a county. */
  key: string;
  /** The seat's name in the answer. */
  seat: string;
  /** The seat is not open yet, so the election is likely and not certain. */
  expected?: true;
  /** For a place whose election site we could not read: the whole answer. We do not know of an
   *  election there, so this never says there is one. */
  unread?: string;
  /** Dates one county gives for this seat, in its own words and never as our confirmed date. */
  says?: CountySays;
};
export type CountySays = {
  county: string;
  /** The county's lib/address/census.ts key. An address found in another county is not told this. */
  countyKey: string;
  url: string;
  registerBy: string;
  earlyVoting: [from: string, to: string];
  /** The page's own words, and the day a person or script last read them there. */
  snippets: string[];
  checked: string;
};
/** One sentence, and the last day (Eastern time) it may be shown. */
export type DatedLine = { parts: RulePart[]; through: string };

/** What the county says, soonest to end first. Show only the first line that has not ended: the
 *  deadline goes after its day, and early voting after its last day. Eastern time ends the day an
 *  hour before Texas does, so nobody is told to register once the day is over there. */
export function countyLines(seat: string, says: CountySays, own: boolean): DatedLine[] {
  const [from, to] = says.earlyVoting.map((d) => electionDay(d).replace(/^\w+, |, \d{4}$/g, ''));
  const lead: RulePart[] = own ? [] : [{ text: `If you live in ${seat}, `, url: null }];
  const source = { text: `${says.county} says`, url: says.url };
  return [
    { through: says.registerBy, parts: [...lead, source, { text: ` to register by ${electionDay(says.registerBy)}, and that early voting runs ${from} to ${to}.`, url: null }] },
    { through: says.earlyVoting[1], parts: [...lead, source, { text: ` early voting runs ${from} to ${to}, ${says.earlyVoting[1].slice(0, 4)}.`, url: null }] },
  ];
}
/** News reports give February 2, 2027 as the election day, but no official document we could read does, so we
 *  do not. The deadline fits that day: Texas closes registration 30 days before, which is Sunday,
 *  January 3, so it moves to Monday, January 4. The site asks for 30 seconds between requests. */
const HD93_SAYS: CountySays = {
  county: 'Tarrant County', countyKey: 'tx/county-tarrant',
  url: 'https://www.tarrantcountytx.gov/en/elections/current-election-information.html',
  registerBy: '2027-01-04', earlyVoting: ['2027-01-20', '2027-01-29'],
  snippets: ['Last day to register to vote: Monday, January 4, 2027 (Postmarked)', 'Early Voting: Wednesday, January 20, 2027 - Friday, January 29, 2027'],
  checked: '2026-12-25',
};
/** An address in one of these is told so first, and the dates we have proved come after it, never as
 *  its next election. Take a seat off only when its election is on the list, or is over. */
export const HELD: Held[] = [
  { key: 'tx/sldl-93', seat: 'State House District 93', says: HD93_SAYS }, // the Tarrant County election page shows a special election, but no election day
  { key: 'tx/sldu-14', seat: 'State Senate District 14' }, // vacant, and no date was found
  { key: 'tx/sldu-16', seat: 'State Senate District 16' }, // vacant, and no date was found
  { key: 'ca/sldu-11', seat: 'State Senate District 11', expected: true }, // opens in January 2027, and no date was found
  { key: 'fl/sldl-14', seat: 'State House District 14', expected: true }, // the member is resigning, and no date was found
  { key: 'fl/county-duval', seat: 'Duval County', unread: 'We could not read the election site for Duval County, which includes Jacksonville, so a local election there may be missing from this list.' },
  { key: 'ms/sldu-33', seat: 'State Senate District 33' }, // called, but only one official document gives the date
  { key: 'ms/sldu-45', seat: 'State Senate District 45' }, // no date was found
  { key: 'wi/sldl-15', seat: 'State Assembly District 15', expected: true }, // the member is resigning, and no date was found
  { key: 'ny/sldu-35', seat: 'State Senate District 35' }, // vacant from January 2027, and no date was found
];
/** Shown on the state's pages only. An address gets its own answer from HELD instead. */
const heldNote = (places: string, dates = 'the date'): string =>
  `${places}, which may come sooner. We have not confirmed ${dates}. If you live there, ask your local election office.`;
const WI_HELD = heldNote('State Assembly District 15 may also need a special election');
const FL_HELD = `${heldNote('State House District 14 may also need a special election')} We could not read the election site for Duval County, which includes Jacksonville, so a local election there may be missing.`;
export const FL_PARTY_RULE: RulePart[] = [
  { text: 'Florida ', url: null },
  { text: 'usually limits', url: FL_PRIMARY_LAW.url },
  { text: ' a primary to voters registered with that party, but ', url: null },
  { text: 'opens it to everyone', url: FL_OPEN_PRIMARY_LAW.url },
  { text: ' when all candidates for the office are from one party and the winner has no opponent in the general election.', url: null },
];
/** Florida closes registration this many days before each election (section 97.055). */
const FL_REGISTRATION_LAW = {
  url: FL_LAW('97.055'), label: 'Florida law, section 97.055', law: true as const,
  snippet: 'The registration books must be closed on the 29th day before each election',
};
const FL_REGISTRATION_GUIDE: Confirmation = {
  url: 'https://dos.fl.gov/elections/for-voters/voter-registration/register-to-vote-or-update-your-information/',
  label: 'Florida Division of Elections, registration guide',
  snippet: 'You can apply to register to vote in any of the following ways:',
  moreSnippets: [
    'Online at RegisterToVoteFlorida.gov',
    "Through any tax collector's office that issues Florida driver licenses or state identification cards.",
    'By mail or in person.',
  ],
};
const FL_ONLINE_CUTOFF = {
  text: 'Online applications are accepted until 11:59 p.m. Eastern that day, according to',
  source: { text: 'the Broward County elections office.', url: 'https://browardvotes.gov/register-vote/how-register' },
  proof: [{ url: 'https://browardvotes.gov/register-vote/how-register', snippet: 'you may submit your application up until 11:59 p.m. Eastern Time 29 days before the election' }],
};
const FL_REGISTRATION_DETAILS = {
  cutoff: FL_ONLINE_CUTOFF,
  guide: {
    source: FL_REGISTRATION_GUIDE,
    options: [
      { text: 'Online at RegisterToVoteFlorida.gov', url: 'https://registertovoteflorida.gov/' },
      { text: 'By mail' },
      { text: 'In person at your county Supervisor of Elections office' },
      { text: 'Or at a tax collector’s office that issues driver licenses' },
    ],
  },
  otherDeadline: {
    date: '2027-01-14',
    text: 'Last day to ask for a mail ballot to be sent to you: Thursday, January 14, 2027.',
    url: 'https://dos.fl.gov/elections/for-voters/special-elections/',
    proof: [{ url: 'https://dos.fl.gov/elections/for-voters/special-elections/', snippet: 'Deadline to request vote-by-mail ballot be mailed: January 14, 2027' }],
  },
};
/** Both documents say the same day: the Division prints the date, and the law sets it. */
const flRegisterBy = (date: string, divisionSays: string, partyChange?: typeof FL_PARTY_CHANGE_LAW) => ({
  date,
  // Every district listed is in Miami-Dade, on Eastern time.
  zone: 'America/New_York',
  partyChange,
  confirm: [{ url: FL_URL, label: 'Division of Elections', snippet: divisionSays }, FL_REGISTRATION_LAW],
  checked: '2026-12-25',
});

const KY_OFFICES = ['Governor', 'Lieutenant Governor', 'Secretary of State', 'Attorney General', 'Auditor of Public Accounts', 'State Treasurer', 'Commissioner of Agriculture'];
const KY_OFFICES_URL = 'https://elect.ky.gov/Resources/Documents/Election%20Schedule%202026-2036.pdf';
const KY_OFFICES_SNIPPETS = ['Governor, Lieutenant Governor, Secretary of State, Attorney General, Auditor of Public Accounts, State Treasurer, Commissioner of Agriculture'];
const MS_URL = 'https://www.sos.ms.gov/sites/default/files/publications/Election%20Calendar_2026.pdf';
// In the calendar's own words, under "Elected Offices for 2027" and "Statewide:".
const MS_OFFICES = ['Governor', 'Lt. Governor', 'Secretary of State', 'Auditor', 'Attorney General', 'Treasurer', 'Commissioner of Insurance', 'Commissioner of Ag. & Commerce', 'State Senators', 'State Representatives', 'Transportation Commissioners', 'Public Service Commissioners', 'District Attorney'];
const MS_OFFICES_SNIPPETS = ['Elected Offices for 2027'];
const LA_ETHICS_URL = 'https://www.ethics.la.gov/Pub/CampFinan/Sched/20271009.pdf';
const PA_URL = 'https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/voting-and-elections/running-for-office/2027/2027-election-calendar.pdf';
const PA_UPCOMING = 'https://www.pa.gov/agencies/vote/elections/upcoming-elections';
const PA_OFFICE = { confirmBy: 'Same office', sameOffice: 'the Pennsylvania Department of State' };
const NY_CALENDAR = 'https://www.monroecounty.gov/files/boe/Calendars/2027-political%20calendar%20quad-fold%2012-18-2026.pdf';
const NC_BOARD = 'https://www.ncsbe.gov';
const ncLaw = (snippet: string): Confirmation => ({ url: NC_PRIMARIES.url, label: NC_PRIMARIES.label, law: true, snippet });
const NC_NOVEMBER = ncLaw('the election shall be held on Tuesday after the first Monday in November');
const NC_SDR = `${NC_LAW}/GS_163-82.6B.html`;
/** A town or city election has early voting only where its governing body adopts it. */
const NC_MUNICIPAL_EARLY = { url: `${NC_LAW}/GS_163-302.html`, snippet: 'mail-in absentee voting and early voting may, upon resolution of the municipal governing body, be permitted' };
/** The state board prints each deadline, and the law sets it 25 days before. */
const ncRegisterBy = (date: string, month: string, says: string) => ({
  date, checked: '2026-12-24',
  confirm: [
    { url: `${NC_BOARD}/news/events/voter-registration-deadline-${month}-2027-municipal-elections`, label: 'North Carolina State Board of Elections', snippet: `The voter registration deadline for the ${month[0].toUpperCase()}${month.slice(1)} 2027 municipal elections is 5 p.m. Friday, ${says}, 2027.` },
    { url: `${NC_LAW}/GS_163-82.6.html`, label: 'North Carolina law, section 163-82.6', law: true as const, snippet: 'must be postmarked at least 25 days before the primary or election' },
  ],
  cutoff: {
    text: 'The cutoff is 5:00 p.m. Eastern time. A mailed form must be postmarked by that day.',
    proof: [
      { url: `${NC_BOARD}/news/events/voter-registration-deadline-${month}-2027-municipal-elections`, snippet: `is 5 p.m. Friday, ${says}, 2027.` },
      { url: `${NC_LAW}/GS_163-82.6.html`, snippet: 'must be postmarked at least 25 days before the primary or election' },
    ],
  },
  laterRegistration: {
    url: `${NC_BOARD}/news/events/voter-registration-deadline-${month}-2027-municipal-elections`, label: 'North Carolina State Board of Elections', checked: '2026-12-25',
    text: 'After that, you may still be able to register and vote during early voting, if it is offered for this election. A change of party does not count then.',
    snippet: 'you may still be able to register and vote or make changes (except for party affiliation) to your voter registration and vote during the early voting period.',
    also: [{ url: NC_SDR, snippet: 'may register in person and then vote at an early voting site in the individual\'s county of residence during the period for early voting' }, NC_MUNICIPAL_EARLY],
  },
});
const ncDay = (month: string, says: string) => ({
  sourceUrl: `${NC_BOARD}/news/events/election-day-${month}-2027-municipal-elections`, sourceLabel: 'North Carolina State Board of Elections',
  snippet: `The ${month[0].toUpperCase()}${month.slice(1)} 2027 municipal elections are Tuesday, ${says}, 2027.`,
});
// The charters say how each city votes and in which years. The state keeps a list of charter changes.
const CHARLOTTE_CHARTER: Confirmation = {
  url: 'https://www.ncleg.gov/EnactedLegislation/SessionLaws/HTML/1999-2000/SL2000-26.html', label: 'Charlotte charter, section 2.01', law: true,
  snippet: 'Regular municipal elections shall be held in the City every two years in odd-numbered years',
  moreSnippets: ['The Mayor and members of the Council shall be elected according to the partisan election method authorized for municipalities.'],
};
const DURHAM_CHARTER: Confirmation = {
  url: 'https://www.ncleg.gov/EnactedLegislation/SessionLaws/HTML/1975-1976/SL1975-671.html', label: 'Durham charter, section 3', law: true,
  snippet: 'The non-partisan primary and election method shall be used to nominate candidates and determine the results of the City\'s elections.',
};
const DURHAM_CHARTER_CHANGES: Confirmation = {
  url: 'https://www.ncleg.gov/Files/BillDrafting/CityCharters/Charter%20of%20the%20City%20of%20Durham.pdf', label: 'changes to the Durham charter', law: true,
  snippet: 'In November of 2003, and every four years thereafter, three council members shall be elected at large for four-year terms.',
};
const CHARLOTTE = { area: 'Charlotte', areaKind: 'city' as const, districts: ['nc/place-charlotte'], containingCounties: ['nc/county-mecklenburg'] };
const DURHAM = { area: 'Durham', areaKind: 'city' as const, districts: ['nc/place-durham'], containingCounties: ['nc/county-durham', 'nc/county-orange', 'nc/county-wake'] };
const VA_URL = 'https://www.elections.virginia.gov/media/boardpapers/calendar/Five_year_election_day_calendar-2026_2030.pdf';
const VA_UPCOMING = 'https://www.elections.virginia.gov/casting-a-ballot/calendars-schedules/upcoming-elections.html';
/** The law's own site (Code of Virginia 24.2-416) closes to scripts, so this is the state's guide to it. */
const VA_REGISTRATION_GUIDE: Confirmation = {
  url: 'https://www.elections.virginia.gov/media/voter-registration-training/Guidelines-for-Voter-Registration-Drives-Rev-9-14-2026.pdf',
  label: 'Virginia Department of Elections, registration guide', law: true,
  snippet: 'For a general or primary election and certain special elections, the deadline is the close of business on the 11th day before the election.',
};
const VA_SDR = 'https://www.elections.virginia.gov/registration/same-day-voter-registration/';
const VA_SDR_TEXT = 'After that, you can still register in person through Election Day and vote using a provisional ballot.';
const VA_SDR_STATE = { url: VA_SDR, snippet: 'up to and including Election Day' };
const VA_SDR_TRAINING = { url: 'https://www.elections.virginia.gov/media/voter-registration-training/Same-Day-Registration--Print-Version-(7.2026).pdf', snippet: 'This is when the SDR process begins and continues until Election Day.' };
const VA_LATER = {
  url: VA_SDR, label: 'Virginia Department of Elections, same day registration', checked: '2026-12-25', text: VA_SDR_TEXT,
  snippet: VA_SDR_STATE.snippet, also: [VA_SDR_TRAINING],
};
/** The Department's guide gives the close of business for each of these. */
const VA_CLOSE = { text: 'In person and on paper, the cutoff is the close of business that day.', proof: [{ url: VA_REGISTRATION_GUIDE.url, snippet: VA_REGISTRATION_GUIDE.snippet }] };
const LOUDOUN = 'https://www.loudoun.gov/UpcomingElections';
const WI_URL = 'https://elections.wi.gov/sites/default/files/documents/2027%20Wisconsin%20Elections%20Calendar%20Portrait.pdf';
const WI_LAW = 'https://docs.legis.wisconsin.gov/statutes/statutes/5/i/02';
const WI_NONPARTISAN: LawFact & { text: string } = {
  url: WI_LAW, label: 'Wisconsin law, section 5.02(22)', checked: '2026-12-24',
  text: 'This primary is nonpartisan under Wisconsin law.',
  snippet: '“Spring primary” means the nonpartisan primary held on the 3rd Tuesday in February to nominate nonpartisan candidates to be voted for at the spring election.',
};
/** The calendar prints the day for mail and online, and the law sets it for in person too. Later
 *  registration is in person only: at the clerk’s office to the Friday before, or at the polls. */
const WI_PRIMARY_REGISTER_BY = {
  date: '2027-01-27', checked: '2026-12-25',
  cutoff: {
    text: 'Online by 11:59 p.m. Central time, or mailed and postmarked that day.',
    proof: [{ url: 'https://docs.legis.wisconsin.gov/statutes/statutes/6/ii/28', snippet: 'Electronic registration under s. 6.30 (5) for an election closes at 11:59 p.m. on the 3rd Wednesday preceding the election.' }],
  },
  confirm: [
    { url: WI_URL, label: 'Wisconsin Elections Commission calendar', snippet: '1/27/2027 Deadline for voters to use mail or 6.28(1) –must be postmarked no' },
    { url: 'https://docs.legis.wisconsin.gov/statutes/statutes/6/ii/28', label: 'Wisconsin law, section 6.28(1)', law: true as const, snippet: 'Electronic registration under s. 6.30 (5) for an election closes at 11:59 p.m. on the 3rd Wednesday preceding the election.' },
  ],
  laterRegistration: {
    url: WI_URL, label: 'Wisconsin Elections Commission calendar', checked: '2026-12-25',
    text: 'That is the cutoff online and by mail. After it, you can still register in person: at your municipal clerk’s office through Friday, February 12, or at your polling place on Election Day.',
    snippet: 'After this date, electors must register registration closes at 11:59 p.m. in person in the municipal clerk’s office of at the polling place.',
    also: [{ url: 'https://docs.legis.wisconsin.gov/statutes/statutes/6/ii/29', snippet: 'on the Friday before an election at the office of the municipal clerk' }],
    moreSnippets: ['2/12/2027 Deadline (5:00 p.m.) for electors to 6.29(2)(a) – Friday preceding register to vote in the municipal clerk’s the election'],
  },
};
const DENVER_PACKET = 'https://www.denvergov.org/files/assets/public/v/3/clerk-and-recorder/documents/operations-division/compliance/2025/candidate_information_packet-revised_121525.pdf';
const DENVER_UPCOMING = 'https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Denver-Clerk-and-Recorder/Elections-Division/Upcoming-Elections';
const IL_DATES_LAW = 'https://www.ilga.gov/documents/legislation/ilcs/documents/001000050K2A-1.1.htm';
/** Linked for readers only: the site refuses scripts. */
const CHICAGO_BOARD = 'https://chicagoelections.gov/';
const CHICAGO_RUNOFF_LAW = 'https://www.ilga.gov/documents/legislation/ilcs/documents/006500200K21-5.htm';
// Files the Chicago Board of Election Commissioners publishes. Its own site refuses our reader.
const CHICAGO_FILES = 'https://cboeprod.blob.core.usgovcloudapi.net/prod';
const CHICAGO_CALENDAR = `${CHICAGO_FILES}/2026-08/2027%20Election%20Calendar-REV%2001-ADOPTED%2007-28-2026%20typo%20corrected.pdf`;
const CHICAGO_LIST = `${CHICAGO_FILES}/2026-12/Candidate%20List_20261222-1.pdf`;
const CHICAGO_LOOKUP = 'https://chicagoelections.gov/voting/your-voter-information';
// Cook County's dates for the same election day. Online registration is one system statewide.
const COOK_DATES = 'https://www.cookcountyclerkil.gov/sites/default/files/pdfs/important-dates-february-23%2C-2027.pdf';
const CHICAGO_CALENDAR_LABEL = 'Chicago Board of Elections calendar (PDF)';
/** Short, since it repeats on most lines under a source line that gives the full name. */
const CHICAGO_CALENDAR_LINK = { url: CHICAGO_CALENDAR, label: 'Board calendar (PDF)' };
const COOK_DATES_LINK = { url: COOK_DATES, label: 'Cook County Clerk dates (PDF)' };
const calendar = (snippet: string): Proof => ({ url: CHICAGO_CALENDAR, snippet });
const CHICAGO_INFO: VoterInfo[] = [
  {
    id: 'voting', heading: 'How and when to vote',
    items: [
      {
        label: 'Register online', text: 'Online registration closes Sunday, February 7.',
        links: [COOK_DATES_LINK], proof: [{ url: COOK_DATES, snippet: 'Sunday, February 7: Online voter registration closes' }],
      },
      { label: 'Register by mail', text: 'We have not confirmed the deadline. Ask the Board at 312-269-7900.', links: [], proof: [] },
      {
        label: 'Early voting', text: 'It can start as early as Thursday, January 14, and ends Monday, February 22. The Board will publish the places and hours.',
        links: [CHICAGO_CALENDAR_LINK],
        proof: [
          calendar('Thursday, January 14, 2027 Earliest date upon which early voting may begin at the offices of the'),
          calendar('Monday, February 22, 2027 Last day for early voting at the offices of the Board and at permanent'),
        ],
      },
      {
        label: 'Ask for a mail ballot', text: 'By mail or online, by Thursday, February 18. In person, by Monday, February 22.',
        links: [CHICAGO_CALENDAR_LINK],
        proof: [
          calendar('Thursday, February 18, 2027 Last day registered voters may apply by mail or electronically on the'),
          calendar('Monday, February 22, 2027 Last day for early voting at the offices of the Board and at permanent and temporary polling place locations designated by the Board (up until the day before election). (10 ILCS 5/19A-15) Last day registered voters may apply in person for a mail ballot for the February 23, 2027'),
        ],
      },
      {
        label: 'Return a mail ballot', text: 'Mail it on or before Tuesday, February 23. One that arrives after the polls close can still be counted if it gets there by Tuesday, March 9.',
        links: [CHICAGO_CALENDAR_LINK],
        proof: [calendar('Tuesday, March 9, 2027 Last day for the Board to complete the validation and counting of provisional ballots (within 14 calendar days of day of election). [10 ILCS 5/18A-15(a)] Last day for the Board to process and count vote-by-mail ballots mailed on or before election day but received after the close of the polls and by'),],
      },
      {
        label: 'Election Day', text: 'Tuesday, February 23. Polls are open from 6 a.m. to 7 p.m.',
        links: [CHICAGO_CALENDAR_LINK],
        proof: [calendar('Tuesday, February 23, 2027 MUNICIPAL GENERAL ELECTION for the offices of Mayor, Clerk'), calendar('Polling places are open from 6:00 a.m. to 7:00 p.m.')],
      },
      {
        label: 'Runoff', text: 'For Mayor, City Clerk, City Treasurer, and each ward’s Alderperson, if no one gets a majority, the top two go to a second vote on Tuesday, April 6.',
        links: [CHICAGO_CALENDAR_LINK],
        proof: [
          calendar('declared elected. If no candidate receives a majority of the votes, a runoff election'),
          calendar('shall be held on April 6, 2027, when only the names of the candidates receiving'),
          calendar('such votes in any ward, a supplementary election shall be held on April 6, 2027,'),
        ],
      },
      { label: 'Ward and sample ballot', text: 'Look them up with the Board.', links: [{ url: CHICAGO_LOOKUP, label: 'Your voter information' }], proof: [] },
    ],
  },
  {
    id: 'candidates', heading: 'Who is running',
    items: [{
      label: 'The list is not final',
      text: 'The Board’s list, as of December 22, 2026, marks some names as challenged, and the Board says it will be updated if filings change. We do not list names here yet. Read the Board’s own list.',
      links: [{ url: CHICAGO_LIST, label: 'Board candidate list, December 22 (PDF)' }],
      proof: [
        { url: CHICAGO_LIST, snippet: 'This list will be updated if filing change.' },
        { url: CHICAGO_LIST, snippet: 'Status as of 12/22/2026' },
        { url: CHICAGO_LIST, snippet: 'Challenged' },
      ],
    }],
  },
  {
    id: 'moved', heading: 'I just moved. Can I still vote here?',
    items: [
      {
        label: 'Through January 26', text: 'Register, or move your registration to your new address, by Tuesday, January 26.',
        links: [CHICAGO_CALENDAR_LINK],
        proof: [calendar('Tuesday, January 26, 2027 Last day for regular voter registration in the office of the Board of'), calendar('Election Commissioners or to transfer registration to a new address for')],
      },
      {
        label: 'January 27 to February 23', text: 'You can still register, or change your address, in person at the Board’s office or a site it names. This is called grace period voting, and you vote there in person.',
        links: [CHICAGO_CALENDAR_LINK],
        proof: [
          calendar('Wednesday, January 27, 2027 First day of “grace period” registration and voting (from the close of'),
          calendar('qualified elector may register to vote, and a registered voter may submit a change of address, in person at the office of the Board or at a location'),
          calendar('who wish to vote must do so either in person in the office of the Board or at a location specifically designated by the Board.'),
        ],
      },
      { label: 'Not sure', text: 'We have not confirmed how a very recent move changes where you vote. Ask the Board at 312-269-7900 before you go.', links: [], proof: [calendar('312-269-7900')] },
    ],
  },
];
// The address says 2025; the page is the City Clerk's page for the 2027 special mayoral election.
export const EVANSTON_CLERK = 'https://www.cityofevanston.org/government/city_clerks_office/2025_consolidated_elections/index.php';
const IL_LAW = (section: string) => `https://www.ilga.gov/documents/legislation/ilcs/documents/001000050K${section}.htm`;
const MO_CALENDAR = 'https://www.sos.mo.gov/elections/calendar/2027cal';
const MO_DATE_LAW = 'https://revisor.mo.gov/main/OneSection.aspx?section=115.121';
const MO_REGISTRATION_LAW = 'https://revisor.mo.gov/main/OneSection.aspx?section=115.135';
const MO_OFFICE = 'https://www.sos.mo.gov/elections';
// Local election days added December 24, 2026. A date goes in only when it is a regular local
// election day, or an official page already names a contest on it.
const TX_DATES = 'https://www.sos.texas.gov/elections/important-election-dates';
const TX_LAW: Confirmation = {
  url: 'https://tcss.legis.texas.gov/resources/EL/htm/EL.41.htm', label: 'Texas Election Code 41.001', law: true,
  snippet: 'each general or special election in this state shall be held on one of the following dates: (1) the first Saturday in May in an odd-numbered year;',
};
const TX_REGISTER_BY = {
  date: '2027-04-01', checked: '2026-12-24',
  confirm: [
    { url: TX_DATES, label: 'Texas Secretary of State, election dates', snippet: 'Last Day to Register to Vote Thursday, April 1, 2027' },
    { url: 'https://www.sos.texas.gov/election-advisories/may-1-2027-election', label: 'Texas Secretary of State, election law calendar', snippet: 'Thursday, April 1, 2027 (30th day before election day) Last day to register to vote' },
  ],
};
const OK_CALENDAR = 'https://oklahoma.gov/elections/elections-results/next-election/2027-voter-information-calendar.html';
const OK_STATUTORY = 'https://oklahoma.gov/elections/elections-results/next-election/2027-statutory-election-dates-and-deadlines.html';
const OK_CALENDAR_YEAR = '2027 Voter Information Calendar';
const OK_STATUTORY_YEAR = '2027 Statutory Election Dates and Deadlines';
const WA_CALENDAR = 'https://www.sos.wa.gov/elections/calendar';
const WA_THURSTON = 'https://www.thurstoncountywa.gov/departments/auditor/elections/voting-information/2027-election-dates-voter-registration-and-resolution-deadlines';
const OH_FRANKLIN = 'https://vote.franklincountyohio.gov/getmedia/fa98e7a3-6a24-4a58-af62-6dd0e918ff4e/2027-Primary-Schedule';
const OH_STARK = 'https://starkcountyohio.gov/government/offices/board_of_elections/voter_registration.php';
const OR_CALENDAR = 'https://sos.oregon.gov/elections/Documents/current-elections-calendar.pdf';
const OR_LOCAL_CALENDAR = 'https://sos.oregon.gov/elections/Documents/2026-2027-Local-Elections-Calendar-Referral.pdf';
const OR_DATES_LAW = 'https://www.oregonlegislature.gov/bills_laws/ors/ors255.html';
const OR_REGISTRATION_LAW: Confirmation = {
  url: 'https://www.oregonlegislature.gov/bills_laws/ors/ors247.html', label: 'Oregon law, ORS 247.025', law: true,
  snippet: 'registration card must be postmarked not later than the 21st day immediately preceding the election',
};
const ON = { checked: '2026-12-25', since: '2026-11-17' };

const NEW = { checked: '2026-12-23', since: '2026-12-23' };
const SPRING = { checked: '2026-12-24', since: '2026-12-24' };

// Florida. Each snippet runs from the district's heading to its election day, so a moved date, or an
// "UPDATE" line saying a race will not be held (the state adds one there), fails the weekly check.
const FL_URL = 'https://dos.fl.gov/elections/for-voters/special-elections/';
const FL_AREA = { area: 'State Senate District 39 and State House Districts 111 and 112', areaDetail: 'part of Miami-Dade County', districts: ['fl/sldu-39', 'fl/sldl-111', 'fl/sldl-112'] };
const FL_DISTRICTS = [
  { page: 'State Senate - District 39', order: '26-234', label: 'Senate District 39', says: 'Senate District 39', url: 'https://dos.fl.gov/media/711556/eo-26-234.pdf', sha256: '1c36de9723431d9004ec26e47e4f76b732341d03f157b96c75ee4138f5a9c077' },
  { page: 'State Representative - District 111', order: '26-257', label: 'House District 111', says: 'House of Representatives District 111', url: 'https://dos.fl.gov/media/711574/eo-26-257-hd-111.pdf', sha256: '309bac55562a870e8965512293e6d91cd767eaa98b5120a8348f9ee34b757bd4' },
  { page: 'State Representative - District 112', order: '26-258', label: 'House District 112', says: 'House of Representatives District 112', url: 'https://dos.fl.gov/media/711575/eo-26-258-hd-112.pdf', sha256: 'aa18b0b4d586f8739d57dd68ad7edb055e1822a8f299e4c9125ad8feb861ecf4' },
];
const flPrimary = (d: (typeof FL_DISTRICTS)[number]) =>
  `${d.page} County within this district: part of Miami-Dade. Executive Order ${d.order} Candidate Memo Committee Memo Notice of Special Election ( English / Spanish ) Special Primary Election – Key Dates: Deadline to register: December 28, 2026 Deadline to request vote-by-mail ballot be mailed: January 14, 2027 Mandatory early voting period: January 16 – 23, 2027 (Up to 6 additional days may be offered by county) Election Day: January 26, 2027`;
const flSpecial = (d: (typeof FL_DISTRICTS)[number]) =>
  `${flPrimary(d)} Special Election – Key Dates: Deadline to register: March 8, 2027 Deadline to request vote-by-mail ballot be mailed: March 25, 2027 Mandatory early voting period: March 27 – April 3, 2027 (Up to 6 additional days may be offered by county) Election Day: April 6, 2027`;
const FL_ORDERS: Confirmation[] = FL_DISTRICTS.map(({ url, label, sha256, says }) => ({
  url, label, sha256,
  snippet: `A Special Primary Election shall be held on January 26, 2027. Section 3. A Special Election shall be held on April 6, 2027, if necessary, to select the Representative for ${says}.`,
}));

// Louisiana. The state's line names every district, so a district added or dropped fails the check.
const LA_URL = 'https://www.sos.la.gov/elections-voting/election-dates';
const LA_AREA = {
  area: 'State Senate District 22 and State House Districts 22, 61, 77, 94, 99, and 103',
  districts: ['la/sldu-22', 'la/sldl-22', 'la/sldl-61', 'la/sldl-77', 'la/sldl-94', 'la/sldl-99', 'la/sldl-103'],
  areaDetail: 'State Senate District 22: Iberia, Lafayette, and St. Martin parishes; State House District 22: Grant, LaSalle, and Natchitoches parishes; State House District 61: East Baton Rouge; State House District 77: St. Tammany; State House District 94: Jefferson and Orleans; State House District 99: Orleans; State House District 103: St. Bernard',
};
const LA_DISTRICTS = '22nd (Parishes of Grant, LaSalle, and Natchitoches), 61st (Parish of East Baton Rouge), 77th (Parish of St. Tammany), 94th (Parishes of Jefferson and Orleans), 99th (Parish of Orleans), and 103rd (Parish of St. Bernard) Representative Districts Only.';
const LA_SENATE = 'State Senator, 22nd (Parishes of Iberia, Lafayette, and St. Martin) Senatorial District';
const LA_ORDERS: Confirmation[] = [
  { n: 22, file: 'House%20District%20No.%2022%20Proclamation.pdf', sha256: '90229185ef3a450da71e0a65396f3c17c54510949d48f12508b433e6647e3015' },
  { n: 61, file: 'House%20District%20No.%2061%20Proclamation.pdf', sha256: '18037b245cc2b1857ab9fd79a20e2be580e717bc846993035e1b9c7645b3aa3a' },
  { n: 77, file: '0819_26_District%2077%20Proclamation%20signed.pdf', sha256: '75e9babbe8cf91a638a72a1b95bfc89af1095903aa0c490265d2c5f2d2663314' },
  { n: 94, file: 'District%2094%20Proclamation%20signed.pdf', sha256: '3c66da816281b269950c3af14e9ee506673f6f593979e0ba82ecf56ababcbf91' },
  { n: 99, file: '12-7-26--District%2099%20Proclamation.pdf', sha256: '77b06528e9f401d7a545498e21c92224b9e997dc6badac01473ba5d9a2880d5d' },
  { n: 103, file: '1123_26-103-proclamation%20signed%20Bayham.pdf', sha256: '02b20dc0d828ea5e8829ec1c5cc8f3d4a5b7881895afe737e16ff558d949584c' },
].map(({ n, file, sha256 }) => ({
  url: `https://house.louisiana.gov/H_Misc/proclamations/${file}`, label: `State House District ${n} proclamation`, sha256,
  // Two passages from the scan: whose seat it is, then the dates.
  snippet: `Representative District ${n} [...] I hereby fix the date of the primary election${n === 77 || n === 103 ? ' for' : ''} Saturday, February 6, 2027, and the date for the general election for Saturday, March 13, 2027`,
}));
const LA_CALENDAR = 'https://www.sos.la.gov/media/byfpyc5f/elections-calendar-2027.pdf';
const LA_CONFIRM: Confirmation[] = [
  {
    url: LA_CALENDAR, label: 'State Senate District 22, Louisiana 2027 elections calendar',
    snippet: 'Date of Election February 6 March 13', yearHeading: '2027 ELECTIONS',
    moreSnippets: ['The Special Legislative Primary and General is for the 22nd State Senatorial District'],
  },
  ...LA_ORDERS,
];
// The state's own published dates. Counting 30 and 20 days back from the law lands a day late.
const laRegisterBy = (dates: { date: string; says: string; online: string; onlineSays: string; row: string; onlineRow: string }) => ({
  date: dates.date,
  method: 'in person or by mail',
  checked: '2026-12-28',
  confirm: [
    { url: LA_URL, label: 'Louisiana Secretary of State', snippet: `The deadline to register to vote in person, by mail, or at an OMV Office is ${dates.says}.` },
    { url: LA_CALENDAR, label: 'Louisiana 2027 elections calendar', snippet: `In Person/By Mail Registration ${dates.row}` },
  ],
  laterRegistration: {
    url: LA_URL, label: 'Louisiana Secretary of State', checked: '2026-12-28',
    date: dates.online,
    text: `Applications through the state’s online system close Saturday, ${dates.onlineSays}.`,
    passedText: `The deadline for applications through the state’s online system was ${dates.onlineSays}.`,
    snippet: `The deadline to register to vote through the GeauxVote Online Registration System is ${dates.onlineSays}.`,
    also: [{ url: LA_CALENDAR, snippet: `Geaux Vote Online Registration ${dates.onlineRow}` }],
  },
});

const DC_URL = 'https://dcboe.org/elections/at-large_member_of_the_council_special_election';
const DC_CALENDAR = 'https://dcboe.org/getContentAsset/9159d5c1-1703-4bb4-a278-1f4efbff9969/5ebbd046-860b-4ee1-81c8-43d0e3bc446e/2027-APR-6-AL-CM-Special-Election-Calendar-11092026.pdf?language=en';

/** Entries that went up with one official document, before two were required. Never add to this
 *  list: give the entry a second document and take it off. */
export const ONE_SOURCE = ['ky 2027-05-18', 'ms 2027-08-03', 'ms 2027-08-31', 'la 2027-10-09', 'ky 2027-11-02', 'ms 2027-11-02', 'va 2027-11-02', 'la 2027-11-20', 'ms 2027-11-30'];

export const ELECTIONS_2027: Election2027[] = [
  {
    state: 'fl', date: '2027-01-26', name: 'Special Primary Election', ...FL_AREA,
    heldNote: FL_HELD,
    partyRule: FL_PARTY_RULE,
    registerBy: { ...flRegisterBy('2026-12-28', 'Special Primary Election – Key Dates: Deadline to register: December 28, 2026', FL_PARTY_CHANGE_LAW), ...FL_REGISTRATION_DETAILS },
    sourceUrl: FL_URL, snippet: flPrimary(FL_DISTRICTS[0]), moreSnippets: FL_DISTRICTS.slice(1).map(flPrimary),
    confirm: FL_ORDERS, confirmBy: 'Governor’s orders',
    offices: [],
    ...NEW, since: '2026-12-25',
  },
  {
    state: 'la', date: '2027-02-06', name: 'Special Legislative Primary Election', ...LA_AREA,
    registerBy: laRegisterBy({
      date: '2027-01-06', says: 'January 6, 2027', row: '1/6/2027 2/10/2027',
      online: '2027-01-16', onlineSays: 'January 16, 2027', onlineRow: '1/16/2027 2/20/2027',
    }),
    sourceUrl: LA_URL,
    snippet: `February 6, 2027 - Special Legislative Primary Election* * The Special Legislative Primary is for State Representative ${LA_DISTRICTS}`,
    moreSnippets: [`The Special Legislative Primary is for ${LA_SENATE}`],
    confirm: LA_CONFIRM, confirmBy: 'Official documents',
    offices: [],
    ...NEW, checked: '2026-12-28', since: '2026-12-28',
  },
  {
    state: 'ok', date: '2027-02-09', name: 'Board of Education Primary and Special Elections', localContestOnly: true, mixedBallot: true,
    officialOfficeUrl: 'https://oklahoma.gov/elections.html',
    registerBy: {
      date: '2027-01-15', checked: '2026-12-24',
      confirm: [
        { url: OK_CALENDAR, label: 'Oklahoma State Election Board, voter calendar', snippet: 'February 9 (2nd Tuesday) January 15', yearHeading: OK_CALENDAR_YEAR },
        { url: OK_STATUTORY, label: 'Oklahoma State Election Board, statutory dates', snippet: 'December 7-9, 2026 Special Elections - December 31, 2026 January 15', yearHeading: OK_STATUTORY_YEAR },
      ],
    },
    sourceUrl: OK_CALENDAR, yearHeading: OK_CALENDAR_YEAR,
    snippet: 'February 9 (2nd Tuesday) January 15 January 25 Board of Education Primary Elections',
    confirm: [{
      url: OK_STATUTORY, label: 'statutory election dates', yearHeading: OK_STATUTORY_YEAR,
      snippet: 'February 9 (2nd Tuesday) Board of Education Primary Elections and Special Elections',
    }],
    confirmBy: 'Same office', sameOffice: 'the Oklahoma State Election Board',
    offices: [],
    ...SPRING,
  },
  {
    // Washington's April 27 special election day is left out until an official page names a
    // measure on it: districts have until February 26 to call one.
    state: 'wa', date: '2027-02-09', name: 'Special Election', localContestOnly: true,
    officialOfficeUrl: 'https://www.sos.wa.gov/elections',
    registerBy: {
      date: '2027-02-01', checked: '2026-12-24',
      cutoff: {
        text: 'Online or by mail, it must be received by that day.',
        proof: [{ url: WA_CALENDAR, snippet: 'Deadline to receive new registrations and voter updates online and by mail for the February Special Election' }],
      },
      confirm: [
        { url: WA_CALENDAR, label: 'Washington Secretary of State', snippet: 'Monday, February 01, 2027 Deadline to receive new registrations and voter updates online and by mail for the February Special Election' },
        { url: WA_THURSTON, label: 'Thurston County Auditor', snippet: 'The information must be received by an election official by this day. February 1, 2027' },
      ],
      laterRegistration: {
        url: WA_CALENDAR, label: 'Washington Secretary of State', checked: '2026-12-24',
        text: 'After that, you can still register in person through Election Day.',
        snippet: 'Tuesday, February 09, 2027 Deadline for in-person registration and voter updates for the February Special Election',
      },
    },
    sourceUrl: WA_CALENDAR,
    snippet: 'Tuesday, February 09, 2027 SPECIAL ELECTION',
    confirm: [{ url: WA_THURSTON, label: 'Thurston County Auditor', snippet: 'February 9, 2027 - Special Election' }],
    confirmBy: 'County election office',
    offices: [],
    ...SPRING,
  },
  {
    state: 'wi', date: '2027-02-16', name: 'Spring Primary', localContestOnly: true, ifNeeded: true,
    registerBy: WI_PRIMARY_REGISTER_BY,
    heldNote: WI_HELD,
    officialOfficeUrl: 'https://elections.wi.gov/', nonpartisan: WI_NONPARTISAN, sourceUrl: WI_URL,
    snippet: 'Spring Primary (if necessary): Tuesday, February 16, 2027',
    confirm: [{
      url: WI_NONPARTISAN.url, label: WI_NONPARTISAN.label, law: true,
      snippet: WI_NONPARTISAN.snippet,
    }],
    confirmBy: 'State law',
    offices: [],
    ...SPRING, since: '2026-12-25',
  },
  {
    state: 'il', date: '2027-02-23', name: 'Municipal General Election',
    area: 'Chicago', areaKind: 'city', districts: ['il/place-chicago'], containingCounties: ['il/county-cook', 'il/county-dupage'],
    registerBy: {
      date: '2027-01-26', checked: '2026-12-28', method: 'at the Board’s office',
      confirm: [
        { url: CHICAGO_CALENDAR, label: CHICAGO_CALENDAR_LABEL, snippet: 'Tuesday, January 26, 2027 Last day for regular voter registration in the office of the Board of' },
        { url: COOK_DATES, label: COOK_DATES_LINK.label, yearHeading: '2027', snippet: 'Tuesday, January 26: Voter registration closes for deputy registrars and local election officials' },
      ],
      laterRegistration: {
        url: CHICAGO_CALENDAR, label: CHICAGO_CALENDAR_LABEL, checked: '2026-12-28',
        date: '2027-02-07',
        text: 'You can also register online through Sunday, February 7, or in person through Election Day at the Board’s office or a site it names, where you also vote.',
        passedText: 'You can still register in person, through Election Day, at the Board’s office or a site it names, where you also vote.',
        snippet: 'registration until and including the day of the election). Unregistered',
        moreSnippets: ['who wish to vote must do so either in person in the office of the Board or at a location specifically designated by the Board.'],
        also: [{ url: COOK_DATES, snippet: 'Sunday, February 7: Online voter registration closes' }],
      },
    },
    voterInfo: CHICAGO_INFO,
    sourceUrl: CHICAGO_CALENDAR, sourceLabel: 'Chicago Board of Election Commissioners',
    snippet: 'Tuesday, February 23, 2027 MUNICIPAL GENERAL ELECTION for the offices of Mayor, Clerk',
    offices: ['Mayor', 'City Clerk', 'City Treasurer', 'Alderperson', 'District Council'], officesSourceUrl: CHICAGO_CALENDAR,
    officesSnippets: ['FOR MAYOR, CITY CLERK, CITY TREASURER, ALDERPERSONS,', 'AND MEMBERS OF POLICE DISTRICT COUNCILS'],
    confirm: [{
      url: IL_DATES_LAW, label: 'Illinois law, 10 ILCS 5/2A-1.1', law: true,
      snippet: 'an election to be known as the consolidated primary election shall be held on the last Tuesday in February.',
    }],
    confirmBy: 'State law',
    checked: '2026-12-28', since: '2026-12-28',
  },
  {
    // Cook County's clerk and the State Board of Elections close their sites to our reader, so the
    // second documents are state law.
    state: 'il', date: '2027-02-23', name: 'Consolidated Primary',
    area: 'Evanston', areaKind: 'city', districts: ['il/place-evanston'], containingCounties: ['il/county-cook'],
    note: [
      { text: 'This special election fills the mayor’s office through May 2029. The two with the most votes go on to the April 6, 2027 election. The City Clerk lists Sunday, February 7 as the last day to register online, and February 23 as the last day a mail ballot can be postmarked.', url: null },
    ],
    registerBy: {
      date: '2027-01-26', checked: '2026-12-28', method: 'with a deputy registrar or local election official',
      confirm: [
        { url: EVANSTON_CLERK, label: 'Evanston City Clerk', snippet: 'Tuesday, January 26, 2027 Voter registration closes for deputy registrars and local election officials' },
        { url: IL_LAW('5-5'), label: 'Illinois law, 10 ILCS 5/5-5', law: true, snippet: 'registration may be taken in the office of the county clerk up to and including the 28th day prior to an election' },
      ],
      laterRegistration: {
        url: IL_LAW('5-50'), label: 'Illinois law, 10 ILCS 5/5-50', checked: '2026-12-28',
        text: 'After that, state law still allows registration in person, through Election Day.',
        snippet: 'during the period from the close of registration for an election until and including the day of the election. During this grace period, an unregistered qualified elector may register to vote',
      },
      otherDeadline: {
        date: '2027-02-18', url: EVANSTON_CLERK,
        text: 'The last day to request a mail ballot by mail or online is Thursday, February 18.',
        proof: [
          { url: EVANSTON_CLERK, snippet: 'Thursday, February 18, 2027 Last day to request a mail ballot by mail or online' },
          { url: IL_LAW('19-2'), snippet: 'by mail or electronically on the website of the appropriate election authority, not more than 90 nor less than 5 days prior to the date of such election' },
        ],
      },
    },
    nonpartisan: {
      url: EVANSTON_CLERK, label: 'Evanston City Clerk', checked: '2026-12-28',
      text: 'This primary is nonpartisan, so no party is listed beside a name.',
      snippet: 'Evanston elects its Mayor in nonpartisan elections, so no party affiliation appears next to candidates’ names.',
    },
    sourceUrl: EVANSTON_CLERK, sourceLabel: 'Evanston City Clerk',
    snippet: 'Consolidated Primary: Tuesday, February 23, 2027',
    moreSnippets: [
      'The top two candidates advance to the April 6, 2027, Consolidated Election. The winner serves the remainder of the current mayoral term, through May 2029.',
      'Sunday, February 7, 2027 Last day to register to vote online',
      'Tuesday, February 23, 2027 Consolidated Primary Election Day (polls open 6:00 AM to 7:00 PM); last day mail ballots can be postmarked',
    ],
    offices: ['Mayor'], officesSourceUrl: EVANSTON_CLERK,
    officesSnippets: ['2027 Special Mayoral Election', 'For Mayor (Vote for One)'],
    confirm: [{
      url: IL_DATES_LAW, label: 'Illinois law, 10 ILCS 5/2A-1.1', law: true,
      snippet: 'an election to be known as the consolidated primary election shall be held on the last Tuesday in February.',
    }],
    confirmBy: 'State law',
    checked: '2026-12-28', since: '2026-12-28',
  },
  {
    state: 'vt', date: '2027-03-02', name: 'Town Meeting Day', localContestOnly: true,
    officialOfficeUrl: 'https://sos.vermont.gov/elections', officialOfficeText: 'Check with your town or city clerk, or the state elections office.',
    sourceUrl: 'https://legislature.vermont.gov/statutes/section/17/055/02640', sourceLabel: 'State law', sourceLaw: true,
    snippet: 'A meeting of the legal voters of each town shall be held annually on the first Tuesday of March for the election of officers and the transaction of other business',
    confirm: [{
      url: 'https://legislature.vermont.gov/statutes/section/01/007/00371', label: 'Vermont law, 1 V.S.A. 371', law: true,
      snippet: 'Town Meeting Day, the first Tuesday in March',
    }],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    state: 'nh', date: '2027-03-09', name: 'Town Elections', localContestOnly: true,
    note: [
      { text: 'Some towns vote on another day.', url: 'https://gc.nh.gov/rsa/html/LXIII/669/669-1.htm' },
      { text: ' ', url: null },
      { text: 'Cities can vote on other days.', url: NH_CITY_LAW.url },
    ],
    officialOfficeUrl: 'https://www.sos.nh.gov/elections', officialOfficeText: 'Check with your town or city clerk, or the state elections office.',
    sourceUrl: 'https://gc.nh.gov/rsa/html/LXIII/669/669-1.htm', sourceLabel: 'State law', sourceLaw: true,
    snippet: 'All towns shall hold an election annually for the election of town officers on the second Tuesday in March, except those towns which have adopted an alternative date',
    confirm: [{
      url: 'https://gc.nh.gov/rsa/html/III/39/39-1.htm', label: 'New Hampshire law, RSA 39:1', law: true,
      snippet: 'A meeting of every town shall be held annually on the second Tuesday of March',
    }],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    // The November round is over, so this runoff is certain. The address lookup does not return
    // council districts.
    state: 'az', date: '2027-03-09', name: 'City Council Runoff Election', ifNeeded: false,
    area: 'Phoenix', areaKind: 'city', districts: ['az/place-phoenix'], containingCounties: ['az/county-maricopa'], unresolvedArea: 'Council District 2 or 4',
    sourceUrl: 'https://www.phoenix.gov/newsroom/city-clerk-news/3287.html', sourceLabel: 'Phoenix City Clerk',
    snippet: 'will advance to a city-conducted Runoff Election to be held on March 9, 2027.',
    moreSnippets: ['In Council Districts 2 and 4, no one candidate received the majority (50% + 1) of the votes.'],
    confirm: [{
      url: 'https://www.phoenix.gov/content/dam/phoenix/cityclerksite/documents/elections/Key_Dates_for_Voters_2026-2027_ENG.pdf', label: 'key dates for voters',
      snippet: 'NOVEMBER 3, 2026 MARCH 9, 2027 Election for Council Districts 2, 4, 6 & 8 Runoff Election (If needed) (County-conducted Election) (City-conducted Election)',
    }],
    confirmBy: 'Same office', sameOffice: 'the Phoenix City Clerk',
    offices: [],
    ...SPRING,
  },
  {
    state: 'or', date: '2027-03-09', name: 'Special Election', localContestOnly: true,
    officialOfficeUrl: 'https://sos.oregon.gov/voting/',
    registerBy: {
      date: '2027-02-16', checked: '2026-12-24',
      confirm: [
        { url: OR_CALENDAR, label: 'Oregon Secretary of State, elections calendar', snippet: 'Registration cards postmarked by this February 16, 2027 ORS 247.025 -21 March' },
        OR_REGISTRATION_LAW,
      ],
    },
    sourceUrl: OR_LOCAL_CALENDAR, sourceLabel: 'Oregon Secretary of State', yearHeading: '2027 Local Elections Calendar',
    snippet: 'Measures March 9 May 18 August 24 November 2',
    confirm: [{
      url: OR_DATES_LAW, label: 'Oregon law, ORS 255.345', law: true,
      snippet: 'a special election called by a district elections authority shall not be held on any date other than:',
      moreSnippets: ['The second Tuesday in March;'],
    }],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    state: 'la', date: '2027-03-13', name: 'Special Legislative General Election', ...LA_AREA,
    registerBy: laRegisterBy({
      date: '2027-02-10', says: 'February 10, 2027', row: '1/6/2027 2/10/2027',
      online: '2027-02-20', onlineSays: 'February 20, 2027', onlineRow: '1/16/2027 2/20/2027',
    }),
    sourceUrl: LA_URL,
    snippet: `March 13, 2027 - Special Legislative General Election* * The Special Legislative General is for State Representative ${LA_DISTRICTS}`,
    moreSnippets: [`The Special Legislative General is for ${LA_SENATE}`],
    ifNeeded: true, ifNeededUrl: 'https://www.sos.la.gov/elections-voting/how-candidates-are-elected',
    ifNeededSnippet: 'a candidate who receives a majority of the votes cast for an office in a primary election is elected. If no candidate receives a majority, the top two candidates who receive the most votes advance to the general election',
    confirm: LA_CONFIRM, confirmBy: 'Official documents',
    offices: [],
    ...NEW, checked: '2026-12-28', since: '2026-12-28',
  },
  {
    state: 'va', date: '2027-03-09', name: 'Town Council Special Election',
    area: 'Purcellville', areaKind: 'town', districts: ['va/place-purcellville'], containingCounties: ['va/county-loudoun'],
    registerBy: {
      date: '2027-02-26', checked: '2026-12-24',
      confirm: [
        { url: VA_UPCOMING, label: 'Virginia Department of Elections', snippet: 'Register to Vote/Update Registration: 2/26/2027' },
        { url: LOUDOUN, label: 'Loudoun County', snippet: 'Online - Friday, February 26, 2027, at 11:59 p.m.' },
      ],
      cutoff: {
        text: 'Online by 11:59 p.m. Eastern time, in person by 5:00 p.m., or mailed and postmarked by 5:00 p.m.',
        proof: [
          { url: LOUDOUN, snippet: 'In-person - Friday, February 26, 2027, at 5:00 p.m.' },
          { url: LOUDOUN, snippet: 'By-Mail - Postmarked no later than Friday, February 26, 2027, at 5:00 p.m.' },
        ],
      },
      laterRegistration: {
        url: LOUDOUN, label: 'Loudoun County', checked: '2026-12-25', text: VA_SDR_TEXT,
        snippet: 'Voters may register through Election Day, and vote using a provisional ballot.', also: [VA_SDR_STATE],
      },
    },
    sourceUrl: VA_UPCOMING,
    snippet: 'March 9, 2027 - Special Election Loudoun County - Member, Town Council, Town of Purcellville',
    offices: ['Member, Town Council'], officesSourceUrl: VA_UPCOMING,
    officesSnippets: ['Loudoun County - Member, Town Council, Town of Purcellville'],
    confirm: [{
      url: 'https://www.elections.virginia.gov/media/castyourballot/Writ-for-Special-Election-Purcellville.pdf',
      label: 'Loudoun County Circuit Court writ', sha256: '89a8b56b199a3ca8d96f9361087e77e9902201456d5918412ca4f13e1e92f86e',
      snippet: 'ORDERED, ADJUDGED AND DECREED, that a special election shall be held on March 9, 2027, to fill the vacancy on the Town Council for the Town of Purcellville, Virginia',
    }],
    confirmBy: 'Court order',
    ...SPRING, since: '2026-12-25',
  },
  {
    state: 'va', date: '2027-03-16', name: 'Special Election',
    area: 'Spotsylvania County', areaKind: 'county', districts: ['va/county-spotsylvania'], unresolvedArea: 'Chancellor District',
    registerBy: {
      date: '2027-03-05', checked: '2026-12-24',
      confirm: [{ url: VA_UPCOMING, label: 'Virginia Department of Elections', snippet: 'Register to Vote/Update Registration: 3/5/2027' }, VA_REGISTRATION_GUIDE],
      cutoff: VA_CLOSE,
      laterRegistration: VA_LATER,
    },
    sourceUrl: VA_UPCOMING,
    snippet: 'March 16, 2027 - Special Election Spotsylvania County - Member, Board of Supervisors, Chancellor District',
    offices: ['Member, Board of Supervisors, Chancellor District'], officesSourceUrl: VA_UPCOMING,
    officesSnippets: ['Spotsylvania County - Member, Board of Supervisors, Chancellor District'],
    confirm: [{
      url: 'https://www.elections.virginia.gov/media/castyourballot/Writ-of-Specil-Election---Spotsyvlvania-Board-of-Supervisors.pdf',
      label: 'Spotsylvania County Circuit Court writ', sha256: '75a9cdfc326518d72c7cfbce84970118215bb617b8353a12ed84146eaa8cb229',
      snippet: 'this Court hereby issues a Writ of Election and directs the Spotsylvania County Electoral Board to conduct a special election to fill the unexpired term ending December 31, 2027, of the office of the Chancellor District representative to the Spotsylvania County Board of Supervisors, on Tuesday, March 16, 2027, at the polling places established for the Chancellor District.',
    }],
    confirmBy: 'Court order',
    ...SPRING, since: '2026-12-25',
  },
  {
    state: 'fl', date: '2027-04-06', name: 'Special Election', ...FL_AREA, ifNeeded: true,
    heldNote: FL_HELD,
    registerBy: flRegisterBy('2027-03-08', 'Special Election – Key Dates: Deadline to register: March 8, 2027'),
    sourceUrl: FL_URL, snippet: flSpecial(FL_DISTRICTS[0]), moreSnippets: FL_DISTRICTS.slice(1).map(flSpecial),
    confirm: FL_ORDERS, confirmBy: 'Governor’s orders',
    offices: [],
    ...NEW, since: '2026-12-25',
  },
  {
    // 10 ILCS 5/2A-1.1a moves this date only for a Passover conflict. Passover in 2027 begins the
    // evening of April 21, so the first Tuesday in April remains April 6.
    state: 'il', date: '2027-04-06', deadlineUnconfirmed: CHICAGO_BOARD, name: 'Municipal Runoff', ifNeeded: true,
    area: 'Chicago', areaKind: 'city', districts: ['il/place-chicago'], containingCounties: ['il/county-cook', 'il/county-dupage'],
    sourceUrl: IL_DATES_LAW, sourceLabel: 'State law', sourceLaw: true,
    snippet: 'In odd-numbered years, an election to be known as the consolidated election shall be held on the first Tuesday in April',
    ifNeededUrl: CHICAGO_RUNOFF_LAW,
    ifNeededSnippet: 'If no candidate receives a majority of the votes, a runoff election shall be held at the consolidated election,',
    offices: ['Mayor', 'City Clerk', 'City Treasurer', 'Alderperson'], officesSourceUrl: CHICAGO_CALENDAR,
    officesSnippets: ['ELECTIONS (IF NECESSARY) FOR MAYOR, CITY CLERK, CITY TREASURER, AND ALDERPERSONS'],
    confirm: [{
      url: CHICAGO_RUNOFF_LAW, label: 'Illinois law, 65 ILCS 20/21-5', law: true,
      snippet: 'If no candidate receives a majority of the votes, a runoff election shall be held at the consolidated election,',
    }],
    confirmBy: 'State law',
    checked: '2026-12-28', since: '2026-12-28',
  },
  {
    state: 'ok', date: '2027-04-06', name: 'Board of Education, Municipal General, and Special Elections', localContestOnly: true, statewideQuestion: true,
    note: [
      { text: 'State Question 848', url: OK_QUESTION.url },
      { text: ', a statewide question, is also ', url: null },
      { text: 'set for this day', url: OK_QUESTION_ORDER.url },
      { text: '. Check with the State Election Board that it will be held.', url: null },
    ],
    officialOfficeUrl: 'https://oklahoma.gov/elections.html',
    registerBy: {
      date: '2027-03-12', checked: '2026-12-24',
      confirm: [
        { url: OK_CALENDAR, label: 'Oklahoma State Election Board, voter calendar', snippet: 'April 6 (1st Tuesday) March 12', yearHeading: OK_CALENDAR_YEAR },
        { url: OK_STATUTORY, label: 'Oklahoma State Election Board, statutory dates', snippet: 'Special Elections - February 25 March 12', yearHeading: OK_STATUTORY_YEAR },
      ],
    },
    sourceUrl: OK_CALENDAR, yearHeading: OK_CALENDAR_YEAR,
    // The page spells it "Statuatory".
    snippet: 'April 6 (1st Tuesday) March 12 March 22 Board of Education and Statuatory Municipal General Elections',
    confirm: [{
      url: OK_STATUTORY, label: 'statutory election dates', yearHeading: OK_STATUTORY_YEAR,
      snippet: 'April 6 (1st Tuesday) Board of Education and Statuatory Municipal General Elections Special Elections',
    }],
    confirmBy: 'Same office', sameOffice: 'the Oklahoma State Election Board',
    offices: [],
    ...SPRING,
  },
  {
    state: 'mo', date: '2027-04-06', name: 'General Municipal Election Day', localContestOnly: true,
    officialOfficeUrl: MO_OFFICE,
    registerBy: {
      date: '2027-03-10', checked: '2026-12-24',
      cutoff: {
        text: 'In person, the cutoff is 5:00 p.m. Central time, or the office’s closing time if that is later.',
        proof: [{ url: MO_REGISTRATION_LAW, snippet: 'no later than 5:00 p.m., or the normal closing time of any public building where the registration is being held if such time is later than 5:00 p.m.' }],
      },
      confirm: [
        { url: MO_CALENDAR, label: 'Missouri Secretary of State', snippet: 'April 6, 2027 General Municipal Election Day March 10, 2027' },
        {
          url: MO_REGISTRATION_LAW, label: 'Missouri law, section 115.135', law: true,
          snippet: 'a person must be registered to vote in the state of Missouri no later than 5:00 p.m.',
          moreSnippets: ['on the fourth Wednesday prior to the election, unless the voter is an interstate former resident, a new resident, or a covered voter'],
        },
      ],
    },
    sourceUrl: MO_CALENDAR,
    snippet: 'April 6, 2027 General Municipal Election Day March 10, 2027',
    confirm: [{
      url: MO_DATE_LAW, label: 'Missouri law, section 115.121', law: true,
      snippet: 'The election day for the election of political subdivision and special district officers shall be the first Tuesday after the first Monday in April each year, and shall be known as the general municipal election day.',
    }],
    confirmBy: 'State law', offices: [],
    ...SPRING,
  },
  {
    state: 'co', date: '2027-04-06', name: 'General Municipal Election',
    area: 'Denver', areaKind: 'city', districts: ['co/place-denver'], containingCounties: ['co/county-denver'],
    sourceUrl: DENVER_PACKET,
    snippet: 'For the April 6, 2027 General Municipal Election',
    offices: ['Mayor', 'Auditor', 'Clerk and Recorder', 'thirteen City Council members'],
    officesSourceUrl: DENVER_PACKET,
    officesSnippets: ['In 2027, a Municipal General Election will be held on April 6 for the purpose of electing the Mayor, Auditor, Clerk and Recorder, and thirteen City Council members'],
    confirm: [{
      url: DENVER_UPCOMING, label: 'upcoming elections page',
      snippet: 'The Denver Elections Division will administer the 2027 Municipal Election Election on Tuesday, April 6, 2027.',
    }],
    confirmBy: 'Same office', sameOffice: 'Denver Elections Division',
    ...SPRING,
  },
  {
    state: 'va', date: '2027-04-06', name: 'Special Election',
    area: 'Washington County', areaKind: 'county', districts: ['va/county-washington'],
    registerBy: {
      date: '2027-03-26', checked: '2026-12-24',
      confirm: [{ url: VA_UPCOMING, label: 'Virginia Department of Elections', snippet: 'Register to Vote/Update Registration: 3/26/2027' }, VA_REGISTRATION_GUIDE],
      cutoff: VA_CLOSE,
      laterRegistration: VA_LATER,
    },
    sourceUrl: VA_UPCOMING,
    snippet: 'April 6, 2027 - Special Election Washington County - Sales Tax Referendum',
    offices: ['Sales Tax Referendum'], officesSourceUrl: VA_UPCOMING,
    officesSnippets: ['Washington County - Sales Tax Referendum'],
    confirm: [{
      url: 'https://www.elections.virginia.gov/media/castyourballot/Washington-County-Writ-of-Special-Election.pdf',
      label: 'Washington County Circuit Court order', sha256: '06da214d5b88f9b5c6ae1156a657681a5d3dfe3a8dc122891c49b48405d8e1c6',
      snippet: 'A referendum shall be held in Washington County, Virginia, on April 6, 2027, on the question of whether Washington County may levy a local sales tax at a rate not to exceed one percent (1%) with all revenues to be used solely for capital projects for new school construction and major school renovation in Washington County.',
    }],
    confirmBy: 'Court order',
    ...SPRING, since: '2026-12-25',
  },
  {
    state: 'dc', date: '2027-04-06', name: 'Special Election',
    sourceUrl: DC_URL,
    snippet: 'Tuesday, April 6, 2027 - Special Election At-Large Member of the D.C. Council Special Election',
    offices: ['At-Large Member of the D.C. Council'],
    officesSourceUrl: DC_URL,
    officesSnippets: ['At-Large Member of the D.C. Council Special Election'],
    confirm: [{
      url: DC_CALENDAR, label: 'election calendar',
      snippet: 'April 6, 2027 Special Election Calendar of Important Dates and Deadlines Election to Fill Vacancies in: At-large Member of the Council of the District of Columbia',
    }],
    confirmBy: 'Same office',
    ...NEW,
  },
  {
    // The board's page and its calendar are two documents from one office.
    state: 'dc', date: '2027-04-06', name: 'Special Election', area: 'Ward 4', districts: ['dc/sldu-4'],
    sourceUrl: DC_URL,
    snippet: 'Tuesday, April 6, 2027 - Special Election',
    offices: ['Ward 4 Member of the D.C. Council'],
    officesSourceUrl: DC_URL,
    officesSnippets: ['Ward 4 Member of the D.C. Council Special Election'],
    confirm: [{
      url: DC_CALENDAR, label: 'election calendar',
      snippet: 'April 6, 2027 Special Election Calendar of Important Dates and Deadlines Election to Fill Vacancies in: At-large Member of the Council of the District of Columbia Ward 4 Member of the Council of the District of Columbia',
    }],
    confirmBy: 'Same office',
    ...NEW,
  },
  {
    state: 'wi', date: '2027-04-06', name: 'Spring Election',
    heldNote: WI_HELD,
    sourceUrl: WI_URL,
    snippet: 'Spring Election, Tuesday, April 6, 2027',
    confirm: [{
      url: WI_LAW, label: 'docs.legis.wisconsin.gov', law: true,
      snippet: '“Spring election” means the election held on the first Tuesday in April',
    }],
    confirmBy: 'State law',
    offices: [],
    ...NEW, since: SPRING.since,
  },
  {
    state: 'tx', date: '2027-05-01', name: 'Local Elections', localContestOnly: true,
    officialOfficeUrl: 'https://www.sos.texas.gov/elections/',
    // Remove with HELD, once each date is proved.
    heldNote: heldNote('State House District 93 and state Senate Districts 14 and 16 also need special elections', 'those dates'),
    heldLines: countyLines('State House District 93', HD93_SAYS, false),
    registerBy: TX_REGISTER_BY,
    sourceUrl: TX_DATES,
    snippet: 'May 1, 2027 - Uniform Election Date Authority Conducting Elections Local Political Subdivisions and Counties',
    confirm: [TX_LAW],
    confirmBy: 'State law',
    offices: [],
    ...SPRING, since: '2026-12-25',
  },
  {
    state: 'in', date: '2027-05-04', name: 'Municipal Primary Election', localContestOnly: true, mixedBallot: true,
    partyRule: [
      { text: 'A local question', url: IN_LOCAL_QUESTION.url },
      { text: ' can be on the ballot too. If that is all you want to vote on, ask your county election office how it works.', url: null },
    ],
    officialOfficeUrl: 'https://www.in.gov/sos/elections/',
    sourceUrl: IN_CALENDAR, sourceLabel: 'Indiana Election Division',
    snippet: 'MAY 4, 2027 MUNICIPAL PRIMARY ELECTION DAY',
    confirm: [{
      url: 'https://lakecountyin.gov/news-events/events/election-calendar-primary-election-day-tuesday-may-4-2027', label: 'Lake County',
      snippet: 'PRIMARY ELECTION DAY - Tuesday, May 4, 2027',
    }],
    confirmBy: 'County election office',
    offices: [],
    ...SPRING,
  },
  {
    state: 'mi', date: '2027-05-04', name: 'May Election', localContestOnly: true,
    officialOfficeUrl: 'https://www.michigan.gov/sos/elections',
    sourceUrl: 'https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-168-641', sourceLabel: 'State law', sourceLaw: true,
    snippet: 'The May regular election date, which is the first Tuesday after the first Monday in May.',
    confirm: [
      { url: 'https://milivcounty.gov/elections/upcoming-elections/', label: 'Livingston County', snippet: 'May 4, 2027 Special Election' },
      { url: 'https://www.waynecountymi.gov/Government/Elected-Officials/Clerk/Elections/Election-Results-Candidates', label: 'Wayne County', snippet: 'May 4th, 2027 - Special Election' },
    ],
    confirmBy: 'County election offices',
    offices: [],
    ...SPRING,
  },
  {
    state: 'oh', date: '2027-05-04', name: 'Primary and Special Election', localContestOnly: true, mixedBallot: true,
    partyRule: [
      { text: 'To vote only on a local question or issue, ', url: null },
      { text: 'you do not need to declare a party', url: OH_ISSUE_ONLY_LAW.url },
      { text: '.', url: null },
    ],
    officialOfficeUrl: 'https://www.ohiosos.gov/',
    registerBy: {
      date: '2027-04-05', checked: '2026-12-24',
      cutoff: {
        text: 'Franklin County lists 9:00 p.m. as the closing time.',
        proof: [{ url: OH_FRANKLIN, snippet: '9:00 p.m., April 5, 2027' }],
      },
      confirm: [
        { url: OH_FRANKLIN, label: 'Franklin County', snippet: '9:00 p.m., April 5, 2027' },
        { url: OH_STARK, label: 'Stark County', snippet: 'April 5, 2027 for the May 4, 2027 Primary and Special Election.' },
      ],
    },
    sourceUrl: 'https://codes.ohio.gov/ohio-revised-code/section-3501.01', sourceLabel: 'State law', sourceLaw: true,
    snippet: 'Primary elections shall be held on the first Tuesday after the first Monday in May of each year except in years in which a presidential primary election is held.',
    confirm: [
      { url: OH_STARK, label: 'Stark County', snippet: 'April 5, 2027 for the May 4, 2027 Primary and Special Election.' },
      { url: OH_FRANKLIN, label: 'Franklin County', snippet: 'May 4, 2027 Petition Filing Deadline' },
    ],
    confirmBy: 'County election offices',
    offices: [],
    ...SPRING,
  },
  {
    state: 'ky', date: '2027-05-18', name: 'Primary Election',
    sourceUrl: 'https://elect.ky.gov/Pages/default.aspx',
    snippet: 'May 18, 2027 - Primary Election Day',
    offices: KY_OFFICES, officesSourceUrl: KY_OFFICES_URL, officesSnippets: KY_OFFICES_SNIPPETS,
    ...ON,
  },
  {
    state: 'pa', date: '2027-05-18', name: 'Municipal Primary',
    registerBy: {
      date: '2027-05-03', checked: '2026-12-24',
      confirm: [
        { url: PA_URL, label: 'Pennsylvania Department of State, election calendar', snippet: 'Deadline to Register or Monday, May 3, 2027 Update Voter' },
        { url: PA_UPCOMING, label: 'Pennsylvania Department of State, upcoming elections', snippet: 'register to vote : May 3', yearHeading: 'May 18, 2027, is the Municipal Primary' },
      ],
    },
    confirm: [{ url: PA_UPCOMING, label: 'upcoming elections page', snippet: 'May 18, 2027, is the Municipal Primary' }], ...PA_OFFICE,
    sourceUrl: PA_URL,
    snippet: 'Tuesday, May 18, 2027 Municipal Primary',
    offices: [],
    ...SPRING,
  },
  {
    state: 'id', date: '2027-05-18', name: 'May Election', localContestOnly: true,
    officialOfficeUrl: 'https://voteidaho.gov/',
    sourceUrl: 'https://archive.voteidaho.gov/download/2027-election-calendar.pdf', sourceLabel: 'Idaho Secretary of State', yearHeading: '2027 ELECTION CALENDAR',
    snippet: 'MAY 18 Election Day: Polling places',
    confirm: [{
      url: 'https://legislature.idaho.gov/statutesrules/idstat/title34/t34ch1/sect34-106/', label: 'Idaho law, section 34-106', law: true,
      snippet: 'The dates on which elections may be conducted are: (a) The third Tuesday in May of each year;',
    }],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    state: 'or', date: '2027-05-18', name: 'Regular District Election', localContestOnly: true,
    officialOfficeUrl: 'https://sos.oregon.gov/voting/',
    registerBy: {
      date: '2027-04-27', checked: '2026-12-24',
      confirm: [
        { url: 'https://www.multco.us/elections/elections-calendar', label: 'Multnomah County', snippet: 'April 27, 2027 - Voter registration deadline' },
        OR_REGISTRATION_LAW,
      ],
    },
    sourceUrl: OR_LOCAL_CALENDAR, sourceLabel: 'Oregon Secretary of State', yearHeading: '2027 Local Elections Calendar',
    snippet: 'Measures March 9 May 18 August 24 November 2',
    confirm: [{
      url: OR_DATES_LAW, label: 'Oregon law, ORS 255.335', law: true,
      snippet: 'The election shall be held in each such district in each odd-numbered year on the third Tuesday in May.',
    }],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    // Two timelines from one office, the state's Division of Elections.
    state: 'nj', date: '2027-06-08', name: 'Primary Election',
    sourceUrl: 'https://nj.gov/state/elections/assets/pdf/chrons/2027-chron-primary-election-1210.pdf',
    snippet: 'June 8 Primary Election Day (Tuesday after first Monday in June)',
    yearHeading: '2027 Primary Election Timeline',
    confirm: [{
      url: 'https://www.nj.gov/state/elections/assets/pdf/chrons/2027-chron-general-election.pdf', label: 'general election timeline',
      snippet: 'June 8 – by 4:00 p.m. Nomination Petition Filing Deadline for Independent Candidates for General Election (before 4:00 p.m. of the day of the primary election)',
      yearHeading: '2027 General Election Timeline',
    }],
    confirmBy: 'Same office',
    offices: [],
    ...NEW,
  },
  {
    // The state board's own calendars, from Monroe County's copies: the state site refuses scripts.
    state: 'ny', date: '2027-06-22', name: 'Primary Election', localContestOnly: true,
    heldNote: heldNote('State Senate District 35 also needs a special election'),
    note: [{ text: 'Some villages vote in March.', url: NY_VILLAGES.url }],
    officialOfficeUrl: 'https://elections.ny.gov/',
    sourceUrl: 'https://www.monroecounty.gov/files/boe/Calendars/2027%20Designating%20Petition%20Filing%20Calendar.pdf', sourceLabel: 'New York State Board of Elections (Monroe County copy)',
    snippet: 'NYS BOARD OF ELECTIONS Designating Petition Filing Calendar for the June 22, 2027 Primary Election',
    confirm: [{ url: NY_CALENDAR, label: '2027 political calendar', snippet: 'June 22, 2027 November 2, 2027' }],
    confirmBy: 'Same office',
    offices: [],
    ...SPRING,
  },
  {
    state: 'ms', date: '2027-08-03', name: 'Primary Election',
    heldNote: heldNote('State Senate Districts 33 and 45 also need special elections', 'those dates'),
    sourceUrl: MS_URL,
    snippet: 'August 3............................................................Primary Election',
    yearHeading: '2027 Election',
    offices: MS_OFFICES, officesSourceUrl: MS_URL, officesSnippets: MS_OFFICES_SNIPPETS,
    ...ON, since: SPRING.since,
  },
  {
    state: 'ms', date: '2027-08-31', name: 'Primary Runoff Election',
    sourceUrl: MS_URL,
    snippet: 'August 31..............................................Primary Runoff Election',
    yearHeading: '2027 Election',
    offices: [],
    ...ON,
  },
  {
    state: 'nc', date: '2027-09-14', name: 'Primary Election', ...CHARLOTTE,
    registerBy: ncRegisterBy('2027-08-20', 'september', 'Aug. 20'),
    ...ncDay('september', 'Sept. 14'),
    confirm: [ncLaw('the first primary shall be held on the second Tuesday after Labor Day'), CHARLOTTE_CHARTER],
    confirmBy: 'State law',
    ifNeeded: true, ifNeededUrl: `${NC_BOARD}/about-elections/types-elections`,
    ifNeededSnippet: 'If more candidates file for a party nomination than the number of seats for that contest, then these candidates must compete in a partisan primary election that is held in September.',
    offices: [],
    ...SPRING,
  },
  {
    state: 'nc', date: '2027-10-05', name: 'Municipal Primary', ...DURHAM,
    registerBy: ncRegisterBy('2027-09-10', 'october', 'Sept. 10'),
    ...ncDay('october', 'Oct. 5'),
    confirm: [ncLaw('the nonpartisan primary shall be held on the fourth Tuesday before the election'), DURHAM_CHARTER, DURHAM_CHARTER_CHANGES],
    confirmBy: 'State law',
    ifNeeded: true, ifNeededUrl: `${NC_LAW}/GS_163-294.html`,
    ifNeededSnippet: 'If only one or two candidates file for a single office, no primary shall be held for that office and the candidates shall be declared nominated.',
    offices: [],
    ...SPRING,
  },
  {
    state: 'la', date: '2027-10-09', name: 'Gubernatorial Primary',
    sourceUrl: LA_ETHICS_URL,
    snippet: 'PRIMARY ELECTION – October 9, 2027',
    offices: [],
    ...ON, since: '2026-12-28',
  },
  {
    state: 'ky', date: '2027-11-02', name: 'General Election',
    sourceUrl: 'https://elect.ky.gov/Resources/Documents/2027%20Election%20Calendar.pdf',
    snippet: 'General Election Day (first Tuesday after first Monday in Ky. Const. 11/2/27',
    offices: KY_OFFICES, officesSourceUrl: KY_OFFICES_URL, officesSnippets: KY_OFFICES_SNIPPETS,
    ...ON,
  },
  {
    state: 'ms', date: '2027-11-02', name: 'General Election',
    sourceUrl: MS_URL,
    snippet: 'November 2......................................................General Election',
    yearHeading: '2027 Election',
    offices: MS_OFFICES, officesSourceUrl: MS_URL, officesSnippets: MS_OFFICES_SNIPPETS,
    ...ON,
  },
  {
    state: 'pa', date: '2027-11-02', name: 'Municipal Election',
    confirm: [{ url: PA_UPCOMING, label: 'upcoming elections page', snippet: 'Nov. 2, 2027, is the Municipal Election' }], ...PA_OFFICE,
    sourceUrl: PA_URL,
    snippet: 'Tuesday, November 2, 2027 Municipal Election',
    offices: [],
    ...SPRING,
  },
  {
    state: 'va', date: '2027-11-02', name: 'General Election',
    sourceUrl: VA_URL,
    snippet: 'NOVEMBER 3 NOVEMBER 2 NOVEMBER 7 NOVEMBER 6 NOVEMBER 5',
    yearHeading: '2026 2027 2028 2029 2030',
    offices: ['Senate of Virginia', 'House of Delegates'], officesSourceUrl: VA_URL, officesSnippets: ['U. S. Senator (1) Senate of Virginia President Governor U. S. Senator (1)', '(2-year term) House of Delegates U. S. Representative (11)'],
    ...ON,
  },
  {
    state: 'nc', date: '2027-11-02', name: 'Municipal Elections', localContestOnly: true,
    note: [{ text: 'Some cities vote, or hold a primary, in September or October.', url: NC_PRIMARIES.url }],
    officialOfficeUrl: 'https://www.ncsbe.gov/',
    registerBy: ncRegisterBy('2027-10-08', 'november', 'October 8'),
    ...ncDay('november', 'Nov. 2'),
    confirm: [NC_NOVEMBER],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    state: 'nc', date: '2027-11-02', name: 'Municipal Election', ...CHARLOTTE,
    registerBy: ncRegisterBy('2027-10-08', 'november', 'October 8'),
    ...ncDay('november', 'Nov. 2'),
    confirm: [NC_NOVEMBER, CHARLOTTE_CHARTER],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    state: 'nc', date: '2027-11-02', name: 'Municipal Election', ...DURHAM,
    registerBy: ncRegisterBy('2027-10-08', 'november', 'October 8'),
    ...ncDay('november', 'Nov. 2'),
    confirm: [NC_NOVEMBER, DURHAM_CHARTER_CHANGES],
    confirmBy: 'State law',
    offices: [],
    ...SPRING,
  },
  {
    state: 'ga', date: '2027-11-02', name: 'General Municipal Election', localContestOnly: true,
    officialOfficeUrl: 'https://sos.ga.gov/elections-division-georgia-secretary-states-office',
    sourceUrl: 'https://www.dekalbcountyga.gov/voter-registration-elections', sourceLabel: 'DeKalb County',
    snippet: 'General Municipal Election on Tuesday, November 2, 2027',
    confirm: [{ url: 'https://www.pooler-ga.gov/government/elections/', label: 'Pooler', snippet: 'Have been a resident of Pooler for at least twelve (12) months prior to the election (November 2, 2027).' }],
    confirmBy: 'City election page',
    offices: [],
    ...SPRING,
  },
  {
    state: 'ny', date: '2027-11-02', name: 'General Election', localContestOnly: true,
    officialOfficeUrl: 'https://elections.ny.gov/',
    sourceUrl: NY_CALENDAR, sourceLabel: 'New York State Board of Elections (Monroe County copy)',
    snippet: 'June 22, 2027 November 2, 2027',
    confirm: [{ url: 'https://www.monroecounty.gov/files/boe/Calendars/2027%20Independent%20Petition%20Filing%20Calendar.pdf', label: 'independent petition calendar', snippet: 'NYS BOARD OF ELECTIONS Independent Nominating Petition Filing Calendar for the November 2, 2027 General Election' }],
    confirmBy: 'Same office',
    offices: [],
    ...SPRING,
  },
  {
    state: 'la', date: '2027-11-20', name: 'Gubernatorial General',
    sourceUrl: LA_ETHICS_URL,
    snippet: 'GENERAL ELECTION – November 20, 2027',
    offices: [],
    ...ON,
  },
  {
    state: 'ms', date: '2027-11-30', name: 'General Runoff Election',
    sourceUrl: MS_URL,
    snippet: 'November 30........................................General Runoff Election',
    yearHeading: '2027 Election',
    offices: [],
    ...ON,
  },
];

export const PAGE_2027 = `${SITE_URL}/elections/2027`;
export const PAGE_NEXT_BALLOT = `${SITE_URL}/next-ballot`;

/** States with an upcoming 2027 election, ordered by their first election day, then by name. */
export function states2027(list = ELECTIONS_2027, today = todayEastern()): { code: string; elections: Election2027[] }[] {
  const by = new Map<string, Election2027[]>();
  for (const e of [...list].filter((candidate) => !electionIsOver(candidate.date, today)).sort((a, b) => a.date.localeCompare(b.date))) {
    by.set(e.state, [...(by.get(e.state) ?? []), e]);
  }
  return [...by.entries()]
    .sort(([a, ea], [b, eb]) => ea[0].date.localeCompare(eb[0].date) || STATES[a].localeCompare(STATES[b]))
    .map(([code, elections]) => ({ code, elections }));
}

/** The anchor for a state's section: /elections/2027#kentucky */
export function anchor2027(code: string): string {
  return stateSlug(code);
}

export function has2027(code: string, today = todayEastern()): boolean {
  return ELECTIONS_2027.some((e) => e.state === code && !electionIsOver(e.date, today));
}

/** The page's date: the newest change to any entry, or to one state's entries. */
export function changed2027(code?: string, today = todayEastern()): string | undefined {
  const elections = ELECTIONS_2027.filter((e) => !code || e.state === code);
  // An election comes off the day after it, and a registration deadline changes its words then too.
  const turned = elections.flatMap((e) => [e.date, e.registerBy?.date, e.registerBy?.laterRegistration?.date, e.registerBy?.otherDeadline?.date]).filter((day): day is string => !!day && day < today);
  const removals = turned.map((day) => {
    const after = new Date(`${day}T12:00:00Z`);
    after.setUTCDate(after.getUTCDate() + 1);
    return after.toISOString().slice(0, 10);
  });
  return newest(...elections.map((e) => e.since), ...removals);
}

const name = (code: string) => (code === 'dc' ? 'the District of Columbia' : STATES[code]);

/** "Kentucky, Louisiana, and the District of Columbia" */
function list(names: string[]): string {
  return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`;
}

/** The offices link's words, never the same as the source link's beside it. */
export const officesLabel = (e: Pick<Election2027, 'sourceUrl' | 'officesSourceUrl'>) =>
  `${sourceHost(e.officesSourceUrl!)}${sourceHost(e.officesSourceUrl!) === sourceHost(e.sourceUrl) ? ' (list of offices)' : ''}`;

export const isPrimary = (e: { name: string }) => /primary/i.test(e.name);

/** The party note, except where the law says nonpartisan, or where a primary shares its day with
 *  other elections and we have no rule about them to put beside the note. */
export const showsPartyNote = (e: Pick<Election2027, 'name' | 'nonpartisan' | 'mixedBallot' | 'partyRule'>) =>
  isPrimary(e) && !e.nonpartisan && (!e.mixedBallot || !!e.partyRule);

/** A runoff happens only if the earlier vote leaves a race open, whatever the calendar prints. */
export const mayNotBeHeld = (e: { name: string; ifNeeded?: boolean }) => e.ifNeeded ?? /runoff/i.test(e.name);

/** The election's name, with "(if needed)" when an earlier round may settle it. */
export function electionTitle(e: Election2027): string {
  return `${e.name}${mayNotBeHeld(e) ? ' (if needed)' : ''}`;
}

/** The complete place name shown anywhere an area's scope is named. */
export function electionPlace(e: Pick<Election2027, 'area' | 'unresolvedArea'>): string {
  return `${e.area ?? ''}${e.unresolvedArea ? `, ${e.unresolvedArea}` : ''}`;
}

/** The codes of states whose upcoming elections include one for the whole state or district. */
export function wideStates(states: { code: string; elections: Election2027[] }[]): string[] {
  return states.filter((s) => s.elections.some((e) => !e.area && !e.localContestOnly)).map((s) => s.code);
}

/** The soonest day on any calendar we list, and every place voting that day. Null when none is left. */
export function comingUp(today = todayEastern(), list2027 = ELECTIONS_2027): { date: string; text: string } | null {
  const later = Object.entries(NEXT_ELECTIONS).flatMap(([state, e]) => (e && !e.date.startsWith('2027') ? [{ state, name: e.name, date: e.date }] : []));
  const all: (Pick<Election2027, 'state' | 'name' | 'date'> & Partial<Election2027>)[] = [...list2027, ...later].filter((e) => !electionIsOver(e.date, today));
  const date = all.map((e) => e.date).sort()[0];
  if (!date) return null;
  const that = all.filter((e) => e.date === date);
  if (that.length === 1) {
    const [e] = that;
    const where = e.area ? `, only in ${electionPlace(e)}` : e.localContestOnly && !e.statewideQuestion ? ', only where an area has a contest that day' : '';
    return { date, text: `${STATES[e.state]} ${electionTitle(e as Election2027)} on ${electionDay(date)}${where}` };
  }
  const places = [...new Set(that.map((e) => e.state))].sort((a, b) => STATES[a].localeCompare(STATES[b])).map((code) => {
    const own = that.filter((e) => e.state === code);
    const oneNamedArea = own.length === 1 && own[0].area && own[0].areaKind ? `${electionPlace(own[0])} in ${name(code)}` : null;
    const contestLine = own.some((e) => e.localContestOnly) && own.every((e) => (e.localContestOnly && !e.statewideQuestion) || e.area) ? ' (only where an area has a contest)' : '';
    return `${oneNamedArea ?? `${own.every((e) => e.area) ? 'parts of ' : ''}${name(code)}`}${own.every(mayNotBeHeld) ? ' (if needed)' : ''}${contestLine}`;
  });
  return { date, text: `elections in ${list(places)} on ${electionDay(date)}` };
}

/** "6 states and the District of Columbia", "1 state" */
export function count2027(codes: string[]): string {
  const n = codes.filter((c) => c !== 'dc').length;
  return `${n} ${n === 1 ? 'state' : 'states'}${codes.includes('dc') ? ' and the District of Columbia' : ''}`;
}

export function faq2027(today = todayEastern(), list2027 = ELECTIONS_2027) {
  const wide = states2027(list2027.filter((e) => !e.area && !e.localContestOnly), today);
  const localDays = states2027(list2027.filter((e) => e.localContestOnly), today);
  const limited = states2027(list2027.filter((e) => e.area), today);
  const names = wide.map((s) => name(s.code));
  const lines = (states: typeof wide) => states
    .map((s) => `${STATES[s.code]}: ${s.elections.map((e) => `${electionTitle(e)}${e.area ? `, only in ${electionPlace(e)}` : ''}, ${electionDay(e.date)}${e.statewideQuestion ? ' (a statewide question is also set for this day)' : ''}`).join('; ')}.`)
    .join(' ');
  const parts = [
    wide.length ? `On official election calendars, ${list(names)} have an upcoming election in 2027 that covers the whole state or district. ${lines(wide)}` : 'No statewide or districtwide elections on this list remain in 2027.',
    localDays.length ? `These election dates are used across a state only where an area has a contest that day. ${lines(localDays)}` : '',
    limited.length ? `These city, town, county, or district elections apply only in the area named. ${lines(limited)}` : '',
    [...wide, ...localDays, ...limited].some((s) => s.elections.some((e) => isPrimary(e) && !e.nonpartisan)) ? 'Who can vote in a primary depends on state rules.' : '',
    wide.length || localDays.length || limited.length
      ? 'This is not every 2027 election: more special elections or ballot measures may be added, and many cities and counties vote in 2027 too.'
      : 'Special and local elections may still be added.',
  ];
  return { q: 'Which states vote in 2027?', a: parts.filter(Boolean).join(' ') };
}
