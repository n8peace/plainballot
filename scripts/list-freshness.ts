// Fails when a candidate list other sites show has gone blank, or will by tomorrow, because its
// weekly recheck was missed. Reads only our own dates: no network.
//   npm run check:list-freshness
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ballotBoxIsCurrent } from '../lib/ballot-box';
import { CITY_CANDIDATE_LISTS, type CityCandidateList } from '../lib/city-candidates';
import { electionIsOver, todayEastern } from '../lib/next-election';

type Dated = Pick<CityCandidateList, 'slug' | 'checked' | 'electionDate'>;

export function goingBlank(lists: readonly Dated[], today: string): string[] {
  const tomorrow = new Date(Date.parse(`${today}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return lists
    // On election day a list has done its job; the day after, it is meant to go blank.
    .filter((list) => !list.electionDate || !electionIsOver(list.electionDate, today))
    .filter((list) => !ballotBoxIsCurrent(list, today) || (list.electionDate !== today && !ballotBoxIsCurrent(list, tomorrow)))
    .map((list) => `${list.slug}: last checked ${list.checked}; run npm run stamp:lists and release it`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const late = goingBlank(CITY_CANDIDATE_LISTS, todayEastern());
  for (const line of late) console.error(`LATE ${line}`);
  if (late.length) process.exitCode = 1;
  else console.log('Every candidate list is fresh through tomorrow.');
}
