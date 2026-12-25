import { describe, expect, it } from 'vitest';
import { deadlineText, openDeadlines, soonestDeadlines } from '../lib/deadlines';
import { ELECTIONS_2027, changed2027 } from '../lib/elections-2027';
import { electionIcs } from '../lib/ics';
import { nextVote } from '../lib/next-vote';

const WHERE = 'the Florida Special Primary Election, only in State Senate District 39 and State House Districts 111 and 112, part of Miami-Dade County';
const on = (today: string) => soonestDeadlines(openDeadlines('2026-12-25'), today);

describe('registration deadlines', () => {
  it('shows Florida through December 28, with its districts and page', () => {
    for (const today of ['2026-12-25', '2026-12-28']) {
      const [d, ...rest] = on(today);
      expect(rest).toEqual([]);
      expect(d).toMatchObject({ state: 'fl', date: '2026-12-28', where: WHERE, href: '/elections/2027/florida-special-election' });
      expect(deadlineText(d, today)).toBe(`Register by Monday, December 28, 2026 for ${WHERE}.`);
      expect(deadlineText(d, null)).toBe(`Registration deadline for ${WHERE}: Monday, December 28, 2026.`);
    }
  });

  it('drops it the day after, from a page built before, and moves to the next confirmed one', () => {
    expect(on('2026-12-29').map((d) => [d.state, d.date])).toEqual([['ok', '2027-01-15']]);
    expect(on('2026-12-29')[0].where).toBe('the Oklahoma Board of Education Primary and Special Elections, only where an area has a contest that day');
  });

  it('comes only from confirmed registerBy dates, so an election without one never gets a date', () => {
    const dated = ELECTIONS_2027.filter((e) => e.registerBy);
    expect(openDeadlines('2026-12-25')).toHaveLength(dated.length);
    expect(openDeadlines('2026-12-25', ELECTIONS_2027.filter((e) => !e.registerBy))).toEqual([]);
  });

  it('gives Wisconsin’s first cutoff with the ways to register after it', () => {
    const [d] = soonestDeadlines(openDeadlines('2027-01-16'), '2027-01-16');
    expect([d.state, d.date]).toEqual(['wi', '2027-01-27']);
    expect(d.later).toContain('through Friday, February 12, or at your polling place on Election Day.');
  });

  it('marks the pages changed the day after a deadline', () => {
    expect(changed2027('fl', '2026-12-29')).toBe('2026-12-29');
  });

  it('puts the date in the calendar file of a voter in one of the districts', () => {
    const [e] = nextVote([{ key: 'fl/sldu-39', label: 'State Senate District 39' }], '2026-12-25').elections;
    expect(electionIcs(e).replace(/\r\n /g, '')).toContain('Registration deadline: Monday\\, December 28\\, 2026.');
  });
});
