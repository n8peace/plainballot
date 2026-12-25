'use client';

// The registration deadline, with its documents. A page built earlier, read without JavaScript or
// as Markdown, prints only the date, which stays true. In a browser the reader's own day in Eastern
// time says whether it is still open.
import { useToday } from '@/components/useToday';
import { electionDay, todayEastern } from '@/lib/next-election';

const longDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** `today` is null where the reader's day is unknown. */
export function registerLine(date: string, today: string | null, what: 'primary' | 'election'): string {
  if (!today) return `Registration deadline for this ${what}: ${electionDay(date)}.`;
  if (today > date) return `The deadline to register for this election was ${longDate(date)}.`;
  return `Register by ${electionDay(date)} for this ${what}.`;
}

export function RegisterBy({ date, sources, partyChange, laterRegistration, what, live, className }: {
  date: string;
  sources: { url: string; label: string }[];
  partyChange?: { text: string; url: string } | null;
  laterRegistration?: { text: string; url: string } | null;
  what: 'primary' | 'election';
  /** True where this only renders in the reader's browser. */
  live?: boolean;
  className?: string;
}) {
  const today = useToday(live ? todayEastern() : null);
  const open = !today || today <= date;
  return (
    <p className={className}>
      <b>{registerLine(date, today, what)}</b>
      {open && partyChange && <> <a href={partyChange.url}>{partyChange.text}</a></>}
      {!open && !laterRegistration && ' Ask your election office whether you can still register.'}
      {laterRegistration && <> <a href={laterRegistration.url}> {laterRegistration.text}</a></>}
      {' '}Sources: {sources.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url}>{s.label}</a></span>)}
    </p>
  );
}
