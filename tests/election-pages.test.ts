import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ElectionPage, { generateMetadata, generateStaticParams } from '../app/elections/2027/[slug]/page';
import Elections2027 from '../app/elections/2027/page';
import NextBallot from '../app/next-ballot/page';
import sitemap from '../app/sitemap';
import { longDate } from '../lib/ballot/state-races';
import { EVANSTON_CANDIDATES } from '../lib/city-candidates';
import { electionPage, electionPages, pageChanged, pageDescription, pagePath, pageSlug, pageTitle } from '../lib/election-pages';
import { countdown } from '../lib/countdown';
import { ELECTIONS_2027, electionTitle } from '../lib/elections-2027';
import { htmlToMarkdown } from '../lib/markdown';
import { electionDay } from '../lib/next-election';
import { SITE_URL } from '../lib/share';

vi.mock('../lib/ballot/data', async (original) => ({ ...(await original<object>()), allContests: async () => [], dataUpdated: async () => undefined }));
// Each page render asks git for a date twice, a new process each time: slow, and a timeout on a
// busy machine. tests/page-dates.test.ts covers the real dates.
vi.mock('../lib/page-dates', async (original) => ({ ...(await original<object>()), lastChanged: () => '2026-12-01' }));
afterEach(() => vi.useRealTimers());

