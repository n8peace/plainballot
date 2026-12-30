import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { CountyLine } from '@/components/CountyLine';
import { ElectionCountdown } from '@/components/ElectionCountdown';
import { ElectionSources, electionArea } from '@/components/ElectionSources';
import { LinkedText, PartyNote } from '@/components/PartyNote';
import { RegisterBy } from '@/components/RegisterBy';
import { ThemeToggle } from '@/components/ThemeToggle';
import { STATE_OFFICES } from '@/lib/answers';
import { longDate } from '@/lib/ballot/state-races';
import { cityCandidates } from '@/lib/city-candidates';
import { electionPage, electionPages, pageChanged, pageDescription, pageTitle } from '@/lib/election-pages';
import { PAGE_2027, anchor2027, electionPlace, electionTitle, isPrimary, mayNotBeHeld, officesLabel, showsPartyNote } from '@/lib/elections-2027';
import { deadlineZone } from '@/lib/deadlines';
import { localContestOnlyLine } from '@/lib/local-contest-only';
import { partyNote } from '@/lib/next-vote';
import { electionDay, electionIsOver, scope, sourceHost, todayEastern } from '@/lib/next-election';
import { lastChanged, newest } from '@/lib/page-dates';
import { pageMetadata } from '@/lib/seo';
import { CHECKED as REPLACEMENT_LEVY_CHECKED, PATH as REPLACEMENT_LEVY_PATH } from '@/lib/replacement-levy';
import { SITE_URL } from '@/lib/share';
import { STATES } from '@/lib/states';
import { GUIDES } from '@/lib/voter-help';
import '../../../paper.css';

export const dynamicParams = false;
export const revalidate = 86400;

/** This page is rebuilt once a day, so a copy read without JavaScript can be a day old. */
const dayAfter = (day: string) => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export function generateStaticParams() {
  return electionPages().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<'/elections/2027/[slug]'>): Promise<Metadata> {
  const p = electionPage((await params).slug);
  if (!p) return { title: 'Not found · Plain Ballot', robots: { index: false } };
  return pageMetadata({ title: pageTitle(p), description: pageDescription(p), path: p.path });
}

