import { describe, expect, it, vi } from 'vitest';
import { SAMPLE_BALLOT } from '../lib/ballot/sample';
import { getBallot } from '../lib/ballot';
import { sampleBallotHeader } from '../lib/sample-ballot-header';

describe('sample ballot header', () => {
  it('tells API readers whether the election has passed', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-03T17:00:00Z'), toFake: ['Date'] });
    expect((await getBallot('sample')).electionPassed).toBe(false);

    vi.setSystemTime(new Date('2026-11-04T17:00:00Z'));
    expect((await getBallot('sample')).electionPassed).toBe(true);
  });

  it('labels a past election as an example and points to the next election', () => {
    const header = sampleBallotHeader(SAMPLE_BALLOT, '2026-12-06');

    expect(header.label).toBe('Sample ballot');
    expect(header.example).toBe('Example election: Tuesday, November 3, 2026. Fictional candidates.');
    expect(`${header.label} ${header.example}`).not.toContain('General Election');
    expect(header.next).toEqual({
      text: 'Coming up: Florida Special Primary Election on Tuesday, January 26, 2027, only in State Senate District 39 and State House Districts 111 and 112. Some places vote sooner, so check with your local election office.',
      href: '/elections/2027',
      linkText: 'See 2027 elections',
    });
  });

  it('keeps an upcoming election through its day and removes it the day after', () => {
    const text = (today: string) => sampleBallotHeader(SAMPLE_BALLOT, today).next?.text;
    expect(text('2027-01-26')).toContain('Florida Special Primary Election on Tuesday, January 26, 2027');
    expect(text('2027-01-27')).toContain('Louisiana Special Legislative Primary Election on Saturday, February 6, 2027, only in State Senate District 22 and State House Districts 22, 61, 77, 94, 99, and 103.');
    expect(text('2027-02-07')).toContain('elections in Oklahoma (only where an area has a contest) and Washington (only where an area has a contest) on Tuesday, February 9, 2027');
    expect(text('2027-02-10')).toContain('Wisconsin Spring Primary (if needed) on Tuesday, February 16, 2027, only where an area has a contest that day');
    expect(text('2027-02-17')).toContain('Illinois District Council Election on Tuesday, February 23, 2027, only in Chicago');
    expect(text('2027-02-24')).toContain('Vermont Town Meeting Day on Tuesday, March 2, 2027, only where an area has a contest that day');
    expect(text('2027-03-03')).toContain('elections in Phoenix, Council District 2 or 4 in Arizona, New Hampshire (only where an area has a contest), Oregon (only where an area has a contest), and Purcellville in Virginia on Tuesday, March 9, 2027');
    expect(text('2027-03-10')).toContain('Louisiana Special Legislative General Election (if needed) on Saturday, March 13, 2027, only in');
    expect(text('2027-03-14')).toContain('Virginia Special Election on Tuesday, March 16, 2027, only in Spotsylvania County, Chancellor District');
    // Several places on one day: named local areas stay named, and a special is only "if needed" in its own place.
    for (const today of ['2027-03-17', '2027-04-06']) {
      expect(text(today)).toContain('Coming up: elections in Denver in Colorado, the District of Columbia, parts of Florida (if needed), Chicago in Illinois (if needed), Missouri (only where an area has a contest), Oklahoma, Washington County in Virginia, and Wisconsin on Tuesday, April 6, 2027.');
    }
    expect(text('2027-04-07')).toContain('Texas Local Elections on Saturday, May 1, 2027, only where an area has a contest that day');
    expect(text('2027-05-02')).toContain('elections in Indiana (only where an area has a contest), Michigan (only where an area has a contest), and Ohio (only where an area has a contest) on Tuesday, May 4, 2027');
    expect(text('2027-05-05')).toContain('elections in Idaho (only where an area has a contest), Kentucky, Oregon (only where an area has a contest), and Pennsylvania on Tuesday, May 18, 2027');
  });

  it('moves on to 2028 when 2027 is done, with no 2027 link', () => {
    const next = sampleBallotHeader(SAMPLE_BALLOT, '2027-12-01').next;
    expect(next?.text).toContain('Nevada Presidential Preference Primary Election on Tuesday, February 1, 2028');
    expect(next?.href).toBeUndefined();
  });
});
