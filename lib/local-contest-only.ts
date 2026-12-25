export const LOCAL_CONTEST_ONLY_LINE = 'Only where your area has a contest';
/** For a local election day that official documents also give a statewide question. */
export const STATEWIDE_QUESTION_LINE = 'Local contests where an area has one, and a statewide question';

/** The same scope line for source entries and the upcoming-election shape they become. */
export function localContestOnlyLine(e: { localContestOnly?: boolean; contestOnly?: boolean; statewideQuestion?: boolean }): string | null {
  if (e.statewideQuestion) return STATEWIDE_QUESTION_LINE;
  return e.localContestOnly || e.contestOnly ? LOCAL_CONTEST_ONLY_LINE : null;
}
