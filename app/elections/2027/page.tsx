import type { Metadata } from 'next';
import Link from 'next/link';
import { LouieCard } from '@/components/LouieCard';
import { ThemeToggle } from '@/components/ThemeToggle';
import { longDate } from '@/lib/ballot/state-races';
import { PAGE_2027, anchor2027, changed2027, count2027, faq2027, states2027 } from '@/lib/elections-2027';
import { lastChanged, newest } from '@/lib/page-dates';
import { pageMetadata } from '@/lib/seo';
import { electionDay, sourceHost } from '@/lib/next-election';
import { SITE_URL } from '@/lib/share';
import { STATES } from '@/lib/states';
import '../../paper.css';

const title = 'Which states vote in 2027? · Plain Ballot';
const description = 'Upcoming 2027 elections for a whole state or D.C., from official calendars, with what is on the ballot when the source says and a link to each source.';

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
            {count2027(states.map((s) => s.code))} have an upcoming election in 2027 that covers the whole state or district, on their official election calendars. Every date and office below comes from an official government page, linked beside it. No candidates are listed until the state publishes them.
          </p>
          <p className="pp-meta">This list covers statewide elections and the D.C. special election only. Special and local elections can come sooner.</p>
        </div>
        {states.map((s) => (
          <section key={s.code} id={anchor2027(s.code)} className="pp-state-section">
            <h2 className="pp-kicker">{STATES[s.code]}</h2>
            <ul className="pp-state-list pp-elections">
              {s.elections.map((e) => (
                <li key={e.date}>
                  <span>{e.name}, {electionDay(e.date)}</span>
                  <span className="pp-state-choices">
                    {e.offices.length ? `On the ballot: ${e.offices.join(', ')}` : /runoff/i.test(e.name) ? 'Only races that need a runoff' : 'The source does not list the offices'}
                    {' · '}Source: <a href={e.sourceUrl}>{sourceHost(e.sourceUrl)}</a>
                    {e.officesSourceUrl && e.officesSourceUrl !== e.sourceUrl && <>, <a href={e.officesSourceUrl}>{sourceHost(e.officesSourceUrl)}</a></>}
                    {e.lawUrl && <>; state law: <a href={e.lawUrl}>{sourceHost(e.lawUrl)}</a></>}
                  </span>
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
        <p className="pp-meta">A state is listed only when an official government page prints the date. Each date is rechecked against its source every week.</p>
        <p className="pp-race-return"><Link href="/next-ballot">What&apos;s on my next ballot?</Link></p>
        <LouieCard />
      </main>
    </div>
  );
}
