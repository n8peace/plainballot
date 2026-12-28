import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANSWERS } from '../lib/answers';
import { GUIDES, guideJsonLd, guideUrl } from '../lib/voter-help';

const footer = readFileSync('components/StudioFooter.tsx', 'utf8');
const electionPage = readFileSync('app/elections/2027/[slug]/page.tsx', 'utf8');
const folders = readdirSync('app', { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

describe('Illinois voter help', () => {
  it('has unique top-level slugs and short, neutral copy', () => {
    const slugs = [...ANSWERS.map((a) => a.slug), ...GUIDES.map((g) => g.slug)];
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const g of GUIDES) {
      expect(folders).not.toContain(g.slug);
      expect(g.answer.trim().split(/\s+/).length).toBeLessThanOrEqual(40);
      expect(g.title.length).toBeLessThanOrEqual(60);
      expect(g.description.length).toBeLessThanOrEqual(160);
      expect(JSON.stringify(g)).not.toMatch(/[\u2013\u2014]/);
      expect(JSON.stringify(g)).not.toMatch(/\b(you should|we recommend|vote (yes|no) on)\b/i);
      expect(guideUrl(g.slug)).toBe(`https://plainballot.com/${g.slug}`);
    }
  });

  it('cites each rule with official URLs and exact snippets, except polling-place pointers', () => {
    for (const g of GUIDES) for (const section of g.sections) for (const item of section.items) {
      expect(item.cite.length, item.text).toBeGreaterThan(0);
      for (const c of item.cite) {
        const host = new URL(c.url).hostname;
        expect(c.url).toMatch(/^https:\/\//);
        expect(host.endsWith('.gov') || host === 'cboeprod.blob.core.usgovcloudapi.net' || host.endsWith('cityofevanston.org')).toBe(true);
        if (!item.text.startsWith('Find your polling place')) expect(c.snippet.length, item.text).toBeGreaterThan(0);
      }
    }
  });

  it('links each guide from the footer and both Illinois election pages', () => {
    expect(footer).toContain('GUIDES.map');
    expect(electionPage).toContain("p.slug === 'illinois-chicago-city-election'");
    expect(electionPage).toContain("p.slug === 'illinois-evanston-city-election'");
    expect(electionPage).toContain('GUIDES.map');
    for (const g of GUIDES) {
      const citations = guideJsonLd(g, g.checked).citation;
      expect(new Set(citations.map((c) => c.url)).size).toBe(citations.length);
    }
  });
});
