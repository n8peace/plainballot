import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextVotePanel } from '../components/NextVotePanel';
import { getBallot } from '../lib/ballot';
import { ELECTIONS_2027, type Election2027 } from '../lib/elections-2027';
import { electionIcs } from '../lib/ics';
import { nextVote } from '../lib/next-vote';

const ADDRESS = '4200 Example Ave, Washington, DC 20011';
const census = vi.hoisted(() => ({ districts: [] as { key: string; label: string }[] }));
vi.mock('../lib/address/census', () => ({ locate: vi.fn(async () => ({ matchedAddress: 'MATCHED', state: 'DC', districts: census.districts })) }));
vi.mock('../lib/ballot/positions', () => ({ contestsForDivisions: vi.fn(async () => []) }));
afterEach(() => vi.useRealTimers());

const state = (code: string) => ({ key: `${code}/state`, label: code.toUpperCase() });
const upper = (code: string, n: number, label = `State Senate District ${n}`) => ({ key: `${code}/sldu-${n}`, label });
const lower = (code: string, n: number) => ({ key: `${code}/sldl-${n}`, label: `State House District ${n}` });
const fl = (senate: number, house: number) => [state('fl'), upper('fl', senate), lower('fl', house)];
const dc = (ward: number) => [state('dc'), upper('dc', ward, `Ward ${ward}`)];
const picked = (districts: { key: string; label: string }[], today = '2026-12-23') =>
  nextVote(districts, today).elections.map((e) => `${e.date} ${e.match}${e.districtsOnly ? ' district' : ''}${e.ifNeeded ? ' if-needed' : ''}`);

const FL_SPECIALS = ['2027-01-26 yes district', '2027-04-06 yes district if-needed', '2028-03-21 yes'];
const FL_PPP = ['2028-03-21 yes'];

