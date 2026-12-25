'use client';

import { useSyncExternalStore } from 'react';
import { todayEastern } from '@/lib/next-election';
import { utcHour } from '@/lib/state-time';

// An open tab is read again when it comes back into view, so the day is read again then.
const onReturn = (changed: () => void) => {
  document.addEventListener('visibilitychange', changed);
  return () => document.removeEventListener('visibilitychange', changed);
};

/** The reader's day in Eastern time. `server` is used where there is no reader yet. */
export function useToday(server: string | null): string | null {
  return useSyncExternalStore(onReturn, () => todayEastern(), () => server);
}

/** The reader's clock to the hour (utcHour), for reading a day in a state's own time zone. */
export function useHour(server: string | null): string | null {
  return useSyncExternalStore(onReturn, () => utcHour(), () => server);
}
