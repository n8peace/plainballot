// Illinois voter help pages, separate from the evergreen ANSWERS.
import { ELECTION_DATE, longDate } from './ballot/state-races';
import { ELECTIONS_2027 } from './elections-2027';
import { electionDay } from './next-election';
import { SITE_URL } from './share';

export type Cite = { url: string; label: string; snippet: string };
export type Item = { text: string; cite: Cite[] };
export type Guide = { slug: string; q: string; answer: string; title: string; description: string; scope: string; checked: string; sections: { h: string; items: Item[] }[] };

const chicago = ELECTIONS_2027.find((e) => e.state === 'il' && e.area === 'Chicago' && e.name === 'Municipal General Election')!;
const evanston = ELECTIONS_2027.find((e) => e.state === 'il' && e.area === 'Evanston' && e.name === 'Consolidated Primary')!;
const runoff = ELECTIONS_2027.find((e) => e.state === 'il' && e.area === 'Chicago' && e.name === 'Municipal Runoff')!;
const shortDay = (date: string) => electionDay(date).replace(/, \d{4}$/, '');
const monthDay = (date: string) => longDate(date).replace(/, \d{4}$/, '');
const monthYear = longDate(chicago.date).replace(/ \d+,/, '');
const askChicago = chicago.voterInfo!.flatMap((group) => group.items).find((item) => item.label === 'Ask for a mail ballot')!;
const askEvanston = evanston.registerBy!.otherDeadline!;

const cite = (url: string, label: string, ...snippets: string[]): Cite[] => snippets.map((snippet) => ({ url, label, snippet }));
const il = (section: string, ...snippets: string[]) => cite(`https://www.ilga.gov/documents/legislation/ilcs/documents/001000050K${section}.htm`, `Illinois law, 10 ILCS 5/${section}`, ...snippets);
const fed = cite('https://www.govinfo.gov/content/pkg/USCODE-2024-title52/html/USCODE-2024-title52-subtitleI-chap105-sec10508.htm', 'Federal law, 52 U.S.C. 10508', 'Any voter who requires assistance to vote by reason of blindness, disability, or inability to read or write may be given assistance by a person of the voter\'s choice, other than the voter\'s employer or agent of that employer or officer or agent of the voter\'s union.');
const chiAccess = (snippet: string) => cite('https://chicagoelections.gov/voting/accessibilityvoters-disabilities', 'Chicago Board: voters with disabilities', snippet);
const cookAccess = (snippet: string) => cite('https://www.cookcountyclerkil.gov/elections/ways-to-vote/voting-accessibility-and-assistance/polling-place-services', 'Cook County Clerk: polling place services', snippet);
const ova = (...snippets: string[]) => cite('https://ova.elections.il.gov/', 'Illinois State Board of Elections: online registration', ...snippets);
const city = (snippet: string) => cite(evanston.sourceUrl, 'Evanston City Clerk', snippet);
const calendar = (snippet: string) => cite(chicago.sourceUrl, 'Chicago Board calendar (PDF)', snippet);

