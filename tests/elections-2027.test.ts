import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ELECTIONS_2027, ONE_SOURCE, anchor2027, changed2027, count2027, electionTitle, faq2027, has2027, states2027, wideStates, type Confirmation, type Election2027 } from '../lib/elections-2027';
import { dateForms, dayForms } from '../scripts/check-next-elections';
import { stale } from '../lib/election-sources';
import { ballotOrderProblem, pdfCandidateProblem, verdict } from '../scripts/check-2027';
import { statePageChanged } from '../lib/ballot/state-races';
import { STATES } from '../lib/states';
import { EVANSTON_CANDIDATES, MIAMI_CANDIDATES, PHOENIX_CANDIDATES } from '../lib/city-candidates';

const e = (state: string, date: string): Election2027 => ({
  state, date, name: 'General Election', sourceUrl: 'https://example.gov', snippet: date, offices: [], checked: '2026-11-17', since: '2026-11-17',
});

/** What is wrong with an entry's second document, or null when it has a good one. */
function twoSourceProblem(x: Election2027): string | null {
  const names = (c: Confirmation) => (c.law ? true : (c.yearHeading ? dayForms(x.date) : dateForms(x.date)).some((re) => re.test(c.snippet)));
  if (!x.confirm?.length) return 'no second document';
  if (!x.confirmBy) return 'the second document is not labeled';
  if (x.confirm.some((c) => c.url === x.sourceUrl)) return 'the same page twice';
  if (x.confirm.some((c) => !/^https:\/\/([^/]+\.gov|dcboe\.org|www\.denvergov\.org)\//.test(c.url))) return 'not an official page';
  if (!x.confirm.every(names)) return 'the second document does not give the date';
  return null;
}
const key = (x: Election2027) => `${x.state} ${x.date}`;

describe('2027 elections', () => {
  it('requires the full Evanston ballot order inside the official ballot section', () => {
    const names = ['Jeffrey “Jeff” Boarini', 'Stephanie Mendoza', 'Jane Grover', 'Ann Rainey', 'Gilo Logan', 'Jeffrey P. “Jeff” Smith'];
    const page = (list: string[]) => `For Mayor (Vote for One) ${list.join('  ')} Candidates are listed in the order they will appear on the February 23, 2027, Consolidated Primary ballot.`;
    const check = (text: string) => ballotOrderProblem(text, EVANSTON_CANDIDATES);
    expect(check(page(names))).toBeNull();
    expect(check(page(names).replace(/“/g, '&ldquo;').replace(/”/g, '&rdquo;'))).toBeNull();
    expect(check(`${names.join(' ')} ${page(names.slice(1))}`)).toMatch(/ballot order/);
    expect(check(page([...names].reverse()))).toMatch(/ballot order/);
    expect(check(page([...names, 'Another Name']))).toMatch(/ballot order/);
  });

  it('fails when either PDF changes a candidate name or order', () => {
    const miami = MIAMI_CANDIDATES.contests!.map((c, i) => `${c.sourceStart}\n${c.sourceNames.map((name, j) => `${name}  ${20 + i * 2 + j}`).join('\n')}\n`).join('') + 'Early Voting and';
    expect(pdfCandidateProblem(miami, MIAMI_CANDIDATES)).toBeNull();
    expect(pdfCandidateProblem(miami.replace('David Borrero', 'David Borreo'), MIAMI_CANDIDATES)).toMatch(/changed name or order/);
    expect(pdfCandidateProblem(miami.replace('David Borrero  20\nAlex Rizo  21', 'Alex Rizo  20\nDavid Borrero  21'), MIAMI_CANDIDATES)).toMatch(/changed name or order/);
    const phoenix = `Phoenix Dist 2-Councilmember\nEVANS, MATT NON 19,348 34%\nMAZZA, DANNY NON 17,988 32%\nREAD, JULIE NON 18,490 33%\nPhoenix Dist 4-Councilmember\nHARDER, ASHLEY NON 4,620 12%\nHERMES, ED NON 15,190 40%\nHERNANDEZ, CASSANDRA NON 4,066 10%\nJIMENEZ, PATRICIA NON 4,208 11%\nLAUER, ZACHARY NON 2,076 5%\nMAZZOCCO, MICHAEL NON 2,330 6%\nOLIVIERI, ROBB NON 1,918 5%\nSCHMITZ, MEGAN NON 2,881 7%\nPhoenix Dist 6-Councilmember`;
    expect(pdfCandidateProblem(phoenix, PHOENIX_CANDIDATES)).toBeNull();
    expect(pdfCandidateProblem(phoenix.replace('EVANS, MATT', 'EVANS, MARK'), PHOENIX_CANDIDATES)).toMatch(/changed name or order/);
    expect(pdfCandidateProblem(phoenix.replace('MAZZA, DANNY NON 17,988', 'MAZZA, DANNY NON 20,000'), PHOENIX_CANDIDATES)).toMatch(/top two/);
  });

  it('every entry has two official documents, except the ones listed before the rule', () => {
    for (const x of ELECTIONS_2027) {
      if (ONE_SOURCE.includes(key(x))) expect(x.confirm, key(x)).toBeUndefined();
      else expect(twoSourceProblem(x), key(x)).toBeNull();
    }
    // This list only ever gets shorter.
    const first = ['ky 2027-05-18', 'ms 2027-08-03', 'ms 2027-08-31', 'la 2027-10-09', 'ky 2027-11-02', 'ms 2027-11-02', 'va 2027-11-02', 'la 2027-11-20', 'ms 2027-11-30'];
    expect(ONE_SOURCE.filter((k) => !first.includes(k))).toEqual([]);
    expect(ONE_SOURCE.every((k) => ELECTIONS_2027.some((x) => key(x) === k && !x.area))).toBe(true);
    const good = ELECTIONS_2027.find((x) => x.state === 'fl')!;
    expect(twoSourceProblem({ ...good, confirm: undefined })).toBe('no second document');
    expect(twoSourceProblem({ ...good, confirm: [{ ...good.confirm![0], url: good.sourceUrl }] })).toBe('the same page twice');
    expect(twoSourceProblem({ ...good, date: '2027-01-27' })).toBe('the second document does not give the date');
  });

  it('a special election names its districts, and each district has its own order', () => {
    for (const [state, districts] of [['fl', ['39', '111', '112']], ['la', ['22', '61', '77', '94', '99', '103']]] as const) {
      const own = ELECTIONS_2027.filter((x) => x.state === state && x.area);
      expect(own).toHaveLength(2);
      for (const x of own) {
        expect(x.area!.match(/\d+/g)).toEqual(state === 'la' ? ['22', ...districts] : districts);
        expect(x.confirm!.map((c) => c.label.match(/\d+/)![0])).toEqual(state === 'la' ? ['22', ...districts] : districts);
        const onPage = [x.snippet, ...(x.moreSnippets ?? [])].join(' ');
        for (const [i, d] of districts.entries()) {
          const order = x.confirm![i + (state === 'la' ? 1 : 0)];
          expect(order.snippet).toContain(`District ${d}`);
          expect(order.sha256).toMatch(/^[0-9a-f]{64}$/);
          expect(onPage).toMatch(new RegExp(`\\b${d}(st|nd|rd|th)?\\b`));
        }
        if (state === 'la') {
          expect(x.districts).toEqual(['la/sldu-22', ...districts.map((d) => `la/sldl-${d}`)]);
          expect(x.moreSnippets).toContain(`The Special Legislative ${x.date === '2027-02-06' ? 'Primary' : 'General'} is for State Senator, 22nd (Parishes of Iberia, Lafayette, and St. Martin) Senatorial District`);
          expect(x.confirm![0]).toMatchObject({ url: 'https://www.sos.la.gov/media/byfpyc5f/elections-calendar-2027.pdf', moreSnippets: ['The Special Legislative Primary and General is for the 22nd State Senatorial District'] });
          expect(x.confirm!.slice(1).every((c) => c.label.startsWith('State House District '))).toBe(true);
        }
      }
    }
  });

  it('a special election is never called statewide or counted as a state', () => {
    const special: Election2027 = { ...e('fl', '2027-01-26'), name: 'Special Election', area: 'State House District 1' };
    const states = states2027([special, e('ky', '2027-11-02')], '2026-12-23');
    expect(states.map((s) => s.code)).toEqual(['fl', 'ky']);
    expect(wideStates(states)).toEqual(['ky']);
    const { a } = faq2027('2026-12-23', [special, e('ky', '2027-11-02')]);
    expect(a).toContain('On official election calendars, Kentucky have');
    expect(a).toContain('These city, town, county, or district elections apply only in the area named. Florida: Special Election, only in State House District 1, Tuesday, January 26, 2027.');
    expect(faq2027('2026-12-23', [special]).a).toMatch(/^No statewide or districtwide elections/);
    expect(wideStates(states2027(undefined, '2026-12-23'))).not.toContain('fl');
    for (const x of ELECTIONS_2027) if (/special/i.test(electionTitle(x)) && x.state !== 'dc') expect(x.area || x.localContestOnly, key(x)).toBeTruthy();
  });

  it('calls local election days conditional, never statewide', () => {
    const local: Election2027 = { ...e('wi', '2027-02-16'), name: 'Spring Primary', localContestOnly: true, ifNeeded: true };
    const states = states2027([local, e('ky', '2027-11-02')], '2026-12-23');
    expect(wideStates(states)).toEqual(['ky']);
    const answer = faq2027('2026-12-23', [local]).a;
    expect(answer).toContain('only where an area has a contest that day');
    expect(answer).not.toMatch(/Wisconsin.{0,80}(statewide|covers the whole state)/i);
  });

  it('lists every proved spring addition with two official date documents', () => {
    // The Wisconsin primary's `since` moved when it got its registration deadline.
    const additions = ELECTIONS_2027.filter((x) => (x.since === '2026-12-24' || key(x) === 'wi 2027-02-16' || key(x) === 'il 2027-04-06') && !ONE_SOURCE.includes(key(x)));
    expect(additions.map(key).sort()).toEqual([
      'co 2027-04-06',
      'il 2027-04-06',
      'mo 2027-04-06',
      'wi 2027-02-16',
      'ok 2027-02-09', 'wa 2027-02-09', 'vt 2027-03-02', 'nh 2027-03-09', 'ok 2027-04-06', 'or 2027-03-09',
      'in 2027-05-04', 'mi 2027-05-04', 'oh 2027-05-04', 'id 2027-05-18', 'or 2027-05-18',
      'az 2027-03-09', 'ny 2027-06-22', 'nc 2027-09-14', 'nc 2027-10-05', 'ga 2027-11-02', 'nc 2027-11-02', 'nc 2027-11-02', 'nc 2027-11-02', 'ny 2027-11-02',
      // Changed that day: a second document for Pennsylvania, and notes about held districts.
      'pa 2027-05-18', 'pa 2027-11-02', 'wi 2027-04-06',
    ].sort());
    for (const x of additions) expect(twoSourceProblem(x), key(x)).toBeNull();
    expect(additions.find((x) => x.state === 'wi')).toMatchObject({ localContestOnly: true, ifNeeded: true });
    expect(additions.find((x) => x.state === 'co')).toMatchObject({ areaKind: 'city', area: 'Denver', containingCounties: ['co/county-denver'] });
    // Louisiana moved again on December 28, when its deadlines were corrected.
    const moved = ELECTIONS_2027.filter((x) => ['fl', 'la', 'tx', 'va'].includes(x.state) && x.since === (x.state === 'la' ? '2026-12-28' : '2026-12-25') && !ONE_SOURCE.includes(key(x)));
    expect(moved.map(key)).toEqual(['fl 2027-01-26', 'la 2027-02-06', 'la 2027-03-13', 'va 2027-03-09', 'va 2027-03-16', 'fl 2027-04-06', 'va 2027-04-06', 'tx 2027-05-01']);
    for (const x of moved) expect(twoSourceProblem(x), key(x)).toBeNull();
    expect(ELECTIONS_2027.find((x) => key(x) === 'la 2027-10-09')?.since).toBe('2026-12-28');
    expect(moved.filter((x) => x.state === 'va').map((x) => x.areaKind)).toEqual(['town', 'county', 'county']);
    expect(moved.find((x) => x.date === '2027-03-16')).toMatchObject({ unresolvedArea: 'Chancellor District' });
  });

  it('each local election day falls on the day its law sets', () => {
    // [first possible day of the month, weekday]: "first Tuesday after the first Monday" is the 2nd to the 8th.
    const rules: Record<string, [number, number]> = {
      'vt 2027-03-02': [1, 2], 'nh 2027-03-09': [8, 2], 'tx 2027-05-01': [1, 6], 'in 2027-05-04': [2, 2], 'mi 2027-05-04': [2, 2],
      'oh 2027-05-04': [2, 2], 'id 2027-05-18': [15, 2], 'or 2027-05-18': [15, 2], 'or 2027-03-09': [8, 2], 'ok 2027-02-09': [8, 2], 'ok 2027-04-06': [1, 2],
      // Labor Day is September 6, so the second Tuesday after it is September 14. October 5 is four weeks before November 2.
      'nc 2027-09-14': [9, 2], 'nc 2027-10-05': [5, 2], 'nc 2027-11-02': [2, 2], 'ga 2027-11-02': [2, 2], 'ny 2027-11-02': [2, 2],
    };
    for (const [k, [from, weekday]] of Object.entries(rules)) {
      expect(ELECTIONS_2027.some((x) => key(x) === k), k).toBe(true);
      const day = new Date(`${k.slice(3)}T12:00:00Z`);
      expect(day.getUTCDay(), k).toBe(weekday);
      expect(day.getUTCDate() >= from && day.getUTCDate() < from + 7, k).toBe(true);
    }
  });

  it('counts a registration deadline back from election day, moved off a Sunday', () => {
    const back = { 'tx 2027-05-01': 30, 'or 2027-05-18': 21, 'or 2027-03-09': 21, 'wa 2027-02-09': 8, 'oh 2027-05-04': 29, 'nc 2027-09-14': 25, 'nc 2027-10-05': 25, 'nc 2027-11-02': 25, 'pa 2027-05-18': 15 }; // Ohio: day 30 is a Sunday
    for (const [k, days] of Object.entries(back)) {
      for (const x of ELECTIONS_2027.filter((y) => key(y) === k)) {
        expect((Date.parse(x.date) - Date.parse(x.registerBy!.date)) / 86_400_000, k).toBe(days);
      }
    }
  });

  it('uses fingerprints for the Virginia court scans read by eye', () => {
    const virginia = ELECTIONS_2027.filter((x) => x.state === 'va' && x.area);
    expect(virginia).toHaveLength(3);
    for (const x of virginia) {
      expect(x.confirm).toHaveLength(1);
      expect(x.confirm![0]).toMatchObject({ sha256: expect.stringMatching(/^[0-9a-f]{64}$/) });
      expect(x.confirm![0].snippet).not.toMatch(/Susan Khalil|candidate/i);
    }
  });

  it('shows the proved Virginia registration dates without the wrong Spotsylvania banner year', () => {
    const virginia = ELECTIONS_2027.filter((x) => x.state === 'va' && x.area);
    expect(virginia.map((x) => x.registerBy?.date)).toEqual(['2027-02-26', '2027-03-05', '2027-03-26']);
    expect(JSON.stringify(virginia)).not.toContain('March 16, 2026');
    for (const x of virginia) {
      expect(x.registerBy!.confirm).toHaveLength(2);
      // The 11th day before each one, as the state's guide says for a special a court called.
      expect((Date.parse(x.date) - Date.parse(x.registerBy!.date)) / 86_400_000).toBe(11);
    }
    expect(virginia.map((x) => x.registerBy!.confirm[1].label)).toEqual(['Loudoun County', ...Array(2).fill('Virginia Department of Elections, registration guide')]);
  });

  it('backs calendar deadlines with two official documents and labels law-only arithmetic', () => {
    const deadlines = ELECTIONS_2027.filter((x) => x.registerBy);
    expect(deadlines.length).toBeGreaterThan(0);
    for (const x of deadlines) {
      if (x.registerBy!.calendarUnconfirmed) {
        expect(x.registerBy!.confirm, key(x)).toHaveLength(1);
        expect(x.registerBy!.confirm[0].law, key(x)).toBe(true);
      } else expect(x.registerBy!.confirm, key(x)).toHaveLength(2);
    }
  });

  it('lists Chicago and Missouri only with the supplied pairs of official documents', () => {
    const additions = ELECTIONS_2027.filter((x) => ['il', 'mo'].includes(x.state));
    expect(additions.map((x) => [x.state, x.date, x.area, x.name])).toEqual([
      ['il', '2027-02-23', 'Chicago', 'Municipal General Election'],
      ['il', '2027-02-23', 'Evanston', 'Consolidated Primary'],
      ['il', '2027-04-06', 'Chicago', 'Municipal Runoff'],
      ['mo', '2027-04-06', undefined, 'General Municipal Election Day'],
    ]);
    for (const x of additions) expect(twoSourceProblem(x), `${key(x)} ${x.area ?? ''}`).toBeNull();
    expect(additions.find((x) => x.state === 'mo')!.registerBy?.date).toBe('2027-03-10');
    const illinois = additions.filter((x) => x.state === 'il');
    const chicago = illinois.filter((x) => x.area === 'Chicago');
    expect(illinois.filter((x) => x.area !== 'Chicago').map((x) => x.area)).toEqual(['Evanston']);
    expect(chicago[0].registerBy?.date).toBe('2027-01-26');
    expect(chicago[0]).toMatchObject({
      offices: ['Mayor', 'City Clerk', 'City Treasurer', 'Alderperson', 'District Council'],
      sourceLabel: 'Chicago Board of Election Commissioners',
      confirmBy: 'State law',
    });
    // Until the Board's list is final, no name from it is on the page.
    const info = JSON.stringify(chicago[0].voterInfo);
    expect(info).toContain('The list is not final');
    expect(info).not.toMatch(/Johnson|Giannoulias|Mendoza|Quigley/i);
    // Every dated line carries the words behind it.
    for (const item of chicago[0].voterInfo!.flatMap((g) => g.items)) {
      if (/January|February|March|April|December/.test(item.text)) expect(item.proof.length, item.label).toBeGreaterThan(0);
    }
    expect(chicago[1]).toMatchObject({ sourceLabel: 'State law', confirmBy: 'State law' });
    expect(JSON.stringify(illinois)).not.toContain('elections.il.gov');
    expect(readFileSync('lib/elections-2027.ts', 'utf8')).toContain('Passover in 2027 begins the\n    // evening of April 21, so the first Tuesday in April remains April 6.');
    // The Board's documents are a source for Chicago only.
    expect(JSON.stringify(illinois.filter((x) => x.area !== 'Chicago'))).not.toMatch(/cboeprod|chicagoelections/);
  });

  it('documents that every registration deadline needs two official documents', () => {
    expect(readFileSync('lib/types.ts', 'utf8')).toContain('Calendar dates have two official documents; law-only arithmetic is labeled.');
  });

  it('lists the D.C. Ward 4 seat as its own election, only in Ward 4', () => {
    const dc = states2027(ELECTIONS_2027, '2027-04-06').find((s) => s.code === 'dc')!.elections;
    expect(dc.map((x) => x.area)).toEqual([undefined, 'Ward 4']);
    expect(dc[1].confirm![0].snippet).toContain('Ward 4 Member of the Council');
  });

  it('says "if needed" only where an official document does', () => {
    expect(ELECTIONS_2027.filter((x) => x.ifNeeded).map(key)).toEqual(['wi 2027-02-16', 'la 2027-03-13', 'fl 2027-04-06', 'il 2027-04-06', 'nc 2027-09-14', 'nc 2027-10-05']);
    for (const x of ELECTIONS_2027.filter((y) => y.ifNeeded)) {
      expect(electionTitle(x)).toMatch(/ \(if needed\)$/);
      expect((x.ifNeededUrl && x.ifNeededSnippet) || /if (necessary|required)/.test(x.snippet) || x.confirm!.some((c) => /if (necessary|required)/.test(c.snippet)), key(x)).toBeTruthy();
    }
  });

  it('Wisconsin law and calendar agree: April 6 is the first Tuesday in April', () => {
    const wi = ELECTIONS_2027.find((x) => x.state === 'wi' && x.date === '2027-04-06')!;
    expect(new URL(wi.sourceUrl).hostname).toBe('elections.wi.gov');
    expect(new Date(`${wi.date}T12:00:00Z`).getUTCDay()).toBe(2);
    expect(Number(wi.date.slice(8))).toBeLessThanOrEqual(7);
  });

  it('calls the Wisconsin spring primary nonpartisan only with its cited law', () => {
    const wi = ELECTIONS_2027.find((x) => x.state === 'wi' && x.date === '2027-02-16')!;
    expect(wi.nonpartisan).toMatchObject({ url: wi.confirm![0].url, snippet: expect.stringContaining('nonpartisan primary') });
    expect(wi.nonpartisan!.text).toBe('This primary is nonpartisan under Wisconsin law.');
    expect(wi.partyRule).toBeUndefined();
    expect(faq2027('2026-12-23', [wi]).a).not.toContain('Who can vote in a primary depends on state rules.');
  });

  it('lists the New Jersey primary as statewide', () => {
    expect(states2027(ELECTIONS_2027, '2027-06-08').find((s) => s.code === 'nj')!.elections[0].date).toBe('2027-06-08');
    expect(wideStates(states2027(ELECTIONS_2027, '2027-06-08'))).toContain('nj');
  });

  it('never lists Arkansas, whose special election was moved and is over', () => {
    expect(ELECTIONS_2027.some((x) => x.state === 'ar')).toBe(false);
    expect(has2027('ar', '2026-12-23')).toBe(false);
    expect(faq2027('2026-12-23').a).not.toMatch(/(?<!K)Arkansas/);
  });

  it('no hand check goes stale by January 4, even if every page turns the reader away', () => {
    const today = new Date('2027-01-04T14:17:00Z');
    const bot = ['could not read the source (bot check: HTTP 403)', null];
    for (const x of ELECTIONS_2027.filter((y) => y.since === '2026-12-23')) expect(verdict(bot, x.checked, today).status, key(x)).toBe('UNREAD');
    expect(verdict(bot, '2026-11-19', today).status).toBe('FAIL');
    expect(verdict([null, null], '2026-11-19', today).status).toBe('PASS');
    expect(verdict([...bot, 'the scanned file changed; read it again by hand'], '2026-12-23', today).status).toBe('FAIL');
  });

  it('every entry is well formed and names its date in its snippet', () => {
    for (const x of ELECTIONS_2027) {
      expect(STATES[x.state], x.state).toBeTruthy();
      expect(x.date).toMatch(/^2027-\d{2}-\d{2}$/);
      expect(x.sourceUrl).toMatch(/^https:\/\//);
      expect(x.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(x.since).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const forms = x.yearHeading ? dayForms(x.date) : dateForms(x.date);
      expect(x.sourceLaw || forms.some((re) => re.test(x.snippet)), `${x.state} ${x.date}`).toBe(true);
      if (x.yearHeading) expect(x.yearHeading).toContain('2027');
      // Offices come from an official page, or are left empty.
      if (x.offices.length) expect(x.officesSourceUrl && x.officesSnippets?.length, `${x.state} offices source`).toBeTruthy();
    }
  });

  it('groups by state, ordered by first election day, then by name', () => {
    const out = states2027([e('va', '2027-11-02'), e('ky', '2027-11-02'), e('ky', '2027-05-18'), e('dc', '2027-04-06'), e('wi', '2027-04-06')]);
    expect(out.map((s) => s.code)).toEqual(['dc', 'wi', 'ky', 'va']);
    expect(out[2].elections.map((x) => x.date)).toEqual(['2027-05-18', '2027-11-02']);
  });

  it('keeps an election through its day and removes it the day after', () => {
    const list = [e('dc', '2027-04-06')];
    expect(states2027(list, '2027-04-05')).toHaveLength(1);
    expect(states2027(list, '2027-04-06')).toHaveLength(1);
    expect(states2027(list, '2027-04-07')).toHaveLength(0);
    expect(faq2027('2027-04-07', list).a).not.toContain('District of Columbia');
  });

  it('counts states and names D.C. separately', () => {
    expect(count2027(['ky'])).toBe('1 state');
    expect(count2027(['ky', 'va'])).toBe('2 states');
    expect(count2027(['dc', 'ky', 'va'])).toBe('2 states and the District of Columbia');
  });

  it('the FAQ names every state on the page and each election day', () => {
    const { a } = faq2027();
    for (const s of states2027()) expect(a).toContain(s.code === 'dc' ? 'District of Columbia' : STATES[s.code]);
    expect(a).toContain('November 2, 2027');
  });

  it('anchors match state page slugs and the page date is the newest entry', () => {
    expect(anchor2027('ky')).toBe('kentucky');
    expect(has2027('ky')).toBe(true);
    expect(has2027('ca')).toBe(false);
    expect(changed2027(undefined, '2026-12-28')).toBe([...ELECTIONS_2027.map((x) => x.since)].sort().at(-1));
  });

  it('a state page counts only its own 2027 entries', () => {
    const ky = ELECTIONS_2027.find((x) => x.state === 'ky')!;
    const saved = ky.since;
    try {
      ky.since = '2099-01-01';
      expect(changed2027('ky')).toBe('2099-01-01');
      expect(changed2027('va')).not.toBe('2099-01-01');
      expect(statePageChanged([], 'ky', '2026-11-17')).toBe('2099-01-01');
      expect(statePageChanged([], 'ca', '2026-11-17')).not.toBe('2099-01-01');
    } finally {
      ky.since = saved;
    }
  });

  it('a page behind a bot wall stops counting as checked after 45 days', () => {
    const today = new Date('2027-01-15T12:00:00Z');
    expect(stale('2026-12-15', today)).toBe(false);
    expect(stale('2026-11-17', today)).toBe(true);
  });
});

describe('dayForms', () => {
  it('matches a month and day with no year after it', () => {
    expect(dayForms('2027-08-03').some((re) => re.test('August 3....Primary Election'))).toBe(true);
    expect(dayForms('2027-11-02').some((re) => re.test('NOVEMBER 3 NOVEMBER 2 NOVEMBER 7'))).toBe(true);
  });
  it('does not match a different day, or a date that prints its own year', () => {
    expect(dayForms('2027-08-03').some((re) => re.test('August 30 Primary'))).toBe(false);
    expect(dayForms('2027-08-03').some((re) => re.test('August 3, 2023 Primary'))).toBe(false);
  });
});
