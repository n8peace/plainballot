// Short answer pages for the questions voters ask before an election. Each page is evergreen,
// nonpartisan and names its sources. Rules (tests/answers.test.ts checks the ones code can):
// - Never tell anyone how to vote, and never take a side.
// - Never state one state's rule. Where rules differ by state, the page sends the reader to their
//   state's official election office through USA.gov or Vote.gov (STATE_OFFICES), and says only
//   what a named source says.
// - Every source is named, and every page links to the ballot guide and to /methodology.
import { searchDescription, searchTitle } from './seo';
import { SITE_URL } from './share';

export type Source = { name: string; url: string; what: string };
export type Answer = {
  slug: string;
  /** The question, word for word as a voter asks it. */
  q: string;
  /** Plain-words answer shown at the top of the page. */
  answer: string;
  /** Optional search title that leaves the on-page question unchanged. */
  title?: string;
  /** Optional search description that leaves the on-page answer unchanged. */
  description?: string;
  body: { h: string; p: string[] }[];
  /** Where to look, each named. */
  sources: Source[];
  /** Rules or timing differ by state: show the "check your state's official election office" box. */
  stateSpecific: boolean;
};

export const STATE_OFFICES: Source[] = [
  { name: 'USA.gov', url: 'https://www.usa.gov/state-election-office', what: 'Find and contact your state or local election office.' },
  { name: 'Vote.gov', url: 'https://vote.gov/', what: 'Official U.S. government site for registering and voting in your state.' },
];

const USA_SAMPLE = 'https://www.usa.gov/who-you-can-vote-for';
const src = {
  usaOffices: STATE_OFFICES[0],
  usaSample: { name: 'USA.gov: Sample ballots and voter guides', url: USA_SAMPLE, what: 'What sample ballots and voter guides are, and where to get them.' },
  vote411: { name: 'Vote411', url: 'https://www.vote411.org/', what: 'Ballot lookup and candidate answers, from the League of Women Voters Education Fund.' },
  ballotpedia: { name: 'Ballotpedia', url: 'https://ballotpedia.org/Sample_Ballot_Lookup', what: 'Sample ballot lookup by address, and profiles of candidates and measures.' },
  voteSmart: { name: 'Vote Smart', url: 'https://votesmart.org/', what: 'Candidate profiles, key votes and the Political Courage Test questionnaire.' },
  houseClerk: { name: 'Office of the Clerk, U.S. House', url: 'https://clerk.house.gov/Votes', what: 'House roll-call votes.' },
  senate: { name: 'U.S. Senate', url: 'https://www.senate.gov/legislative/votes_new.htm', what: 'Senate roll-call votes.' },
  congress: { name: 'Congress.gov', url: 'https://www.congress.gov/', what: 'Each federal bill, its history and its votes.' },
  usaStates: { name: 'USA.gov: State governments', url: 'https://www.usa.gov/state-governments', what: "Links to each state's official government site, including its legislature." },
};

