import type { Metadata } from 'next';
import Link from 'next/link';
import { ElectionPageLink, ElectionSources, electionArea } from '@/components/ElectionSources';
import { LouieCard } from '@/components/LouieCard';
import { ThemeToggle } from '@/components/ThemeToggle';
import { longDate } from '@/lib/ballot/state-races';
import { PAGE_NEXT_BALLOT, changed2027, count2027, electionTitle, states2027, wideStates } from '@/lib/elections-2027';
import { localContestOnlyLine } from '@/lib/local-contest-only';
import { lastChanged, newest } from '@/lib/page-dates';
import { pageMetadata } from '@/lib/seo';
import { electionDay, sourceHost } from '@/lib/next-election';
import { SITE_URL } from '@/lib/share';
import { STATES } from '@/lib/states';
import '../paper.css';

const title = "What's on my next ballot? · Plain Ballot";
const description = 'Your next ballot: upcoming statewide and local 2027 election dates, listed by state with names and official sources.';
const ballotLookup = '/?ct=pb-next-ballot';

export const metadata: Metadata = pageMetadata({ title, description, path: '/next-ballot' });
export const revalidate = 86400;

export default function NextBallot() {
  const states = states2027();
  // Same date as the sitemap: the newer of this page's last change and the newest election line.
  const updated = newest(lastChanged(['app/next-ballot/page.tsx']), changed2027())!;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: "What's on my next ballot?",
    description,
    url: PAGE_NEXT_BALLOT,
    inLanguage: 'en-US',
    dateModified: updated,
    isPartOf: { '@type': 'WebSite', name: 'Plain Ballot', url: SITE_URL },
  };

  return (
    <div className="paper" id="top">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <header className="pp-mast">
        <p className="pp-title"><Link href={ballotLookup}>Plain Ballot</Link></p>
        <span className="pp-promise">Free, with no ads and no account</span>
        <ThemeToggle />
      </header>
      <main className="pp-edition">
        <div className="pp-edition-head">
          <p className="pp-meta">Next ballot · Updated <time dateTime={updated}>{longDate(updated)}</time></p>
          <h1 className="pp-headline sm">What&apos;s on my next ballot?</h1>
          <p className="pp-deck sm">
            This page lists upcoming statewide and D.C. elections already set for 2027, plus local election days and elections for a named city, town, county, or district. Each date and election name comes from an official government page, linked beside it. {count2027(wideStates(states))} have an election for the whole state or district.
          </p>
        </div>
        {states.map((s) => (
          <section key={s.code} className="pp-state-section">
            <h2 className="pp-kicker">{STATES[s.code]}</h2>
            <ul className="pp-state-list pp-elections">
              {s.elections.map((e) => (
                <li key={`${e.date} ${e.area ?? ''}`}>
                  <span>{electionTitle(e)}, {electionDay(e.date)}</span>
                  <span className="pp-state-choices">{e.area && `${electionArea(e)} · `}{localContestOnlyLine(e) && <>{localContestOnlyLine(e)} · </>}Official source: <a href={e.sourceUrl}>{sourceHost(e.sourceUrl)}</a><ElectionSources e={e} /><ElectionPageLink e={e} /></span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="pp-meta">Other local and special elections can also be set where you live; your county election office lists them. Registration can close weeks before an election. Check the official page linked beside each date. Look up your address for races on your 2026 or 2028 ballot.</p>
        <p className="pp-race-return"><Link href={ballotLookup}>Look up my ballot</Link></p>
        <LouieCard />
      </main>
    </div>
  );
}
