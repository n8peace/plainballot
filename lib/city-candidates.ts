import { EVANSTON_CLERK, type RulePart } from './elections-2027';

export type CityCandidateList = {
  slug: string;
  checked: string;
  title: string;
  description: string;
  question: string;
  answer: string;
  sourceUrl: string;
  sourceNote: RulePart[];
  ballotStart: string;
  ballotEnd: string;
  candidates: readonly { name: string; campaignUrl: string }[];
  notice: RulePart[];
};

export const EVANSTON_CANDIDATES: CityCandidateList = {
  slug: 'illinois-evanston-city-election',
  checked: '2026-12-28',
  title: 'Evanston mayor candidates 2027: Illinois primary ballot',
  description: 'Evanston mayor candidates 2027, in official ballot order for the February 23 primary, with links to campaign sites.',
  question: 'Who is running for mayor of Evanston in 2027?',
  answer: "Evanston's February 23, 2027, mayoral primary ballot lists six names in ballot order.",
  sourceUrl: EVANSTON_CLERK,
  sourceNote: [
    { text: 'The list comes from the ', url: null },
    { text: "City Clerk's office", url: EVANSTON_CLERK },
    { text: '. The City Clerk, Stephanie Mendoza, is one of the candidates.', url: null },
  ],
  ballotStart: 'For Mayor (Vote for One)',
  ballotEnd: 'Candidates are listed in the order they will appear on the February 23, 2027, Consolidated Primary ballot.',
  candidates: [
    { name: 'Jeffrey “Jeff” Boarini', campaignUrl: 'https://www.jeffbformayor.com/' },
    { name: 'Stephanie Mendoza', campaignUrl: 'https://stephanieformayor.com/' },
    { name: 'Jane Grover', campaignUrl: 'https://www.groverforevanston.com/' },
    { name: 'Ann Rainey', campaignUrl: 'https://www.annrainey.com/' },
    { name: 'Gilo Logan', campaignUrl: 'https://www.giloforevanston.com/' },
    { name: 'Jeffrey P. “Jeff” Smith', campaignUrl: 'https://www.jeff4evanston.org/' },
  ],
  notice: [
    { text: 'Patch reported', url: 'https://patch.com/illinois/evanston/evanston-mayoral-candidate-jeff-smith-withdraws-2027-election' },
    { text: ' that Jeffrey P. “Jeff” Smith said in December that they were no longer a candidate. ', url: null },
    { text: "The City Clerk's page", url: EVANSTON_CLERK },
    { text: ' still lists their name and says a name stays on the ballot after December 17, 2026.', url: null },
  ],
};

export const CITY_CANDIDATE_LISTS = [EVANSTON_CANDIDATES];
export const EVANSTON_ELECTION_PATH = `/elections/2027/${EVANSTON_CANDIDATES.slug}`;

export function cityCandidates(slug: string): CityCandidateList | undefined {
  return CITY_CANDIDATE_LISTS.find((list) => list.slug === slug);
}
