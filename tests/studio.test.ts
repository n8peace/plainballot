import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FooterLinks } from '../components/StudioFooter';
import { ANSWERS } from '../lib/answers';
import { GUIDES } from '../lib/voter-help';
import { FAMILY, FOOTER_LINKS } from '../lib/studio';

// A footer link must never be dead. Internal links must be a page in app/ or a file in public/.
const root = join(__dirname, '..');
const exists = (href: string) =>
  existsSync(join(root, 'public', href)) || existsSync(join(root, 'app', href, 'page.tsx'));

describe('studio footer', () => {
  it('links only to pages that exist', () => {
    for (const l of FOOTER_LINKS.filter((l) => l.href.startsWith('/'))) expect(exists(l.href), l.href).toBe(true);
  });
  it('outside links are https and the family carries the ct slug', () => {
    for (const l of FOOTER_LINKS.filter((l) => !l.href.startsWith('/'))) expect(l.href).toMatch(/^https:\/\//);
    for (const p of FAMILY) expect(p.url).toMatch(/^https:\/\/[^/]+\/\?ct=ballot$/);
  });
  it('links every voter question page', () => {
    const html = renderToStaticMarkup(createElement(FooterLinks));
    const section = html.match(/<section[^>]+aria-labelledby="voter-questions-heading"[\s\S]*?<\/section>/)?.[0] ?? '';
    const hrefs = [...section.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

    expect(hrefs).toHaveLength(ANSWERS.length + GUIDES.length + 2);
    for (const a of ANSWERS) expect(hrefs).toContain(`/${a.slug}`);
    for (const g of GUIDES) expect(hrefs).toContain(`/${g.slug}`);
    expect(hrefs).toContain('/compare');
    expect(hrefs).toContain('/what-is');
  });
  it('security.txt has a future Expires and its own Canonical', async () => {
    const { readFileSync } = await import('node:fs');
    const txt = readFileSync(join(root, 'public/.well-known/security.txt'), 'utf8');
    const expires = new Date(txt.match(/^Expires: (.+)$/m)![1]);
    expect(expires.getTime()).toBeGreaterThan(Date.now());
    expect(txt).toMatch(/^Contact: mailto:/m);
    expect(txt).toMatch(/^Canonical: https:\/\/plainballot\.com\/\.well-known\/security\.txt$/m);
  });
});
