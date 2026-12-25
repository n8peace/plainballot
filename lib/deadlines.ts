// The registration deadline that is coming soonest, for pages that are not about one election. It
// only picks from the confirmed `registerBy` dates in lib/elections-2027.ts, and every line names
// the election and the place, so a date never reads as one for anywhere else.
import { pagePath } from './election-pages';
import { ELECTIONS_2027, electionPlace, electionTitle, type Election2027 } from './elections-2027';
import { electionDay, electionIsOver, todayEastern } from './next-election';
import { STATES } from './states';

/** A deadline further off than this is left to the election's own page and the list. */
const DAYS_AHEAD = 45;

export type Deadline = { state: string; date: string; where: string; href: string; later?: string };

/** Every deadline that has not passed on `today` (Eastern time), soonest first. */
export function openDeadlines(today = todayEastern(), list: Election2027[] = ELECTIONS_2027): Deadline[] {
  return list
    .filter((e) => e.registerBy && e.registerBy.date >= today && !electionIsOver(e.date, today))
    .map((e) => ({
      state: e.state,
      date: e.registerBy!.date,
      where: `the ${STATES[e.state]} ${electionTitle(e)}${e.area ? `, only in ${electionPlace(e)}${e.areaDetail ? `, ${e.areaDetail}` : ''}` : e.localContestOnly && !e.statewideQuestion ? ', only where an area has a contest that day' : ''}`,
      href: pagePath(e),
      // Said beside the date, so a first cutoff never reads as the last chance.
      later: e.registerBy!.laterRegistration?.text,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The soonest day still open and close enough to show, with every election that shares it. */
export function soonestDeadlines(deadlines: Deadline[], today: string): Deadline[] {
  const until = new Date(Date.parse(`${today}T12:00:00Z`) + DAYS_AHEAD * 86_400_000).toISOString().slice(0, 10);
  const open = deadlines.filter((d) => d.date >= today && d.date <= until);
  return open.filter((d) => d.date === open[0].date);
}

/** `today` is null where the reader's day is unknown: only the date, which stays true. */
export function deadlineText(d: Deadline, today: string | null): string {
  return today ? `Register by ${electionDay(d.date)} for ${d.where}.` : `Registration deadline for ${d.where}: ${electionDay(d.date)}.`;
}
