import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextVotePanel } from '../components/NextVotePanel';
import { getBallot } from '../lib/ballot';
import { ELECTIONS_2027, HELD, PARTY_LAWS, comingUp, electionTitle, mayNotBeHeld, type Election2027 } from '../lib/elections-2027';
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
import { electionDay } from '../lib/next-election';
import { registerLine } from '../components/RegisterBy';
import { nextVote } from '../lib/next-vote';

const ADDRESS = '4200 Example Ave, Washington, DC 20011';
const census = vi.hoisted(() => ({ districts: [] as { key: string; label: string }[] }));
vi.mock('../lib/address/census', () => ({ locate: vi.fn(async () => ({ matchedAddress: 'MATCHED', state: 'DC', districts: census.districts })) }));
vi.mock('../lib/ballot/positions', () => ({ contestsForDivisions: vi.fn(async () => []) }));
// Each page render asks git for a date twice, a new process each time: slow, and a timeout on a
// busy machine. tests/page-dates.test.ts covers the real dates.
vi.mock('../lib/page-dates', async (original) => ({ ...(await original<object>()), lastChanged: () => '2026-12-01' }));
afterEach(() => vi.useRealTimers());

const state = (code: string) => ({ key: `${code}/state`, label: code.toUpperCase() });
const upper = (code: string, n: number, label = `State Senate District ${n}`) => ({ key: `${code}/sldu-${n}`, label });
const lower = (code: string, n: number) => ({ key: `${code}/sldl-${n}`, label: `State House District ${n}` });
const county = (code: string, name: string) => ({ key: `${code}/county-${name.toLowerCase().replaceAll(' ', '-')}`, label: `${name} County` });
const place = (code: string, name: string) => ({ key: `${code}/place-${name.toLowerCase().replaceAll(' ', '-')}`, label: name });
/** A state whose voter's two legislative districts were found, and are not held ones. */
const both = (code: string) => [state(code), upper(code, 1), lower(code, 1)];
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
      else if (e.area.match(/\d+/g)) expect(e.districts!.map((k) => k.match(/\d+$/)![0])).toEqual(e.area.match(/\d+/g));
      else expect(e.districts?.length).toBeGreaterThan(0);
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
      expect(picked([state('la'), upper('la', 1), lower('la', n)])).toEqual(['2027-02-06 yes district', '2027-03-13 yes district if-needed', '2027-10-09 yes', '2027-11-20 yes']);
    }
    expect(picked([state('la'), upper('la', 1), lower('la', 23)])).toEqual(['2027-10-09 yes', '2027-11-20 yes']);
    expect(picked([state('la'), upper('la', 22), lower('la', 48)])).toEqual(['2027-02-06 yes district', '2027-03-13 yes district if-needed', '2027-10-09 yes', '2027-11-20 yes']);
    expect(picked([state('la'), upper('la', 22), lower('la', 22)])).toEqual(['2027-02-06 yes district', '2027-03-13 yes district if-needed', '2027-10-09 yes', '2027-11-20 yes']);
  });

  it('puts a Senate 22 address on the February ballot with the same registration deadlines', async () => {
    census.districts = [state('la'), upper('la', 22), lower('la', 48)];
    const ballot = await getBallot(ADDRESS);
    expect(ballot.nextVote).toMatchObject({ status: 'listed', elections: [
      { date: '2027-02-06', match: 'yes', registerBy: { date: '2027-01-06', laterRegistration: { date: '2027-01-16' } } },
      { date: '2027-03-13', match: 'yes', ifNeeded: true, registerBy: { date: '2027-02-10', laterRegistration: { date: '2027-02-20' } } },
      { date: '2027-10-09' }, { date: '2027-11-20' },
    ] });
  });

  it('D.C. inside and outside Ward 4, with no date listed twice', () => {
    expect(picked(dc(4))).toEqual(['2027-04-06 yes', '2027-04-06 yes district']);
    for (const ward of [1, 2, 3, 5, 6, 7, 8]) expect(picked(dc(ward))).toEqual(['2027-04-06 yes']);
    expect(nextVote(dc(4), '2026-12-23').elections[1].why).toBe('Your address is in Ward 4.');
  });

  it('matches a city or town only inside its limits, with missing place data left uncertain', () => {
    for (const e of ELECTIONS_2027.filter((x) => x.areaKind === 'city' || x.areaKind === 'town')) expect(e.containingCounties?.length, `${e.state} ${e.area}`).toBeGreaterThan(0);
    expect(picked([state('co'), county('co', 'Denver'), place('co', 'Denver')])).toContain('2027-04-06 yes');
    expect(picked([state('co'), county('co', 'Arapahoe'), place('co', 'Aurora')])).not.toContain('2027-04-06 yes');
    expect(picked([state('co'), county('co', 'Denver')])).toContain('2027-04-06 maybe');
    expect(nextVote([state('co'), county('co', 'Douglas')], '2026-12-23').elections.some((x) => x.place === 'Denver')).toBe(false);
    expect(picked([state('va'), county('va', 'Loudoun'), place('va', 'Purcellville')])).toContain('2027-03-09 yes');
    expect(picked([state('va'), county('va', 'Loudoun')])).toContain('2027-03-09 maybe');
    expect(nextVote([state('va'), county('va', 'Fairfax')], '2026-12-23').elections.some((x) => x.place === 'Purcellville')).toBe(false);
    expect(nextVote([state('va'), county('va', 'Loudoun'), place('va', 'Leesburg')], '2026-12-23').elections.some((x) => x.place === 'Purcellville')).toBe(false);
  });

  it('matches a county inside, rules another county out, and leaves missing county data uncertain', () => {
    expect(picked([state('va'), county('va', 'Washington')])).toContain('2027-04-06 yes');
    expect(picked([state('va'), county('va', 'Loudoun')])).not.toContain('2027-04-06 yes');
    expect(picked([state('va')])).toContain('2027-04-06 maybe');
  });

  it('never says a Spotsylvania County voter is definitely in Chancellor District', () => {
    const inside = nextVote([state('va'), county('va', 'Spotsylvania')], '2026-12-23').elections.find((x) => x.date === '2027-03-16')!;
    expect(inside.match).toBe('maybe');
    expect(inside.why).toBe('Your address is in Spotsylvania County. You have something to vote on only if you live in Chancellor District.');
    expect(nextVote([state('va'), county('va', 'Loudoun')], '2026-12-23').elections.some((x) => x.date === '2027-03-16')).toBe(false);
    const missingCounty = nextVote([state('va')], '2026-12-23').elections.find((x) => x.date === '2027-03-16')!;
    expect(missingCounty.place).toBe('Spotsylvania County, Chancellor District');
    expect(missingCounty.why).toContain('only in Spotsylvania County, Chancellor District');
  });

  it('replaces a conditional state local-day card with the matching city election on the same date', () => {
    const local: Election2027 = { ...ELECTIONS_2027.find((x) => x.state === 'wi' && x.date === '2027-02-16')!, state: 'il', date: '2027-02-23', name: 'Consolidated Primary' };
    const chicago: Election2027 = { ...local, localContestOnly: undefined, area: 'City of Chicago', areaKind: 'city', districts: ['il/place-chicago'], name: 'Municipal Election' };
    const result = nextVote([state('il'), county('il', 'Cook'), place('il', 'Chicago')], '2026-12-23', [local, chicago]);
    expect(result.elections.filter((x) => x.date === '2027-02-23').map((x) => x.name)).toEqual(['Municipal Election']);
  });

  it('gives Springfield no 2027 Illinois entry and Chicago exactly February 23 and April 6', () => {
    const chicago = nextVote([state('il'), county('il', 'Cook'), place('il', 'Chicago')], '2026-12-23').elections;
    expect(chicago.filter((x) => x.state === 'il' && x.date.startsWith('2027')).map((x) => [x.date, x.place, x.name])).toEqual([
      ['2027-02-23', 'Chicago', 'District Council Election'],
      ['2027-04-06', 'Chicago', 'Mayoral Runoff'],
    ]);
    const outside = nextVote([state('il'), county('il', 'Sangamon'), place('il', 'Springfield')], '2026-12-23').elections;
    expect(outside.filter((x) => x.state === 'il' && x.date.startsWith('2027'))).toEqual([]);
  });

  it('links Chicago runoff calendars to the law, never DuPage County', () => {
    const runoff = nextVote([state('il'), county('il', 'Cook'), place('il', 'Chicago')], '2026-12-23').elections.find((x) => x.date === '2027-04-06')!;
    const calendar = electionIcs(runoff).replace(/\r\n /g, '');
    expect(calendar).toContain('URL:https://www.ilga.gov/documents/legislation/ilcs/documents/001000050K2A-1.1.htm');
    expect(calendar).not.toContain('dupagecounty.gov');
  });

  it('keeps a conditional local day open through the next election that surely applies', () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
    const next = nextVote(both('wi'), '2026-12-23');
    const open = renderToStaticMarkup(createElement(NextVotePanel, { next })).split('nv-more')[0];
    expect(open).toContain('dateTime="2027-02-16"');
    expect(open).toContain('dateTime="2027-04-06"');
    expect(open).toContain('You have something to vote on only if your area has a contest that day.');
    expect(open.split('class="nv-item"')[1]).not.toMatch(/this election is statewide/i);
  });

  it('says it might apply, and names the districts, when the district is missing', () => {
    const [, ward] = nextVote([state('dc')], '2026-12-23').elections;
    expect(ward.match).toBe('maybe');
    expect(ward.why).toContain('only in Ward 4');
    expect(ward.why).toContain('might apply');
    expect(picked([state('dc')])).toEqual(['2027-04-06 yes', '2027-04-06 maybe district']);
    // A missing House district leaves the special election uncertain.
    expect(picked([state('la'), upper('la', 1)])[0]).toBe('2027-02-06 maybe district');
    expect(nextVote([state('la'), lower('la', 22)], '2026-12-23').status).toBe('listed');
    // Florida still holds a House seat when its House district is missing.
    expect(nextVote([state('fl'), upper('fl', 36)], '2026-12-23').status).toBe('held');
  });

  it('leaves a nonnumeric district key uncertain instead of ruling it out', () => {
    const custom: Election2027 = { ...ELECTIONS_2027[0], area: 'Custom district', districts: ['fl/sldl-at-large'] };
    const result = nextVote(both('fl'), '2026-12-23', [custom]).elections.find((x) => x.date === custom.date)!;
    expect(result.match).toBe('maybe');
  });

  it('keeps the match answer for every entry that predates the spring additions', () => {
    const id = (x: Election2027) => `${x.state} ${x.date} ${x.name} ${x.area ?? 'wide'}`;
    const before = [
      'fl 2027-01-26 Special Primary Election State Senate District 39 and State House Districts 111 and 112',
      'la 2027-02-06 Special Legislative Primary Election State Senate District 22 and State House Districts 22, 61, 77, 94, 99, and 103',
      'la 2027-03-13 Special Legislative General Election State Senate District 22 and State House Districts 22, 61, 77, 94, 99, and 103',
      'fl 2027-04-06 Special Election State Senate District 39 and State House Districts 111 and 112',
      'dc 2027-04-06 Special Election wide',
      'dc 2027-04-06 Special Election Ward 4',
      'wi 2027-04-06 Spring Election wide',
      'ky 2027-05-18 Primary Election wide',
      'pa 2027-05-18 Municipal Primary wide',
      'nj 2027-06-08 Primary Election wide',
      'ms 2027-08-03 Primary Election wide',
      'ms 2027-08-31 Primary Runoff Election wide',
      'la 2027-10-09 Gubernatorial Primary wide',
      'ky 2027-11-02 General Election wide',
      'ms 2027-11-02 General Election wide',
      'pa 2027-11-02 Municipal Election wide',
      'va 2027-11-02 General Election wide',
      'la 2027-11-20 Gubernatorial General wide',
      'ms 2027-11-30 General Runoff Election wide',
    ];
    const old = ELECTIONS_2027.filter((x) => before.includes(id(x)));
    expect(old.map(id)).toEqual(before);
    for (const e of old) {
      const input = [...(e.state === 'dc' ? [] : [upper(e.state, 1), lower(e.state, 1)]), ...(e.districts ?? []).map((key) => ({ key, label: key }))];
      const answer = nextVote([state(e.state), ...input], '2026-12-23', [e]).elections.find((x) => x.date === e.date && x.name === e.name)!;
      expect(answer.match, `${e.state} ${e.date} ${e.area ?? 'wide'}`).toBe('yes');
      if (e.state === 'dc' && e.area) expect(nextVote([state(e.state)], '2026-12-23', [e]).elections.find((x) => x.date === e.date && x.name === e.name)!.match).toBe('maybe');
    }
  });

  it('lists the day before and the day of, and drops the day after', () => {
    for (const [today, days] of [['2027-01-25', 1], ['2027-01-26', 0]] as const) {
      expect(nextVote(fl(39, 111), today).elections[0]).toMatchObject({ date: '2027-01-26', daysLeft: days });
    }
    expect(picked(fl(39, 111), '2027-01-27')).toEqual(['2027-04-06 yes district if-needed', '2028-03-21 yes']);
    expect(picked(dc(4), '2027-04-07')).toEqual([]);
  });

  it('shows a local election day to every address in its state, and never as a sure thing', () => {
    const days = { ok: ['2027-02-09', '2027-04-06'], wa: ['2027-02-09'], vt: ['2027-03-02'], nh: ['2027-03-09'], in: ['2027-05-04'], mi: ['2027-05-04'], oh: ['2027-05-04'], id: ['2027-05-18'], or: ['2027-03-09', '2027-05-18'] };
    for (const [code, dates] of Object.entries(days)) {
      const { elections } = nextVote([state(code)], '2026-12-24');
      const local = elections.filter((e) => e.contestOnly);
      expect(local.map((e) => e.date), code).toEqual(dates);
      for (const e of local) {
        expect(e.match, code).toBe('maybe');
        expect(e.why).toBe(code === 'ok' && e.date === '2027-04-06'
          ? 'Your area might have a contest that day, and a statewide question is also set for it.'
          : 'You have something to vote on only if your area has a contest that day.');
        expect(e.officialOfficeUrl).toMatch(/^https:\/\//);
      }
      expect(picked([state('ga')], '2026-12-24').some((d) => dates.some((x) => d.startsWith(x)))).toBe(false);
    }
  });

  describe('held seats', () => {
    const LATER = 'Other dates we have confirmed. You may vote sooner.';
    const show = (districts: { key: string; label: string }[]) => {
      const next = nextVote(districts, '2026-12-24');
      const html = renderToStaticMarkup(createElement(NextVotePanel, { next }));
      return { next, dates: next.elections.map((e) => e.date), html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
    };
    const special = (seat: string, needs = 'needs') => `${seat} ${needs} a special election, and we have not confirmed the date.`;
    const ASK = 'Ask your local election office.';
    const cases: [string, { key: string; label: string }[], string[], string[]][] = [
      ['Texas House 93', [state('tx'), upper('tx', 12), lower('tx', 93)], [special('State House District 93')], ['2027-05-01']],
      ['Texas Senate 14', [state('tx'), upper('tx', 14), lower('tx', 49)], [special('State Senate District 14')], ['2027-05-01']],
      ['Texas Senate 16', [state('tx'), upper('tx', 16), lower('tx', 108)], [special('State Senate District 16')], ['2027-05-01']],
      ['California Senate 11', [state('ca'), upper('ca', 11), lower('ca', 17)], [special('State Senate District 11', 'may need')], ['2028-03-07']],
      ['Florida House 14', fl(4, 14), [special('State House District 14', 'may need')], ['2028-03-21']],
      ['Mississippi Senate 33', [state('ms'), upper('ms', 33), lower('ms', 1)], [special('State Senate District 33')], ['2027-08-03', '2027-08-31', '2027-11-02', '2027-11-30']],
      ['Mississippi Senate 45', [state('ms'), upper('ms', 45), lower('ms', 1)], [special('State Senate District 45')], ['2027-08-03', '2027-08-31', '2027-11-02', '2027-11-30']],
      ['Wisconsin Assembly 15', [state('wi'), upper('wi', 5), lower('wi', 15)], [special('State Assembly District 15', 'may need')], ['2027-02-16', '2027-04-06']],
      ['New York Senate 35', [state('ny'), upper('ny', 35), lower('ny', 90)], [special('State Senate District 35')], ['2027-06-22', '2027-11-02']],
    ];

    it('has a case here for every seat we hold', () => {
      const covered = new Set(cases.flatMap(([, districts]) => districts.map((d) => d.key)));
      expect(HELD.filter((h) => !h.unread && !covered.has(h.key))).toEqual([]);
      expect(HELD.filter((h) => h.unread).map((h) => h.key)).toEqual(['fl/county-duval']);
    });

    it.each(cases)('%s: names the seat first, then the proved dates, never as the next election', (_name, districts, sentences, dates) => {
      const got = show(districts);
      expect(got.next.status).toBe('held');
      expect(got.next.held).toEqual(sentences.map((x, i) => (i === sentences.length - 1 ? `${x} ${ASK}` : x)));
      expect(got.dates).toEqual(dates);
      const order = [got.next.held![0], LATER, electionDay(dates[0])].map((x) => got.text.indexOf(x));
      expect(order.every((at) => at >= 0)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(got.text).not.toMatch(/next election|do not list an election/i);
      // The held election has no date, so it is in no calendar file and has no button.
      expect(got.html.match(/>Add to calendar</g)).toHaveLength(dates.length);
      for (const e of got.next.elections) expect(electionIcs(e)).not.toMatch(/not confirmed|also need/);
    });

    it('says "may" when the lookup did not return the district', () => {
      expect(show([state('la')]).next.held).toBeUndefined();
      expect(show([state('ca')]).next.held![0]).toContain('may be in State Senate District 11, which may need a special election');
      expect(show([state('ms')]).next.held).toEqual([`Your address may be in State Senate District 33 or State Senate District 45, which each need a special election, and we have not confirmed the dates. ${ASK}`]);
      expect(show([state('tx')]).next.held![0]).toContain('may be in State House District 93, State Senate District 14, or State Senate District 16, which each need');
      expect(show([state('tx'), upper('tx', 15)]).next.held![0]).toContain('may be in State House District 93, which needs');
      for (const code of ['fl', 'wi', 'ny']) expect(show([state(code)]).next.held![0], code).toMatch(/^Your address may be in/);
      // One seat found, the other kind of district missing.
      expect(show([state('tx'), upper('tx', 14)]).next.held).toEqual([special('State Senate District 14'), `Your address may be in State House District 93, which needs a special election, and we have not confirmed the date. ${ASK}`]);
    });

    describe('what Tarrant County says about House 93', () => {
      const URL_93 = 'https://www.tarrantcountytx.gov/en/elections/current-election-information.html';
      const REGISTER = 'Tarrant County says to register by Monday, January 4, 2027, and that early voting runs January 20 to January 29.';
      const EARLY = 'Tarrant County says early voting runs January 20 to January 29, 2027.';
      const IF = 'If you live in State House District 93, ';
      const haslet = [state('tx'), county('tx', 'Tarrant'), upper('tx', 12), lower('tx', 93)];
      // The panel reads the reader's own clock, so the clock is set and the answer is built the day before.
      const panelAt = (districts: { key: string; label: string }[], at: string, askedOn = '2026-12-25') => {
        vi.useFakeTimers({ now: new Date(at), toFake: ['Date'] });
        const html = renderToStaticMarkup(createElement(NextVotePanel, { next: nextVote(districts, askedOn) }));
        return { html, text: html.replace(/<\/p>/g, ' ').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").replace(/\s+/g, ' ') };
      };

      it('follows the held sentence, linked to the county page, and is never a date we confirm', () => {
        const got = panelAt(haslet, '2026-12-25T17:00:00Z');
        expect(got.text).toContain(`${special('State House District 93')} ${ASK} ${REGISTER} Find your election office`);
        expect(got.html).toContain(`<a href="${URL_93}">Tarrant County says</a>`);
        expect(got.text).not.toMatch(/February 2|If you live in/);
      });

      it.each([
        ['11:30 PM Eastern on January 4', '2027-01-05T04:30:00Z', REGISTER],
        ['midnight Eastern, still January 4 in Texas', '2027-01-05T05:00:00Z', EARLY],
        ['the last hour of January 29', '2027-01-30T04:30:00Z', EARLY],
        ['January 30', '2027-01-30T05:00:00Z', null],
      ])('%s', (_name, at, line) => {
        // Asked that day, and in a tab left open since December.
        for (const askedOn of ['2026-12-25', new Date(at).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })]) {
          const { text } = panelAt(haslet, at, askedOn);
          if (line) expect(text).toContain(line);
          if (line !== REGISTER) expect(text).not.toContain('says to register by');
          if (!line) expect(text).not.toContain('Tarrant County says');
          expect(text).toContain(special('State House District 93'));
        }
      });

      it('says "if you live in" when the district is unknown, and nothing in another county or district', () => {
        const at = '2026-12-25T17:00:00Z';
        for (const districts of [[state('tx')], [state('tx'), county('tx', 'Tarrant')], [state('tx'), county('tx', 'Tarrant'), upper('tx', 12)]]) expect(panelAt(districts, at).text).toContain(IF + REGISTER);
        for (const districts of [both('tx'), [state('tx'), county('tx', 'Harris')], [state('tx'), county('tx', 'Travis'), upper('tx', 14), lower('tx', 49)], [state('la')]]) expect(panelAt(districts, at).text).not.toContain('Tarrant');
      });

      it('is in the Texas page note until each day passes, even in a copy a day old', async () => {
        const texas = electionPages().find((p) => p.code === 'tx')!;
        const at = async (day: string) => {
          vi.useFakeTimers({ now: new Date(`${day}T17:00:00Z`), toFake: ['Date'] });
          return renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: texas.slug }) } as never)).replace(/<[^>]+>/g, '');
        };
        expect(await at('2026-12-25')).toContain(`ask your local election office. ${IF}${REGISTER}`);
        expect(await at('2027-01-04')).toContain(IF + EARLY);
        for (const day of ['2027-01-04', '2027-01-05']) expect(await at(day)).not.toContain('says to register by');
        expect(await at('2027-01-29')).not.toContain('Tarrant County says');
      });

      it('the deadline is 30 days before a February 2 election, moved off a Sunday', () => {
        const day30 = new Date(Date.parse('2027-02-02T12:00:00Z') - 30 * 86_400_000);
        expect([day30.toISOString().slice(0, 10), day30.getUTCDay()]).toEqual(['2027-01-03', 0]);
        expect(HELD.find((h) => h.says)!.says!.registerBy).toBe('2027-01-04');
      });
    });

    it('Duval County: says we could not read its site, and never that there is an election', () => {
      const site = 'We could not read the election site for Duval County, which includes Jacksonville, so a local election there may be missing from this list.';
      const beach = show([...fl(4, 16), county('fl', 'Duval')]);
      expect(beach.next.held).toEqual([`${site} ${ASK}`]);
      expect(beach.text).not.toMatch(/special election/i);
      expect(beach.dates).toEqual(['2028-03-21']);
      expect(show([...fl(5, 14), county('fl', 'Duval')]).next.held).toEqual([special('State House District 14', 'may need'), `${site} ${ASK}`]);
    });

    it('leaves every other address as it was, with nothing about seats elsewhere', () => {
      for (const code of ['tx', 'la', 'ca', 'fl', 'ms', 'wi', 'ny']) {
        const got = show(both(code));
        expect(got.next, code).toMatchObject({ status: 'listed' });
        expect(got.next.held, code).toBeUndefined();
        expect(got.text, code).not.toMatch(/not confirmed|also need|Other dates/);
      }
      expect(show([...fl(36, 109), county('fl', 'Miami-Dade')]).next.status).toBe('listed');
      expect(nextVote([state('ok')], '2026-12-24').status).toBe('listed');
    });

    it('goes to anyone who reads the ballot as data', async () => {
      census.districts = [state('tx'), upper('tx', 14), lower('tx', 48)];
      const ballot = await getBallot(ADDRESS);
      expect(ballot.nextVote).toMatchObject({ status: 'held', held: [`${special('State Senate District 14')} ${ASK}`] });
    });
  });

  it('cities added in December: inside, outside, and unsure', () => {
    const phoenix = nextVote([state('az'), county('az', 'Maricopa'), place('az', 'Phoenix')], '2026-12-24').elections;
    expect(phoenix.map((e) => [e.date, e.match, e.ifNeeded])).toEqual([['2027-03-09', 'maybe', false]]);
    expect(phoenix[0].why).toBe('Your address is in Phoenix. You have something to vote on only if you live in Council District 2 or 4.');
    expect(picked([state('az'), county('az', 'Maricopa'), place('az', 'Mesa')])).toEqual([]);
    expect(picked([state('nc'), county('nc', 'Mecklenburg'), place('nc', 'Charlotte')])).toEqual(['2027-09-14 yes if-needed', '2027-11-02 yes']);
    expect(picked([state('nc'), county('nc', 'Durham'), place('nc', 'Durham')])).toEqual(['2027-10-05 yes if-needed', '2027-11-02 yes']);
    expect(picked([state('nc'), county('nc', 'Wake'), place('nc', 'Raleigh')])).toEqual(['2027-11-02 maybe']);
    expect(picked([state('ga'), county('ga', 'Fulton'), place('ga', 'Atlanta')])).toEqual(['2027-11-02 maybe']);
    expect(picked([...both('ny'), place('ny', 'New York')])).toEqual(['2027-06-22 maybe', '2027-11-02 maybe']);
    expect(picked([...both('pa'), place('pa', 'Philadelphia')])).toEqual(['2027-05-18 yes', '2027-11-02 yes']);
  });

  it('does not put off a voter who has only a local question', () => {
    const first = (code: string, today = '2026-12-24') => {
      const [e] = nextVote([state(code)], today).elections;
      return { e, text: renderToStaticMarkup(createElement(NextVotePanel, { next: { status: 'listed', elections: [e], officeUrl: 'https://www.usa.gov/' } })).replace(/<[^>]+>/g, ''), ics: electionIcs(e).replace(/\r\n /g, '').replace(/\\,/g, ',') };
    };
    const ok = first('ok');
    expect(ok.e.name).toBe('Board of Education Primary and Special Elections');
    expect(ok.text).not.toMatch(/This is a primary|for this primary/);
    const oh = first('oh');
    for (const text of [oh.text, oh.ics]) expect(text).toContain('To vote only on a local question or issue, you do not need to declare a party.');
    expect(oh.text).toContain('for this election.');
    expect(first('in').text).toContain('A local question can be on the ballot too. If that is all you want to vote on, ask your county election office how it works.');
    for (const code of ['mi', 'or', 'id']) expect(first(code).e.party, code).toBeNull();
    const april = first('ok', '2027-02-10');
    expect(april.ics).toContain('State Question 848, a statewide question, is also set for this day.');
    expect(april.ics).not.toContain('Only if your area');
    expect(first('nh').text).toContain('Some towns vote on another day. Cities can vote on other days.');
  });

  it('never says there is no election', () => {
    for (const [districts, status] of [[[state('hi')], 'none'], [[], 'unknown-place']] as const) {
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
    expect(text).toContain('SUMMARY:Ward 4\\, District of Columbia Special Election\r\n');
    expect(text).toContain('DESCRIPTION:Voters in Ward 4. Check the official page\\, because dates can change: https://dcboe.org/');
    expect(text).not.toMatch(/address|LOCATION|GEO:/i);
    for (const line of ward.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(wide.match(/^UID:.*$/m)![0]).not.toBe(ward.match(/^UID:.*$/m)![0]);
    const end = nextVote(fl(39, 111), '2027-04-06').elections[0];
    expect(electionIcs(end).replace(/\r\n /g, '')).toContain('SUMMARY:State Senate District 39 and State House Districts 111 and 112\\, Florida Special Election (if needed)');
    expect(electionIcs(end)).not.toContain('party');
  });

  it('keeps conditional local-day wording in the calendar file', () => {
    const primary = nextVote(both('wi'), '2026-12-23').elections[0];
    const text = electionIcs(primary).replace(/\r\n /g, '');
    expect(text).toContain('Only if your area has a contest that day.');
    expect(text).not.toMatch(/statewide|you vote on/i);
    expect(text).toContain('nonpartisan under Wisconsin law');
  });

  it('names local places in the panel and calendar without calling the whole place some districts', () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
    const denver = nextVote([state('co'), county('co', 'Denver'), place('co', 'Denver')], '2026-12-23').elections.find((x) => x.place === 'Denver')!;
    const html = renderToStaticMarkup(createElement(NextVotePanel, { next: { status: 'listed', elections: [denver], officeUrl: 'https://example.gov' } }));
    expect(html).toContain('Denver, Colorado General Municipal Election');
    const calendar = electionIcs(denver).replace(/\r\n /g, '');
    expect(calendar).toContain('SUMMARY:Denver\\, Colorado General Municipal Election');
    expect(calendar).toContain('Voters in Denver.');
    expect(`${html} ${calendar}`).not.toContain('some districts only');
  });

  it('links Check the official office to an office page, not the calendar PDF', () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
    const next = nextVote(both('wi'), '2026-12-23');
    const html = renderToStaticMarkup(createElement(NextVotePanel, { next }));
    expect(html).toContain('href="https://elections.wi.gov/">Check the official office.</a>');
    expect(html).not.toMatch(/2027%20Wisconsin[^>]+>Check the official office/);
    expect(html).toContain('This primary is nonpartisan under Wisconsin law.');
    expect(html).not.toContain('This is a primary. Who can vote in it depends on state rules.');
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
  const LAW_97 = 'flsenate.gov/Laws/Statutes/2026/97.055';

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
    expect(pageChanged(p, '2026-12-28')).toBe('2026-12-25');
    expect(pageChanged(p, '2026-12-29')).toBe('2026-12-29');
    expect(pageChanged(p, '2027-01-15')).toBe('2027-01-15');
  });

  const NOTE = 'This is a primary. Who can vote in it depends on state rules. Ask your election office.';
  const FL_SENTENCE = 'Florida usually limits a primary to voters registered with that party, but opens it to everyone when all candidates for the office are from one party and the winner has no opponent in the general election.';
  const words = (html: string) => html.replace(/<[^>]+>/g, '');

  it('adds Florida’s one-party rule only to a primary for an office, never the presidential one', async () => {
    const items = panel('2026-12-23').split('class="nv-item"').slice(1);
    const [january, , march] = items;
    expect(words(january)).toContain(NOTE);
    expect(words(january)).toContain(FL_SENTENCE);
    expect(january).toMatch(/2026\/101\.021">usually limits<\/a>/);
    expect(january).toMatch(/Laws\/Constitution#A6S05">opens it to everyone<\/a>/);
    expect(january).toContain('Later on our list: Tuesday, April 6, 2027 (if needed).');
    expect(words(march)).toContain(NOTE);
    expect(march).not.toMatch(/usually limits|one party|101\.021|A6S05/);
    const [first, , ppp] = nextVote(fl(36, 111), '2026-12-23').elections.map((e) => electionIcs(e).replace(/\r\n /g, '').replace(/\\,/g, ','));
    expect(first).toContain(`DESCRIPTION:${NOTE} ${FL_SENTENCE} Voters in State Senate District 39 and State House Districts 111 and 112. Check the official page,`);
    expect(ppp).toContain(`DESCRIPTION:${NOTE} Check the official page,`);
  });

  it('never tells a voter they cannot, or will, vote in a primary: panel, calendar file, pages, and Markdown', async () => {
    const never = /can vote only|cannot vote|can't vote|not every voter|you (can )?vote on\b/i;
    const texts: string[] = [];
    for (const today of ['2026-12-23', '2027-01-27']) {
      for (const code of Object.keys(STATES)) {
        const districts = code === 'fl' ? fl(36, 111) : code === 'dc' ? [state(code)] : both(code);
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
    expect(md).toContain('[usually limits](https://www.flsenate.gov/');
  });

  it('the weekly check reads each law and deadline, and fails when the words change', async () => {
    const primary = ELECTIONS_2027.find((x) => x.state === 'fl')!;
    const by = primary.registerBy!;
    const laws = [...PARTY_LAWS, by.confirm[1]];
    const checked = [
      ...laws,
      ...by.confirm,
      ...(by.cutoff?.proof ?? []),
      ...(by.otherDeadline?.proof ?? []),
      ...(by.guide ? [by.guide.source, ...by.guide.source.moreSnippets!.map((snippet) => ({ url: by.guide!.source.url, snippet }))] : []),
    ];
    let changed = false;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      // Two facts can cite one law page.
      const law = laws.filter((l) => l.url === url).map((l) => l.snippet).join(' ');
      const text = checked.filter((fact) => fact.url === url).map((fact) => fact.snippet).join(' ');
      return new Response(`<p>${changed && law ? 'Amended.' : text}</p>`, { headers: { 'content-type': 'text/html' } });
    }));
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
    for (const e of ELECTIONS_2027.filter((x) => /primary/i.test(x.name) && x.state !== 'ok')) {
      vi.useFakeTimers({ now: new Date('2026-12-23T17:00:00Z'), toFake: ['Date'] });
      const html = renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: pageSlug(e) }) } as never));
      if (e.nonpartisan) {
        expect(words(html), `${e.state} ${e.date}`).toContain('This primary is nonpartisan under Wisconsin law.');
        expect(words(html), `${e.state} ${e.date}`).not.toContain(NOTE);
      } else expect(words(html), `${e.state} ${e.date}`).toContain(NOTE);
    }
    for (const code of ['al', 'ca', 'il', 'ky', 'la', 'ms', 'nj', 'nv', 'pa', 'vt']) {
      expect(nextVote(both(code), '2026-12-23').elections.filter((e) => /primary/i.test(e.name)).map((e) => e.party), code)
        .toEqual(expect.arrayContaining([{ note: NOTE, rule: [] }]));
    }
    expect(nextVote([state('va')], '2026-12-23').elections[0].party).toBeNull();
  });

  it('treats every runoff as "if needed", and never calls one over that may not have been held', async () => {
    const ms = (today: string) => nextVote(both('ms'), today).elections;
    expect(ms('2027-08-01').map((e) => [e.date, e.ifNeeded])).toEqual([['2027-08-03', false], ['2027-08-31', true], ['2027-11-02', false], ['2027-11-30', true]]);
    const runoffs = ELECTIONS_2027.filter((e) => /runoff/i.test(e.name));
    expect(runoffs.map(electionTitle)).toEqual(['City Council Runoff Election', 'Mayoral Runoff (if needed)', 'Primary Runoff Election (if needed)', 'General Runoff Election (if needed)']);
    expect(runoffs.filter((e) => e.state === 'ms').every((e) => e.ifNeeded === undefined)).toBe(true); // no official words say "if necessary"
    expect(words(panel('2027-08-01', both('ms')))).toContain('Tuesday, August 31, 2027 (if needed)');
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
      'Add to calendar: Ward 4, District of Columbia Special Election, Tuesday, April 6, 2027',
    ]);
    const text = (districts: { key: string; label: string }[]) => electionIcs(nextVote(districts, '2026-12-23').elections[1]).replace(/\r\n /g, '');
    expect(text(dc(4))).toContain('SUMMARY:Ward 4\\, District of Columbia Special Election');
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
