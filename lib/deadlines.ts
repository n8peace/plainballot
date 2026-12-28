// The registration deadline that is coming soonest, for pages that are not about one election. It
// only picks from the confirmed `registerBy` dates in lib/elections-2027.ts, and every line leads
// with the place, so a date never reads as one for anywhere else.
import { pagePath } from './election-pages';
import { ELECTIONS_2027, electionPlace, mayNotBeHeld, type Election2027 } from './elections-2027';
import { electionDay, electionIsOver, todayEastern } from './next-election';
import { dayIn, stateZone } from './state-time';
import { STATES } from './states';

/** A deadline further off than this is left to the election's own page and the list. */
const DAYS_AHEAD = 45;

export type Deadline = {
  state: string;
  date: string;
  /** Whose midnight ends that day. */
  zone: string;
  /** "Only in Purcellville, Virginia" */
  lead: string;
  /** "the March 9 town council special election" */
  event: string;
  href: string;
  /** Cutoff times within the day, by method, where a source gives them. */
  cutoff?: string;
  later?: string;
};

export const deadlineZone = (e: Pick<Election2027, 'state' | 'registerBy'>) => e.registerBy?.zone ?? stateZone(e.state);

function lead(e: Election2027): string {
  const state = e.state === 'dc' ? 'the District of Columbia' : STATES[e.state];
  // A parish list for each district is too long for one line, and the linked page has it.
  if (e.area) return `Only in ${electionPlace(e)}${e.areaDetail && !e.areaDetail.includes(';') ? ` (${e.areaDetail}, ${state})` : `, ${state}`}`;
  if (e.localContestOnly && !e.statewideQuestion) return `Only where an area has a contest, in ${state}`;
  return `In ${state}`;
}

function event(e: Election2027): string {
  const day = new Date(`${e.date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
  return `the ${day} ${e.name.toLowerCase().replace(/ primary election$/, ' primary')}${mayNotBeHeld(e) ? ' (if needed)' : ''}`;
}

/** Every deadline whose day has not ended in its own state, soonest first. */
export function openDeadlines(now = new Date(), list: Election2027[] = ELECTIONS_2027): Deadline[] {
  return list
    .filter((e) => e.registerBy && !e.registerBy.calendarUnconfirmed && !electionIsOver(e.date, todayEastern(now)))
    .map((e) => ({
      state: e.state,
      date: e.registerBy!.date,
      zone: deadlineZone(e),
      lead: lead(e),
      event: event(e),
      href: pagePath(e),
      cutoff: e.registerBy!.cutoff && [e.registerBy!.cutoff.text, e.registerBy!.cutoff.source?.text].filter(Boolean).join(' '),
      // Said beside the date, so a first cutoff never reads as the last chance.
      later: e.registerBy!.laterRegistration?.text,
    }))
    .filter((d) => d.date >= dayIn(d.zone, now))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The soonest day still open and close enough to show, with every election that shares it. */
export function soonestDeadlines(deadlines: Deadline[], now: Date): Deadline[] {
  const until = dayIn('America/New_York', new Date(now.getTime() + DAYS_AHEAD * 86_400_000));
  const open = deadlines.filter((d) => d.date >= dayIn(d.zone, now) && d.date <= until);
  return open.filter((d) => d.date === open[0].date);
}

/** `known` is false where the reader's day is unknown: then only the date, which stays true. */
export function deadlineText(d: Deadline, known: boolean): string {
  return known ? `${d.lead}: register by ${electionDay(d.date)} for ${d.event}.` : `${d.lead}. Registration deadline for ${d.event}: ${electionDay(d.date)}.`;
}
