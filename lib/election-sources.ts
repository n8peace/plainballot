// The daily election watch (scripts/watch-elections.ts): which official pages it reads, and how it
// reads and compares them. Nothing here changes election data. Every find waits for a person.
import { ELECTIONS_2027, type Election2027 } from './elections-2027';

export type Source = {
  id: string;
  state: string;
  url: string;
  /** rows: dated election lines are compared one by one. text: the words are fingerprinted (a PDF).
   *  scan: the file is fingerprinted. links: the listed files are compared. words: only our own
   *  snippets are checked. order: one proclamation; orders in one group are compared by date. */
  kind: 'rows' | 'text' | 'scan' | 'links' | 'words' | 'order';
  /** Words that must be on the page. If one is gone, the layout changed. */
  anchors?: string[];
  /** rows: read only between these lines. */
  from?: RegExp;
  to?: RegExp;
  /** rows: read only table rows, each as one line. */
  table?: true;
  /** rows: headings that say what the lines under them are about, outermost first. */
  sections?: RegExp[];
  /** rows: the lines after the date, up to "Deadlines:" or the next date, say what is on. */
  next?: true;
  /** rows: which dated lines are election days. Default: any that names an election or runoff. */
  keep?: RegExp;
  /** rows: undated lines to compare too, such as each seat on a special election page. */
  also?: RegExp;
  /** rows: the year, when the page prints only month and day. */
  year?: number;
  /** order: the group of orders about one seat. */
  group?: string;
};

