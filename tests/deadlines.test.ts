import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RegisterBy } from '../components/RegisterBy';
import { botCheck, fetchSource } from '../scripts/check-next-elections';
import { deadlineText, deadlineZone, openDeadlines, soonestDeadlines } from '../lib/deadlines';
import { ELECTIONS_2027, changed2027 } from '../lib/elections-2027';
import { electionIcs } from '../lib/ics';
import { nextVote } from '../lib/next-vote';

const WHERE = 'Only in State Senate District 39 and State House Districts 111 and 112 (part of Miami-Dade County, Florida)';
const NOON = new Date('2026-12-25T17:00:00Z');
const on = (at: string) => soonestDeadlines(openDeadlines(NOON), new Date(at));
const entry = (state: string, date: string) => ELECTIONS_2027.find((e) => e.state === state && e.date === date)!;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** The paragraph a reader sees at that moment, as words. */
function shown(state: string, date: string, at: string): string {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(at));
  const e = entry(state, date);
  const r = e.registerBy!;
  return renderToStaticMarkup(createElement(RegisterBy, { date: r.date, zone: deadlineZone(e), cutoff: r.cutoff, guide: r.guide, otherDeadline: r.otherDeadline, method: r.method, calendarUnconfirmed: r.calendarUnconfirmed, sources: [], partyChange: r.partyChange, laterRegistration: r.laterRegistration, what: 'election', live: true }))
    .replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, '’').replace(/\s+/g, ' ').replace(/ Sources:.*$/, '').trim();
}

