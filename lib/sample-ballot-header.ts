import type { Ballot } from './types';
import { electionDay, nextUpcomingElection } from './next-election';

export type SampleBallotHeader = {
  label: 'Sample ballot';
  example: string;
  next: { text: string; href?: string; linkText?: string } | null;
};

/** Copy shared by every sample-ballot header. Past ballot data is always named as an example. */
export function sampleBallotHeader(ballot: Ballot, today?: string): SampleBallotHeader {
  const example = ballot.electionDate
    ? `Example election: ${electionDay(ballot.electionDate)}. Fictional candidates.`
    : 'Example election with fictional candidates.';
  const upcoming = nextUpcomingElection(today);
  if (!upcoming) return { label: 'Sample ballot', example, next: null };

  const year = upcoming.date.slice(0, 4);
  const hasElectionPage = year === '2027';
  return {
    label: 'Sample ballot',
    example,
    next: {
      text: `Coming up: ${upcoming.name} on ${electionDay(upcoming.date)}. Some places vote sooner, so check with your local election office.`,
      ...(hasElectionPage ? { href: `/elections/${year}`, linkText: `See ${year} elections` } : {}),
    },
  };
}