describe('when do I vote next', () => {
  it('every district election names its district keys, matching the numbers it prints', () => {
    for (const e of ELECTIONS_2027) {
      if (!e.area) expect(e.districts).toBeUndefined();
      else expect(e.districts!.map((k) => k.match(/\d+$/)![0])).toEqual(e.area.match(/\d+/g));
    }
  });

  it.each([
    ['inside Senate 39 only', fl(39, 100), FL_SPECIALS],
    ['inside House 111 only', fl(36, 111), FL_SPECIALS],
    ['inside House 112 only', fl(36, 112), FL_SPECIALS],
    ['outside all three', fl(36, 109), FL_PPP],
    ['a look-alike number in the other chamber', [state('fl'), upper('fl', 11), lower('fl', 39)], FL_PPP],
  ])('Florida, %s', (_name, districts, expected) => expect(picked(districts)).toEqual(expected));

  it('Louisiana, inside and outside each district', () => {
    for (const n of [22, 61, 77, 94, 99, 103]) {
      expect(picked([state('la'), lower('la', n)])).toEqual(['2027-02-06 yes district', '2027-03-13 yes district if-needed', '2027-10-09 yes', '2027-11-20 yes']);
    }
    expect(picked([state('la'), lower('la', 23)])).toEqual(['2027-10-09 yes', '2027-11-20 yes']);
  });

  it('D.C. inside and outside Ward 4, with no date listed twice', () => {
    expect(picked(dc(4))).toEqual(['2027-04-06 yes', '2027-04-06 yes district']);
    for (const ward of [1, 2, 3, 5, 6, 7, 8]) expect(picked(dc(ward))).toEqual(['2027-04-06 yes']);
    expect(nextVote(dc(4), '2026-12-23').elections[1].why).toBe('Your address is in Ward 4.');
  });

  it('says it might apply, and names the districts, when the district is missing', () => {
    const [first] = nextVote([state('fl'), upper('fl', 36)], '2026-12-23').elections;
    expect(first.match).toBe('maybe');
    expect(first.why).toContain('State Senate District 39 and State House Districts 111 and 112');
    expect(first.why).toContain('might apply');
    expect(picked([state('dc')])).toEqual(['2027-04-06 yes', '2027-04-06 maybe district']);
    // Found in the one chamber it uses, so a missing other chamber does not matter.
    expect(picked([state('la'), upper('la', 1)])[0]).toBe('2027-02-06 maybe district');
  });

  it('lists the day before and the day of, and drops the day after', () => {
    for (const [today, days] of [['2027-01-25', 1], ['2027-01-26', 0]] as const) {
      expect(nextVote(fl(39, 111), today).elections[0]).toMatchObject({ date: '2027-01-26', daysLeft: days });
    }
    expect(picked(fl(39, 111), '2027-01-27')).toEqual(['2027-04-06 yes district if-needed', '2028-03-21 yes']);
    expect(picked(dc(4), '2027-04-07')).toEqual([]);
  });

  it('never says there is no election', () => {
    for (const [districts, status] of [[[state('tx')], 'none'], [[], 'unknown-place']] as const) {
      const next = nextVote([...districts], '2026-12-23');
      expect(next.status).toBe(status);
      const html = renderToStaticMarkup(createElement(NextVotePanel, { next }));
      expect(html.toLowerCase()).toContain('check with your local election office');
      expect(html.toLowerCase()).not.toContain('no election');
      expect(html).toContain('https://www.usa.gov/state-election-office');
    }
  });

  it('shows the date, days left, why, both sources, and the election page', () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
    const next = nextVote(fl(36, 111));
    const html = renderToStaticMarkup(createElement(NextVotePanel, { next }));
    for (const words of ['Tuesday, January 26, 2027', '34 days left.', 'Your address is in State House District 111.', 'href="/elections/2027/florida-special-election"', 'https://dos.fl.gov/elections/for-voters/special-elections/', 'eo-26-257-hd-111.pdf', 'Add to calendar', '(if needed)', 'party registration']) {
      expect(html).toContain(words);
    }
    // Only the voter's own district order.
    expect(html).not.toContain('eo-26-234.pdf');
    expect(html).not.toContain('eo-26-258-hd-112.pdf');
  });

  it('makes an all-day calendar file with nothing about the voter', () => {
    const [wide, ward] = nextVote(dc(4), '2026-12-23').elections.map((e) => electionIcs(e, new Date('2026-12-23T17:00:00Z')));
    const text = ward.replace(/\r\n /g, '');
    expect(text).toContain('DTSTART;VALUE=DATE:20270406\r\nDTEND;VALUE=DATE:20270407\r\n');
    expect(text).toContain('SUMMARY:District of Columbia Special Election\r\n');
    expect(text).toContain('DESCRIPTION:Check the official page\\, because dates can change: https://dcboe.org/');
    expect(text).not.toMatch(/ward|address|LOCATION|GEO:/i);
    for (const line of ward.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(wide.match(/^UID:.*$/m)![0]).not.toBe(ward.match(/^UID:.*$/m)![0]);
    const end = nextVote(fl(39, 111), '2027-04-06').elections[0];
    expect(electionIcs(end)).toContain('SUMMARY:Florida Special Election (if needed)');
  });

  it('adds only a field to the ballot, with no address in it, and logs nothing', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
    const logs = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m));
    census.districts = dc(4);
    const ballot = await getBallot(ADDRESS);
    expect(ballot.contests.length).toBeGreaterThan(0);
    expect(ballot.nextVote!.elections).toHaveLength(2);
    expect(JSON.stringify(ballot.nextVote)).not.toMatch(/4200|Example Ave|20011|MATCHED/);
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    expect((await getBallot('sample')).nextVote).toBeUndefined();
  });

  it('works from any list: a district election with no keys is only ever a maybe', () => {
    const e: Election2027 = { ...ELECTIONS_2027[0], districts: undefined };
    expect(nextVote(fl(39, 111), '2026-12-23', [e]).elections[0].match).toBe('maybe');
  });
});
