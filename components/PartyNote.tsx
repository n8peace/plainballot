import { Fragment } from 'react';
import type { UpcomingElection } from '@/lib/types';

/** What to know before counting on a primary, with the state's rule linked to its law. */
export function PartyNote({ party, className }: { party: NonNullable<UpcomingElection['party']>; className?: string }) {
  return (
    <>
      <p className={className ?? 'nv-party'}>{party.note}</p>
      {party.rule.length > 0 && (
        <p className={className}>{party.rule.map((part) => (part.url ? <a key={part.text} href={part.url}>{part.text}</a> : <Fragment key={part.text}>{part.text}</Fragment>))}</p>
      )}
    </>
  );
}
