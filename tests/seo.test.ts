import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOME_PAGE_SOURCES, HOME_TITLE, SHARE_IMAGE, SITE_DESCRIPTION, homeJsonLd, pageMetadata, searchDescription, searchTitle } from '../lib/seo';
import { SITE_URL } from '../lib/share';

describe('search basics', () => {
  it('home title carries the words voters search for and fits in a result', () => {
    expect(HOME_TITLE).toMatch(/^Plain Ballot/);
    expect(HOME_TITLE.toLowerCase()).toContain('nonpartisan');
    expect(HOME_TITLE.toLowerCase()).toContain('voter guide');
    expect(HOME_TITLE.length).toBeLessThanOrEqual(60);
  });

  it('truncates a long search title at a word boundary within 60 characters', () => {
    const title = searchTitle('What does this unusually detailed ballot question mean for local voters?');
    expect(title).toBe('What does this unusually detailed ballot question mean...');
    expect(title.length).toBeLessThanOrEqual(60);
  });

  it('recognizes a sentence end followed by a closing quote', () => {
    const first = 'The official summary says, "The measure raises local funds."';
    const second = 'This second sentence is deliberately long enough that including it would push the complete description beyond the search result limit of 160 characters.';
    expect(searchDescription(`${first} ${second}`)).toBe(first);
  });

  it.each(['Inc.', 'Co.', 'Corp.', 'St.', 'No.', 'U.S.', 'e.g.', 'i.e.', 'Dr.', 'Mr.', 'Ms.'])(
    'does not treat %s as a sentence end',
    (abbreviation) => {
      const text = `The official name includes ${abbreviation} ${'additional identifying words '.repeat(7)}before the sentence ends.`;
      expect(searchDescription(text)).not.toBe(`The official name includes ${abbreviation}`);
      expect(searchDescription(text)).toMatch(/\.\.\.$/);
    },
  );

  it('home page has a canonical link and the layout does not', () => {
    expect(readFileSync('app/page.tsx', 'utf8')).toContain("pageMetadata({ title: HOME_TITLE, path: '/' })");
    expect(readFileSync('app/layout.tsx', 'utf8')).not.toContain('canonical');
  });

  it('tags the site and the organization behind it', () => {
    const graph = homeJsonLd('2026-12-06')['@graph'];
    const org = graph.find((n) => n['@type'] === 'Organization')!;
    const site = graph.find((n) => n['@type'] === 'WebSite') as Record<string, unknown>;
    expect(org.url).toBe(SITE_URL);
    expect(org.name).toBe('Plain Ballot');
    expect(site.url).toBe(SITE_URL);
    expect(site.description).toBe(SITE_DESCRIPTION);
    expect(site.dateModified).toBe('2026-12-06');
    expect(site.publisher).toEqual({ '@id': org['@id'] });
  });

  it('dates the home page from every file that supplies its visible sample copy', () => {
    expect(HOME_PAGE_SOURCES).toEqual(expect.arrayContaining([
      'components/BallotHero.tsx',
      'components/Paper.tsx',
      'lib/next-election.ts',
      'lib/sample-ballot-header.ts',
    ]));
  });

  it('makes no claim of being first, best or endorsed', () => {
    const text = JSON.stringify(homeJsonLd()) + HOME_TITLE;
    expect(text).not.toMatch(/\b(first|best|official|endorse)/i);
  });

  it('every page gets its own canonical link and social tags, with the share image', () => {
    const m = pageMetadata({ title: 'Terms · Plain Ballot', description: 'The terms.', path: '/terms' });
    expect(m.alternates?.canonical).toBe('/terms');
    expect(m.openGraph).toMatchObject({ title: 'Terms · Plain Ballot', url: '/terms', images: [SHARE_IMAGE] });
    expect(m.twitter).toMatchObject({ title: 'Terms · Plain Ballot', images: [SHARE_IMAGE] });
  });

  it('the build fails on SEO errors (seolint runs after next build)', () => {
    // The build may first fetch full git history (for page dates); it must still end with seolint.
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts.build).toMatch(/(^|; )next build && seolint$/);
  });
});
