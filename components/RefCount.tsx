'use client';

import { track } from '@vercel/analytics';
import { useEffect } from 'react';
import { countDailyVisit } from '@/lib/daily-visit';
import { countRef } from '@/lib/ref';

/** Counts one visit per page load when the link carried a post tag. Renders nothing. */
export function RefCount() {
  useEffect(() => {
    countRef();
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part, index) => index === 0 ? String(part) : String(part).padStart(2, '0'))
      .join('-');
    let storage: Storage;
    try { storage = localStorage; } catch { return; } // blocked storage: count nothing, never break the page
    countDailyVisit({
      hostname: location.hostname,
      storage,
      today,
      send: (name) => {
        const w = window as unknown as { va?: (...params: unknown[]) => void; vaq?: unknown[][] };
        w.va ??= (...params) => { (w.vaq ??= []).push(params); };
        track(name);
      },
    });
  }, []);
  return null;
}
