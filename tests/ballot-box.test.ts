import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '../next.config';
import { GET } from '../app/embed/[slug]/route';
import PutABallotOnYourSite, { metadata } from '../app/put-a-ballot-on-your-site/page';
import { ballotBoxHasNames, ballotBoxIsCurrent, ballotBoxOffice } from '../lib/ballot-box';
import { ballotBoxHtml } from '../lib/ballot-box-html';
import { ballotBoxSnippet } from '../lib/ballot-box-snippet';
import { CITY_CANDIDATE_LISTS } from '../lib/city-candidates';
import { electionPage } from '../lib/election-pages';
import { LLMS_TXT } from '../lib/llms';
import sitemap from '../app/sitemap';
import { track } from '@vercel/analytics/server';

vi.mock('@vercel/analytics/server', () => ({ track: vi.fn() }));
// These tests check addresses and the box, not page dates, so skip one git call per sitemap page.
vi.mock('@/lib/page-dates', async (original) => ({ ...(await original<typeof import('@/lib/page-dates')>()), lastChanged: () => undefined }));
afterEach(() => vi.useRealTimers());

const response = (slug: string) => GET(new Request(`https://plainballot.com/embed/${slug}`), { params: Promise.resolve({ slug }) } as never);
const daysFrom = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const on = (day: string) => vi.useFakeTimers({ now: new Date(`${day}T17:00:00Z`), toFake: ['Date'] });

describe('ballot box freshness', () => {
  it('accepts the 14-day and near-election 7-day boundaries, but never future or past dates', () => {
    const list = { checked: '2027-01-01', electionDate: '2027-02-23' };
    expect(ballotBoxIsCurrent(list, daysFrom(list.checked, 14))).toBe(true);
    expect(ballotBoxIsCurrent(list, daysFrom(list.checked, 15))).toBe(false);
    expect(ballotBoxIsCurrent({ checked: '2027-02-02', electionDate: list.electionDate }, '2027-02-09')).toBe(true);
    expect(ballotBoxIsCurrent({ checked: '2027-02-02', electionDate: list.electionDate }, '2027-02-10')).toBe(false);
    expect(ballotBoxIsCurrent({ checked: '2027-01-26', electionDate: list.electionDate }, '2027-02-02')).toBe(true);
    expect(ballotBoxIsCurrent({ checked: '2027-01-25', electionDate: list.electionDate }, '2027-02-02')).toBe(false);
    expect(ballotBoxIsCurrent({ checked: '2027-02-20', electionDate: list.electionDate }, '2027-02-19')).toBe(false);
    expect(ballotBoxIsCurrent({ checked: '2027-02-23', electionDate: list.electionDate }, '2027-02-23')).toBe(true);
    expect(ballotBoxIsCurrent({ checked: '2027-02-23', electionDate: list.electionDate }, '2027-02-24')).toBe(false);
    expect(ballotBoxIsCurrent({ checked: '2026-02-30', electionDate: list.electionDate }, '2026-03-01')).toBe(false);
    expect(ballotBoxIsCurrent({ checked: '', electionDate: list.electionDate }, '2026-12-29')).toBe(false);
    expect(ballotBoxIsCurrent(undefined, '2026-12-29')).toBe(false);
  });

  it('hides all names when a contest is missing', () => {
    const list = CITY_CANDIDATE_LISTS[1];
    expect(ballotBoxHasNames(list, list.checked)).toBe(true);
    expect(ballotBoxHasNames({ ...list, contests: [{ ...list.contests![0], candidates: [] }] }, list.checked)).toBe(false);
  });
});

