import type { Metadata } from 'next';
import Link from 'next/link';
import { ElectionPageLink, ElectionSources, electionArea } from '@/components/ElectionSources';
import { LouieCard } from '@/components/LouieCard';
import { RegisterBy } from '@/components/RegisterBy';
import { ThemeToggle } from '@/components/ThemeToggle';
import { longDate } from '@/lib/ballot/state-races';
import { PAGE_2027, anchor2027, changed2027, count2027, electionTitle, faq2027, isPrimary, officesLabel, states2027, wideStates } from '@/lib/elections-2027';
import { deadlineZone } from '@/lib/deadlines';
import { localContestOnlyLine } from '@/lib/local-contest-only';
import { lastChanged, newest } from '@/lib/page-dates';
import { pageMetadata } from '@/lib/seo';
import { electionDay, electionIsOver, sourceHost, todayEastern } from '@/lib/next-election';
import { SITE_URL } from '@/lib/share';
import { STATES } from '@/lib/states';
import '../../paper.css';

const title = 'Which states vote in 2027? · Plain Ballot';
const description = 'Upcoming 2027 statewide, local election day, city, county, and special election dates from official documents, with a link to each source.';

export const metadata: Metadata = pageMetadata({ title, description, path: '/elections/2027' });
export const revalidate = 86400;

export default function Elections2027() {
  const states = states2027();
  // Same date as the sitemap: the newer of this page's last change and the newest election line.
  const updated = newest(lastChanged(['app/elections/2027/page.tsx']), changed2027())!;
  const q = faq2027();
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: 'Which states vote in 2027?',
      description,
      url: PAGE_2027,
      inLanguage: 'en-US',
      dateModified: updated,
      isPartOf: { '@type': 'WebSite', name: 'Plain Ballot', url: SITE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: q.a } }],
    },
  ];

  return (
    <div className="paper" id="top">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <header className="pp-mast">
        <p className="pp-title"><Link href="/">Plain Ballot</Link></p>
        <span className="pp-promise">Free, with no ads and no account</span>
        <ThemeToggle />
      </header>
      <main className="pp-edition">
        <div className="pp-edition-head">
          <p className="pp-meta">Elections in 2027 · Updated <time dateTime={updated}>{longDate(updated)}</time></p>
          <h1 className="pp-headline sm">Which states vote in 2027?</h1>
          <p className="pp-deck sm">
            {count2027(wideStates(states))} have an upcoming election in 2027 that covers the whole state or district, on their official election calendars. Local election days and elections for a named city, town, county, or district are listed too, and each says who it may cover. Every date and office below comes from an official government page, linked beside it. No candidates are listed until the state publishes them.
          </p>
          <p className="pp-meta">This is not every 2027 election. Other special and local elections can come sooner, so check with your local election office. Registration can close weeks before an election. Check the official page linked beside each date.</p>
        </div>
        {states.map((s) => (
          <section key={s.code} id={anchor2027(s.code)} className="pp-state-section">
            <h2 className="pp-kicker">{STATES[s.code]}</h2>
            <ul className="pp-state-list pp-elections">
              {s.elections.map((e) => (
                <li key={`${e.date} ${e.area ?? ''}`}>
                  <span>{electionTitle(e)}, {electionDay(e.date)}</span>
                  <span className="pp-state-choices">
                    {e.area && `${electionArea(e)}${e.offices.length ? ' · ' : ''}`}
                    {e.offices.length ? `On the ballot: ${e.offices.join(', ')}` : e.area ? '' : /runoff/i.test(e.name) ? 'Only races that need a runoff' : 'The source does not list the offices'}
                    {localContestOnlyLine(e) && <>{' · '}{localContestOnlyLine(e)}</>}
                    {' · '}Source: <a href={e.sourceUrl}>{e.sourceLabel ?? sourceHost(e.sourceUrl)}</a>
                    {e.officesSourceUrl && e.officesSourceUrl !== e.sourceUrl && <>, <a href={e.officesSourceUrl}>{officesLabel(e)}</a></>}
                    <ElectionSources e={e} /><ElectionPageLink e={e} />
                  </span>
                  {e.registerBy && !electionIsOver(e.date, todayEastern()) && <RegisterBy date={e.registerBy.date} zone={deadlineZone(e)} cutoff={e.registerBy.cutoff} guide={e.registerBy.guide} otherDeadline={e.registerBy.otherDeadline} method={e.registerBy.method} calendarUnconfirmed={e.registerBy.calendarUnconfirmed} sources={e.registerBy.confirm} partyChange={e.registerBy.partyChange} laterRegistration={e.registerBy.laterRegistration} what={isPrimary(e) && !e.mixedBallot ? 'primary' : 'election'} className="pp-meta pp-law" />}
                  {e.deadlineUnconfirmed && !electionIsOver(e.date, todayEastern()) && <p className="pp-meta pp-law">We have not confirmed the registration deadline. <a href={e.deadlineUnconfirmed}>Check the official page</a>.</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="pp-faq" aria-labelledby="faq-2027">
          <h2 id="faq-2027">Questions</h2>
          <div className="pp-faq-list">
            <details open>
              <summary>{q.q}</summary>
              <p>{q.a}</p>
            </details>
          </div>
        </section>
        <p className="pp-meta">A state is listed only when an official government page prints the date. Each election page shows when its date was last checked against its source.</p>
        <p className="pp-race-return"><Link href="/next-ballot">What&apos;s on my next ballot?</Link></p>
        <LouieCard />
      </main>
    </div>
  );
}
