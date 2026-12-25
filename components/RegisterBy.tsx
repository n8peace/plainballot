'use client';

// The registration deadline, with its documents. A page built earlier, read without JavaScript or
// as Markdown, prints only the date, which stays true. In a browser the day in the state's own time zone
// says whether it is still open.
import { useHour } from '@/components/useToday';
import { electionDay } from '@/lib/next-election';
import { dayAtHour, utcHour } from '@/lib/state-time';

const longDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** `today` is null where the reader's day is unknown. */
export function registerLine(date: string, today: string | null, what: 'primary' | 'election', method?: string): string {
  if (!today) return `Registration deadline${method ? ` ${method}` : ''} for this ${what}: ${electionDay(date)}.`;
  if (today > date) return `The deadline to register${method ? ` ${method}` : ''} for this election was ${longDate(date)}.`;
  return `Register${method ? ` ${method}` : ''} by ${electionDay(date)} for this ${what}.`;
}

export function RegisterBy({ date, zone, cutoff, guide, otherDeadline, method, calendarUnconfirmed, sources, partyChange, laterRegistration, what, live, className }: {
  date: string;
  /** Whose midnight ends that day. */
  zone: string;
  cutoff?: { text: string; source?: { text: string; url: string } | null } | null;
  guide?: { source: { url: string; label: string }; options: { text: string; url?: string }[] } | null;
  otherDeadline?: { date: string; text: string; url: string } | null;
  method?: string | null;
  calendarUnconfirmed?: { text: string; url: string } | null;
  sources: { url: string; label: string }[];
  partyChange?: { text: string; url: string } | null;
  laterRegistration?: { text: string; url: string; date?: string; passedText?: string } | null;
  what: 'primary' | 'election';
  /** True where this only renders in the reader's browser. */
  live?: boolean;
  className?: string;
}) {
  const hour = useHour(live ? utcHour() : null);
  const today = hour ? dayAtHour(zone, hour) : null;
  const open = !today || today <= date;
  const otherOpen = otherDeadline && (!today || today <= otherDeadline.date);
  const laterText = laterRegistration?.date && today && today > laterRegistration.date
    ? laterRegistration.passedText ?? laterRegistration.text
    : laterRegistration?.text;
  return (
    <div className={className}>
      <p>
        <b>{registerLine(date, today, what, method ?? undefined)}</b>
        {open && cutoff && <> {cutoff.text}{cutoff.source ? <> <a href={cutoff.source.url}>{cutoff.source.text}</a></> : null}</>}
        {open && partyChange && <> <a href={partyChange.url}>{partyChange.text}</a></>}
        {!open && !laterRegistration && ' Ask your election office whether you can still register.'}
        {laterRegistration && <> <a href={laterRegistration.url}> {laterText}</a></>}
        {calendarUnconfirmed && <> <a href={calendarUnconfirmed.url}> {calendarUnconfirmed.text}</a></>}
      </p>
      {open && guide && (
        <div>
          <p>How to register:</p>
          <ul className="pp-register-options">
            {guide.options.map((option) => <li key={option.text}>{option.url ? <a href={option.url}>{option.text}</a> : option.text}</li>)}
          </ul>
          <p>Source: <a href={guide.source.url}>{guide.source.label}</a>.</p>
        </div>
      )}
      {otherOpen && <p><a href={otherDeadline.url}>{otherDeadline.text}</a></p>}
      <p>Sources: {sources.map((s, i) => <span key={`${s.url} ${s.label}`}>{i > 0 && ', '}<a href={s.url}>{s.label}</a></span>)}</p>
    </div>
  );
}
