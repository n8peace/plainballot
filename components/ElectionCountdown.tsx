'use client';

import { useSyncExternalStore } from 'react';
import { countdown } from '@/lib/countdown';
import { electionIsOver, todayEastern } from '@/lib/next-election';

const never = () => () => {};

/** Days left are counted in the reader's browser only, so a cached page never shows an old count.
 *  A passed election never comes back, so the server (whose day is `builtOn`) may say that much. */
export function ElectionCountdown({ date, ifNeeded, builtOn }: { date: string; ifNeeded?: boolean; builtOn: string }) {
  const readersDay = useSyncExternalStore(never, () => todayEastern(), () => null);
  const day = readersDay ?? (electionIsOver(date, builtOn) ? builtOn : null);
  return day && <p className="pp-meta">{countdown(date, !!ifNeeded, day)}</p>;
}
