import { Fragment } from 'react';
import type { Election2027 } from '@/lib/elections-2027';

/** Links to the second official document behind a date, after the first source's link. */
export function ElectionSources({ e }: { e: Election2027 }) {
  return (
    <>
      {e.confirm && <span className="pp-confirm">{' · '}{e.confirmBy}: {e.confirm.map((c, i) => <Fragment key={c.url}>{i > 0 && ', '}<a href={c.url}>{c.label}</a></Fragment>)}</span>}
      {e.ifNeededUrl && <>{' · '}Why it may not be needed: <a href={e.ifNeededUrl}>how the winner is decided</a></>}
    </>
  );
}

/** "Only in State House Districts 111 and 112 (part of Miami-Dade County)" */
export function electionArea(e: Election2027): string {
  return `Only in ${e.area}${e.areaDetail ? ` (${e.areaDetail})` : ''}`;
}
