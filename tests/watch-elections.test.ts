import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HAND_CHECKS, SOURCES, allowed, datesIn, htmlLines, polite, retryingFetch, rowsFrom, type Source } from '../lib/election-sources';
import { ELECTIONS_2027, type Election2027 } from '../lib/elections-2027';
import { NEXT_ELECTIONS } from '../lib/next-election';
import { problemsWith, verdict } from '../scripts/check-2027';
import { gated } from '../scripts/check-next-elections';
import { accept, health, run, type Options } from '../scripts/watch-elections';

const fixture = (name: string) => readFileSync(new URL(`./fixtures/election-watch/${name}`, import.meta.url), 'utf8');
const URL_A = 'https://example.gov/elections';
const rows: Source = { id: 'page', state: 'va', kind: 'rows', url: URL_A, anchors: ['Upcoming Elections'] };
const page = (lines: string[], extra = '') => `<title>Elections</title><h1>Upcoming Elections</h1>${extra}${lines.map((l) => `<p>${l}</p>`).join('')}`;
const TWO = ['March 9, 2027 - Special Election, Town of Purcellville', 'April 6, 2027 - Special Election, Washington County'];
const NOW = new Date('2026-12-23T12:00:00Z');

let dir: string;
let state: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pb-watch-test-'));
  state = path.join(dir, 'state.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

let seen: string | undefined;
/** Accepts what the last report with finds showed. */
const ok = () => accept(state, seen!);

/** A fetch that serves the given bodies, and counts what was asked for. */
function serve(pages: Record<string, string | number | (string | number)[]>, asked: string[] = []) {
  return (async (url: string) => {
    if (url.endsWith('/robots.txt')) return new Response('', { status: 404 });
    asked.push(url);
    const queued = pages[url];
    const next = Array.isArray(queued) ? (queued.length > 1 ? queued.shift()! : queued[0]) : queued;
    return typeof next === 'number' ? new Response('', { status: next }) : new Response(next);
  }) as unknown as typeof fetch;
}
const watch = async (body: string | number | (string | number)[], more: Partial<Options> = {}) => {
  const r = await run({ sources: [rows], hand: [], elections: [], fetch: serve({ [URL_A]: body }), now: NOW, state, pause: 0, ...more });
  seen = r.report ?? seen;
  return r;
};
const texts = (r: Awaited<ReturnType<typeof run>>) => r.finds.map((f) => `${f.type}: ${f.text}`).join('\n');

describe('election watch', () => {
  it('both Arkansas pages report "moved to Dec 15"', async () => {
    const order = (id: string, url: string): Source => ({ id, state: 'ar', kind: 'order', group: 'ar', url });
    const sources = [order('ar-order', 'https://example.gov/order'), order('ar-change', 'https://example.gov/change')];
    const fetch = serve({ [sources[0].url]: fixture('arkansas-order.html'), [sources[1].url]: fixture('arkansas-change.html') });
    const r = await watch('', { sources, fetch, now: new Date('2026-10-06T12:00:00Z') });
    expect(r.code).toBe(1);
    expect(texts(r)).toBe('moved: ar Senator District 18 moved to Dec 15, 2026 (an earlier order says Jan 5, 2027)');
    // Still said the next day: nothing about an order is settled by reading it again.
    expect(texts(await watch('', { sources, fetch, now: new Date('2026-10-07T12:00:00Z') }))).toContain('moved to Dec 15');
  });

  it('says nothing about an unchanged page, or one with only a new clock or banner', async () => {
    await watch(page(TWO));
    expect(ok()).toEqual(['page']);
    expect(await watch(page(TWO))).toEqual({ code: 0, finds: [] });
    const banner = '<p>Today is December 23, 2026, 4:11 PM</p><div>Last updated: 12/23/26 for the election</div><script>var election="January 1, 2027"</script>';
    expect(await watch(page(TWO, banner))).toEqual({ code: 0, finds: [] });
  });

  it('reports a new row, a removed row, and a moved date until a person accepts', async () => {
    await watch(page(TWO));
    ok();
    const added = page([...TWO, 'May 4, 2027 - Special Election, Loudoun County']);
    expect(texts(await watch(added))).toBe('new: new: May 4, 2027 Special Election, Loudoun County');
    expect((await watch(added)).code).toBe(1);
    expect(texts(await watch(page(TWO.slice(0, 1))))).toContain('gone from the page (canceled or reworded?): Apr 6, 2027');
    expect(texts(await watch(page([TWO[0], TWO[1].replace('April 6', 'April 20')])))).toBe('moved: moved to Apr 20, 2027 (was Apr 6, 2027): Special Election, Washington County');
    expect(texts(await watch(page([...TWO, 'The special election in Washington County will not be held.'])))).toContain('canceled or postponed');
    const long = 'This election has been cancelled because only one candidate qualified for the office by the filing deadline set in state law, and that candidate is elected.';
    expect(long.length).toBeGreaterThan(120);
    expect(texts(await watch(page([...TWO, long])))).toContain('canceled or postponed');
    ok();
    expect(health(state, NOW)).toBeNull();
  });

  it('accepts the report the person saw, not a newer read', async () => {
    await watch(page(TWO));
    ok();
    const first = (await watch(page([...TWO, 'May 4, 2027 - Special Election, Loudoun County']))).report!;
    const both = page([...TWO, 'May 4, 2027 - Special Election, Loudoun County', 'May 11, 2027 - Special Election, Fairfax County']);
    await watch(both);
    expect(accept(state, 'nothing')).toEqual([]);
    expect(accept(state, first)).toEqual(['page']);
    expect(texts(await watch(both))).toBe('new: new: May 11, 2027 Special Election, Fairfax County');
  });

  const block = (...lines: string[]) => ['March 9, 2027 - Special Election', ...lines, 'Deadlines:', 'Register to Vote: 2/26/2027'];

  it('sees a second place under the same date, and a bare cancel notice, each time', async () => {
    const sources = [{ ...rows, next: true as const }];
    const go = (lines: string[]) => watch(page(lines), { sources });
    const town = 'Town of Purcellville';
    const april = ['April 6, 2027 - Special Election', 'Washington County', 'Deadlines:'];
    await go([...block(town), ...april]);
    ok();
    expect(texts(await go([...block(town, 'Fairfax County'), ...april]))).toContain('new: new: Mar 9, 2027 Special Election | Fairfax County');
    for (const word of ['CANCELLED', 'Canceled']) {
      expect((await go([...block(word, town), ...april])).finds.map((f) => f.type), word).toEqual(['canceled']);
    }
    ok();
    const second = await go([...block('Canceled', town), april[0], 'Canceled', ...april.slice(1)]);
    expect(texts(second)).toBe('canceled: canceled or postponed: Special Election | Canceled');
  });

  it('reads an election line that starts with its date, whatever else it says', () => {
    const read = (line: string) => rowsFrom(rows, htmlLines(`<p>${line}</p>`))!.length;
    expect(read('May 4, 2027 - Special Election, ballot question on the bond')).toBe(1);
    expect(read('May 4, 2027 - Special Election, voting through 7 PM, as posted')).toBe(1);
    expect(read('Ballots for the election are mailed May 4, 2027')).toBe(0);
    expect(read('May 4, 2027 - Last day to register for the primary election')).toBe(0);
  });

  it('does not fetch a site whose robots.txt cannot be read', async () => {
    for (const fail of [500, 'timeout'] as const) {
      const asked: string[] = [];
      const fetch = (async (url: string) => {
        asked.push(url);
        if (fail === 'timeout') throw new Error('timed out');
        return new Response('', { status: fail });
      }) as unknown as typeof globalThis.fetch;
      const r = await watch('', { fetch });
      expect(r.code).toBe(2);
      expect(texts(r)).toContain('robots.txt could not be read');
      expect(asked).toEqual(['https://example.gov/robots.txt', 'https://example.gov/robots.txt']);
    }
  });

  it('check:2027 leaves a closed page to a person, never OK, and fails once that check is old', async () => {
    const la = ELECTIONS_2027.find((e) => e.state === 'la' && e.date === '2027-03-13')!;
    const asked: string[] = [];
    const fetch = (async (url: string) => { asked.push(url); return new Response('User-agent: *\nDisallow: /'); }) as unknown as typeof globalThis.fetch;
    vi.stubGlobal('fetch', fetch);
    const { problems, checked } = await problemsWith({ ...la, registerBy: undefined, confirm: undefined }, polite(fetch, 0).gate);
    vi.unstubAllGlobals();
    expect(asked).toEqual(['https://www.sos.la.gov/robots.txt']);
    expect(problems.filter(Boolean)).toHaveLength(2);
    expect(problems.every((p) => p!.startsWith('needs a person'))).toBe(true);
    expect(verdict(problems, checked, new Date('2026-12-28T12:00:00Z')).status).toBe('UNREAD');
    expect(verdict(problems, checked, new Date('2027-02-08T12:00:00Z')).status).toBe('FAIL');
  });

  it('watches or hand checks every document our list cites', () => {
    const covered = new Set([...SOURCES.map((s) => s.url), ...HAND_CHECKS.flatMap((h) => h.url ?? [])]);
    const cited = ELECTIONS_2027.flatMap((e) => [e.sourceUrl, e.officesSourceUrl, e.ifNeededUrl, ...(e.confirm ?? []).map((c) => c.url)]);
    expect(cited.filter((url) => url && !covered.has(url))).toEqual([]);
  });

  it('a row dropping off after its day is not news', async () => {
    await watch(page(TWO));
    ok();
    expect((await watch(page(TWO.slice(1)), { now: new Date('2027-03-10T12:00:00Z'), elections: [] })).finds.map((f) => f.type)).toEqual(['missed']);
  });

  it('never calls a page it could not read OK', async () => {
    const cases: [string | number, RegExp][] = [
      [403, /refused \(HTTP 403\)/], [202, /refused \(HTTP 202\)/], [500, /HTTP 500/], ['', /empty page/],
      ['<title>Just a moment...</title>', /robot check/],
      ['<h1>A new design</h1><p>March 9, 2027 - Special Election</p>', /layout changed/],
      ['<h1>Upcoming Elections</h1><p>Coming soon.</p>', /layout changed/],
    ];
    for (const [body, why] of cases) {
      const r = await watch(body);
      expect(r.code, String(body)).toBe(2);
      expect(r.finds[0].type).toBe('unread');
      expect(r.finds[0].text).toMatch(why);
    }
  });

  it('tries once more when a request fails, and never after a refusal', async () => {
    const asked: string[] = [];
    await watch('', { fetch: serve({ [URL_A]: [500, page(TWO)] }, asked) });
    expect(asked).toHaveLength(2);
    expect((await watch([500, page(TWO)])).finds.map((f) => f.type)).not.toContain('unread');
    asked.length = 0;
    await watch('', { fetch: serve({ [URL_A]: 403 }, asked) });
    expect(asked).toHaveLength(1);
    let calls = 0;
    const flaky = retryingFetch((async () => { if (!calls++) throw new Error('reset'); return new Response('ok'); }) as typeof fetch, 0);
    expect((await flaky(URL_A)).status).toBe(200);
  });

  it('does not open a page robots.txt disallows', async () => {
    const robots = 'User-agent: Googlebot\nDisallow:\n\nUser-agent: *\nDisallow: /\n';
    expect(allowed(robots, URL_A)).toBe(false);
    expect(allowed('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /search\nDisallow: /*.pdf$', URL_A)).toBe(true);
    expect(allowed('User-agent: *\nDisallow: /*.pdf$', 'https://example.gov/a.pdf')).toBe(false);
    const asked: string[] = [];
    const fetch = (async (url: string) => { asked.push(url); return new Response(robots); }) as unknown as typeof globalThis.fetch;
    expect((await watch('', { fetch })).code).toBe(2);
    expect(asked).toEqual(['https://example.gov/robots.txt']);
  });

  it('does not open a page robots.txt closes to a Claude agent, in any of our checks', async () => {
    const named = (name: string, rule = 'Disallow: /') => `User-agent: *\nDisallow: /search\n\nUser-agent: ${name}\n${rule}\n`;
    for (const name of ['ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'Claude-Web', 'anthropic-ai']) expect(allowed(named(name), URL_A), name).toBe(false);
    // Its own group must close this path, not another one, and other companies' rules are not ours.
    for (const open of [named('ClaudeBot', 'Disallow: /private'), named('ClaudeBot', 'Crawl-delay: 5'), named('GPTBot'), 'User-agent: ClaudeBot\nUser-agent: *\nDisallow: /search\nAllow: /']) expect(allowed(open, URL_A), open).toBe(true);
    // A rule for our own name does not undo one for Claude.
    expect(allowed(`User-agent: PlainBallotCheck\nAllow: /\n\n${named('ClaudeBot')}`, URL_A)).toBe(false);

    const asked: string[] = [];
    const fetch = (async (url: string) => { asked.push(url); return new Response(named('ClaudeBot')); }) as unknown as typeof globalThis.fetch;
    const watched = await watch('', { fetch });
    expect(watched.code).toBe(2);
    expect(texts(watched)).toContain('needs a person');
    let opened = 0;
    const check = async () => { opened += 1; return null; };
    const on = (checked: string) => gated(polite(fetch, 0).gate, URL_A, checked, check, new Date('2027-01-04T12:00:00Z'));
    expect((await on('2026-12-25')).status).toBe('NEEDS A PERSON');
    expect((await on('2026-11-01')).status).toBe('FAIL');
    expect(opened).toBe(0);
    expect(new Set(asked)).toEqual(new Set(['https://example.gov/robots.txt']));
  });

  describe('one polite reader for every script', () => {
    const FROM = 'https://a.example.gov/page';
    type Site = { robots?: string; to?: Record<string, string> };
    /** Sites with their own robots.txt and redirects. Notes each request and the second it was sent. */
    const web = (sites: Record<string, Site>, asked: string[] = []) => {
      const start = Date.now();
      return (async (url: string) => {
        asked.push(`${(Date.now() - start) / 1000}s ${url}`);
        const { origin, pathname } = new URL(url);
        const site = sites[origin] ?? {};
        if (pathname === '/robots.txt') return new Response(site.robots ?? '', { status: site.robots ? 200 : 404 });
        const to = site.to?.[pathname];
        return to ? new Response(null, { status: 302, headers: { location: to } }) : new Response(page(TWO));
      }) as unknown as typeof globalThis.fetch;
    };
    const urls = (asked: string[]) => asked.map((a) => a.split(' ')[1]).filter((u) => !u.endsWith('/robots.txt'));
    const A = 'https://a.example.gov';
    const B = 'https://b.example.gov';
    const CLAUDE = 'User-agent: ClaudeBot\nDisallow: /';
    afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

    it('follows a redirect only where robots.txt allows the next address', async () => {
      const asked: string[] = [];
      const get = web({ [A]: { to: { '/page': '/new', '/new': `${B}/moved` } } }, asked);
      expect((await polite(get, 0).fetch(FROM)).status).toBe(200);
      expect(urls(asked)).toEqual([FROM, `${A}/new`, `${B}/moved`]);
    });

    it.each([
      ['another host', { [A]: { to: { '/page': `${B}/moved` } }, [B]: { robots: CLAUDE } }, `${B}/moved`],
      ['a closed path on the same host', { [A]: { robots: 'User-agent: *\nDisallow: /closed', to: { '/page': '/closed/page' } } }, `${A}/closed/page`],
    ] as [string, Record<string, Site>, string][])('stops at a redirect to %s, in every script', async (_name, sites, stopped) => {
      const asked: string[] = [];
      const why = `needs a person: robots.txt disallows scripts (${stopped}), reached by a redirect`;
      const { gate, fetch } = polite(web(sites, asked), 0);
      await expect(fetch(FROM)).rejects.toThrow(why);

      // The weekly check, and the two that share gated().
      vi.stubGlobal('fetch', fetch);
      const ours: Election2027 = { state: 'va', date: '2027-03-09', name: 'Special Election', sourceUrl: FROM, snippet: TWO[0], moreSnippets: ['Town of Purcellville'], offices: [], checked: '2026-12-23', since: '2026-12-23' };
      vi.resetModules(); // A page is kept for the whole run, so each case starts with none.
      const weekly = await (await import('../scripts/check-2027')).problemsWith(ours, gate);
      expect(weekly.problems).toEqual([`could not read the source (${why})`]);
      expect(verdict(weekly.problems, weekly.checked, new Date('2026-12-28T12:00:00Z')).status).toBe('UNREAD');
      expect(verdict(weekly.problems, weekly.checked, new Date('2027-02-08T12:00:00Z')).status).toBe('FAIL');
      const terms = await import('../scripts/check-terms');
      const on = (checked: string) => gated(gate, FROM, checked, () => terms.checkTerm({ sourceUrl: FROM, snippet: TWO[0] }), new Date('2027-01-04T12:00:00Z'));
      expect((await on('2026-12-25')).status).toBe('NEEDS A PERSON');
      expect((await on('2026-11-01')).status).toBe('FAIL');

      // The daily watch.
      const watched = await watch('', { sources: [{ ...rows, url: FROM }], fetch: web(sites, asked) });
      expect(watched.code).toBe(2);
      expect(texts(watched)).toContain(why);
      expect(new Set(urls(asked))).toEqual(new Set([FROM]));
    });

    it('gives up on a redirect loop after 5 redirects', async () => {
      const asked: string[] = [];
      await expect(polite(web({ [A]: { to: { '/page': '/again', '/again': '/page' } } }, asked), 0).fetch(FROM)).rejects.toThrow('more than 5 redirects');
      expect(urls(asked)).toHaveLength(6);
    });

    it('leaves the gap a site asks for, and never makes another site wait', async () => {
      vi.useFakeTimers({ now: NOW });
      const asked: string[] = [];
      const { fetch } = polite(web({ [A]: { robots: 'User-agent: *\nCrawl-delay: 10\nDisallow: /search', to: { '/2': '/3' } } }, asked), 0);
      const all = Promise.all([`${A}/1`, `${A}/2`, `${B}/1`, `${B}/2`].map((url) => fetch(url)));
      await vi.advanceTimersByTimeAsync(29_999);
      expect(asked).not.toContain(`30s ${A}/3`);
      await vi.advanceTimersByTimeAsync(1);
      await all;
      // The redirect waits too.
      expect(asked.filter((a) => a.includes(A))).toEqual([`0s ${A}/robots.txt`, `10s ${A}/1`, `20s ${A}/2`, `30s ${A}/3`]);
      expect(asked.filter((a) => a.includes(B))).toEqual([`0s ${B}/robots.txt`, `0s ${B}/1`, `0s ${B}/2`]);
    });

    it('waits 30 seconds at most, and says so', async () => {
      vi.useFakeTimers({ now: NOW });
      const [asked, notes]: string[][] = [[], []];
      const { fetch } = polite(web({ [A]: { robots: 'User-agent: *\nCrawl-delay: 5\n\nUser-agent: ClaudeBot\nCrawl-delay: 120\nDisallow: /search' } }, asked), 0, (n) => notes.push(n));
      const got = fetch(`${A}/1`);
      await vi.advanceTimersByTimeAsync(30_000);
      await got;
      expect(asked.at(-1)).toBe(`30s ${A}/1`);
      expect(notes).toEqual([`NOTE ${A} asks for 120 seconds between requests; we wait 30`]);
    });
  });

  it('cites no site that is closed to Claude agents, except where a person checks it', () => {
    const closed = /leg\.state\.fl\.us|sos\.vermont\.gov|coloradosprings\.gov|elections\.il\.gov|law\.lis\.virginia\.gov/;
    expect(SOURCES.filter((s) => closed.test(s.url))).toEqual([]);
    expect(Object.values(NEXT_ELECTIONS).filter((e) => closed.test(e!.sourceUrl))).toEqual([]);
    const cited = ELECTIONS_2027.flatMap((e) => [e.sourceUrl, ...(e.confirm ?? []).map((c) => c.url), ...(e.registerBy?.confirm ?? []).map((c) => c.url)]);
    expect(cited.filter((url) => closed.test(url))).toEqual([]);
    expect(HAND_CHECKS.find((h) => h.id === 'co-springs')?.url).toMatch(closed);
  });

  it('keeps saying our words are gone, even after accept', async () => {
    const ours: Election2027 = { state: 'va', date: '2027-03-09', name: 'Special Election', sourceUrl: URL_A, snippet: TWO[0], offices: [], checked: '2026-12-23', since: '2026-12-23' };
    expect(await watch(page(TWO.slice(0, 1)), { elections: [ours] })).toEqual({ code: 0, finds: [] });
    const moved = page(['March 16, 2027 - Special Election, Town of Purcellville']);
    const r = await watch(moved, { elections: [ours] });
    expect(texts(r)).toContain('our words for va 2027-03-09 are not on the page');
    expect(texts(r)).toContain('moved to Mar 16, 2027');
    ok();
    expect(texts(await watch(moved, { elections: [ours] }))).toContain('our words for va 2027-03-09');
  });

  it('flags a changed scan or PDF for a person', async () => {
    const sources: Source[] = [{ id: 'scan', state: 'fl', kind: 'scan', url: 'https://example.gov/a.pdf' }, { id: 'pdf', state: 'wi', kind: 'text', url: 'https://example.gov/b.pdf' }];
    const go = (a: string, b: string) => watch('', { sources, fetch: serve({ [sources[0].url]: a, [sources[1].url]: b }), pdf: (bytes) => bytes.toString() });
    expect((await go('%PDF one', '%PDF April 6, 2027')).code).toBe(0);
    expect((await go('%PDF two', '%PDF April 7, 2027')).finds.map((f) => [f.id, f.type])).toEqual([['scan', 'changed'], ['pdf', 'changed']]);
  });

  it('a scanned order that differs from the one a person read stays flagged after accept', async () => {
    const scan: Source = { id: 'scan', state: 'fl', kind: 'scan', url: 'https://example.gov/a.pdf' };
    const ours = { ...ELECTIONS_2027[0], confirm: [{ url: scan.url, label: 'order', snippet: 'January 26, 2027', sha256: '0'.repeat(64) }], sourceUrl: URL_A };
    const go = () => watch('', { sources: [scan], elections: [ours], fetch: serve({ [scan.url]: '%PDF new' }) });
    expect((await go()).finds.map((f) => f.type)).toEqual(['ours']);
    ok();
    expect((await go()).finds.map((f) => f.type)).toEqual(['ours']);
  });

  it('a run that did not happen is not OK', async () => {
    expect(health(state, NOW)).toContain('never finished');
    await watch(page(TWO));
    expect(health(state, NOW)).toBeNull();
    expect(health(state, new Date('2026-12-24T15:00:00Z'))).toContain('did not run');
    const late = await watch(page(TWO), { now: new Date('2026-12-26T12:00:00Z') });
    expect(late.code).toBe(2);
    expect(late.finds[0].type).toBe('missed');
    writeFileSync(state, '{ broken');
    await expect(watch(page(TWO))).rejects.toThrow();
  });

  it('lists hand checks once they are more than 30 days old', async () => {
    await watch(page(TWO), { hand: HAND_CHECKS });
    ok();
    const quiet = await watch(page(TWO), { hand: HAND_CHECKS, now: new Date('2027-01-22T12:00:00Z') });
    expect(quiet.finds.filter((f) => f.type === 'hand')).toEqual([]);
    const due = await watch(page(TWO), { hand: HAND_CHECKS, now: new Date('2027-01-25T12:00:00Z') });
    expect(due.finds.filter((f) => f.type === 'hand')).toHaveLength(HAND_CHECKS.length);
  });

  it('watches no page that refused us, and every scanned order we cite', () => {
    for (const s of SOURCES) expect(s.url).not.toContain('sos.la.gov');
    const cited = new Set(ELECTIONS_2027.flatMap((e) => (e.confirm ?? []).filter((c) => c.sha256).map((c) => c.url)));
    expect(SOURCES.filter((s) => s.kind === 'scan').map((s) => s.url).sort()).toEqual([...cited].sort());
    expect(new Set(SOURCES.map((s) => s.id)).size).toBe(SOURCES.length);
    expect(new Set(SOURCES.map((s) => s.url)).size).toBe(SOURCES.length);
  });

  it('reads the ways official pages write a date', () => {
    expect(datesIn('Tuesday, April 6, 2027 and 11/2/27 and Sept. 8, 2027')).toEqual(['2027-04-06', '2027-11-02', '2027-09-08']);
    expect(datesIn('February 9 Election')).toEqual([]);
    expect(datesIn('February 9 Election', 2027)).toEqual(['2027-02-09']);
  });
});