export default async function ElectionPage({ params }: PageProps<'/elections/2027/[slug]'>) {
  const p = electionPage((await params).slug);
  if (!p) notFound();
  const state = STATES[p.code];
  const list = cityCandidates(p.slug);
  const updated = newest(lastChanged(['app/elections/2027/[slug]/page.tsx']), pageChanged(p), p.slug === 'washington-local-election-day' ? REPLACEMENT_LEVY_CHECKED : undefined)!;
  // Where: each distinct area, and the whole state or district for an election with none.
  const wide = p.elections.some((e) => !e.area && !e.localContestOnly);
  const localDay = p.elections.some((e) => e.localContestOnly);
  const areas = [...new Map(p.elections.filter((e) => e.area).map((e) => [electionPlace(e), electionArea(e)])).values()];
  const where = wide
    ? [`${scope(p.code) === 'districtwide' ? 'Districtwide' : 'Statewide'} in ${p.code === 'dc' ? 'the District of Columbia' : state}.`, ...areas.map((a) => `A separate election is ${a.replace(/^Only/, 'only')}.`)]
    : localDay
      ? [`This date is used across ${state}, but you have something to vote on only where an area has a contest that day.${p.elections.some((e) => e.statewideQuestion) ? ' On one date below, a statewide question is also set.' : ''}`]
    : areas.map((a) => `${a}, ${state}.`);
  // The other page for the same state, when there is one.
  const sisters = electionPages().filter((o) => o.code === p.code && o.slug !== p.slug);
  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: list?.question ?? p.heading,
      description: pageDescription(p),
      url: p.url,
      inLanguage: 'en-US',
      dateModified: updated,
      isPartOf: { '@type': 'WebSite', name: 'Plain Ballot', url: SITE_URL },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Which states vote in 2027?', item: PAGE_2027 },
        { '@type': 'ListItem', position: 2, name: p.heading, item: p.url },
      ],
    },
  ];

  return (
    <div className="paper" id="top">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <header className="pp-mast">
        <p className="pp-title"><Link href="/?ct=pb-election">Plain Ballot</Link></p>
        <span className="pp-promise">Free, with no ads and no account</span>
        <ThemeToggle />
      </header>
      <main className="pp-edition">
        {list?.contests ? (
          <section className="pp-city-ballot pp-contest-ballot" aria-labelledby="city-ballot-heading">
            <h1 id="city-ballot-heading" className="pp-headline sm">{list.electionDate && electionIsOver(list.electionDate, todayEastern()) ? list.question.replace('Who is', 'Who was').replace('Who is in', 'Who was in') : list.question}</h1>
            <p>{list.answer} <a href={list.sourceUrl}>Official source</a></p>
            {list.contests.map((contest) => (
              <div key={contest.label} className="pp-contest">
                <h2>{contest.label}</h2>
                <ol>{contest.candidates.map((name) => <li key={name}>{name}</li>)}</ol>
              </div>
            ))}
            <p className="pp-meta"><LinkedText parts={list.sourceNote} /></p>
            {list.details?.map((line) => <p key={line} className="pp-meta">{line}</p>)}
            <p className="pp-meta">Updated <time dateTime={list.checked}>{longDate(list.checked)}</time></p>
            <p className="pp-meta">{list.promise ?? "We list every name in the official document and don't endorse anyone."}</p>
          </section>
        ) : list ? (
          <section className="pp-city-ballot" aria-labelledby="city-ballot-heading">
            <h1 id="city-ballot-heading" className="pp-headline sm">{list.electionDate && electionIsOver(list.electionDate, todayEastern()) ? 'Who was on the ballot for mayor of Evanston in 2027?' : list.question}</h1>
            <p>{list.answer}</p>
            <ol>
              {list.candidates.map(({ name, campaignUrl }) => (
                <li key={name}><a href={campaignUrl} rel="nofollow noopener">{name}</a></li>
              ))}
            </ol>
            <p className="pp-meta">Updated <time dateTime={list.checked}>{longDate(list.checked)}</time></p>
            <p className="pp-meta"><LinkedText parts={list.sourceNote} /></p>
            <p className="pp-meta"><LinkedText parts={list.notice} /></p>
            <p className="pp-meta">We list every name on the official ballot and don&apos;t endorse anyone.</p>
          </section>
        ) : (
          <div className="pp-edition-head">
            <p className="pp-meta"><Link href="/elections/2027">Elections in 2027</Link> · {state} · Updated <time dateTime={updated}>{longDate(updated)}</time></p>
            <h1 className="pp-headline sm">{p.heading}</h1>
            <p className="pp-deck sm">{where.join(' ')}</p>
          </div>
        )}
        {p.elections.map((e) => (
          <section key={`${e.date} ${e.area ?? ''}`} className="pp-state-section">
            <h2 className="pp-kicker">{electionTitle(e)}{e.area ? `, ${electionPlace(e)}` : ''}</h2>
            <ul className="pp-state-list pp-elections">
              <li>
                <span><time dateTime={e.date}>{electionDay(e.date)}</time></span>
                <span className="pp-state-choices">
                  {e.offices.length ? `On the ballot: ${e.offices.join(', ')} · ` : e.area ? '' : /runoff/i.test(e.name) ? 'Only races that need a runoff · ' : 'The source does not list the offices · '}
                  {localContestOnlyLine(e) && <>{localContestOnlyLine(e)}{' · '}</>}
                  Official source: <a href={e.sourceUrl}>{e.sourceLabel ?? sourceHost(e.sourceUrl)}</a>
                  {e.officesSourceUrl && e.officesSourceUrl !== e.sourceUrl && <>, <a href={e.officesSourceUrl}>{officesLabel(e)}</a></>}
                  <ElectionSources e={e} />
                </span>
              </li>
            </ul>
            <ElectionCountdown date={e.date} ifNeeded={mayNotBeHeld(e)} builtOn={todayEastern()} />
            {e.note && !electionIsOver(e.date, todayEastern()) && <p className="pp-meta pp-law"><LinkedText parts={e.note} /></p>}
            {e.heldNote && !electionIsOver(e.date, todayEastern()) && <p className="pp-meta pp-law">{e.heldNote}{e.heldLines && <> <CountyLine lines={e.heldLines} server={dayAfter(todayEastern())} /></>}</p>}
            {showsPartyNote(e) && !electionIsOver(e.date, todayEastern()) && (
              <PartyNote party={partyNote(e.partyRule)} className="pp-meta pp-law" />
            )}
            {e.nonpartisan && !electionIsOver(e.date, todayEastern()) && <p className="pp-meta pp-law"><a href={e.nonpartisan.url}>{e.nonpartisan.text}</a></p>}
            {e.registerBy && !electionIsOver(e.date, todayEastern()) && <RegisterBy date={e.registerBy.date} zone={deadlineZone(e)} cutoff={e.registerBy.cutoff} guide={e.registerBy.guide} otherDeadline={e.registerBy.otherDeadline} method={e.registerBy.method} calendarUnconfirmed={e.registerBy.calendarUnconfirmed} sources={e.registerBy.confirm} partyChange={e.registerBy.partyChange} laterRegistration={e.registerBy.laterRegistration} what={isPrimary(e) && !e.mixedBallot ? 'primary' : 'election'} className="pp-meta pp-law" />}
            {e.deadlineUnconfirmed && !electionIsOver(e.date, todayEastern()) && <p className="pp-meta pp-law">We have not confirmed the registration deadline. <a href={e.deadlineUnconfirmed}>Check the official page</a>.</p>}
            {e.voterInfo && !electionIsOver(e.date, todayEastern()) && e.voterInfo.map((g) => (
              <div key={g.id} id={g.id}>
                <h3 className="pp-kicker pp-voter-heading">{g.heading}</h3>
                <ul className="pp-state-list pp-elections">
                  {g.items.map((item) => (
                    <li key={item.label}>
                      <span>{item.label}</span>
                      <span className="pp-state-choices pp-law">
                        {item.text}{item.links.map((l) => <Fragment key={l.url}>{' '}<a href={l.url}>{l.label}</a></Fragment>)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <p className="pp-meta">Date last checked against its source: {longDate(e.checked)}</p>
          </section>
        ))}
        <section className="pp-state-section">
          <h2 className="pp-kicker">Registration and polling place</h2>
          <p className="pp-meta">Registration can close weeks before an election. Check yours, and where you vote, with an official office.</p>
          <ul className="pp-state-list">
            {STATE_OFFICES.map((o) => (
              <li key={o.url}>
                <a className="pp-next-link" href={o.url}>{o.name}</a>
                <span className="pp-state-choices">{o.what}</span>
              </li>
            ))}
          </ul>
        </section>
        <div className="pp-race-return">
          {p.slug === 'washington-local-election-day' && <p className="pp-meta"><Link href={REPLACEMENT_LEVY_PATH}>What is a replacement levy in Washington?</Link></p>}
          {list && <p className="pp-meta"><Link href="/put-a-ballot-on-your-site">Run a local site? Put this candidate list on it</Link></p>}
          <p className="pp-next-step"><Link className="pp-btn" href={`/elections/2027#${anchor2027(p.code)}`}>See other 2027 elections</Link></p>
          {sisters.map((o) => (
            <p key={o.slug} className="pp-meta"><Link className="pp-next-link" href={o.path}>{o.heading}</Link></p>
          ))}
          {(p.slug === 'illinois-chicago-city-election' || p.slug === 'illinois-evanston-city-election') && GUIDES.map((g) => (
            <p key={g.slug} className="pp-meta"><Link className="pp-next-link" href={`/${g.slug}`}>{g.q}</Link></p>
          ))}
        </div>
      </main>
    </div>
  );
}
