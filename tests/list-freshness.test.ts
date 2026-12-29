import { describe, expect, it } from 'vitest';
import { goingBlank } from '../scripts/list-freshness';

const list = (checked: string, electionDate = '2027-01-26') => [{ slug: 'a-list', checked, electionDate }];

describe('candidate list freshness', () => {
  it('passes the day after a Monday recheck and fails the day after a missed one', () => {
    expect(goingBlank(list('2027-01-11'), '2027-01-12')).toEqual([]);
    expect(goingBlank(list('2027-01-04'), '2027-01-12')).toHaveLength(1);
  });
  it('catches the shorter limit that starts 21 days out', () => {
    expect(goingBlank(list('2026-12-29'), '2027-01-05')).toHaveLength(1);
    expect(goingBlank(list('2026-12-29'), '2027-01-04')).toEqual([]);
  });
  it('is quiet on a fresh election day and once the election is over', () => {
    expect(goingBlank(list('2027-01-25'), '2027-01-26')).toEqual([]);
    expect(goingBlank(list('2027-01-04'), '2027-01-27')).toEqual([]);
  });
  it('fails when a date is missing', () => {
    expect(goingBlank([{ slug: 'a-list', checked: '2027-01-11' }], '2027-01-12')).toHaveLength(1);
  });
});
