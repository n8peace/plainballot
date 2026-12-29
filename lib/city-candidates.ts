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
  electionDate?: string;
  contests?: readonly {
    label: string;
    sourceStart: string;
    sourceEnd: string;
    sourceNames: readonly string[];
    candidates: readonly string[];
  }[];
  details?: readonly string[];
  /** When the list is not every name in its source, what it does hold. */
  promise?: string;
};

export const EVANSTON_CANDIDATES: CityCandidateList = {
  slug: 'illinois-evanston-city-election',
  checked: '2026-12-29',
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
  electionDate: '2027-02-23',
};

const MIAMI_BALLOT = 'https://www.miamidade.gov/elections/library/sample-ballots/2027-01-26-special-primary-election-sample-ballot.pdf';
const PHOENIX_RESULTS = 'https://www.phoenix.gov/content/dam/phoenix/cityclerksite/documents/elections/11.3.26_Final_Official_Summary_Report.pdf';
const PHOENIX_RUNOFF = 'https://www.phoenix.gov/newsroom/city-clerk-news/3287.html';

export const MIAMI_CANDIDATES: CityCandidateList = {
  slug: 'florida-miami-dade-special-election', checked: '2026-12-29',
  title: 'Florida Senate 39 special election candidates 2027',
  description: 'Florida Senate District 39 and House Districts 111 and 112 Republican special primary candidates on January 26, 2027, in official sample ballot order.',
  question: 'Who is on the Miami-Dade special primary ballot?',
  answer: 'January 26, 2027. Republican primary candidates in official sample ballot order:',
  sourceUrl: MIAMI_BALLOT,
  sourceNote: [{ text: 'Miami-Dade Supervisor of Elections official sample ballot', url: MIAMI_BALLOT }],
  ballotStart: '', ballotEnd: '', candidates: [], notice: [], electionDate: '2027-01-26',
  contests: [
    { label: 'Florida Senate District 39', sourceStart: 'State Senator, District 39', sourceEnd: 'State Representative, District 111', sourceNames: ['David Borrero', 'Alex Rizo'], candidates: ['David Borrero', 'Alex Rizo'] },
    { label: 'Florida House District 111', sourceStart: 'State Representative, District 111', sourceEnd: 'State Representative, District 112', sourceNames: ['Roberto J. Alonso', 'Digna Cabral', 'Marco Insua', 'Ian Vallecillo'], candidates: ['Roberto J. Alonso', 'Digna Cabral', 'Marco Insua', 'Ian Vallecillo'] },
    { label: 'Florida House District 112', sourceStart: 'State Representative, District 112', sourceEnd: 'EARLY VOTING', sourceNames: ['Abdel Jimenez', 'Mery Lopez-Palma', 'Melissa "La Candela" Saldaña Ocasio', 'Jesus Tundidor'], candidates: ['Abdel Jimenez', 'Mery Lopez-Palma', 'Melissa "La Candela" Saldaña Ocasio', 'Jesus Tundidor'] },
  ],
  details: ['The sample ballot lists Republican contests only. Florida primaries are closed, so only registered Republicans can vote in these contests.', 'Early voting: January 16 to 24. Registration deadline: December 28, 2026. Special election: April 6, 2027.'],
};

export const PHOENIX_CANDIDATES: CityCandidateList = {
  slug: 'arizona-phoenix-city-election', checked: '2026-12-29',
  title: 'Phoenix City Council runoff candidates 2027, Arizona',
  description: 'Phoenix City Council runoff candidates for Districts 2 and 4 on March 9, 2027, from the City Clerk official November results.',
  question: 'Who is in the Phoenix City Council runoff?',
  answer: 'March 9, 2027. Districts 2 and 4, alphabetically by last name:',
  sourceUrl: PHOENIX_RESULTS,
  sourceNote: [{ text: 'Phoenix City Clerk official November results', url: PHOENIX_RESULTS }, { text: ' and ', url: null }, { text: 'runoff rule', url: PHOENIX_RUNOFF }],
  ballotStart: '', ballotEnd: '', candidates: [], notice: [], electionDate: '2027-03-09',
  contests: [
    { label: 'District 2', sourceStart: 'Phoenix Dist 2-Councilmember', sourceEnd: 'Phoenix Dist 4-Councilmember', sourceNames: ['EVANS, MATT', 'MAZZA, DANNY', 'READ, JULIE'], candidates: ['Matt Evans', 'Julie Read'] },
    { label: 'District 4', sourceStart: 'Phoenix Dist 4-Councilmember', sourceEnd: 'Phoenix Dist 6-Councilmember', sourceNames: ['HARDER, ASHLEY', 'HERMES, ED', 'HERNANDEZ, CASSANDRA', 'JIMENEZ, PATRICIA', 'LAUER, ZACHARY', 'MAZZOCCO, MICHAEL', 'OLIVIERI, ROBB', 'SCHMITZ, MEGAN'], candidates: ['Ashley Harder', 'Ed Hermes'] },
  ],
  details: ['The top two from each district advance, according to the City Clerk. No runoff ballot was available when this list was compiled; these pairs are alphabetical by last name.'],
  promise: "We list both finalists in each district and don't endorse anyone.",
};

export const CITY_CANDIDATE_LISTS = [EVANSTON_CANDIDATES, MIAMI_CANDIDATES, PHOENIX_CANDIDATES];
export const EVANSTON_ELECTION_PATH = `/elections/2027/${EVANSTON_CANDIDATES.slug}`;
export const MIAMI_ELECTION_PATH = `/elections/2027/${MIAMI_CANDIDATES.slug}`;
export const PHOENIX_ELECTION_PATH = `/elections/2027/${PHOENIX_CANDIDATES.slug}`;

export function cityCandidates(slug: string): CityCandidateList | undefined {
  return CITY_CANDIDATE_LISTS.find((list) => list.slug === slug);
}
