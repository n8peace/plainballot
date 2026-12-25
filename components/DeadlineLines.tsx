'use client';

// The soonest registration deadline, read against the reader's own day in Eastern time, so a page
// built earlier stops showing it once the day has passed, with no new build.
import Link from 'next/link';
import { useToday } from '@/components/useToday';
import { deadlineText, soonestDeadlines, type Deadline } from '@/lib/deadlines';
import { STATES } from '@/lib/states';

export function DeadlineLines({ deadlines, builtOn, className, linkClassName }: {
  deadlines: Deadline[];
  /** The day the page was made, used until the reader's day is known. */
  builtOn: string;
  className: string;
  linkClassName: string;
}) {
  const today = useToday(null);
  return soonestDeadlines(deadlines, today ?? builtOn).map((d) => (
    <p key={`${d.href} ${d.where}`} className={className}>
      <b>{deadlineText(d, today)}</b>{d.later && ` ${d.later}`} <Link className={linkClassName} href={d.href}>See the {STATES[d.state]} details</Link>
    </p>
  ));
}
