import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { VoterQuestions } from '../components/StudioFooter';
import { ANSWERS, VOTER_GUIDE_LINKS } from '../lib/answers';

describe('voter questions footer list', () => {
  const html = renderToStaticMarkup(createElement(VoterQuestions));
  it('links every answer page by its question, plus the guides', () => {
    for (const a of ANSWERS) expect(html).toContain(`href="/${a.slug}"`);
    for (const l of VOTER_GUIDE_LINKS) {
      expect(html).toContain(`href="${l.href}"`);
      expect(existsSync(join(__dirname, '..', 'app', l.href, 'page.tsx')), l.href).toBe(true);
    }
  });
  it('uses plain internal links with no tracking tag', () => {
    expect(html).not.toContain('ct=');
    expect(html).not.toContain('<form');
  });
});
