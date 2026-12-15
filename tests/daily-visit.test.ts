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
  it.each([
    [null, '2026-12-15', 'Daily visit new'],
    ['2026-12-14', '2026-12-15', 'Daily visit returning'],
    ['2026-12-08', '2026-12-15', 'Daily visit returning'],
    ['2026-12-07', '2026-12-15', 'Daily visit new'],
    ['2026-11-15', '2026-12-15', 'Daily visit new'],
    ['not-a-date', '2026-12-15', 'Daily visit new'],
    ['2026-12-16', '2026-12-15', 'Daily visit new'],
    ['2026-12-28', '2027-01-03', 'Daily visit returning'],
  ])('classifies a %s to %s visit as %s', (lastVisit, today, expected) => {
    const storage = store();
    const events: string[] = [];
    if (lastVisit) storage.setItem('bi-last-visit', lastVisit);

    countDailyVisit({ hostname: 'plainballot.com', storage, send: (name) => events.push(name), today });

    expect(events).toEqual([expected]);
    expect(storage.values.get('bi-last-visit')).toBe(today);
  });

  it('sends nothing for another visit on the same local date', () => {
    const storage = store();
    const events: string[] = [];
    storage.setItem('bi-last-visit', '2026-12-15');

    countDailyVisit({
      hostname: 'www.plainballot.com',
      storage,
      send: (name) => events.push(name),
      today: '2026-12-15',
    });

    expect(events).toEqual([]);
    expect(storage.values.get('bi-last-visit')).toBe('2026-12-15');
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
