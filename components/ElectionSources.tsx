import Link from 'next/link';
import { Fragment } from 'react';
import { pagePath } from '@/lib/election-pages';
import { electionPlace, isPrimary, type Election2027 } from '@/lib/elections-2027';
import { STATES } from '@/lib/states';

/** Links to the second official document behind a date, after the first source's link. */
export function ElectionSources({ e }: { e: Election2027 }) {
  return (
    <>
      {e.confirm && <span className="pp-confirm">{' · '}{e.confirmBy}: {e.confirm.map((c, i) => <Fragment key={c.url}>{i > 0 && ', '}<a href={c.url}>{c.label}</a></Fragment>)}</span>}
      {e.sameOffice && <span className="pp-confirm"> Both documents are from {e.sameOffice}, which runs this election.</span>}
      {e.ifNeededUrl && <>{' · '}Why it may not be needed: <a href={e.ifNeededUrl}>{isPrimary(e) ? 'when a primary is held' : 'how the winner is decided'}</a></>}
    </>
  );
}

/** The link from a list to this election's own page. */
export function ElectionPageLink({ e }: { e: Election2027 }) {
  return <span className="pp-confirm">{' · '}<Link href={pagePath(e)}>{STATES[e.state]} details and countdown</Link></span>;
}

/** "Only in State House Districts 111 and 112 (part of Miami-Dade County)" */
export function electionArea(e: Election2027): string {
  return `Only in ${electionPlace(e)}${e.areaDetail ? ` (${e.areaDetail})` : ''}`;
}