const params = (slug: string) => ({ params: Promise.resolve({ slug }) }) as never;
const html = async (slug: string) => renderToStaticMarkup(await ElectionPage(params(slug))).replace(/&#x27;/g, '’').replace(/&amp;/g, '&');
const on = (day: string) => vi.useFakeTimers({ now: new Date(`${day}T17:00:00Z`), toFake: ['Date'] });
const LOCAL_CONTEST_LINE = 'Only where your area has a contest';

describe('2027 election pages', () => {
  const pages = electionPages();

  it('answers the Evanston mayor search before the election details', async () => {
    const { slug, checked } = EVANSTON_CANDIDATES;
    on(checked);
    const out = await html(slug);
    const opening = out.match(/<main[^>]*>(.*?)<\/ol>/)?.[1] ?? '';
    const names = [...opening.matchAll(/<a href="([^"]+)" rel="nofollow noopener">([^<]+)<\/a>/g)]
      .map(([, url, name]) => [name, url]);
    expect(names).toEqual([
      ['Jeffrey “Jeff” Boarini', 'https://www.jeffbformayor.com/'],
      ['Stephanie Mendoza', 'https://stephanieformayor.com/'],
      ['Jane Grover', 'https://www.groverforevanston.com/'],
      ['Ann Rainey', 'https://www.annrainey.com/'],
      ['Gilo Logan', 'https://www.giloforevanston.com/'],
      ['Jeffrey P. “Jeff” Smith', 'https://www.jeff4evanston.org/'],
    ]);
    expect(opening).toContain('Who is running for mayor of Evanston in 2027?');
    expect(opening.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(out).toContain(`Updated <time dateTime="${checked}">${longDate(checked)}</time>`);
    expect(out).toContain('Stephanie Mendoza, is one of the candidates.');
    expect(out).toContain('https://patch.com/illinois/evanston/evanston-mayoral-candidate-jeff-smith-withdraws-2027-election');
    expect(out).toContain('a name stays on the ballot after December 17, 2026');
    expect(out.match(/We list every name on the official ballot and don’t endorse anyone\./g)).toHaveLength(1);
    const metadata = await generateMetadata(params(slug));
    expect(metadata.title).toMatch(/Evanston mayor candidates 2027/);
    expect(String(metadata.title).length).toBeLessThanOrEqual(60);
    expect(metadata.description).toMatch(/Evanston mayor candidates 2027/);
    const markdown = htmlToMarkdown(out, `${SITE_URL}/elections/2027/${slug}`);
    for (const [name, url] of names) expect(markdown).toContain(`[${name}](${url})`);
    expect(await html('illinois-chicago-city-election')).not.toContain('jeffbformayor.com');
  });

  it('shows both official candidate lists before election details and uses past tense afterward', async () => {
    on('2026-12-28');
    for (const [slug, groups, source] of [
      ['florida-miami-dade-special-election', [['David Borrero', 'Alex Rizo'], ['Roberto J. Alonso', 'Digna Cabral', 'Marco Insua', 'Ian Vallecillo'], ['Abdel Jimenez', 'Mery Lopez-Palma', 'Melissa &quot;La Candela&quot; Saldaña Ocasio', 'Jesus Tundidor']], '2027-01-26-special-primary-election-sample-ballot.pdf'],
      ['arizona-phoenix-city-election', [['Matt Evans', 'Julie Read'], ['Ashley Harder', 'Ed Hermes']], '11.3.26_Final_Official_Summary_Report.pdf'],
    ] as const) {
      const out = await html(slug);
      const opening = out.split('pp-state-section')[0];
      expect(opening).toContain(source);
      expect((opening.match(/<h1\b/g) ?? [])).toHaveLength(1);
      expect((await generateMetadata(params(slug))).title!.toString().length).toBeLessThanOrEqual(60);
      for (const group of groups) {
        let last = -1;
        for (const name of group) {
          const found = opening.indexOf(name);
          expect(found, name).toBeGreaterThan(last);
          last = found;
        }
      }
      expect(opening).toContain(slug.startsWith('arizona') ? 'We list both finalists in each district and don’t endorse anyone.' : 'We list every name in the official document and don’t endorse anyone.');
      expect(opening).not.toMatch(/rel="nofollow noopener"/);
    }
    on('2027-03-10');
    expect(await html('arizona-phoenix-city-election')).toContain('Who was in the Phoenix City Council runoff?');
    expect(await html('illinois-evanston-city-election')).toContain('Who was on the ballot for mayor of Evanston in 2027?');
    expect(await html('florida-special-election')).toContain('href="/elections/2027/florida-miami-dade-special-election"');
  });

  it('links each full ballot page to the box instructions', async () => {
    for (const slug of ['illinois-evanston-city-election', 'florida-miami-dade-special-election', 'arizona-phoenix-city-election']) {
      expect(await html(slug)).toContain('href="/put-a-ballot-on-your-site">Run a local site? Put this candidate list on it</a>');
    }
  });

  it('reaches every entry, from its page, both lists, and the sitemap', async () => {
    on('2026-12-23');
    expect(new Set(pages.flatMap((p) => p.elections)).size).toBe(ELECTIONS_2027.length);
    expect(electionPage('florida-miami-dade-special-election')!.elections.map((e) => e.date)).toEqual(['2027-01-26']);
    for (const e of ELECTIONS_2027) expect(electionPage(pageSlug(e))!.elections).toContain(e);
    expect(generateStaticParams().map((x) => x.slug)).toEqual(pages.map((p) => p.slug));
    for (const list of [Elections2027, NextBallot]) {
      const out = renderToStaticMarkup(createElement(list));
      for (const p of pages.filter((p) => p.slug !== 'florida-miami-dade-special-election')) expect(out, p.slug).toContain(`href="${p.path}"`);
    }
    const urls = (await sitemap()).map((x) => x.url);
    for (const p of pages) expect(urls.filter((u) => u === p.url), p.slug).toHaveLength(1);
  });

  it('labels only local-contest-only entries in every rendered election list', async () => {
    on('2026-12-23');
    const local = ELECTIONS_2027.filter((e) => e.localContestOnly && !e.statewideQuestion);
    for (const List of [Elections2027, NextBallot]) {
      const out = renderToStaticMarkup(createElement(List));
      const rows = [...out.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((match) => match[1]);
      expect(rows.filter((row) => row.includes(LOCAL_CONTEST_LINE))).toHaveLength(local.length);
      for (const e of local) {
        const row = rows.find((text) => text.includes(electionTitle(e)) && text.includes(electionDay(e.date)) && text.includes(e.sourceUrl));
        expect(row, `${List.name}: ${e.state} ${e.date}`).toContain(LOCAL_CONTEST_LINE);
      }
    }

    for (const p of pages) {
      const out = await html(p.slug);
      const count = p.elections.filter((e) => e.localContestOnly && !e.statewideQuestion).length;
      expect(out.match(new RegExp(LOCAL_CONTEST_LINE, 'g')) ?? [], p.slug).toHaveLength(count);
    }
  });

  it('keeps these addresses, whatever the dates', () => {
    expect(pages.map((p) => p.slug).sort()).toEqual([
      'arizona-phoenix-city-election', 'colorado-denver-city-election', 'district-of-columbia-special-election', 'florida-miami-dade-special-election', 'florida-special-election', 'georgia-local-election-day', 'idaho-local-election-day',
      'illinois-chicago-city-election', 'illinois-evanston-city-election', 'indiana-local-election-day', 'kentucky', 'louisiana', 'louisiana-special-election',
      'michigan-local-election-day', 'mississippi', 'missouri-local-election-day', 'new-hampshire-local-election-day', 'new-jersey',
      'new-york-local-election-day', 'north-carolina-charlotte-city-election', 'north-carolina-durham-city-election', 'north-carolina-local-election-day',
      'ohio-local-election-day', 'oklahoma-local-election-day', 'oregon-local-election-day', 'pennsylvania',
      'texas-local-election-day', 'vermont-local-election-day', 'virginia', 'virginia-special-election', 'washington-local-election-day',
      'wisconsin', 'wisconsin-local-election-day',
    ]);
    const moved = ELECTIONS_2027.map((e) => ({ ...e, date: '2027-12-30' }));
    expect(moved.map(pagePath)).toEqual(ELECTIONS_2027.map(pagePath));
    for (const p of pages) expect(p.path).not.toMatch(/january|february|march|april|\d{2}-\d{2}/);
  });

  it('has unique titles, headings, descriptions, and a canonical address', async () => {
    for (const make of [pageTitle, pageDescription, (p: (typeof pages)[number]) => p.heading]) {
      expect(new Set(pages.map(make)).size).toBe(pages.length);
    }
    for (const p of pages) {
      expect(pageTitle(p), p.slug).not.toMatch(/[–—]/);
      expect(pageDescription(p).length, p.slug).toBeLessThanOrEqual(160);
      expect((await generateMetadata(params(p.slug))).alternates?.canonical).toBe(p.path);
      expect(p.url).toBe(`${SITE_URL}${p.path}`);
    }
  });

  it('puts no district number in a heading that its entries lack', () => {
    for (const p of pages) {
      const known = p.elections.flatMap((e) => `${e.area ?? ''}`.match(/\d+/g) ?? []);
      for (const n of p.heading.replace('2027', '').match(/\d+/g) ?? []) expect(known, p.slug).toContain(n);
    }
  });

  it('shows each entry’s date, area, offices, and every official source', async () => {
    on('2026-12-23');
    for (const p of pages) {
      const out = await html(p.slug);
      for (const e of p.elections) {
        expect(out).toContain(electionDay(e.date));
        expect(out).toContain(`href="${e.sourceUrl}"`);
        for (const c of e.confirm ?? []) expect(out).toContain(`href="${c.url}"`);
        if (e.area) expect(out).toContain(e.area);
        for (const office of e.offices) expect(out).toContain(office);
      }
      expect(out).toContain('href="https://vote.gov/"');
      expect(out).toContain('href="https://www.usa.gov/state-election-office"');
      expect(out.match(/class="pp-btn"/g)).toHaveLength(1);
      expect(out).not.toContain('"@type":"Event"');
      // No day count is baked into the page: it is counted in the browser.
      expect(out).not.toMatch(/days? left/);
    }
  });

  it('says when both documents come from the same office', async () => {
    expect(await html('district-of-columbia-special-election')).toContain('Same office: <a');
    expect(await html('new-jersey')).toContain('Same office: <a');
    expect(await html('florida-special-election')).not.toContain('Same office');
    expect(await html('colorado-denver-city-election')).toContain('Both documents are from Denver Elections Division, which runs this election.');
  });

  it('calls city, county, and conditional local elections what they are, never statewide by inference', async () => {
    const denver = await html('colorado-denver-city-election');
    expect(denver).toContain('Denver, Colorado General Municipal Election 2027');
    expect(denver).toContain('Only in Denver');
    expect(denver).not.toMatch(/special election|statewide/i);
    const wisconsin = await html('wisconsin-local-election-day');
    expect(wisconsin).toContain('only where an area has a contest that day');
    expect(wisconsin).toContain(LOCAL_CONTEST_LINE);
    expect(wisconsin).not.toMatch(/statewide/i);
    const virginia = await html('virginia-special-election');
    expect(virginia).toContain('Town Council Special Election, Purcellville');
    expect(virginia).toContain('Special Election, Spotsylvania County, Chancellor District');
    expect(virginia).toContain('Special Election, Washington County');
    const areaCopy = [...virginia.matchAll(/<(?:h2|p class="pp-deck sm")[^>]*>(.*?)<\/(?:h2|p)>/g)].map((m) => m[1]).join(' ');
    expect(areaCopy).not.toMatch(/Spotsylvania County(?!, Chancellor District)/);
    expect(virginia).toContain('Washington County');
  });

  it('Texas names the districts whose special election dates are not confirmed', async () => {
    const texas = electionPages().find((p) => p.code === 'tx')!;
    expect(await html(texas.slug)).toContain('State House District 93 and state Senate Districts 14 and 16 also need special elections');
  });

  it('each state page names the places whose election dates are not confirmed', async () => {
    const lines = {
      mississippi: 'State Senate Districts 33 and 45', wisconsin: 'State Assembly District 15', 'wisconsin-local-election-day': 'State Assembly District 15',
      'florida-special-election': 'We could not read the election site for Duval County, which includes Jacksonville, so a local election there may be missing.',
      'new-york-local-election-day': 'State Senate District 35',
    };
    for (const [slug, words] of Object.entries(lines)) expect(await html(slug), slug).toContain(words);
  });

  it('names both Louisiana chambers and attributes their confirming documents', async () => {
    const out = await html('louisiana-special-election');
    expect(out).toContain('Louisiana Senate 22 and House special election 2027');
    expect(out).toContain('State Senate District 22 and State House Districts 22, 61, 77, 94, 99, and 103');
    expect(out).toContain('State Senate District 22: Iberia, Lafayette, and St. Martin parishes; State House District 22: Grant, LaSalle, and Natchitoches parishes');
    expect(out).toContain('State Senate District 22, Louisiana 2027 elections calendar');
    expect(out).toContain('State House District 22 proclamation');
    expect(out).not.toContain('House Speaker’s proclamations');
    expect(out).not.toContain('We have not confirmed the date');
    expect(electionPage('louisiana-special-election')?.path).toBe('/elections/2027/louisiana-special-election');
    expect(await html('louisiana')).not.toContain('State Senate District 22');
  });

  it('New Hampshire says some towns and cities vote on other days, with the laws', async () => {
    const nh = await html('new-hampshire-local-election-day');
    expect(nh).toContain('669-1.htm">Some towns vote on another day.</a>');
    expect(nh).toContain('44-11.htm">Cities can vote on other days.</a>');
  });

  it('Oklahoma April names the statewide question set for that day, with both documents', async () => {
    const ok = await html('oklahoma-local-election-day');
    expect(ok).toContain('On one date below, a statewide question is also set.');
    expect(ok).toContain('Local contests where an area has one, and a statewide question');
    expect(ok.replace(/<[^>]+>/g, '')).toContain('State Question 848, a statewide question, is also set for this day. Check with the State Election Board that it will be held.');
    expect(ok).toContain('proposed-questions.html"');
    expect(ok).toContain('governor-stitt-sends-constitutional-convention');
  });

  it('puts Denver in the new Colorado page address', () => {
    expect(electionPage('colorado-denver-city-election')?.path).toBe('/elections/2027/colorado-denver-city-election');
    expect(electionPage('colorado-city-election')).toBeUndefined();
  });

  it('gives Chicago its dates from the Board, and no names while the list is not final', async () => {
    on('2026-12-28');
    const chicago = await html('illinois-chicago-city-election');
    expect(chicago).toContain('Chicago Board of Election Commissioners</a>');
    expect(chicago).toContain('On the ballot: Mayor, City Clerk, City Treasurer, Alderperson, District Council');
    expect(chicago).toContain('Tuesday, January 26');
    for (const words of ['Sunday, February 7', 'Thursday, February 18', 'Tuesday, March 9', '6 a.m. to 7 p.m.', 'Tuesday, April 6', 'The list is not final', 'I just moved. Can I still vote here?', 'chicagoelections.gov/voting/your-voter-information']) {
      expect(chicago, words).toContain(words);
    }
    expect(chicago).not.toMatch(/Giannoulias|Mendoza|Quigley/i);
    on('2027-02-24');
    expect(await html('illinois-chicago-city-election')).not.toContain('I just moved');
  });

  it('counts days through the date, and claims no result after it', async () => {
    expect(countdown('2027-01-26', false, '2027-01-24')).toBe('2 days left.');
    expect(countdown('2027-01-26', false, '2027-01-25')).toBe('1 day left.');
    expect(countdown('2027-01-26', false, '2027-01-26')).toBe('The date is today.');
    expect(countdown('2027-01-26', false, '2027-01-27')).toBe('This election is over. Plain Ballot does not report results.');
    expect(countdown('2027-03-15', false, '2027-03-13')).toBe('2 days left.'); // across the clock change
    expect(countdown('2027-04-06', true, '2027-04-05')).toBe('1 day left. Held only if needed.');
    expect(countdown('2027-04-06', true, '2027-04-07')).toMatch(/^This date has passed\. Plain Ballot does not say whether/);

    on('2027-01-26');
    expect(await html('florida-special-election')).not.toMatch(/is over|has passed/);
    on('2027-01-27');
    const between = await html('florida-special-election');
    expect(between.match(/This election is over/g)).toHaveLength(1);
    expect(between).not.toContain('This date has passed');
    on('2027-04-07');
    const after = await html('florida-special-election');
    expect(after).toContain('This date has passed');
    expect(after).toContain('(if needed)');
    expect(pageChanged(electionPage('florida-special-election')!)).toBe('2027-04-07');
  });

  it('never lists Arkansas', () => {
    expect(electionPage('arkansas')).toBeUndefined();
    expect(electionPage('arkansas-special-election')).toBeUndefined();
  });
});
