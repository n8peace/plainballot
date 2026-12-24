import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextVotePanel } from '../components/NextVotePanel';
import { getBallot } from '../lib/ballot';
import { ELECTIONS_2027, PARTY_LAWS, comingUp, electionTitle, mayNotBeHeld, type Election2027 } from '../lib/elections-2027';
import { electionIcs } from '../lib/ics';
import ElectionPage from '../app/elections/2027/[slug]/page';
import { electionPage, electionPages, pageChanged, pageDescription, pageSlug, pageTitle } from '../lib/election-pages';
import Elections2027 from '../app/elections/2027/page';
import NextBallot from '../app/next-ballot/page';
import { htmlToMarkdown } from '../lib/markdown';
import { STATES } from '../lib/states';
import { problemsWith } from '../scripts/check-2027';
import { checkTerm } from '../scripts/check-terms';
import { countdown } from '../lib/countdown';
import { registerLine } from '../components/RegisterBy';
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
    for (const words of ['Tuesday, January 26, 2027', '34 days left.', 'Your address is in State House District 111.', 'href="/elections/2027/florida-special-election"', 'https://dos.fl.gov/elections/for-voters/special-elections/', 'eo-26-257-hd-111.pdf', 'Add to calendar', '(if needed)']) {
      expect(html).toContain(words);
    }
    // Only the voter's own district order.
    expect(html).not.toContain('eo-26-234.pdf');
    expect(html).not.toContain('eo-26-258-hd-112.pdf');
  });

  it('opens the soonest election, and folds away only what comes after one that surely applies', () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
    const next = nextVote(fl(39, 111));
    const open = (n: typeof next) => renderToStaticMarkup(createElement(NextVotePanel, { next: n })).split('nv-more')[0];
    expect(open(next)).toContain('dateTime="2027-01-26"');
    expect(open(next)).not.toContain('dateTime="2027-04-06"');
    // The deadline comes before the primary's rules.
    expect(open(next).indexOf('Register by')).toBeLessThan(open(next).indexOf('This is a primary.'));
    const unsure = { ...next, elections: next.elections.map((e, i) => (i === 0 ? { ...e, match: 'maybe' as const } : e)) };
    expect(open(unsure)).toContain('dateTime="2027-04-06"');
    expect(open(unsure)).not.toContain('dateTime="2028-03-21"');
  });

  it('makes an all-day calendar file with nothing about the voter', () => {
    const [wide, ward] = nextVote(dc(4), '2026-12-23').elections.map((e) => electionIcs(e, new Date('2026-12-23T17:00:00Z')));
    const text = ward.replace(/\r\n /g, '');
    expect(text).toContain('DTSTART;VALUE=DATE:20270406\r\nDTEND;VALUE=DATE:20270407\r\n');
    expect(text).toContain('SUMMARY:District of Columbia Special Election (some districts only)\r\n');
    expect(text).toContain('DESCRIPTION:Only some districts vote in this. Check the official page\\, because dates can change: https://dcboe.org/');
    expect(text).not.toMatch(/ward|address|LOCATION|GEO:/i);
    for (const line of ward.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(wide.match(/^UID:.*$/m)![0]).not.toBe(ward.match(/^UID:.*$/m)![0]);
    const end = nextVote(fl(39, 111), '2027-04-06').elections[0];
    expect(electionIcs(end)).toContain('SUMMARY:Florida Special Election (if needed)');
    expect(electionIcs(end)).not.toContain('party');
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

  const panel = (today: string, districts = fl(36, 111)) => {
    vi.useFakeTimers({ now: new Date(`${today}T17:00:00Z`), toFake: ['Date'] });
    return renderToStaticMarkup(createElement(NextVotePanel, { next: nextVote(districts) }));
  };
  const page = async (today: string) => {
    vi.useFakeTimers({ now: new Date(`${today}T17:00:00Z`), toFake: ['Date'] });
    return renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: 'florida-special-election' }) } as never));
  };
  const LAW_97 = '0097/Sections/0097.055.html';

  it('the registration deadline is 29 days before the primary, with two documents', () => {
    const e = ELECTIONS_2027.find((x) => x.state === 'fl' && x.date === '2027-01-26')!;
    const day = new Date(`${e.date}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() - 29);
    expect(e.registerBy!.date).toBe(day.toISOString().slice(0, 10));
    expect(e.registerBy!.date).toBe('2026-12-28');
    expect(e.registerBy!.confirm).toHaveLength(2);
    expect(e.registerBy!.confirm[0].snippet).toContain('December 28, 2026');
    expect(e.snippet).toContain(e.registerBy!.confirm[0].snippet);
    expect(e.registerBy!.confirm[1]).toMatchObject({ law: true, snippet: expect.stringContaining('29th day before each election') });
  });

  it('April 6 has its own deadline, 29 days before, with both documents', () => {
    const april = ELECTIONS_2027.find((x) => x.state === 'fl' && x.date === '2027-04-06')!;
    const day = new Date(`${april.date}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() - 29);
    expect(april.registerBy!.date).toBe(day.toISOString().slice(0, 10));
    expect(april.registerBy!.date).toBe('2027-03-08');
    expect(april.snippet).toContain(april.registerBy!.confirm[0].snippet);
    expect(april.registerBy!.confirm[1]).toMatchObject({ law: true });
    expect(panel('2027-03-08')).toContain('Register by Monday, March 8, 2027 for this election.');
    expect(panel('2027-03-09')).toContain('The deadline to register for this election was March 8, 2027.');
    expect(panel('2027-03-09')).not.toContain('Register by');
  });

  const CHANGE = 'A change of party after this date does not count for this primary.';
  const PASSED = 'The deadline to register for this election was December 28, 2026.';

  it.each([['2026-12-23', true], ['2026-12-28', true], ['2026-12-29', false], ['2027-01-26', false]] as const)('on %s, the January deadline is open: %s', (today, open) => {
    const [primary, april] = panel(today).split('class="nv-item"').slice(1);
    expect(primary.includes('Register by Monday, December 28, 2026 for this primary.')).toBe(open);
    expect(primary.includes(PASSED)).toBe(!open);
    expect(primary.includes(CHANGE)).toBe(open);
    expect(primary).toContain(LAW_97);
    expect(april).not.toContain('change of party');
  });

  it('a page read without JavaScript or as Markdown prints the date, never a count or "register by"', async () => {
    for (const today of ['2026-12-23', '2026-12-29']) {
      const html = await page(today);
      for (const text of [words(html), htmlToMarkdown(`<main>${html}</main>`, 'https://plainballot.com/x')]) {
        expect(text).toContain('Registration deadline for this primary: Monday, December 28, 2026.');
        expect(text).toContain('Registration deadline for this election: Monday, March 8, 2027.');
        expect(text).not.toMatch(/register by|days? left|the deadline to register/i);
      }
    }
    expect(registerLine('2026-12-28', null, 'primary')).not.toMatch(/register by/i);
  });

  it('moves the page date the day the deadline comes off', () => {
    const p = electionPage('florida-special-election')!;
    expect(pageChanged(p, '2026-12-28')).toBe('2026-12-23');
    expect(pageChanged(p, '2026-12-29')).toBe('2026-12-29');
  });

  const NOTE = 'This is a primary. Who can vote in it depends on state rules. Ask your election office.';
  const FL_SENTENCE = 'Florida usually limits a primary to voters registered with that party, but opens it to everyone when all candidates for the office are from one party and the winner has no opponent in the general election.';
  const words = (html: string) => html.replace(/<[^>]+>/g, '');

  it('adds Florida’s one-party rule only to a primary for an office, never the presidential one', async () => {
    const items = panel('2026-12-23').split('class="nv-item"').slice(1);
    const [january, , march] = items;
    expect(words(january)).toContain(NOTE);
    expect(words(january)).toContain(FL_SENTENCE);
    expect(january).toMatch(/0101\.021\.html">usually limits<\/a>/);
    expect(january).toMatch(/submenu=3#A6S05">opens it to everyone<\/a>/);
    expect(january).toContain('Later on our list: Tuesday, April 6, 2027 (if needed).');
    expect(words(march)).toContain(NOTE);
    expect(march).not.toMatch(/usually limits|one party|0101\.021|A6S05/);
    const [first, , ppp] = nextVote(fl(36, 111), '2026-12-23').elections.map((e) => electionIcs(e).replace(/\r\n /g, '').replace(/\\,/g, ','));
    expect(first).toContain(`DESCRIPTION:${NOTE} ${FL_SENTENCE} Only some districts vote in this. Check the official page,`);
    expect(ppp).toContain(`DESCRIPTION:${NOTE} Check the official page,`);
  });

  it('never tells a voter they cannot, or will, vote in a primary: panel, calendar file, pages, and Markdown', async () => {
    const never = /can vote only|cannot vote|can't vote|not every voter|you (can )?vote on\b/i;
    const texts: string[] = [];
    for (const today of ['2026-12-23', '2027-01-27']) {
      for (const code of Object.keys(STATES)) {
        const districts = code === 'fl' ? fl(36, 111) : [state(code)];
        texts.push(words(panel(today, districts)), ...nextVote(districts, today).elections.map((e) => electionIcs(e).replace(/\r\n /g, '')));
      }
      for (const p of electionPages()) {
        vi.useFakeTimers({ now: new Date(`${today}T17:00:00Z`), toFake: ['Date'] });
        const html = renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: p.slug }) } as never));
        texts.push(words(html), htmlToMarkdown(`<main>${html}</main>`, p.url));
      }
      texts.push(words(renderToStaticMarkup(createElement(Elections2027))), words(renderToStaticMarkup(createElement(NextBallot))));
    }
    for (const text of texts) expect(text).not.toMatch(never);
    const md = htmlToMarkdown(`<main>${await page('2026-12-23')}</main>`, 'https://plainballot.com/elections/2027/florida-special-election');
    expect(md).toContain('[usually limits](https://www.leg.state.fl.us/');
  });

  it('the weekly check reads each law and deadline, and fails when the words change', async () => {
    const laws = [...PARTY_LAWS, ELECTIONS_2027.find((x) => x.registerBy)!.registerBy!.confirm[1]];
    let changed = false;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      // Two facts can cite one law page.
      const law = laws.filter((l) => l.url === url).map((l) => l.snippet).join(' ');
      const text = law ? law : ELECTIONS_2027.find((x) => x.registerBy)!.registerBy!.confirm[0].snippet;
      return new Response(`<p>${changed && law ? 'Amended.' : text}</p>`, { headers: { 'content-type': 'text/html' } });
    }));
    const primary = ELECTIONS_2027.find((x) => x.state === 'fl')!;
    const registration = async () => (await problemsWith(primary, async () => null, '2026-12-23')).problems.filter((p) => p?.startsWith('registration'));
    for (const law of PARTY_LAWS) expect(await checkTerm({ sourceUrl: law.url, snippet: law.snippet })).toBeNull();
    expect(await registration()).toEqual([]);
    changed = true;
    vi.resetModules();
    const fresh = await import('../scripts/check-2027');
    expect((await fresh.problemsWith(primary, async () => null, '2026-12-23')).problems.join()).toContain('registration "Florida law, section 97.055": snippet not found');
    const terms = await import('../scripts/check-terms');
    for (const law of PARTY_LAWS) expect(await terms.checkTerm({ sourceUrl: law.url, snippet: law.snippet })).toContain('not found');
    vi.unstubAllGlobals();
  });

  it('after the primary, an April-only view has no primary note and no January deadline', async () => {
    const april = panel('2027-01-27').split('class="nv-item"')[1];
    expect(april).toContain('Tuesday, April 6, 2027');
    expect(april).not.toContain('This is a primary.');
    expect(april).toContain('for this election.');
    expect(await page('2027-01-27')).not.toMatch(/This is a primary|December 28, 2026/);
  });

  it('puts the same sentence on every primary, on its page too', async () => {
    for (const e of ELECTIONS_2027.filter((x) => /primary/i.test(x.name))) {
      vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
      const html = renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: pageSlug(e) }) } as never));
      expect(words(html), `${e.state} ${e.date}`).toContain(NOTE);
    }
    for (const code of ['al', 'ca', 'il', 'ky', 'la', 'ms', 'nj', 'nv', 'pa', 'vt']) {
      expect(nextVote([state(code), ...(code === 'la' ? [lower('la', 23)] : [])], '2026-12-23').elections.filter((e) => /primary/i.test(e.name)).map((e) => e.party), code)
        .toEqual(expect.arrayContaining([{ note: NOTE, rule: [] }]));
    }
    expect(nextVote([state('va')], '2026-12-23').elections[0].party).toBeNull();
  });

  it('treats every runoff as "if needed", and never calls one over that may not have been held', async () => {
    const ms = (today: string) => nextVote([state('ms')], today).elections;
    expect(ms('2027-08-01').map((e) => [e.date, e.ifNeeded])).toEqual([['2027-08-03', false], ['2027-08-31', true], ['2027-11-02', false], ['2027-11-30', true]]);
    const runoffs = ELECTIONS_2027.filter((e) => /runoff/i.test(e.name));
    expect(runoffs.map(electionTitle)).toEqual(['Primary Runoff Election (if needed)', 'General Runoff Election (if needed)']);
    expect(runoffs.every((e) => e.ifNeeded === undefined)).toBe(true); // no official words say "if necessary"
    expect(words(panel('2027-08-01', [state('ms')]))).toContain('Tuesday, August 31, 2027 (if needed)');
    expect(electionIcs(ms('2027-08-01')[1])).toContain('SUMMARY:Mississippi Primary Runoff Election (if needed)');
    expect(pageDescription(electionPage('mississippi')!)).toContain('August 31 (if needed)');
    expect(pageDescription(electionPage('mississippi')!)).toContain('November 30 (if needed)');
    expect(comingUp('2027-11-21', runoffs)!.text).toContain('(if needed)');
    for (const e of ELECTIONS_2027.filter(mayNotBeHeld)) expect(countdown(e.date, mayNotBeHeld(e), '2027-12-01')).toMatch(/^This date has passed\./);
    vi.useFakeTimers({ now: new Date('2027-12-01T17:00:00Z'), toFake: ['Date'] });
    const html = words(renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: 'mississippi' }) } as never)));
    expect(html.match(/This election is over/g)).toHaveLength(2); // the primary and the general
    expect(html.match(/This date has passed/g)).toHaveLength(2);
  });

  it('gives each calendar button and file its own name, and says who the date is for', () => {
    const html = panel('2026-12-23', dc(4));
    const names = [...html.matchAll(/aria-label="(Add to calendar[^"]*)"/g)].map((m) => m[1]);
    expect(names).toEqual([
      'Add to calendar: District of Columbia Special Election, Tuesday, April 6, 2027',
      'Add to calendar: District of Columbia Special Election (some districts only), Tuesday, April 6, 2027',
    ]);
    const text = (districts: { key: string; label: string }[]) => electionIcs(nextVote(districts, '2026-12-23').elections[1]).replace(/\r\n /g, '');
    expect(text(dc(4))).toContain('SUMMARY:District of Columbia Special Election (some districts only)');
    expect(text(dc(4))).toContain('Only some districts vote in this.');
    expect(text(dc(4))).not.toContain('might apply');
    expect(text([state('dc')])).toContain('This might apply to you');
  });

  it('keeps page titles to 60, and never names two links beside each other the same', async () => {
    for (const p of electionPages()) {
      expect(pageTitle(p).length, p.slug).toBeLessThanOrEqual(60);
      if (p.slug.endsWith('-special-election')) expect(pageTitle(p)).toMatch(/special/i);
      expect(pageTitle(p)).toContain('2027');
      expect(pageTitle(p)).toMatch(new RegExp(p.code === 'dc' ? 'D\\.C\\.' : STATES[p.code]));
    }
    vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
    const ky = renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: 'kentucky' }) } as never));
    for (const html of [ky, renderToStaticMarkup(createElement(Elections2027))]) {
      expect(html).toContain('>elect.ky.gov (list of offices)</a>');
    }
  });
});