export const GUIDES: Guide[] = [
  {
    slug: 'can-i-help-my-mom-fill-out-her-ballot',
    q: 'Can I help my mom fill out her ballot?',
    answer: 'Yes, if she needs help because of blindness, a disability, or not being able to read or write, and she chooses you. Mark only what she tells you. Her employer, an agent of that employer, or her union\'s officer or agent cannot help.',
    title: 'Can I help my mom fill out her ballot? Illinois rules',
    description: 'In Illinois, a voter who needs help with a ballot can choose a helper, with some limits. How it works at the polls and by mail, with official sources.',
    scope: `These are the rules in Illinois, for Chicago and Evanston voters. Both vote on ${electionDay(chicago.date)}.`,
    checked: '2026-12-28',
    sections: [
      { h: 'Who can help', items: [
        { text: 'At the polls, a voter who needs help because of blindness, physical disability, or not being able to read, write, or speak English can choose a person to help, or be helped by two election judges from different parties.', cite: il('17-14', 'requires assistance to vote by reason of blindness, physical disability or inability to read, write or speak the English language shall, upon request, be assisted in marking his or her ballot, by 2 judges of election of different political parties', "or by a person of the voter's choice, other than the voter's employer or agent of that employer or officer or agent of the voter's union.") },
        { text: 'Federal law also says a voter who needs help because of blindness, disability, or inability to read or write can choose who helps, but not an employer, an employer\'s agent, or a union officer or agent.', cite: fed },
      ] },
      { h: 'At the polls', items: [
        { text: 'She asks for help, states why under oath, and signs or makes a mark. If the reason is a physical disability, she says what it is.', cite: il('17-14', 'Any voter who declares upon oath, properly witnessed and with his or her signature or mark affixed, that he or she requires assistance', 'Such voter shall state specifically the reason why he cannot vote without assistance and, in the case of a voter with a physical disability, what his physical disability is.') },
        { text: 'Before you go into the booth, you get written instructions and sign an oath not to influence her choices and to cast the ballot as she directs.', cite: il('17-14', 'Prior to entering the voting booth, the person providing the assistance, if other than 2 judges of election, shall be presented with written instructions on how assistance shall be provided.', "the person providing the assistance shall sign an oath, swearing not to influence the voter's choice of candidates, party, or votes in relation to any question on the ballot and to cast the ballot as directed by the voter.") },
        { text: 'In the booth, mark what she tells you. Afterward, do not tell anyone how she voted.', cite: il('17-14', 'In the voting booth, such person shall mark the ballot as directed by the voter, and shall thereafter give no information regarding the same.') },
        { text: 'She may be able to vote on her own with audio or touchscreen equipment. Chicago and suburban Cook County, which includes Evanston, both describe it.', cite: [...chiAccess('Audio Controller Unit and Audio Ballots in the touchscreen voting units allow a visually impaired voter to hear the balloting instructions'), ...cookAccess('Every polling place in suburban Cook County has at least one touch screen voting machine.')] },
        { text: 'If she cannot get into the building, ask ahead for curbside voting. Chicago needs the request by 5 p.m. the day before Election Day. Cook County asks for at least a week.', cite: [...chiAccess('by law, the Chicago Board of Elections must receive a request for curbside assistance no later than 5:00 pm on the day before Election Day'), ...cookAccess("Please notify the Clerk's office at least a week before Election Day to request curbside voting")] },
      ] },
      { h: 'By mail', items: [
        { text: 'If she is physically unable to mark her ballot, a friend or relative may help after completing the affidavit on the envelope, which names the helper and their address.', cite: il('19-5', 'If you are physically unable to mark the ballot, a friend or relative may assist you after completing the enclosed affidavit.', 'I further state that I marked the enclosed ballot in secret with the assistance of') },
        { text: "If she needs help by mail for another reason, such as not being able to read, federal law still lets her choose a helper. The state's envelope affidavit speaks only of physical inability, so ask the election office what to sign.", cite: [...fed, ...il('19-5', 'and that I am physically incapable of personally marking the ballot for this election.')] },
        { text: 'For mail ballots, a candidate on the ballot also cannot help, unless the voter is that candidate\'s spouse, parent, child, brother, or sister. Her employer, the employer\'s agent, and union officers or agents cannot either.', cite: il('19-5', "other than a candidate whose name appears on the ballot (unless the voter is the spouse or a parent, child, brother, or sister of the candidate), the voter's employer, an agent of that employer, or an officer or agent of the voter's union") },
        { text: 'The choices must be hers. It is a felony to intimidate or unduly influence someone to cast a mail ballot in a way they do not intend.', cite: il('29-20', 'A person is guilty of a Class 3 felony who knowingly:', "Intimidates or unduly influences another person to cast a vote by mail ballot in a manner inconsistent with the voter's intent") },
        { text: 'She can mail the ballot herself. If someone she authorizes delivers it to the election office, she and that person both fill in the authorization on the envelope. No one she has not authorized may take it to the mail. There are exceptions for some care facility and hospital voters.', cite: il('19-6', 'it may be delivered in person, by either the voter or by any person authorized by the voter', 'If the voter authorized a person to deliver the ballot to the election authority, the voter and the person authorized to deliver the ballot shall complete the authorization printed on the exterior envelope', 'It shall be unlawful for any person not the voter or a person authorized by the voter to take the ballot and ballot envelope of a voter for deposit into the mail', 'unless the ballot has been issued pursuant to application by a physically incapacitated elector under Section 3-3 or a hospitalized voter under Section 19-13') },
        { text: 'In Chicago, a voter who cannot read and mark a ballot privately and independently can ask about an accessible mail option: mark it online, print it, and mail it back.', cite: chiAccess('This program allows voters who have accessibility issues that do not allow the voters to read and mark their ballots privately and independently to access and mark their ballots through an online system and then print out their ballots and mail in those ballots.') },
        { text: `Chicago, asking for a mail ballot: ${askChicago.text}`, cite: askChicago.proof.map((proof) => ({ ...proof, label: 'Chicago Board calendar (PDF)' })) },
        { text: `Evanston: ${askEvanston.text}`, cite: askEvanston.proof.map((proof) => ({ ...proof, label: proof.url === evanston.sourceUrl ? 'Evanston City Clerk' : 'Illinois law, 10 ILCS 5/19-2' })) },
      ] },
      { h: 'Who to ask', items: [
        { text: 'Chicago: email ADAaccess@chicagoelections.gov or call 312-269-7976.', cite: chiAccess('If any voter has any question about polling place accessibility, please call 312-269-7976 or email ADAaccess@chicagoelections.gov') },
        { text: "Evanston: the Cook County Clerk's disability coordinator, 312-603-0944.", cite: cookAccess('For more information, or if you have a disability and encounter problems on Election Day, contact our office Call (312) 603-0944') },
      ] },
    ],
  },
  {
    slug: 'can-i-vote-at-17-in-illinois',
    q: 'It is my first time voting. Can I vote at 17?',
    answer: `Maybe, so ask first. Illinois lets some 17 year olds vote in a primary, but no official page we found says whether that covers ${monthDay(chicago.date)}. Evanston: ask the Cook County Clerk. Chicago: call the Board, 312-269-7900.`,
    title: `Can I vote at 17? Chicago and Evanston, ${monthYear}`,
    description: `First time voting in Chicago or Evanston: who can register, whether a 17 year old can vote on ${longDate(chicago.date)}, what to bring, and first steps.`,
    scope: `For the ${electionDay(chicago.date)} elections in Chicago and Evanston.`,
    checked: '2026-12-28',
    sections: [
      { h: 'Evanston, age 17', items: [
        { text: 'Illinois law lets a 17 year old vote in a consolidated primary if they will be 18 on the date of the consolidated election that follows it, for which candidates are nominated at that primary.', cite: il('3-6', 'a person who is 17 years old on the date of a caucus, general primary election, or consolidated primary election and who is otherwise qualified to vote is qualified to vote at that caucus, general primary, or consolidated primary', 'if that person will be 18 years old on the date of the immediately following general election or consolidated election for which candidates are nominated at that primary.') },
        { text: `The City Clerk calls ${electionDay(evanston.date)} the Consolidated Primary for the special election for mayor, with the top two going on to ${longDate(runoff.date)}.`, cite: [...city('Consolidated Primary: Tuesday, February 23, 2027'), ...city('The top two candidates advance to the April 6, 2027, Consolidated Election.')] },
        { text: "We found no City or County page that applies the age rule to this special election by name. The County Clerk's qualifications page says 18 by the general election and does not mention 17. So check with the Cook County Clerk before you count on voting.", cite: cite('https://www.cookcountyclerkil.gov/elections/voter-registration/voter-qualifications', 'Cook County Clerk: voter qualifications', 'At least 18 years old by the general election') },
      ] },
      { h: 'Chicago, age 17', items: [
        { text: `State law calls Chicago's ${electionDay(chicago.date)} vote for mayor the consolidated primary. A majority wins then; if no one has a majority, there is a runoff on ${longDate(runoff.date)}.`, cite: cite(runoff.ifNeededUrl!, 'Illinois law, 65 ILCS 20/21-5', 'The candidate receiving a majority of the votes cast for mayor at the consolidated primary election shall be declared mayor. If no candidate receives a majority of the votes, a runoff election shall be held at the consolidated election') },
        { text: `The Chicago Board calls it the General Municipal and Alderperson Election. Its registration page still lists ages for the ${longDate(ELECTION_DATE)} election, and does not say what applies in ${chicago.date.slice(0, 4)}.`, cite: [...cite('https://chicagoelections.gov/voting/vote-mail', 'Chicago Board: vote by mail', 'The Next Election is the February 23, 2027 General Municipal and Alderperson Election'), ...cite('https://chicagoelections.gov/voting/register-votechange-name-or-address', 'Chicago Board: register to vote', 'be 18 years old on or before the date of the General Election (11/3/2026)')] },
        { text: 'So we cannot say whether a 17 year old can vote in this one. Ask the Board at 312-269-7900.', cite: calendar('312-269-7900') },
      ] },
      { h: 'Who can register', items: [
        { text: 'You must be a U.S. citizen, live in your precinct at least 30 days before Election Day, not be serving a sentence of confinement after a conviction, and not claim the right to vote anywhere else.', cite: ova('You must be a United States Citizen.', 'You must live in your election precinct at least 30 days prior to Election Day.', 'You must not be serving a sentence of confinement in any penal institution as a result of a conviction.', 'You may not claim the right to vote anywhere else.') },
        { text: "The state's registration site gives the age rule this way: at least 17 on or before the primary, and 18 on or before the general or consolidated election. At 16, you can preregister.", cite: ova('You must be at least 17 years old on or before the date of the Primary Election and turn 18 on or before the date of the General or Consolidated Election (16 year olds may preregister to vote).') },
      ] },
      { h: 'What to bring', items: [
        { text: "To register in person, bring two forms of ID, one with your address. A driver's license, student ID, Social Security card, utility bill, or lease can count.", cite: [...il('6-37', 'The registration officer shall require the applicant to furnish two forms of identification', "driver's license, social security card, public aid identification card, utility bill, employee or student identification card, lease or contract for a residence"), ...il('5-9', 'The registration officer shall require the applicant to furnish two forms of identification')] },
        { text: 'Already registered in suburban Cook County, which includes Evanston? The Clerk says you need no ID when you are registered at your current address, vote in the right precinct, your signature matches, and no judge challenges you.', cite: cite('https://www.cookcountyclerkil.gov/elections/voter-registration/when-voters-do-and-dont-need-identification-id', 'Cook County Clerk: when you need ID', 'The voter is already registered at the voter’s current address and is voting in the correct precinct.', 'Signature appears to match the voter signature on file.', 'Election Judges do not challenge the person’s right to vote.') },
        { text: 'If you registered by mail, vote in person the first time, unless you first give the election office proof of who you are and it checks it.', cite: [...il('6-105', 'A person must vote for the first time in person and not a vote by mail ballot if the person registered to vote by mail, unless the person first provides the appropriate election authority with sufficient proof of identity'), ...il('5-105', 'A person must vote for the first time in person and not a vote by mail ballot if the person registered to vote by mail, unless the person first provides the appropriate election authority with sufficient proof of identity')] },
      ] },
      { h: 'First steps', items: [
        { text: `Register online by ${shortDay(chicago.registerBy!.laterRegistration!.date!)}. You need an Illinois driver's license or state ID.`, cite: [...ova('The registration period for the online voter registration system will close at 11:59 PM on 02/07/2027'), ...cite('https://www.cookcountyclerkil.gov/elections/voter-registration', 'Cook County Clerk: voter registration', "If you have an Illinois driver's license or state ID, you may register online")] },
        { text: `Or register in person by ${shortDay(chicago.registerBy!.date)}.`, cite: [...chicago.registerBy!.confirm, ...evanston.registerBy!.confirm].map(({ url, label, snippet }) => ({ url, label, snippet })) },
        { text: 'After that, you can still register in person through Election Day. To vote in this election, you also vote in person, as part of that step.', cite: [...il('6-100', 'from the close of registration for an election until and including the day of the election'), ...il('5-50', 'from the close of registration for an election until and including the day of the election', 'If a voter who registers or changes address during this grace period wishes to vote at the election or primary occurring during the grace period, he or she must do so by grace period voting.')] },
        { text: 'Find your polling place with your election office: the Chicago Board, or for Evanston the Cook County Clerk.', cite: [...cite('https://chicagoelections.gov/voting/your-voter-information', 'Chicago Board: your voter information', ''), ...cite('https://www.cookcountyclerkil.gov/elections/your-voter-information', 'Cook County Clerk: your voter information', '')] },
      ] },
    ],
  },
];

export const guide = (slug: string) => GUIDES.find((g) => g.slug === slug);
export const guideUrl = (slug: string) => `${SITE_URL}/${slug}`;

export function guideJsonLd(g: Guide, updated: string | undefined) {
  const sources = new Map(g.sections.flatMap((s) => s.items.flatMap((item) => item.cite)).map((c) => [c.url, c]));
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: g.title,
    description: g.description,
    url: guideUrl(g.slug),
    inLanguage: 'en-US',
    ...(updated ? { dateModified: updated } : {}),
    isPartOf: { '@type': 'WebSite', name: 'Plain Ballot', url: SITE_URL },
    mainEntity: { '@type': 'Question', name: g.q, acceptedAnswer: { '@type': 'Answer', text: g.answer } },
    citation: [...sources.values()].map((s) => ({ '@type': 'WebPage', name: s.label, url: s.url })),
  };
}
