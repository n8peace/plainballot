import type { Metadata } from 'next';
import Link from 'next/link';
import { CopyBallotBox } from '@/components/CopyBallotBox';
import { CITY_CANDIDATE_LISTS } from '@/lib/city-candidates';
import { ballotBoxHeight, ballotBoxSnippet } from '@/lib/ballot-box-snippet';
import { electionPage } from '@/lib/election-pages';
import { pageMetadata } from '@/lib/seo';
import '../paper.css';

export const metadata: Metadata = pageMetadata({
  title: 'Put your local candidate list on your site',
  description: 'Show readers who is on your local ballot. Paste our free candidate list into your site like a YouTube video. Names come from the election office.',
  path: '/put-a-ballot-on-your-site',
});

export default function PutABallotOnYourSite() {
  const example = CITY_CANDIDATE_LISTS[0];
  return <div className="paper">
    <header className="pp-mast">
      <p className="pp-title"><Link href="/">Plain Ballot</Link></p>
      <span className="pp-promise">Free, with no ads and no account</span>
    </header>
    <main className="pp-edition">
      <div className="pp-edition-head">
        <h1 className="pp-headline sm">Put your local candidate list on your site</h1>
        <p className="pp-deck sm">This is a list of who&apos;s on your local ballot. You paste it into your site the way you&apos;d paste in a YouTube video. The names come from the election office, and the list shows the day we last checked them.</p>
      </div>
      <section className="pp-state-section" aria-labelledby="example-heading">
        <h2 id="example-heading" className="pp-kicker">Live example</h2>
        <iframe src={`/embed/${example.slug}`} title={electionPage(example.slug)!.heading} loading="lazy" style={{ width: '100%', height: ballotBoxHeight(example.slug), border: 0 }} referrerPolicy="strict-origin-when-cross-origin" />
      </section>
      {CITY_CANDIDATE_LISTS.map((list) => {
        const page = electionPage(list.slug);
        const snippet = ballotBoxSnippet(list.slug);
        if (!page || !snippet) return null;
        return <section key={list.slug} className="pp-state-section" aria-labelledby={`snippet-${list.slug}`}>
          <h2 id={`snippet-${list.slug}`} className="pp-kicker">{page.heading}</h2>
          <p className="pp-meta"><CopyBallotBox snippet={snippet} /></p>
          <pre tabIndex={0} aria-label={`${page.heading} embed code`} style={{ overflowX: 'auto', whiteSpace: 'pre', fontSize: 13 }}><code>{snippet}</code></pre>
        </section>;
      })}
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