describe('registration deadlines', () => {
  it('leads with the place', () => {
    const [d, ...rest] = on('2026-12-25T17:00:00Z');
    expect(rest).toEqual([]);
    expect(d).toMatchObject({ state: 'fl', date: '2026-12-28', href: '/elections/2027/florida-special-election' });
    expect(deadlineText(d, true)).toBe(`${WHERE}: register by Monday, December 28, 2026 for the January 26 special primary.`);
    expect(deadlineText(d, false)).toBe(`${WHERE}. Registration deadline for the January 26 special primary: Monday, December 28, 2026.`);
    expect(deadlineText(on('2026-12-29T17:00:00Z')[0], true)).toBe('Only in State Senate District 22 and State House Districts 22, 61, 77, 94, 99, and 103, Louisiana: register by Wednesday, January 6, 2027 for the February 6 special legislative primary.');
    expect(deadlineText(on('2027-01-07T17:00:00Z')[0], true)).toBe('Only where an area has a contest, in Oklahoma: register by Friday, January 15, 2027 for the February 9 board of education primary and special elections.');
  });

  // Each state's own midnight, one minute either side, for a visitor whose clock is in Tokyo.
  it.each([
    ['fl', '2026-12-28', '2026-12-29T05:00:00Z'],
    ['ok', '2027-01-15', '2027-01-16T06:00:00Z'],
    ['wi', '2027-01-27', '2027-01-28T06:00:00Z'],
    ['wa', '2027-02-01', '2027-02-02T08:00:00Z'],
    ['or', '2027-02-16', '2027-02-17T08:00:00Z'],
  ])('ends the %s day of %s at its own midnight', (state, date, midnight) => {
    vi.stubEnv('TZ', 'Asia/Tokyo');
    const open = (at: number) => soonestDeadlines(openDeadlines(NOON).filter((d) => d.state === state), new Date(at)).map((d) => d.date);
    const t = Date.parse(midnight);
    expect(open(t - 60_000)).toContain(date);
    expect(open(t + 60_000)).not.toContain(date);
    expect(openDeadlines(new Date(t - 60_000)).some((d) => d.state === state && d.date === date)).toBe(true);
  });

  it('keeps Oklahoma’s words through its midnight and changes them after', () => {
    expect(shown('ok', '2027-02-09', '2027-01-16T05:59:00Z')).toBe('Register by Friday, January 15, 2027 for this election.');
    expect(shown('ok', '2027-02-09', '2027-01-16T06:01:00Z')).toBe('The deadline to register for this election was January 15, 2027. Ask your election office whether you can still register.');
  });

  it('shows Florida registration help only through its deadline and the mail-ballot date through its own deadline', () => {
    const beforeRegistration = shown('fl', '2027-01-26', '2026-12-29T04:59:00Z');
    expect(beforeRegistration).toContain('Online applications are accepted until 11:59 p.m. Eastern that day, according to the Broward County elections office.');
    expect(beforeRegistration).toContain('How to register: Online at RegisterToVoteFlorida.gov By mail In person at your county Supervisor of Elections office Or at a tax collector’s office that issues driver licenses');
    expect(beforeRegistration).toContain('Last day to ask for a mail ballot to be sent to you: Thursday, January 14, 2027.');

    const afterRegistration = shown('fl', '2027-01-26', '2026-12-29T05:01:00Z');
    expect(afterRegistration).not.toMatch(/Online applications|How to register|RegisterToVoteFlorida/);
    expect(afterRegistration).toContain('Last day to ask for a mail ballot to be sent to you: Thursday, January 14, 2027.');

    expect(shown('fl', '2027-01-26', '2027-01-15T04:59:00Z')).toContain('Last day to ask for a mail ballot to be sent to you: Thursday, January 14, 2027.');
    expect(shown('fl', '2027-01-26', '2027-01-15T05:01:00Z')).not.toContain('Last day to ask for a mail ballot');
  });

  it('uses the dates Louisiana publishes, not a count back from the law, which lands a day late', () => {
    for (const [election, inPerson, online] of [
      ['2027-02-06', '2027-01-06', '2027-01-16'],
      ['2027-03-13', '2027-02-10', '2027-02-20'],
    ] as const) {
      const r = entry('la', election).registerBy!;
      expect(r).toMatchObject({ date: inPerson, method: 'in person or by mail', laterRegistration: { date: online } });
      expect(r.calendarUnconfirmed).toBeUndefined();
      expect(r.confirm.map((c) => c.url)).toEqual(expect.arrayContaining([expect.stringContaining('sos.la.gov/elections-voting'), expect.stringContaining('elections-calendar-2027.pdf')]));
      expect(new Date(`${online}T12:00:00Z`).getUTCDay()).toBe(6);
    }

    const beforeFirst = shown('la', '2027-02-06', '2027-01-07T05:59:00Z');
    expect(beforeFirst).toContain('Register in person or by mail by Wednesday, January 6, 2027 for this election.');
    expect(beforeFirst).toContain('Applications through the state’s online system close Saturday, January 16, 2027.');
    const afterFirst = shown('la', '2027-02-06', '2027-01-07T06:01:00Z');
    expect(afterFirst).toContain('The deadline to register in person or by mail for this election was January 6, 2027.');
    expect(afterFirst).toContain('Applications through the state’s online system close Saturday, January 16, 2027.');
    expect(shown('la', '2027-02-06', '2027-01-17T06:01:00Z')).toContain('The deadline for applications through the state’s online system was January 16, 2027.');

    const march = shown('la', '2027-03-13', '2027-02-11T05:59:00Z');
    expect(march).toContain('Register in person or by mail by Wednesday, February 10, 2027 for this election.');
    expect(march).toContain('Applications through the state’s online system close Saturday, February 20, 2027.');
    expect(shown('la', '2027-03-13', '2027-02-11T06:01:00Z')).toContain('The deadline to register in person or by mail for this election was February 10, 2027.');
    expect(shown('la', '2027-03-13', '2027-02-21T06:01:00Z')).toContain('The deadline for applications through the state’s online system was February 20, 2027.');
  });

  it('says what comes after the date in Virginia and North Carolina', () => {
    const va = 'After that, you can still register in person through Election Day and vote using a provisional ballot.';
    const nc = 'After that, you may still be able to register and vote during early voting, if it is offered for this election. A change of party does not count then.';
    for (const e of ELECTIONS_2027.filter((x) => x.registerBy && ['va', 'nc'].includes(x.state))) {
      expect(e.registerBy!.laterRegistration!.text).toBe(e.state === 'va' ? va : nc);
      expect(e.registerBy!.laterRegistration!.also!.length).toBeGreaterThan(0);
    }
    expect(shown('va', '2027-03-09', '2027-02-27T06:00:00Z')).toBe(`The deadline to register for this election was February 26, 2027. ${va}`);
    expect(shown('nc', '2027-09-14', '2027-08-21T06:00:00Z')).toBe(`The deadline to register for this election was August 20, 2027. ${nc}`);
  });

  it('gives Wisconsin’s first cutoff with its times and the ways to register after it', () => {
    const [d] = on('2027-01-16T17:00:00Z');
    expect([d.state, d.date]).toEqual(['wi', '2027-01-27']);
    expect(d.cutoff).toContain('Online by 11:59 p.m. Central time, or mailed and postmarked that day.');
    expect(d.later).toContain('through Friday, February 12, or at your polling place on Election Day.');
  });

  it('comes only from confirmed registerBy dates, so an election without one never gets a date', () => {
    expect(openDeadlines(NOON)).toHaveLength(ELECTIONS_2027.filter((e) => e.registerBy && !e.registerBy.calendarUnconfirmed).length);
    expect(openDeadlines(NOON, ELECTIONS_2027.filter((e) => !e.registerBy))).toEqual([]);
    for (const e of ELECTIONS_2027.filter((x) => x.deadlineUnconfirmed)) expect(e.registerBy).toBeUndefined();
    expect(ELECTIONS_2027.filter((x) => x.deadlineUnconfirmed).map((x) => `${x.state} ${x.date}`)).toEqual(['il 2027-02-23', 'il 2027-04-06']);
  });

  it('marks the pages changed the day after a deadline', () => {
    expect(changed2027('fl', '2026-12-29')).toBe('2026-12-29');
    expect(changed2027('fl', '2027-01-15')).toBe('2027-01-15');
    expect(changed2027('la', '2027-01-17')).toBe('2027-01-17');
  });

  it('puts the date in the calendar file of a voter in one of the districts', () => {
    const [e] = nextVote([{ key: 'fl/sldu-39', label: 'State Senate District 39' }], '2026-12-25').elections;
    expect(electionIcs(e).replace(/\r\n /g, '')).toContain('Registration deadline: Monday\\, December 28\\, 2026.');
  });
});

describe('a page that is a wall', () => {
  const walls = [
    '<title>Just a moment...</title>',
    '<title>Radware Bot Manager Captcha</title>',
    '<title>Access Denied</title>',
    '<html><script src="/_Incapsula_Resource?x=1"></script>Request unsuccessful.</html>',
    '<script>window.awsWafCookieDomainList = []</script>',
  ];
  it('is a refusal that needs a person, even when our words are on it', async () => {
    for (const wall of walls) {
      expect(botCheck(wall), wall).toBeTruthy();
      vi.stubGlobal('fetch', async () => new Response(wall, { headers: { 'content-type': 'text/html' } }));
      await expect(fetchSource('https://example.gov')).rejects.toThrow(/bot check page, needs a person/);
    }
  });

  it('is not a page with words of its own', () => {
    expect(botCheck(`<title>Special Elections</title><script src="/_Incapsula_Resource"></script>${'<p>Deadline to register.</p>'.repeat(60)}`)).toBeNull();
  });
});
