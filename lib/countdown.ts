import { electionIsOver, todayEastern } from './next-election';

/** What to say under a date. A passed date claims no result, and no "if needed" vote as held. */
export function countdown(date: string, ifNeeded: boolean, today = todayEastern()): string {
  if (electionIsOver(date, today)) {
    return ifNeeded
      ? 'This date has passed. Plain Ballot does not say whether the election was needed, or report results.'
      : 'This election is over. Plain Ballot does not report results.';
  }
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const left = days === 0 ? 'The date is today' : `${days} ${days === 1 ? 'day' : 'days'} left`;
  return ifNeeded ? `${left}. Held only if needed.` : `${left}.`;
}