const PAGES: Source[] = [
  { id: 'fl-specials', state: 'fl', kind: 'rows', url: 'https://dos.fl.gov/elections/for-voters/special-elections/', anchors: ['Special Elections'], sections: [/^State (Senate|Representative) - District \d+$/, /^Special( Primary)? Election\b.*Key Dates/], keep: /Election Day:/i },
  { id: 'la-proclamations', state: 'la', kind: 'links', url: 'https://house.louisiana.gov/H_Misc/H_Proclamations', anchors: ['Proclamation'] },
  { id: 'ok-calendar', state: 'ok', kind: 'rows', url: 'https://oklahoma.gov/elections/elections-results/next-election/2027-voter-information-calendar.html', anchors: ['2027 Voter Information Calendar'], table: true, year: 2027, keep: /./ },
  { id: 'ok-next', state: 'ok', kind: 'rows', url: 'https://oklahoma.gov/elections/elections-results/next-election.html', anchors: ['Next Election'], year: 2027, keep: /^\w+ \d{1,2} .*Election/i },
  { id: 'wi-calendar', state: 'wi', kind: 'text', url: 'https://elections.wi.gov/sites/default/files/documents/2027%20Wisconsin%20Elections%20Calendar%20Portrait.pdf', anchors: ['Spring Election'] },
  { id: 'wi-law', state: 'wi', kind: 'words', url: 'https://docs.legis.wisconsin.gov/statutes/statutes/5/i/02', anchors: ['Spring election'] },
  { id: 'il-dates-law', state: 'il', kind: 'words', url: 'https://www.ilga.gov/documents/legislation/ilcs/documents/001000050K2A-1.1.htm', anchors: ['consolidated election', 'consolidated primary election'] },
  { id: 'il-chicago-board-calendar', state: 'il', kind: 'words', url: 'https://cboeprod.blob.core.usgovcloudapi.net/prod/2026-08/2027%20Election%20Calendar-REV%2001-ADOPTED%2007-28-2026%20typo%20corrected.pdf', anchors: ['MUNICIPAL GENERAL ELECTION'] },
  { id: 'il-chicago-board-candidates', state: 'il', kind: 'words', url: 'https://cboeprod.blob.core.usgovcloudapi.net/prod/2026-12/Candidate%20List_20261222-1.pdf', anchors: ['Candidate and Referendum Filings'] },
  { id: 'il-chicago-district-council', state: 'il', kind: 'rows', url: 'https://ccpsa.chicago.gov/2027dcelection/', anchors: ['2027 District Council Election'], keep: /Election Day/i },
  { id: 'il-chicago-runoff-law', state: 'il', kind: 'words', url: 'https://www.ilga.gov/documents/legislation/ilcs/documents/006500200K21-5.htm', anchors: ['runoff election'] },
  { id: 'il-evanston-mayor', state: 'il', kind: 'words', url: 'https://www.cityofevanston.org/government/city_clerks_office/2025_consolidated_elections/index.php', anchors: ['2027 Special Mayoral Election', 'Consolidated Primary'] },
  { id: 'mo-municipal-date-law', state: 'mo', kind: 'words', url: 'https://revisor.mo.gov/main/OneSection.aspx?section=115.121', anchors: ['general municipal election day'] },
  { id: 'va-upcoming', state: 'va', kind: 'rows', url: 'https://www.elections.virginia.gov/casting-a-ballot/calendars-schedules/upcoming-elections.html', anchors: ['Upcoming Elections'], next: true },
  { id: 'dc-special', state: 'dc', kind: 'rows', url: 'https://dcboe.org/elections/at-large_member_of_the_council_special_election', anchors: ['Special Election'], also: /Member of the D\.C\. Council Special Election$/ },
  { id: 'dc-calendar', state: 'dc', kind: 'text', url: 'https://dcboe.org/getContentAsset/9159d5c1-1703-4bb4-a278-1f4efbff9969/5ebbd046-860b-4ee1-81c8-43d0e3bc446e/2027-APR-6-AL-CM-Special-Election-Calendar-11092026.pdf?language=en', anchors: ['Special Election Calendar'] },
  { id: 'mo-kansas-city', state: 'mo', kind: 'rows', url: 'https://kceb.org/', anchors: ['Upcoming Elections'], from: /^Upcoming Elections$/i, to: /Other 2027 Elections/i, next: true, keep: /./ },
  { id: 'mo-calendar', state: 'mo', kind: 'rows', url: 'https://www.sos.mo.gov/elections/calendar/2027cal', anchors: ['Final Certification'], table: true, keep: /./ },
  { id: 'co-denver', state: 'co', kind: 'rows', url: 'https://www.denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Denver-Clerk-and-Recorder/Elections-Division/Upcoming-Elections', anchors: ['Municipal Election'], keep: /Municipal Election|runoff election|Election Day/i },
  { id: 'co-denver-packet', state: 'co', kind: 'text', url: 'https://www.denvergov.org/files/assets/public/v/3/clerk-and-recorder/documents/operations-division/compliance/2025/candidate_information_packet-revised_121525.pdf', anchors: ['Municipal Elections in Denver', 'April 6, 2027'] },
  { id: 'tx-may', state: 'tx', kind: 'rows', url: 'https://www.sos.texas.gov/election-advisories/may-1-2027-election', anchors: ['May 1, 2027 Election Law Calendar'], keep: /Election Law Calendar|runoff date|date (of|for) the runoff|Election Day is/i },
  { id: 'tx-dates', state: 'tx', kind: 'rows', url: 'https://www.sos.texas.gov/elections/important-election-dates', anchors: ['Uniform Election Date'], keep: /^\w+day, \w+ \d{1,2}, \d{4}\*? ?[-–] .*(Election|Runoff)/i },
  { id: 'ky-board', state: 'ky', kind: 'rows', url: 'https://elect.ky.gov/Pages/default.aspx', anchors: ['Primary Election Day'] },
  { id: 'ky-calendar', state: 'ky', kind: 'text', url: 'https://elect.ky.gov/Resources/Documents/2027%20Election%20Calendar.pdf', anchors: ['General Election Day'] },
  { id: 'pa-calendar', state: 'pa', kind: 'text', url: 'https://www.pa.gov/content/dam/copapwp-pagov/en/dos/programs/voting-and-elections/running-for-office/2027/2027-election-calendar.pdf', anchors: ['MUNICIPAL PRIMARY'] },
  { id: 'nj-primary', state: 'nj', kind: 'text', url: 'https://nj.gov/state/elections/assets/pdf/chrons/2027-chron-primary-election-1210.pdf', anchors: ['Primary Election Timeline'] },
  { id: 'ms-calendar', state: 'ms', kind: 'text', url: 'https://www.sos.ms.gov/sites/default/files/publications/Election%20Calendar_2026.pdf', anchors: ['Primary Election'] },
  { id: 'la-ethics', state: 'la', kind: 'text', url: 'https://www.ethics.la.gov/Pub/CampFinan/Sched/20271009.pdf', anchors: ['PRIMARY ELECTION'] },
  { id: 'va-five-year', state: 'va', kind: 'text', url: 'https://www.elections.virginia.gov/media/boardpapers/calendar/Five_year_election_day_calendar-2026_2030.pdf', anchors: ['2027'] },
  { id: 'ky-schedule', state: 'ky', kind: 'text', url: 'https://elect.ky.gov/Resources/Documents/Election%20Schedule%202026-2036.pdf', anchors: ['Governor'] },
  { id: 'wa-calendar', state: 'wa', kind: 'words', url: 'https://www.sos.wa.gov/elections/calendar', anchors: ['SPECIAL ELECTION'] },
  { id: 'wa-thurston', state: 'wa', kind: 'words', url: 'https://www.thurstoncountywa.gov/departments/auditor/elections/voting-information/2027-election-dates-voter-registration-and-resolution-deadlines', anchors: ['Special Election'] },
  { id: 'ok-statutory', state: 'ok', kind: 'words', url: 'https://oklahoma.gov/elections/elections-results/next-election/2027-statutory-election-dates-and-deadlines.html', anchors: ['2027 Statutory Election Dates and Deadlines'] },
  { id: 'vt-town-meeting-law', state: 'vt', kind: 'words', url: 'https://legislature.vermont.gov/statutes/section/17/055/02640', anchors: ['Annual meetings'] },
  { id: 'vt-holiday-law', state: 'vt', kind: 'words', url: 'https://legislature.vermont.gov/statutes/section/01/007/00371', anchors: ['Town Meeting Day'] },
  { id: 'nh-town-election-law', state: 'nh', kind: 'words', url: 'https://gc.nh.gov/rsa/html/LXIII/669/669-1.htm', anchors: ['Election Dates'] },
  { id: 'nh-town-meeting-law', state: 'nh', kind: 'words', url: 'https://gc.nh.gov/rsa/html/III/39/39-1.htm', anchors: ['Meetings, When Held'] },
  { id: 'tx-dates-law', state: 'tx', kind: 'words', url: 'https://tcss.legis.texas.gov/resources/EL/htm/EL.41.htm', anchors: ['UNIFORM ELECTION DATES'] },
  { id: 'in-calendar', state: 'in', kind: 'words', url: 'https://www.in.gov/sos/elections/files/2026-Election-Calendar-Election-Administrators-Edition-Revised-March-2026.pdf', anchors: ['MUNICIPAL PRIMARY ELECTION DAY'] },
  { id: 'in-lake', state: 'in', kind: 'words', url: 'https://lakecountyin.gov/news-events/events/election-calendar-primary-election-day-tuesday-may-4-2027', anchors: ['PRIMARY ELECTION DAY'] },
  { id: 'mi-dates-law', state: 'mi', kind: 'words', url: 'https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-168-641', anchors: ['May regular election date'] },
  { id: 'mi-livingston', state: 'mi', kind: 'words', url: 'https://milivcounty.gov/elections/upcoming-elections/', anchors: ['Election Dates for 2027'] },
  { id: 'mi-wayne', state: 'mi', kind: 'words', url: 'https://www.waynecountymi.gov/Government/Elected-Officials/Clerk/Elections/Election-Results-Candidates', anchors: ['Special Election'] },
  { id: 'oh-dates-law', state: 'oh', kind: 'words', url: 'https://codes.ohio.gov/ohio-revised-code/section-3501.01', anchors: ['Primary elections shall be held'] },
  { id: 'oh-stark', state: 'oh', kind: 'words', url: 'https://starkcountyohio.gov/government/offices/board_of_elections/voter_registration.php', anchors: ['Voter Registration Deadlines'] },
  { id: 'oh-franklin', state: 'oh', kind: 'words', url: 'https://vote.franklincountyohio.gov/getmedia/fa98e7a3-6a24-4a58-af62-6dd0e918ff4e/2027-Primary-Schedule', anchors: ['Primary Election Day'] },
  { id: 'oh-issue-only-law', state: 'oh', kind: 'words', url: 'https://codes.ohio.gov/ohio-revised-code/section-3513.18', anchors: ['political affiliation'] },
  { id: 'nh-city-law', state: 'nh', kind: 'words', url: 'https://gc.nh.gov/rsa/html/III/44/44-11.htm', anchors: ['city and ward officers'] },
  { id: 'ok-question-848', state: 'ok', kind: 'words', url: 'https://oklahoma.gov/sos/executive-legislative-records/legislative-branch/statewide-petitions-state-questions/proposed-questions.html', anchors: ['State Constitutional Convention'] },
  { id: 'or-current-calendar', state: 'or', kind: 'words', url: 'https://sos.oregon.gov/elections/Documents/current-elections-calendar.pdf', anchors: ['2027 Elections Calendar'] },
  { id: 'id-calendar', state: 'id', kind: 'words', url: 'https://archive.voteidaho.gov/download/2027-election-calendar.pdf', anchors: ['2027 ELECTION CALENDAR'] },
  { id: 'id-dates-law', state: 'id', kind: 'words', url: 'https://legislature.idaho.gov/statutesrules/idstat/title34/t34ch1/sect34-106/', anchors: ['Limitation on elections'] },
  { id: 'or-calendar', state: 'or', kind: 'words', url: 'https://sos.oregon.gov/elections/Documents/2026-2027-Local-Elections-Calendar-Referral.pdf', anchors: ['2027 Local Elections Calendar'] },
  { id: 'or-dates-law', state: 'or', kind: 'words', url: 'https://www.oregonlegislature.gov/bills_laws/ors/ors255.html', anchors: ['third Tuesday in May'] },
  { id: 'nj-general', state: 'nj', kind: 'text', url: 'https://www.nj.gov/state/elections/assets/pdf/chrons/2027-chron-general-election.pdf', anchors: ['General Election Timeline'] },
  { id: 'pa-upcoming', state: 'pa', kind: 'words', url: 'https://www.pa.gov/agencies/vote/elections/upcoming-elections', anchors: ['Municipal Primary'] },
  { id: 'az-phoenix-runoff', state: 'az', kind: 'words', url: 'https://www.phoenix.gov/newsroom/city-clerk-news/3287.html', anchors: ['Runoff Election'] },
  { id: 'az-phoenix-key-dates', state: 'az', kind: 'words', url: 'https://www.phoenix.gov/content/dam/phoenix/cityclerksite/documents/elections/Key_Dates_for_Voters_2026-2027_ENG.pdf', anchors: ['KEY DATES FOR VOTERS'] },
  { id: 'ny-petition-calendar', state: 'ny', kind: 'words', url: 'https://www.monroecounty.gov/files/boe/Calendars/2027%20Designating%20Petition%20Filing%20Calendar.pdf', anchors: ['NYS BOARD OF ELECTIONS'] },
  { id: 'ny-political-calendar', state: 'ny', kind: 'words', url: 'https://www.monroecounty.gov/files/boe/Calendars/2027-political%20calendar%20quad-fold%2012-18-2026.pdf', anchors: ['2027 POLITICAL CALENDAR'] },
  { id: 'ny-villages', state: 'ny', kind: 'words', url: 'https://www.monroecounty.gov/files/boe/Calendars/VM27%20LEGAL%20NOTICE.pdf', anchors: ['March Village General Election'] },
  { id: 'ny-independent-calendar', state: 'ny', kind: 'words', url: 'https://www.monroecounty.gov/files/boe/Calendars/2027%20Independent%20Petition%20Filing%20Calendar.pdf', anchors: ['NYS BOARD OF ELECTIONS'] },
  { id: 'nc-registration-law', state: 'nc', kind: 'words', url: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_163/GS_163-82.6.html', anchors: ['25 days'] },
  { id: 'ga-dekalb', state: 'ga', kind: 'words', url: 'https://www.dekalbcountyga.gov/voter-registration-elections', anchors: ['General Municipal Election'] },
  { id: 'nc-september-day', state: 'nc', kind: 'words', url: 'https://www.ncsbe.gov/news/events/election-day-september-2027-municipal-elections', anchors: ['September 2027 municipal elections'] },
  { id: 'nc-september-deadline', state: 'nc', kind: 'words', url: 'https://www.ncsbe.gov/news/events/voter-registration-deadline-september-2027-municipal-elections', anchors: ['voter registration deadline'] },
  { id: 'nc-october-day', state: 'nc', kind: 'words', url: 'https://www.ncsbe.gov/news/events/election-day-october-2027-municipal-elections', anchors: ['October 2027 municipal elections'] },
  { id: 'nc-october-deadline', state: 'nc', kind: 'words', url: 'https://www.ncsbe.gov/news/events/voter-registration-deadline-october-2027-municipal-elections', anchors: ['voter registration deadline'] },
  { id: 'nc-november-day', state: 'nc', kind: 'words', url: 'https://www.ncsbe.gov/news/events/election-day-november-2027-municipal-elections', anchors: ['November 2027 municipal elections'] },
  { id: 'nc-november-deadline', state: 'nc', kind: 'words', url: 'https://www.ncsbe.gov/news/events/voter-registration-deadline-november-2027-municipal-elections', anchors: ['voter registration deadline'] },
  { id: 'nc-election-types', state: 'nc', kind: 'words', url: 'https://www.ncsbe.gov/about-elections/types-elections', anchors: ['Partisan primary and election method'] },
  { id: 'nc-dates-law', state: 'nc', kind: 'words', url: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_163/GS_163-279.html', anchors: ['second Tuesday after Labor Day'] },
  { id: 'nc-primary-law', state: 'nc', kind: 'words', url: 'https://www.ncleg.gov/EnactedLegislation/Statutes/HTML/BySection/Chapter_163/GS_163-294.html', anchors: ['no primary shall be held'] },
  { id: 'nc-charlotte-charter', state: 'nc', kind: 'words', url: 'https://www.ncleg.gov/EnactedLegislation/SessionLaws/HTML/1999-2000/SL2000-26.html', anchors: ['Regular Municipal Elections'] },
  { id: 'nc-durham-charter', state: 'nc', kind: 'words', url: 'https://www.ncleg.gov/EnactedLegislation/SessionLaws/HTML/1975-1976/SL1975-671.html', anchors: ['Conduct of Elections'] },
  { id: 'nc-durham-charter-changes', state: 'nc', kind: 'words', url: 'https://www.ncleg.gov/Files/BillDrafting/CityCharters/Charter%20of%20the%20City%20of%20Durham.pdf', anchors: ['CHARTER OF THE CITY OF DURHAM'] },
  { id: 'ga-pooler', state: 'ga', kind: 'words', url: 'https://www.pooler-ga.gov/government/elections/', anchors: ['municipal election'] },
];

/** Every scanned order our list cites, watched by its fingerprint. */
function scans(list: Election2027[]): Source[] {
  const by = new Map<string, Source>();
  for (const e of list) for (const c of e.confirm ?? []) {
    if (c.sha256) by.set(c.url, { id: `${e.state}-order-${c.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, state: e.state, url: c.url, kind: 'scan' });
  }
  return [...by.values()];
}

export const SOURCES: Source[] = [...PAGES, ...scans(ELECTIONS_2027)];

/** Places a script may not or cannot read. A person opens them about once a month, and records it
 *  with --hand <id>. `since` is the day each one went on this list. */
export type HandCheck = {
  id: string; what: string; why: string; since: string; url?: string;
  /** The day a person last opened it, committed here so check:2027 sees it too. */
  read?: string;
};
const ADDED = '2026-12-23';
export const HAND_CHECKS: HandCheck[] = [
  { id: 'la-sos-dates', what: 'Louisiana election dates', url: 'https://www.sos.la.gov/elections-voting/election-dates', why: 'robots.txt disallows scripts' },
  { id: 'la-sos-calendar', what: 'Louisiana 2027 calendar', url: 'https://www.sos.la.gov/media/byfpyc5f/elections-calendar-2027.pdf', why: 'robots.txt disallows scripts' },
  { id: 'la-sos-runoffs', what: 'Louisiana runoff rule', url: 'https://www.sos.la.gov/elections-voting/how-candidates-are-elected', why: 'robots.txt disallows scripts' },
  { id: 'me-specials', what: 'Maine Senate 29 special', why: 'the state site refuses scripts' },
  { id: 'ga-specials', what: 'Georgia special elections', why: 'the state site refuses scripts' },
  { id: 'il-chicago', what: 'Chicago city election', why: 'the election site refuses scripts' },
  { id: 'fl-tampa', what: 'Tampa city election', why: 'the election site refuses scripts' },
  { id: 'fl-jacksonville', what: 'Jacksonville city election', why: 'the election site refuses scripts' },
  { id: 'ok-oklahoma-city', what: 'Oklahoma City council election', why: 'no date found on an official page' },
  { id: 'mn-senate', what: 'Minnesota special elections', why: 'the state site blocks scripts' },
  { id: 'tx-house-93', what: 'Texas House 93 special election day', url: 'https://www.tarrantcountytx.gov/en/elections/current-election-information.html', why: 'the county page shows the election without its day, and no order was found on the state site; our line quotes its deadline and early voting days' },
  { id: 'tx-senate-14-16', what: 'Texas Senate 14 and 16 special elections', url: 'https://www.sos.texas.gov/elections/find-current-election-information', why: 'no date found on an official page' },
  { id: 'tx-fort-worth', what: 'Fort Worth city election', url: 'https://www.fortworthtexas.gov/departments/citysecretary/elections', why: 'the city site refuses scripts' },
  { id: 'co-springs', what: 'Colorado Springs city election', url: 'https://coloradosprings.gov/election', why: 'robots.txt disallows Claude agents', since: '2026-12-25' },
  { id: 'la-senate-22', what: 'Louisiana Senate 22 special election', url: 'https://www.sos.la.gov/elections-voting/election-dates', why: 'the state site refuses scripts, and no proclamation was found on another official page' },
  { id: 'ca-senate-11', what: 'California Senate 11 special election', why: 'no date found on an official page' },
  { id: 'fl-house-14', what: 'Florida House 14 special election', url: 'https://dos.fl.gov/elections/for-voters/special-elections/', why: 'no date found on an official page' },
  { id: 'ms-senate-33', what: 'Mississippi Senate 33 special election', url: 'https://www.lauderdalecounty.org/special-election-set-for-senate-district-33/', why: 'one official page gives April 6, 2027; a second is needed' },
  { id: 'ms-senate-45', what: 'Mississippi Senate 45 special election', why: 'no date found on an official page' },
  { id: 'wi-assembly-15', what: 'Wisconsin Assembly 15 special election', why: 'no date found on an official page' },
  { id: 'ny-senate-35', what: 'New York Senate 35 special election', why: 'no date found on an official page' },
].map((h) => ({ since: ADDED, ...h }));

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(?:Jan(?:uary|\\.)?|Feb(?:ruary|\\.)?|Mar(?:ch|\\.)?|Apr(?:il|\\.)?|May|June?\\.?|July?\\.?|Aug(?:ust|\\.)?|Sep(?:t(?:ember|\\.)?|\\.)?|Oct(?:ober|\\.)?|Nov(?:ember|\\.)?|Dec(?:ember|\\.)?)';
const WEEKDAY = '(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,?\\s*)?';
const datePattern = () => new RegExp(`${WEEKDAY}(?:\\b(${MONTH})\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?|\\b(\\d{1,2})/(\\d{1,2})/(\\d{4}|\\d{2})\\b)`, 'gi');

/** Every date in a line as YYYY-MM-DD. A date with no year counts only when `year` is given. */
export function datesIn(line: string, year?: number): string[] {
  return [...line.matchAll(datePattern())].flatMap((m) => {
    const month = m[1] ? MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1 : Number(m[4]);
    const day = Number(m[2] ?? m[5]);
    const y = m[3] ? Number(m[3]) : m[6] ? Number(m[6].length === 2 ? `20${m[6]}` : m[6]) : year;
    if (!y || month < 1 || month > 12 || day < 1 || day > 31) return [];
    return [`${y}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`];
  });
}

/** "Dec 15, 2026" */
export function say(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${d}, ${y}`;
}

/** The page's words, one line per block, or only its table rows. */
export function htmlLines(html: string, table = false): string[] {
  const page = html.replace(/<(script|style|noscript|head)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, ' ').replace(/\s+/g, ' ');
  // Table rows only, so nothing around the table can pass for a row of it.
  const body = table
    ? (page.match(/<tr\b[^>]*>.*?<\/tr>/gi) ?? []).join('\n')
    : page.replace(/<\/?(p|div|li|tr|td|th|h[1-6]|br|table|ul|ol|section|article)\b[^>]*>/gi, '\n');
  return body
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;|&rsquo;/g, '’').replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .split('\n').map((l) => l.replace(/[\s\u200b]+/g, ' ').trim()).filter(Boolean);
}

export type Row = { label: string; date: string; cancel?: true };

// "Cancelled" alone counts in a short line; "election has been cancelled" counts at any length.
// Otherwise long text is usually a law about cancelling.
const CANCELS = /^(?=.{0,120}$).*\bcancell?ed\b|will not be held|no (special )?election will be|elections? ((has|have) been |is |are |was |were )?(cancell?ed|postponed|rescheduled)/i;
// Deadlines: dated lines that are not election days.
const DEADLINES = /deadline|regist|qualif|fil(e|ing)\b|last day|first day|candidates may/i;
// Banners, clocks, and notes. A line that starts with its date is read even with these words.
const NOISE = /absentee|ballot|early voting|updated|modified|posted|today|through|official results/i;
const startsWithDate = (line: string) => line.replace(/^[^\p{L}\p{N}]+/u, '').search(datePattern()) === 0;

// A day set aside in case an election is called is not an election.
const UNSCHEDULED = /is reserved to|available for public elections|elections may be held/i;

/** The election lines on a page. Null when the part of the page we read is not there. */
export function rowsFrom(source: Source, lines: string[]): Row[] | null {
  let part = lines;
  if (source.from) {
    const start = part.findIndex((l) => source.from!.test(l));
    if (start < 0) return null;
    part = part.slice(start + 1);
  }
  if (source.to) {
    const end = part.findIndex((l) => source.to!.test(l));
    if (end >= 0) part = part.slice(0, end);
  }
  const rows = new Map<string, Row>();
  const under: string[] = [];
  /** The last dated election line, so a notice under it says which election it means. */
  let heading: { label: string; date: string } | undefined;
  const add = (row: Row) => rows.set(`${row.label}|${row.date}`, row);
  const words = (text: string) => text.replace(datePattern(), ' ').replace(/[^\p{L}\p{N}().,&' -]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .,-]+|[ .,-]+$/g, '');
  const label = (...parts: (string | undefined)[]) => [...under, ...parts].filter(Boolean).join(' | ');
  for (const [i, line] of part.entries()) {
    const level = source.sections?.findIndex((re) => re.test(line)) ?? -1;
    if (level >= 0) {
      under.length = level;
      under[level] = line;
      heading = undefined;
      continue;
    }
    if (UNSCHEDULED.test(line)) continue;
    const dates = datesIn(line, source.year);
    const starts = dates.length > 0 && startsWithDate(line);
    if (CANCELS.test(line)) {
      const text = label(heading?.label, words(line));
      const date = [...dates, heading?.date ?? ''].sort().at(-1)!;
      // The same notice twice under one heading is two notices.
      let numbered = text;
      for (let n = 2; rows.has(`${numbered}|${date}`); n += 1) numbered = `${text} (${n})`;
      add({ label: numbered, date, cancel: true });
    } else if (source.also?.test(line)) add({ label: label(words(line)), date: '' });
    // A table row holds the election day first and its deadlines after, so its words are not noise.
    else if (dates.length && (source.keep ?? /elect|runoff|primary/i).test(line) && (source.table || (!DEADLINES.test(line) && (starts || !NOISE.test(line))))) {
      heading = { label: words(line), date: dates[0] };
      const more: string[] = [];
      if (source.next) {
        for (const after of part.slice(i + 1)) {
          if (/^Deadlines\b/i.test(after) || startsWithDate(after)) break;
          if (!CANCELS.test(after) && words(after)) more.push(words(after));
        }
      }
      for (const item of more.length ? more : [undefined]) add({ label: label(words(line), item), date: dates[0] });
    } else if (starts && !DEADLINES.test(line)) heading = { label: words(line), date: dates[0] };
  }
  return [...rows.values()];
}

/** A proclamation's seat and election day. Null when either cannot be read. */
export function readOrder(lines: string[]): { seat: string; date: string; posted: string } | null {
  const text = lines.join(' ');
  const seat = /\b(Senator|Representative) for District (\d+)/i.exec(text);
  const held = /\bA special election shall be held on ([^.]{0,60}?\d{4})/i.exec(text);
  const date = held && datesIn(held[1])[0];
  if (!seat || !date) return null;
  const posted = datesIn(lines.find((l) => datesIn(l).length) ?? '')[0] ?? '';
  return { seat: `${seat[1]} District ${seat[2]}`, date, posted };
}

export type Copy = { rows?: Row[]; hash?: string };
export type Find = { type: 'new' | 'moved' | 'canceled' | 'changed' | 'ours' | 'hand' | 'unread' | 'missed'; id: string; text: string };

/** What the page's rows say now that the saved copy did not. With no saved copy, only upcoming
 *  dates that are not on our list are news. */
export function compareRows(source: Source, saved: Row[] | undefined, now: Row[], today: string, listed: Set<string>): Find[] {
  const finds: Find[] = [];
  const add = (type: Find['type'], text: string) => finds.push({ type, id: source.id, text });
  const key = (r: Row) => `${r.label.toLowerCase()}|${r.date}`;
  const before = new Set((saved ?? []).map(key));
  const after = new Set(now.map(key));
  const upcoming = (r: Row) => !r.date || r.date >= today;
  const fresh = now.filter((r) => !before.has(key(r)));
  // A notice that an election is off counts however old the date printed beside it is.
  for (const r of fresh.filter((r) => r.cancel)) if (saved || (r.date && r.date >= today)) add('canceled', `canceled or postponed: ${r.label}`);
  const added = fresh.filter((r) => !r.cancel && upcoming(r) && (saved || (r.date && !listed.has(`${source.state} ${r.date}`))));
  const gone = (saved ?? []).filter((r) => !r.cancel && !after.has(key(r)) && upcoming(r));
  for (const r of added) {
    const was = r.date ? gone.findIndex((g) => g.date && g.label.toLowerCase() === r.label.toLowerCase()) : -1;
    if (was >= 0) add('moved', `moved to ${say(r.date)} (was ${say(gone.splice(was, 1)[0].date)}): ${r.label}`);
    else add('new', `new: ${r.date ? `${say(r.date)} ` : ''}${r.label}`);
  }
  for (const r of gone) add('canceled', `gone from the page (canceled or reworded?): ${r.date ? `${say(r.date)} ` : ''}${r.label}`);
  return finds;
}

/** Orders about one seat that give different days: the one posted last moved it. */
export function compareOrders(orders: { source: Source; seat: string; date: string; posted: string }[], today: string): Find[] {
  const by = new Map<string, typeof orders>();
  for (const o of orders) by.set(`${o.source.group} ${o.seat}`, [...(by.get(`${o.source.group} ${o.seat}`) ?? []), o]);
  return [...by.values()].flatMap((group) => {
    const sorted = [...group].sort((a, b) => a.posted.localeCompare(b.posted));
    const last = sorted.at(-1)!;
    const old = sorted.find((o) => o.date !== last.date);
    if (!old || [old.date, last.date].every((d) => d < today)) return [];
    return [{ type: 'moved' as const, id: last.source.id, text: `${last.source.state} ${last.seat} moved to ${say(last.date)} (an earlier order says ${say(old.date)})` }];
  });
}

/** Our own words that this page must still show, with the entry each belongs to. */
export function ourWords(url: string, list: Election2027[], today: string): { entry: string; words: string }[] {
  return list.filter((e) => e.date >= today).flatMap((e) => {
    const words = [
      ...(e.sourceUrl === url ? [e.snippet, e.yearHeading, ...(e.moreSnippets ?? [])] : []),
      ...(e.officesSourceUrl === url ? e.officesSnippets ?? [] : []),
      ...(e.ifNeededUrl === url ? [e.ifNeededSnippet] : []),
      // A scan's words were read by hand; its fingerprint is checked instead.
      ...(e.confirm ?? []).filter((c) => c.url === url && !c.sha256).flatMap((c) => [c.snippet, c.yearHeading]),
    ];
    return words.filter((w): w is string => !!w).map((w) => ({ entry: `${e.state} ${e.date}${e.area ? ` (${e.area})` : ''}`, words: w }));
  });
}

type RobotsGroup = { agents: string[]; rules: { allow: boolean; path: string }[]; delay: number };

/** The parts of robots.txt our reader follows: the one for its own name (or for every reader), and
 *  one for each Claude agent the file names, because Claude agents look after it. */
function ourGroups(robots: string): RobotsGroup[][] {
  const groups: RobotsGroup[] = [];
  let naming = false;
  for (const line of robots.split(/\r?\n/)) {
    const delay = /^\s*crawl-delay\s*:\s*(\d+(?:\.\d+)?)/i.exec(line);
    if (delay && groups.length) groups.at(-1)!.delay = Math.max(groups.at(-1)!.delay, Number(delay[1]));
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const [field, value] = [m[1].toLowerCase(), m[2].trim()];
    if (field === 'user-agent') {
      if (!naming) groups.push({ agents: [], rules: [], delay: 0 });
      groups.at(-1)!.agents.push(value.toLowerCase());
    } else if (value) groups.at(-1)?.rules.push({ allow: field === 'allow', path: value });
    naming = field === 'user-agent';
  }
  const named = (name: string) => groups.filter((g) => g.agents.includes(name));
  const own = named('plainballotcheck');
  const claude = new Set(groups.flatMap((g) => g.agents).filter((a) => /^(claude|anthropic)/.test(a)));
  return [own.length ? own : named('*'), ...[...claude].map(named)];
}

/** Whether robots.txt lets our reader open this address. One refusal is enough. */
export function allowed(robots: string, url: string): boolean {
  return ourGroups(robots).every((g) => opens(g.flatMap((x) => x.rules), url));
}

/** The seconds robots.txt asks our reader to leave between requests: the longest it gives. */
export function crawlDelay(robots: string): number {
  return Math.max(0, ...ourGroups(robots).flat().map((g) => g.delay));
}

function opens(rules: { allow: boolean; path: string }[], url: string): boolean {
  const { pathname, search } = new URL(url);
  const matches = rules.filter((r) => {
    const pattern = r.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$$/, '(?!.)');
    return new RegExp(`^${pattern.replace(/\$(?=.)/g, '\\$')}`).test(pathname + search);
  });
  // The longest rule wins, and allow wins a tie.
  matches.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return matches[0]?.allow ?? true;
}

/** A site's robots.txt: '' when it has none, and null when it could not be read (a timeout, a 429,
 *  or a server error, after one more try), which means the site is not to be fetched. */
export async function readRobots(origin: string, get: typeof fetch, headers: Record<string, string>, wait = 5_000): Promise<string | null> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt) await new Promise((done) => setTimeout(done, wait));
    try {
      const res = await get(`${origin}/robots.txt`, { headers, signal: AbortSignal.timeout(20_000) });
      if (res.ok) return await res.text();
      if (res.status < 500 && res.status !== 429) return '';
    } catch {
      // Tried again below.
    }
  }
  return null;
}

export const AGENT = 'PlainBallotCheck/1.0 (+https://plainballot.com)';

export const NEEDS_PERSON = 'needs a person';

/** A hand check older than this no longer counts. */
const STALE_DAYS = 45;
export function stale(checked: string, today = new Date()): boolean {
  return (today.getTime() - Date.parse(`${checked}T00:00:00Z`)) / 86_400_000 > STALE_DAYS;
}

/** Why a script may not open a page, or null when it may. */
export type Gate = (url: string) => Promise<string | null>;

const MAX_REDIRECTS = 5;
const MAX_DELAY = 30;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The one way our scripts open official pages. It reads each site's robots.txt once, asks it before
 *  every address (each redirect too), sends a site one request at a time, and leaves the gap the site
 *  asks for between them, up to 30 seconds. Different sites do not wait for each other.
 *  `gate` says why a page may not be opened. `fetch` opens it, with one retry, or throws that reason. */
export function polite(get: typeof fetch = fetch, wait = 5_000, note: (line: string) => void = console.log): { gate: Gate; fetch: typeof fetch } {
  type Site = { robots?: Promise<string | null>; delay: number; free: number; last: Promise<unknown> };
  const sites = new Map<string, Site>();
  const site = (origin: string) => {
    if (!sites.has(origin)) sites.set(origin, { delay: 0, free: 0, last: Promise.resolve() });
    return sites.get(origin)!;
  };
  // Every request to a site goes through here, robots.txt and retries included.
  const send = ((url: string, init?: RequestInit) => {
    const s = site(new URL(url).origin);
    const turn = s.last.then(async () => {
      const early = s.free - Date.now();
      if (early > 0) await sleep(early);
      try {
        // The time limit starts now, not while the request waited its turn.
        return await get(url, { ...init, signal: AbortSignal.timeout(20_000) });
      } finally {
        s.free = Date.now() + s.delay;
      }
    });
    s.last = turn.catch(() => {});
    return turn;
  }) as typeof fetch;
  const retrying = retryingFetch(send, wait);

  const robotsOf = (origin: string) => {
    const s = site(origin);
    s.robots ??= readRobots(origin, send, { 'user-agent': AGENT }, wait).then((robots) => {
      const asked = crawlDelay(robots ?? '');
      s.delay = Math.min(asked, MAX_DELAY) * 1000;
      s.free += s.delay;
      if (asked > MAX_DELAY) note(`NOTE ${origin} asks for ${asked} seconds between requests; we wait ${MAX_DELAY}`);
      return robots;
    });
    return s.robots;
  };
  const gate: Gate = async (url) => {
    const robots = await robotsOf(new URL(url).origin);
    if (robots === null) return `${NEEDS_PERSON}: robots.txt could not be read, so the page was not fetched (${url})`;
    return allowed(robots, url) ? null : `${NEEDS_PERSON}: robots.txt disallows scripts (${url})`;
  };
  const follow = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    let url = input instanceof Request ? input.url : String(input);
    for (let hops = 0; ; hops += 1) {
      const why = await gate(url);
      if (why) throw new Error(hops ? `${why}, reached by a redirect` : why);
      const res = await retrying(url, { ...init, redirect: 'manual' });
      const to = [301, 302, 303, 307, 308].includes(res.status) && res.headers.get('location');
      if (!to) return res;
      await res.body?.cancel();
      const next = new URL(to, url).href;
      if (hops === MAX_REDIRECTS) throw new Error(`more than ${MAX_REDIRECTS} redirects, stopped before ${next}`);
      url = next;
    }
  };
  return { gate, fetch: follow };
}

/** One more try when a request fails. A refusal (202, 403, 429) or a redirect is an answer, so it is
 *  not retried. */
export function retryingFetch(plain: typeof fetch, wait = 5_000): typeof fetch {
  return async (input, init) => {
    const again = async () => {
      await new Promise((done) => setTimeout(done, wait));
      return plain(input, init?.signal ? { ...init, signal: AbortSignal.timeout(20_000) } : init);
    };
    let res: Response;
    try {
      res = await plain(input, init);
    } catch {
      return again();
    }
    return res.status < 400 || res.status === 403 || res.status === 429 ? res : again();
  };
}
