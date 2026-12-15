import { describe, expect, it } from 'vitest';
import { countDailyVisit } from '../lib/daily-visit';

const store = () => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
};

describe('daily visits', () => {
  it('sends new once, then returning on a later local date', () => {
    const storage = store();
    const events: string[] = [];
    const va = (name: string) => events.push(name);

    countDailyVisit({ hostname: 'plainballot.com', storage, send: va, today: '2026-12-15' });
    expect(events).toEqual(['Daily visit new']);
    expect(storage.values.get('bi-last-visit')).toBe('2026-12-15');

    countDailyVisit({ hostname: 'plainballot.com', storage, send: va, today: '2026-12-15' });
    expect(events).toEqual(['Daily visit new']);

    countDailyVisit({ hostname: 'www.plainballot.com', storage, send: va, today: '2026-12-16' });
    expect(events).toEqual(['Daily visit new', 'Daily visit returning']);
    expect(storage.values.get('bi-last-visit')).toBe('2026-12-16');
  });

  it('sends nothing on a non-production host', () => {
    const events: string[] = [];
    countDailyVisit({
      hostname: 'plainballot-git-main.vercel.app',
      storage: store(),
      send: (name) => events.push(name),
      today: '2026-12-15',
    });
    expect(events).toEqual([]);
  });

  it('does not throw when localStorage is blocked', () => {
    const storage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(() => countDailyVisit({
      hostname: 'plainballot.com',
      storage,
      send: () => undefined,
      today: '2026-12-15',
    })).not.toThrow();
  });
});
