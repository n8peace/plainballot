import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ELECTIONS_2027, PAGE_NEXT_BALLOT, states2027 } from '../lib/elections-2027';
import { refTag } from '../lib/ref';
import { LLMS_TXT } from '../lib/llms';

const page = readFileSync('app/next-ballot/page.tsx', 'utf8');
const sitemap = readFileSync('app/sitemap.ts', 'utf8');

describe('next ballot page', () => {
  it('has the requested title and canonical URL', () => {
    expect(page).toContain("const title = \"What's on my next ballot? · Plain Ballot\"");
    expect(page).toContain("pageMetadata({ title, description, path: '/next-ballot' })");
    expect(new URL(PAGE_NEXT_BALLOT).pathname).toBe('/next-ballot');
  });

  it('is listed in the sitemap with a git-derived date', () => {
    expect(sitemap).toContain('url: PAGE_NEXT_BALLOT');
    expect(sitemap).toContain("lastChanged(['app/next-ballot/page.tsx'])");
  });

  it('lists every election from an official source URL', () => {
    expect(page).toContain('states2027()');
    expect(page).toContain('href={e.sourceUrl}');
    for (const election of ELECTIONS_2027) {
      const host = new URL(election.sourceUrl).hostname;
      expect(host === 'dcboe.org' || host === 'www.denvergov.org' || host === 'www.cityofevanston.org' || host === 'cboeprod.blob.core.usgovcloudapi.net' || host.endsWith('.gov'), election.sourceUrl).toBe(true);
    }
  });

  it('both pages show the area, "if needed", and the second document', () => {
    for (const source of [page, readFileSync('app/elections/2027/page.tsx', 'utf8')]) {
      expect(source).toContain('electionArea(e)');
      expect(source).toContain('electionTitle(e)');
      expect(source).toContain('<ElectionSources e={e} />');
      expect(source).toContain('count2027(wideStates(states))');
    }
  });

  it('keeps April 6 elections through election day and removes them the day after', () => {
    expect(states2027(ELECTIONS_2027, '2027-04-05').map((s) => s.code)).toEqual(expect.arrayContaining(['dc', 'wi']));
    expect(states2027(ELECTIONS_2027, '2027-04-06').map((s) => s.code)).toEqual(expect.arrayContaining(['dc', 'wi']));
    const after = states2027(ELECTIONS_2027, '2027-04-07').map((s) => s.code);
    expect(after).not.toContain('dc');
    expect(after).not.toContain('wi');
  });

  it('tags every internal link with the page campaign', () => {
    expect(page).toContain("const ballotLookup = '/?ct=pb-next-ballot'");
    expect(page.match(/<Link href=/g)).toHaveLength(2);
    expect(page.match(/<Link href=\{ballotLookup\}/g)).toHaveLength(2);
    expect(refTag('?ct=pb-next-ballot')).toBe('pb-next-ballot');
  });

  it('tells agents that the election pages include local elections', () => {
    expect(LLMS_TXT).toContain('upcoming statewide and local 2027 elections');
    expect(LLMS_TXT).toContain('named city, town, county, and district elections');
  });
});
