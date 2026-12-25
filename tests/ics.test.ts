import { describe, expect, it } from 'vitest';
import { ELECTIONS_2027 } from '../lib/elections-2027';
import { electionIcs } from '../lib/ics';
import { nextVote } from '../lib/next-vote';
import type { UpcomingElection } from '../lib/types';

/** Every card a voter could be shown: each entry's own area, and a state-only address. */
const cards = (): UpcomingElection[] => {
  const by = new Map<string, UpcomingElection>();
  for (const e of ELECTIONS_2027) {
    // Some states show nothing until both legislative districts are known.
    for (const keys of [[`${e.state}/state`, `${e.state}/sldu-1`, `${e.state}/sldl-1`, ...(e.districts ?? [])], [`${e.state}/state`], [`${e.state}/state`, ...(e.districts ?? [])]]) {
      for (const c of nextVote(keys.map((key) => ({ key, label: key })), '2026-12-24').elections) by.set(`${c.state} ${c.date} ${c.name} ${c.place} ${c.match}`, c);
    }
  }
  return [...by.values()];
};

/** Undoes line folding and splits a file into its lines, failing on anything RFC 5545 forbids. */
function lines(ics: string): string[] {
  expect(ics.endsWith('\r\n')).toBe(true);
  expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/); // 3.1: lines end in CRLF only
  const raw = ics.slice(0, -2).split('\r\n');
  for (const l of raw) {
    expect(l.length).toBeGreaterThan(0);
    expect(new TextEncoder().encode(l).length, l).toBeLessThanOrEqual(75); // 3.1
    expect(l).not.toMatch(/[\u0000-\u0008\u000a-\u001f\u007f]/); // 3.1: no control characters
  }
  return raw.join('\r\n').replace(/\r\n[ \t]/g, '').split('\r\n');
}

describe('calendar file, against RFC 5545', () => {
  const now = new Date('2026-12-24T18:30:15.123Z');

  it('is well formed for every election we can show', () => {
    const all = cards();
    expect(all.length).toBeGreaterThanOrEqual(ELECTIONS_2027.length);
    for (const c of all) {
      const out = lines(electionIcs(c, now));
      expect(out.slice(0, 4)).toEqual(['BEGIN:VCALENDAR', 'VERSION:2.0', expect.stringMatching(/^PRODID:.+/), 'BEGIN:VEVENT']); // 3.6, 3.7
      expect(out.slice(-2)).toEqual(['END:VEVENT', 'END:VCALENDAR']);
      const props = out.slice(4, -2).map((l) => /^([A-Z-]+)((?:;[A-Z-]+=[^;:]+)*):(.*)$/.exec(l));
      expect(props.every(Boolean), out.join('\n')).toBe(true);
      const names = props.map((m) => m![1]);
      expect(new Set(names).size).toBe(names.length); // 3.6.1: each of these at most once
      for (const need of ['UID', 'DTSTAMP', 'DTSTART']) expect(names).toContain(need);
      const get = (name: string) => props.find((m) => m![1] === name)!;

      expect(get('DTSTAMP')[3]).toBe('20261224T183015Z'); // 3.8.7.2: UTC
      expect([get('DTSTART')[2], get('DTEND')[2]]).toEqual([';VALUE=DATE', ';VALUE=DATE']); // 3.6.1: same type
      expect(get('DTSTART')[3]).toBe(c.date.replaceAll('-', ''));
      const [y, m, d] = c.date.split('-').map(Number);
      expect(get('DTEND')[3]).toBe(new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10).replaceAll('-', '')); // the day after, not included
      expect(() => new URL(get('URL')[3])).not.toThrow(); // 3.3.13
      expect(get('URL')[3]).toMatch(/^https:\/\/[\x21-\x7e]+$/);
      expect(get('TRANSP')[3]).toBe('TRANSPARENT');
      for (const text of ['SUMMARY', 'DESCRIPTION']) { // 3.3.11: \ ; , escaped, and only \\ \; \, \n used
        expect(get(text)[3].replace(/\\[\\;,nN]/g, '')).not.toMatch(/[\\;,]/);
      }
    }
  });

  it('gives different elections different IDs, and one election the same ID every time', () => {
    const ids = new Map<string, string>();
    for (const c of cards()) {
      const id = lines(electionIcs(c, now)).find((l) => l.startsWith('UID:'))!;
      const what = `${c.state} ${c.date} ${c.name} ${c.place}`;
      expect(ids.get(id) ?? what, id).toBe(what); // 3.8.4.7
      ids.set(id, what);
      expect(lines(electionIcs(c, new Date('2027-01-01T00:00:00Z')))).toContain(id);
    }
  });

  it('folds a long line between characters, never inside one', () => {
    const [c] = cards();
    const long = { ...c, name: `${'é'.repeat(60)}, 選挙; \\ ${'🗳'.repeat(30)}` };
    const title = lines(electionIcs(long, now)).find((l) => l.startsWith('SUMMARY:'))!;
    expect(title.replace(/\\([\\;,])/g, '$1')).toContain(long.name);
    expect(title).not.toContain('\ufffd');
  });
});
