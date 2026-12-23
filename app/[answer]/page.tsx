import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ANSWERS, ANSWER_FILES, STATE_OFFICES, answer, answerDescription, answerJsonLd, answerTitle } from '@/lib/answers';
import { ELECTION_DATE, longDate } from '@/lib/ballot/state-races';
import { lastChanged } from '@/lib/page-dates';
import { PAGE_NEXT_BALLOT } from '@/lib/elections-2027';
import { ELECTION_OVER_SENTENCE, electionIsOver, todayEastern } from '@/lib/next-election';
import { pageMetadata } from '@/lib/seo';

// Only the answer slugs exist at the top level; every other path is a 404, as before.
export const dynamicParams = false;
export const revalidate = 86400;

export function generateStaticParams() {
  return ANSWERS.map((a) => ({ answer: a.slug }));
}

const guide = '/?ct=pb-answer';

export async function generateMetadata({ params }: PageProps<'/[answer]'>): Promise<Metadata> {
  const a = answer((await params).answer);
  if (!a) return { title: 'Not found · Plain Ballot', robots: { index: false } };
  return pageMetadata({ title: answerTitle(a), description: answerDescription(a), path: `/${a.slug}` });
}

export default async function AnswerPage({ params }: PageProps<'/[answer]'>) {
  const a = answer((await params).answer);
  if (!a) notFound();
  const updated = lastChanged(ANSWER_FILES);
  const others = ANSWERS.filter((o) => o.slug !== a.slug);

  return (
    <div className="wrap prose">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(answerJsonLd(a, updated)).replace(/</g, '\\u003c') }} />
      <p className="back"><Link href={guide}>Plain Ballot</Link>{updated && <> · Updated <time dateTime={updated}>{longDate(updated)}</time></>}</p>
      <h1 className="wordmark" style={{ fontSize: 40, textAlign: 'left' }}>{a.q}</h1>
      <hr className="double" />
      <p><b>{a.answer}</b></p>

      {a.stateSpecific && (
        <>
          <h2>Check your state&apos;s official election office</h2>
          <p>Rules and timing differ by state. Your state&apos;s official election office has the ones that apply to you:</p>
          <ul>
            {STATE_OFFICES.map((s) => (
              <li key={s.url}><a href={s.url}>{s.name}</a>: {s.what}</li>
            ))}
          </ul>
        </>
      )}

      {a.body.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map((p) => <p key={p}>{p}</p>)}
        </section>
      ))}

      <h2>Sources</h2>
      <ul>
        {a.sources.map((s) => (
          <li key={s.url}><a href={s.url}>{s.name}</a>: {s.what}</li>
        ))}
      </ul>

      <h2>About Plain Ballot</h2>
      <p>
        Plain Ballot is a free, nonpartisan, open-source guide to your ballot. You type your address and see where the candidates it covers stand, each position quoted exactly, with a link to the source. Its November 3, 2026 ballot stays up as a sample. {electionIsOver(ELECTION_DATE, todayEastern()) && <>{ELECTION_OVER_SENTENCE} </>}<Link href={new URL(PAGE_NEXT_BALLOT).pathname}>What&apos;s on my next ballot</Link> lists upcoming elections already set for 2027.
      </p>
      <p><Link href={guide}>Open the ballot guide</Link> · <Link href="/methodology">How the research works</Link></p>

      <h2>More voter questions</h2>
      <ul>
        {others.map((o) => (
          <li key={o.slug}><Link href={`/${o.slug}`}>{o.q}</Link></li>
        ))}
      </ul>
    </div>
  );
}