describe('ballot box output', () => {
  it('uses every existing list in order, with its source, date, notes, and full-page link', () => {
    for (const list of CITY_CANDIDATE_LISTS) {
      const html = ballotBoxHtml(list.slug, list.checked)!;
      const page = electionPage(list.slug)!;
      expect(html).toContain(page.heading);
      expect(html).toContain(list.sourceUrl.replaceAll('&', '&amp;'));
      expect(html).toContain(`Checked <time datetime="${list.checked}"`);
      expect(html).toContain(`${page.path}?ct=pb-box`);
      expect(html).toContain('rel="canonical"');
      expect(html).toContain('noindex');
      expect(html).toContain('target="_blank" rel="noopener noreferrer"');
      expect(html).toContain('(opens in a new tab)');
      expect([...html.matchAll(/<a\s[^>]*>/g)].every(([anchor]) => anchor.includes('target="_blank"') && anchor.includes('rel="noopener noreferrer"'))).toBe(true);
      expect(html).not.toMatch(/<script|<nav|<header/);
      for (const group of list.contests ?? [{ candidates: list.candidates.map(({ name }) => name) }]) {
        let last = -1;
        for (const name of group.candidates) {
          const found = html.indexOf(name.replaceAll('&', '&amp;').replaceAll('"', '&quot;'));
          expect(found, name).toBeGreaterThan(last);
          last = found;
        }
      }
      for (const line of list.details ?? []) expect(html).toContain(line);
      for (const part of list.notice) expect(html).toContain(part.text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll("'", '&#39;'));
      if (page.elections[0].nonpartisan) expect(html).toContain(page.elections[0].nonpartisan.text);
    }
  });

  it('shows only the safe fallback after expiry, including an election office link', async () => {
    for (const list of CITY_CANDIDATE_LISTS) {
      on(daysFrom(list.checked, 15));
      const res = await response(list.slug);
      expect(res.headers.get('cache-control')).toBe('public, max-age=0, s-maxage=300');
      expect(res.headers.get('vary')).toBe('Referer');
      expect(res.headers.get('set-cookie')).toBeNull();
      expect(res.headers.get('x-robots-tag')).toContain('noindex');
      expect(res.headers.get('content-security-policy')).toContain('frame-ancestors *');
      const html = await res.text();
      expect(html).toContain("Check your county's election site for the current ballot.");
      expect(html).toContain(`<h1>${electionPage(list.slug)!.heading}</h1>`);
      expect(html).toContain(`href="${ballotBoxOffice(list.slug)!.url}"`);
      expect(html).toContain(ballotBoxOffice(list.slug)!.name);
      for (const name of list.contests?.flatMap((contest) => contest.candidates) ?? list.candidates.map(({ name }) => name)) expect(html).not.toContain(name);
    }
    expect((await response('unknown')).status).toBe(404);
  });

  it('fails closed on invalid source data', async () => {
    const list = CITY_CANDIDATE_LISTS[0];
    on(list.checked);
    const original = list.electionDate;
    try {
      list.electionDate = 'invalid';
      const html = await (await response(list.slug)).text();
      expect(html).toContain("Check your county's election site for the current ballot.");
      expect(html).toContain(ballotBoxOffice(list.slug)!.name);
      for (const candidate of list.candidates) expect(html).not.toContain(candidate.name);
    } finally { list.electionDate = original; }
  });

  it('uses the same safe office fallback when rendering throws', async () => {
    for (const list of CITY_CANDIDATE_LISTS) {
      on(list.checked);
      const original = list.sourceNote;
      try {
        list.sourceNote = null as never;
        const res = await response(list.slug);
        expect(res.headers.get('cache-control')).toBe('public, max-age=0, s-maxage=300');
        const html = await res.text();
        expect(html).toContain(`<h1>${electionPage(list.slug)!.heading}</h1>`);
        expect(html).toContain(`href="${ballotBoxOffice(list.slug)!.url}"`);
        expect(html).not.toContain('href="#"');
        for (const name of list.contests?.flatMap((contest) => contest.candidates) ?? list.candidates.map(({ name }) => name)) expect(html).not.toContain(name);
      } finally { list.sourceNote = original; }
    }
  });

  it('shows names only through the last fresh day and election day', async () => {
    for (const list of CITY_CANDIDATE_LISTS) {
      const firstName = list.contests?.[0].candidates[0] ?? list.candidates[0].name;
      const electionDate = list.electionDate!;
      // The 14-day window ends once the election is within 21 days.
      const lastFarDay = [daysFrom(list.checked, 14), daysFrom(electionDate, -22)].sort()[0];
      const lastNearDay = [daysFrom(list.checked, 7), electionDate].sort()[0];
      const lastFresh = [lastFarDay, lastNearDay].sort()[1];
      const firstStale = daysFrom(lastFresh, 1);
      for (const [day, hasNames] of [[lastFresh, true], [firstStale, false]] as const) {
        on(day);
        const res = await response(list.slug);
        expect(res.headers.get('cache-control')).toBe(`public, max-age=0, s-maxage=${hasNames ? 3600 : 300}`);
        expect(await res.text()).toContain(hasNames ? firstName : ballotBoxOffice(list.slug)!.name);
      }
      const original = list.checked;
      try {
        list.checked = electionDate;
        for (const [day, hasNames] of [[electionDate, true], [daysFrom(electionDate, 1), false]] as const) {
          on(day);
          const res = await response(list.slug);
          expect(res.headers.get('cache-control')).toBe(`public, max-age=0, s-maxage=${hasNames ? 3600 : 300}`);
          expect(await res.text()).toContain(hasNames ? firstName : ballotBoxOffice(list.slug)!.name);
        }
      } finally { list.checked = original; }
    }
  });

  it('keeps DENY off embeds and on other paths', async () => {
    const rules = await config.headers!();
    const framing = rules.find((rule) => rule.headers.some((header) => header.key === 'X-Frame-Options'))!;
    const matcher = new RegExp(`^/${framing.source.slice('/:path('.length, -1)}$`);
    expect(matcher.test('/embed/illinois-evanston-city-election')).toBe(false);
    for (const path of ['/', '/embed', '/embedding', '/elections/2027/x']) expect(matcher.test(path)).toBe(true);
    expect(matcher.test('/privacy')).toBe(true);
    expect(matcher.test('/put-a-ballot-on-your-site')).toBe(true);
    expect(framing.headers.find((header) => header.key === 'X-Frame-Options')?.value).toBe('DENY');
  });

  it('renders the soonest list and code before JavaScript, with all choices', () => {
    on('2026-12-29');
    const html = renderToStaticMarkup(createElement(PutABallotOnYourSite));
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeGreaterThanOrEqual(120);
    expect(String(metadata.description).length).toBeLessThanOrEqual(155);
    expect(html).toContain('class="pp-mast"');
    expect(html).toContain('Your city, county, or state');
    expect(html).toContain('It sets no cookies, and we record nothing about your readers.');
    expect(html).toContain('An example. Search or pick yours above.');
    expect(html.match(/>Copy the code</g)).toHaveLength(1);
    expect(html).toContain('Covers Senate 39 and House 111 and 112 only');
    expect(html).toContain(`/embed/${CITY_CANDIDATE_LISTS[1].slug}`);
    expect(html).not.toContain(`/embed/${CITY_CANDIDATE_LISTS[0].slug}`);
    expect(html.indexOf('Your city, county, or state')).toBeLessThan(html.indexOf('Miami-Dade County, Florida'));
    expect(html.indexOf('Miami-Dade County, Florida')).toBeLessThan(html.indexOf('Copy the code'));
    expect(html.indexOf('Copy the code')).toBeLessThan(html.indexOf('<iframe'));
    expect(html.indexOf('<iframe')).toBeLessThan(html.indexOf('candidate-list-code'));
    expect(html.indexOf('candidate-list-code')).toBeLessThan(html.indexOf('How it works'));
    for (const list of CITY_CANDIDATE_LISTS) {
      const snippet = ballotBoxSnippet(list.slug)!;
      expect(snippet).toContain(`title="${electionPage(list.slug)!.heading}"`);
      expect(snippet).toContain('loading="lazy"');
      expect(snippet).toContain(`<a href="${ballotBoxOffice(list.slug)!.url}">${ballotBoxOffice(list.slug)!.name}</a>`);
      expect(html).toContain(list.electionDate!);
      expect(LLMS_TXT).not.toContain(`/embed/${list.slug}`);
    }
  });

  it('offers only elections that have not ended in Eastern time', () => {
    on('2027-02-24');
    const html = renderToStaticMarkup(createElement(PutABallotOnYourSite));
    expect(html).not.toContain('/embed/illinois-evanston-city-election');
    expect(html).not.toContain('/embed/florida-miami-dade-special-election');
    expect(html).toContain('/embed/arizona-phoenix-city-election');
  });

  it('keeps embed URLs out of the sitemap', async () => {
    const items = await sitemap();
    const urls = items.map((item) => item.url);
    expect(urls.some((url) => url.includes('/embed/'))).toBe(false);
    expect(urls).toContain('https://plainballot.com/put-a-ballot-on-your-site');
    const changed = items.find((item) => item.url.endsWith('/put-a-ballot-on-your-site'))?.lastModified;
    expect(String(changed) >= '2026-12-29').toBe(true);
  });

  it('counts one production event with only the box and referring hostname', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.mocked(track).mockClear();
    const request = new Request('https://plainballot.com/embed/illinois-evanston-city-election', { headers: { referer: 'https://news.example/story?reader=secret', cookie: 'reader=secret', 'x-forwarded-for': '192.0.2.1' } });
    await GET(request, { params: Promise.resolve({ slug: 'illinois-evanston-city-election' }) } as never);
    expect(track).toHaveBeenCalledTimes(1);
    const [event, props, options] = vi.mocked(track).mock.calls[0];
    expect(event).toBe('Ballot box in use');
    expect(props).toEqual({ box: 'illinois-evanston-city-election', site: 'news.example' });
    expect(options?.headers).toBeInstanceOf(Headers);
    expect((options?.headers as Headers).get('cookie')).toBeNull();
    expect((options?.headers as Headers).get('x-forwarded-for')).toBeNull();
    for (const referer of [null, 'https://plainballot.com/page', 'https://www.plainballot.com/page', 'bad-url']) {
      vi.mocked(track).mockClear();
      const headers = referer ? { referer } : undefined;
      await GET(new Request('https://plainballot.com/embed/illinois-evanston-city-election', { headers }), { params: Promise.resolve({ slug: 'illinois-evanston-city-election' }) } as never);
      expect(track).not.toHaveBeenCalled();
    }
    vi.unstubAllEnvs();
  });

  it('does not wait over one second for analytics', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.mocked(track).mockImplementationOnce(() => new Promise(() => {}));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const pending = GET(new Request('https://plainballot.com/embed/illinois-evanston-city-election', { headers: { referer: 'https://news.example/' } }), { params: Promise.resolve({ slug: 'illinois-evanston-city-election' }) } as never);
    await vi.waitFor(() => expect(track).toHaveBeenCalled());
    await vi.advanceTimersByTimeAsync(1000);
    expect((await pending).status).toBe(200);
    vi.unstubAllEnvs();
  });
});
