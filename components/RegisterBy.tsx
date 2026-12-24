'use client';

// The last day to register, with both documents. A cached page or an open tab must not show it
// after that day, so the reader's own day in Eastern time decides. Then nothing takes its place.
import { useSyncExternalStore } from 'react';
import { electionDay, todayEastern } from '@/lib/next-election';

const never = () => () => {};

export function RegisterBy({ date, sources, builtOn, what, className }: { date: string; sources: { url: string; label: string }[]; builtOn: string; what: 'primary' | 'election'; className?: string }) {
  const day = useSyncExternalStore(never, () => todayEastern(), () => builtOn);
  if (day > date) return null;
  return (
    <p className={className}>
      <b>Register by {electionDay(date)}</b> for this {what}. Sources: {sources.map((s, i) => <span key={s.url}>{i > 0 && ', '}<a href={s.url}>{s.label}</a></span>)}
    </p>
  );
}
