import type { Metadata } from 'next';
import Link from 'next/link';
import { ThemeToggle } from '@/components/ThemeToggle';
import { longDate } from '@/lib/ballot/state-races';
import { pageMetadata } from '@/lib/seo';
import { ANSWER, CHECKED, DESCRIPTION, ELECTION_PATH, JSON_LD, MEASURES, PATH, SOURCES, TITLE } from '@/lib/replacement-levy';
import '../../paper.css';

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: PATH });

export default function ReplacementLevyPage() {
  return (
    <div className="paper" id="top">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }} />
      <header className="pp-mast">
        <p className="pp-title"><Link href="/">Plain Ballot</Link></p>
        <span className="pp-promise">Free, with no ads and no account</span>
        <ThemeToggle />
      </header>
      <main className="pp-edition">
        <div className="pp-edition-head">
          <p className="pp-meta"><Link href="/what-is">Ballot words</Link> · Washington · Facts checked <time dateTime={CHECKED}>{longDate(CHECKED)}</time></p>
          <h1 className="pp-headline sm">What is a replacement levy?</h1>
          <p className="pp-deck sm">{ANSWER}</p>
          <p className="pp-meta">This page covers Washington. Other states use these words differently. We found no official statewide definition of “replacement,” “renewal,” or “supplemental.” The <a href={MEASURES[0].url}>Vancouver ballot title</a> describes a levy replacing one that expires.</p>
        </div>
        <section className="pp-state-section">
          <h2 className="pp-kicker">How levies and bonds differ</h2>
          <p>A school levy is a property tax voters approve for a set time. It can help pay for a district&apos;s operations for up to four years, or for buses or construction. A school bond lets a district borrow money and collect taxes to repay it, often over 15 to 30 years. <a href={SOURCES.ospi}>Washington Office of Superintendent of Public Instruction</a></p>
          <p>A yes vote approves the tax listed in the measure. A no vote does not approve it. What the district does after a no vote depends on the district; we found no statewide statement that applies to every district.</p>
        </section>
        <section className="pp-state-section">
          <h2 className="pp-kicker">What does it take to pass?</h2>
          <p>A school levy needs more than half of the votes to pass. There is no turnout rule. A school bond needs at least 60 percent yes, plus turnout of at least 40 percent of the voters in the last general election. <a href={SOURCES.revenue}>Washington Department of Revenue</a></p>
        </section>
        <section className="pp-state-section">
          <h2 className="pp-kicker">What could it cost?</h2>
          <p>The ballot shows estimated dollars per $1,000 of assessed property value and dollar totals. For a home assessed at $400,000, an example rate of $2.22 per $1,000 gives 400 × $2.22 = $888 a year. $2.22 is only an example rate.</p>
          <p>$888 is the whole estimated levy, not the increase over the old one. This example ignores exemptions. Compare the measure&apos;s dollar totals and rate with those of the ending levy.</p>
        </section>
        <section className="pp-state-section">
          <h2 className="pp-kicker">February 9, 2027, dates</h2>
          <p>Voting starts January 22. Online or mail registration must be received by Monday, February 1. In-person registration runs through Tuesday, February 9. <a href={SOURCES.calendar}>Washington Secretary of State election calendar</a></p>
          <p>In Clark County, drop boxes close at 8 p.m. on February 9, and mailed ballots need a February 9 postmark. <a href={SOURCES.clark}>Clark County Elections</a>. In other counties, check with your county elections office.</p>
        </section>
        <section className="pp-state-section">
          <h2 className="pp-kicker">Confirmed measures</h2>
          <p>This list is not complete. Read the measure on your ballot for its proposed dollar totals and rate.</p>
          <ul className="pp-state-list">
            {MEASURES.map((measure) => (
              <li key={measure.url}><a href={measure.url}>{measure.name}</a><span className="pp-state-choices">{measure.title}</span></li>
            ))}
          </ul>
        </section>
        <p className="pp-race-return"><Link href={ELECTION_PATH}>Washington February 2027 special election dates</Link></p>
        <p className="pp-meta">Plain Ballot does not report results.</p>
      </main>
    </div>
  );
}