export const ANSWERS: Answer[] = [
  {
    slug: 'how-to-find-whats-on-my-ballot',
    q: "How do I find out what's on my ballot?",
    answer: "Your state or local election office is the official source for what is on your ballot, and many publish a sample ballot before an election. What you see depends on where you live, so start from your home address. Timing and rules differ by state, so check your state's official election office.",
    body: [
      { h: 'Start with your election office', p: [
        'Every state has an official election office, and many counties and cities run their own elections too. USA.gov keeps a list of every state and territory office.',
        'USA.gov notes that your state may mail you a sample ballot or let you download one from its election site.',
      ] },
      { h: 'Look up your address', p: [
        "Nonprofit sites such as Vote411, from the League of Women Voters Education Fund, and Ballotpedia's sample ballot lookup show the races and measures for an address. USA.gov notes that unofficial sample ballots may not look like the real one, but give the same information.",
      ] },
      { h: 'Why your address matters', p: [
        'Your ballot is built from the districts you live in: congressional, state legislative, county, city, school and special districts. Two neighbors on opposite sides of a district line can have different ballots.',
      ] },
    ],
    sources: [src.usaOffices, src.usaSample, src.vote411, src.ballotpedia],
    stateSpecific: true,
  },
  {
    slug: 'how-to-research-candidates',
    q: 'How do I research candidates before I vote?',
    answer: "Start with the list of who is running. Then look at what each candidate has said in their own words, and, for officeholders, how they voted. Compare them on the issues that matter most to you, and check the source behind every claim.",
    body: [
      { h: '1. Get the list of candidates', p: [
        'Your sample ballot lists the races and candidates you can vote on. Get it from your election office, or look up your address on Vote411 or Ballotpedia.',
      ] },
      { h: '2. Pick the issues you care about', p: [
        'Two or three issues are enough. A short list makes candidates easier to compare.',
      ] },
      { h: '3. Read their own words', p: [
        "Campaign websites, debates, candidate forums, interviews and questionnaires, such as Vote411's and Vote Smart's Political Courage Test, show what candidates say they will do. Note the date: positions can change.",
      ] },
      { h: '4. Check the record', p: [
        'For current officeholders, votes show what they did. Recorded votes in Congress are posted online.',
      ] },
      { h: '5. Check the source', p: [
        'When a guide, ad or post says where a candidate stands, look for the quote or vote it is based on. If there is none, treat it as a claim, not a fact.',
      ] },
    ],
    sources: [src.usaSample, src.vote411, src.ballotpedia, src.voteSmart],
    stateSpecific: false,
  },
  {
    slug: 'what-is-a-nonpartisan-voter-guide',
    q: 'What is a nonpartisan voter guide?',
    answer: "A nonpartisan voter guide gives information about candidates and ballot measures without supporting a party or telling you how to vote. Good ones cover every candidate, use the same questions and rules for each, and say where their information comes from.",
    body: [
      { h: 'What a voter guide is', p: [
        "USA.gov describes voter guides as background on the candidates and ballot measures: who you can vote for, each candidate's experience and goals, and what each measure would do.",
      ] },
      { h: 'What makes one nonpartisan', p: [
        'It includes every candidate in a race, or says why one is missing. It asks each candidate the same questions, or applies the same rules to each. It does not endorse. It says where each fact came from, so you can check it. And it says who made it.',
      ] },
      { h: 'Nonpartisan is not the same as complete', p: [
        'A guide can be fair and still miss races or candidates. Guides from parties and campaigns are written to support a side. Many voters use more than one guide.',
      ] },
      { h: 'Where to find them', p: [
        'Vote411, from the League of Women Voters Education Fund, Ballotpedia and Vote Smart all publish nonpartisan information about candidates.',
      ] },
    ],
    sources: [src.usaSample, src.vote411, src.ballotpedia, src.voteSmart],
    stateSpecific: false,
  },
  {
    slug: 'how-to-look-up-a-candidates-positions',
    q: "How do I look up a candidate's positions?",
    answer: "Look for what the candidate has said in their own words: their campaign website, debates and forums, interviews and answers to nonpartisan questionnaires. For officeholders, their votes show what they did. Check the date and the source of every position you find.",
    title: "How to look up a candidate's positions: 4 places to check",
    description: "Check the candidate's website, debates, interviews, and answers on Vote411 or Vote Smart. For officeholders, look up their votes. Always check the date.",
    body: [
      { h: 'Where candidates state positions', p: [
        'Most campaigns list their positions on an issues page. Debates and candidate forums show candidates answering the same questions. Vote411 and Vote Smart send candidates in the races they cover the same questions and post the answers they get.',
      ] },
      { h: 'Read the exact words', p: [
        'A summary can shift the meaning. When a guide or article says where a candidate stands, find the quote it is based on and read it in full.',
      ] },
      { h: 'Check the date', p: [
        'Positions can change. A quote from years ago may not match what a candidate says now.',
      ] },
      { h: "When you can't find anything", p: [
        'No public position is not a position for or against. You can contact the campaign and ask.',
      ] },
    ],
    sources: [src.vote411, src.voteSmart, src.ballotpedia],
    stateSpecific: false,
  },
  {
    slug: 'how-to-tell-if-a-voter-guide-is-biased',
    q: 'How do I know if a voter guide is biased?',
    answer: "To judge a voter guide, check who made it, whether it covers every candidate, whether it treats each the same, and whether every claim has a source. A guide that tells you who to vote for is an endorsement, not a neutral guide.",
    body: [
      { h: 'Five questions to ask', p: [
        '1. Who made it, and who pays for it? A good guide says so.',
        '2. Does it list every candidate on the ballot, or only some?',
        '3. Does each candidate get the same questions and the same space?',
        '4. Can you check each claim? Look for a quote, a vote or a link.',
        '5. Is the wording neutral? A fair guide describes each side the way its own supporters would.',
      ] },
      { h: 'Watch for loaded words', p: [
        'Words of praise or blame tell you what to think. A neutral guide says what a candidate said or did and leaves the judgment to you.',
      ] },
      { h: 'Use more than one guide', p: [
        'Comparing two or three guides makes gaps and slants easier to see.',
      ] },
    ],
    sources: [src.usaSample, src.vote411, src.ballotpedia, src.voteSmart],
    stateSpecific: false,
  },
  {
    slug: 'how-to-look-up-a-candidates-voting-record',
    q: "How do I look up a candidate's voting record?",
    answer: "Votes in Congress are public on official sites: the House Clerk and the U.S. Senate post roll-call votes. State legislatures post their own records, and how differs by state. Vote Smart collects key votes in one place.",
    body: [
      { h: 'Members of Congress', p: [
        "The Office of the Clerk of the House posts House roll-call votes, and the U.S. Senate posts Senate roll-call votes. Congress.gov shows each bill's history, including its votes.",
      ] },
      { h: 'State legislators', p: [
        "Each state legislature posts its own bills and votes. Find your state's official site through USA.gov's list of state governments, or ask your state's official election office.",
      ] },
      { h: 'Local officials', p: [
        'City councils, county boards and school boards often publish agendas, minutes and recordings of their meetings. Minutes show the actions taken, and, for roll-call votes, how each member voted.',
      ] },
      { h: 'Read a vote in context', p: [
        'A vote can be on an amendment, a procedural motion or a final bill. Read what the vote was on before deciding what it means.',
        "Candidates who haven't held office have no voting record. Look at what they have said instead.",
      ] },
    ],
    sources: [src.houseClerk, src.senate, src.congress, src.voteSmart, src.usaStates],
    stateSpecific: true,
  },
  {
    slug: 'where-to-get-a-sample-ballot',
    q: 'Where can I get a sample ballot?',
    answer: "From your state or local election office: many publish sample ballots before an election, by mail or online. Nonprofit sites such as Vote411 and Ballotpedia also show sample ballots by address. Timing and format differ by state, so check your state's official election office.",
    body: [
      { h: 'What a sample ballot is', p: [
        'USA.gov says sample ballots show the elections, candidates and ballot measures that will be on your real ballot, and that your state may mail you one or let you download one from its election site.',
      ] },
      { h: 'Unofficial sample ballots', p: [
        'USA.gov notes that some nonprofits make unofficial sample ballots, which may not look like the real one but give the same information. Vote411 and Ballotpedia both look one up from your address.',
      ] },
      { h: "What a sample ballot doesn't tell you", p: [
        'A sample ballot lists your choices, not where the candidates stand. Voter guides add that.',
      ] },
    ],
    sources: [src.usaOffices, src.usaSample, src.vote411, src.ballotpedia],
    stateSpecific: true,
  },
  {
    slug: 'research-local-candidates',
    q: 'How do I research local candidates with little information?',
    answer: "Go to the source: the candidate's own website and posts, local news, candidate forums, nonpartisan questionnaires and public records like meeting minutes. If you still can't find a position, ask the candidate.",
    body: [
      { h: 'Where to look', p: [
        "Start with the candidate's website and public social media. Local newspapers, radio and TV often cover local races. Civic groups, including local Leagues of Women Voters, often hold candidate forums, and Vote411 posts answers from candidates in many local races.",
      ] },
      { h: 'Public records', p: [
        'If a candidate has served on a council, board or commission, its minutes show the actions taken, and meeting recordings, where they exist, show what members said.',
      ] },
      { h: 'Ask them', p: [
        'Local candidates often answer email and phone calls. Ask each candidate in the race the same question, so the answers compare.',
      ] },
      { h: 'When there is nothing', p: [
        "No public position is not a position for or against. Silence on an issue tells you only that the candidate hasn't said."
      ] },
    ],
    sources: [src.vote411, src.ballotpedia, src.voteSmart],
    stateSpecific: false,
  },
  {
    slug: 'bring-notes-into-the-voting-booth',
    q: 'Can I bring notes or a sample ballot into the voting booth?',
    answer: "Rules on bringing notes into the voting booth differ by state and polling place, so check your state's official election office before you go. USA.gov says you can bring notes, a voter guide or a sample ballot, that some polling places restrict cell phones, and to check the rules with your local election office.",
    title: 'Can you bring notes into the voting booth? USA.gov says yes',
    description: 'USA.gov says you can bring notes, a voter guide, or a sample ballot. Some polling places restrict cell phones, so bring paper and check with your local office.',
    body: [
      { h: 'What USA.gov says', p: [
        'USA.gov says you can bring your notes, a voter’s guide or a sample ballot into the voting booth, so you don’t have to memorize your choices. It adds that some polling places restrict cell phone use, so bring paper copies, and to check the rules with your local election office before you go.',
      ] },
      { h: 'Why to check first', p: [
        'States and counties set their own polling place rules, including on phones. Your state or local election office has the rules that apply where you vote.',
      ] },
      { h: 'Voting by mail', p: [
        'If you vote by mail, you fill in your ballot wherever you are, with your notes beside you. Follow the instructions that come with your ballot.',
      ] },
    ],
    sources: [src.usaSample, src.usaOffices],
    stateSpecific: true,
  },
  {
    slug: 'where-to-find-local-ballot-measures',
    q: 'Where do I find local ballot measures?',
    answer: "Your county or city election office lists the measures for your address, often on a sample ballot. Ballotpedia and Vote411 list many local measures too. Rules for local measures differ by state, so start with your state's official election office.",
    body: [
      { h: 'Start with the election office', p: [
        'Your county or city election office lists the measures on your ballot, often on a sample ballot. USA.gov keeps a list of state and local election offices.',
      ] },
      { h: 'Read the full text, not only the title', p: [
        'The words on the ballot are often a short summary. The full text says exactly what would change. The election office or the city, county or district that placed the measure usually posts it.',
      ] },
      { h: 'What yes and no mean', p: [
        'Read what a yes vote does and what a no vote does before you decide. Some places publish an impartial analysis or a cost estimate with each measure; ask your election office what it provides.',
      ] },
    ],
    sources: [src.usaOffices, src.usaSample, src.ballotpedia, src.vote411],
    stateSpecific: true,
  },
];

export function answer(slug: string): Answer | undefined {
  return ANSWERS.find((a) => a.slug === slug);
}

/** Search title and description for an answer page (limits in lib/seo.ts). */
export const answerTitle = (a: Answer) => a.title ?? searchTitle(a.q);
export const answerDescription = (a: Answer) => a.description ?? searchDescription(a.answer);

export const answerUrl = (slug: string) => `${SITE_URL}/${slug}`;

/** Files whose last change dates every answer page. */
export const ANSWER_FILES = ['lib/answers.ts', 'lib/voter-help.ts', 'app/[answer]/page.tsx'];

export function answerJsonLd(a: Answer, updated: string | undefined) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: a.title ?? a.q,
    description: a.description ?? a.answer,
    url: answerUrl(a.slug),
    inLanguage: 'en-US',
    ...(updated ? { dateModified: updated } : {}),
    isPartOf: { '@type': 'WebSite', name: 'Plain Ballot', url: SITE_URL },
    mainEntity: { '@type': 'Question', name: a.q, acceptedAnswer: { '@type': 'Answer', text: a.answer } },
    citation: a.sources.map((s) => ({ '@type': 'WebPage', name: s.name, url: s.url })),
  };
}
