export const LOCAL_CONTEST_ONLY_LINE = 'Only where your area has a contest';

/** The same scope line for source entries and the upcoming-election shape they become. */
export function localContestOnlyLine(e: { localContestOnly?: boolean; contestOnly?: boolean }): string | null {
  return e.localContestOnly || e.contestOnly ? LOCAL_CONTEST_ONLY_LINE : null;
}
