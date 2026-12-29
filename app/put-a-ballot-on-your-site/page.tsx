import type { Metadata } from 'next';
import Link from 'next/link';
import { CandidateListPicker, type CandidateListChoice } from '@/components/CandidateListPicker';
import { CITY_CANDIDATE_LISTS } from '@/lib/city-candidates';
import { CANDIDATE_LIST_PLACES } from '@/lib/candidate-list-search';
import { ballotBoxHeight, ballotBoxSnippet } from '@/lib/ballot-box-snippet';
import { electionPage } from '@/lib/election-pages';
import { electionIsOver, todayEastern } from '@/lib/next-election';
import { pageMetadata } from '@/lib/seo';
import '../paper.css';

export const metadata: Metadata = pageMetadata({
  title: 'Put your local candidate list on your site',
  description: 'Add a free candidate list to your site like a YouTube video. Choose an available local election, copy the code, and show names from election offices.',
  path: '/put-a-ballot-on-your-site',
});

export default function PutABallotOnYourSite() {
  const choices: CandidateListChoice[] = CITY_CANDIDATE_LISTS
    .filter((list) => list.electionDate && !electionIsOver(list.electionDate, todayEastern()))
    .sort((a, b) => a.electionDate!.localeCompare(b.electionDate!))
    .flatMap((list) => {
      const page = electionPage(list.slug);
      const snippet = ballotBoxSnippet(list.slug);
      const place = CANDIDATE_LIST_PLACES[list.slug];
      if (!page || !snippet || !place || !list.electionDate) return [];
      return [{ slug: list.slug, place: place.label, election: place.election, date: list.electionDate, heading: page.heading, snippet, height: ballotBoxHeight(list.slug), scope: place.scope }];
    });
  return <div className="paper">
    <header className="pp-mast">
      <p className="pp-title"><Link href="/">Plain Ballot</Link></p>
      <span className="pp-promise">Free, with no ads and no account</span>
    </header>
    <main className="pp-edition">
      <div className="pp-edition-head">
        <h1 className="pp-headline sm">Put your local candidate list on your site</h1>
        <p className="pp-deck sm">This is a list of who&apos;s on your local ballot. You paste it into your site the way you&apos;d paste in a YouTube video.</p>
      </div>
      <CandidateListPicker choices={choices} />
      <section className="pp-state-section" aria-labelledby="terms-heading">
        <h2 id="terms-heading" className="pp-kicker">How it works</h2>
        <p className="pp-meta">It&apos;s free, with no account and no ads. Remove it any time by deleting the code.</p>
        <p className="pp-meta">We list every name in the official document and don&apos;t endorse anyone. If we haven&apos;t checked a list recently, it hides the names and sends readers to the election office.</p>
        <p className="pp-meta">We count which sites use the list, at most about once an hour, and clicks to our page. It sets no cookies, and we record nothing about your readers.</p>
        <p className="pp-meta">Found a mistake? Email <a href="mailto:support@bananaintelligence.ai">support@bananaintelligence.ai</a>.</p>
      </section>
    </main>
  </div>;
}
