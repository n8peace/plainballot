'use client';

// The soonest registration deadline, read against the day in that state, so a page built earlier
// stops showing it once the day has passed there, with no new build.
import Link from 'next/link';
import { useHour } from '@/components/useToday';
import { deadlineText, soonestDeadlines, type Deadline } from '@/lib/deadlines';
import { STATES } from '@/lib/states';

export function DeadlineLines({ deadlines, builtAt, className, linkClassName, wholeLine }: {
  deadlines: Deadline[];
  /** The hour the page was made (utcHour), used until the reader's own clock is known. */
  builtAt: string;
  className: string;
  linkClassName: string;
  /** Where room is short, the line is its own link to the details. */
  wholeLine?: boolean;
}) {
  const hour = useHour(null);
  const lines = soonestDeadlines(deadlines, new Date(`${hour ?? builtAt}:00:00Z`));
  if (!lines.length) return null;
  return (
    <>
      {lines.map((d) => {
        const words = <><b>{deadlineText(d, !!hour)}</b>{d.cutoff && ` ${d.cutoff}`}{d.later && ` ${d.later}`}</>;
        return (
          <p key={`${d.href} ${d.event}`} className={className}>
            {wholeLine
              ? <Link className={linkClassName} href={d.href}>{words}</Link>
              : <>{words} <Link className={linkClassName} href={d.href}>See the {STATES[d.state]} details</Link></>}
          </p>
        );
      })}
      <p className={className}><Link className={linkClassName} href="/elections/2027">Other places have their own deadlines.</Link></p>
    </>
  );
}
