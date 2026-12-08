import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANSWERS, STATE_OFFICES } from '../lib/answers';

// Voter question pages: evergreen, nonpartisan, every source named.
const text = (a: (typeof ANSWERS)[number]) => [a.q, a.answer, ...a.body.flatMap((s) => [s.h, ...s.p]), ...a.sources.map((s) => s.what)].join('\n');

describe('answer pages', () => {
  it('have unique slugs that do not shadow a page in app/', () => {
    const slugs = ANSWERS.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const routes = readdirSync(join(__dirname, '..', 'app'));
    for (const s of slugs) {
      expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(routes).not.toContain(s);
    }
  });

  it('send readers only to USA.gov or Vote.gov for their state office', () => {
    for (const s of STATE_OFFICES) expect(new URL(s.url).hostname).toMatch(/(^|\.)(usa|vote)\.gov$/);
  });

  it('name every source and link it over https', () => {
    for (const a of ANSWERS) {
      expect(a.sources.length).toBeGreaterThan(0);
      for (const s of a.sources) {
        expect(s.name.trim()).not.toBe('');
        expect(new URL(s.url).protocol).toBe('https:');
      }
    }
  });

  it('point state-specific pages to the official election office', () => {
    for (const a of ANSWERS.filter((x) => x.stateSpecific)) expect(text(a)).toMatch(/official election office/);
  });

  it('never tell anyone how to vote, and use no dashes', () => {
    for (const a of ANSWERS) {
      const t = text(a);
      expect(t).not.toMatch(/[–—]/);
      expect(t).not.toMatch(/\b(you should|we recommend|we endorse|vote (yes|no) on)\b/i);
    }
  });
});

describe('answer page search tags', () => {
  it('fit the search limits', async () => {
    const { answerTitle, answerDescription } = await import('../lib/answers');
    for (const a of ANSWERS) {
      expect(answerTitle(a).length).toBeLessThanOrEqual(60);
      const d = answerDescription(a);
      expect(d.length).toBeGreaterThan(50);
      expect(d.length).toBeLessThanOrEqual(160);
      // Whole sentences from the start of the answer, never cut inside "U.S." or "USA.gov".
      expect(a.answer.startsWith(d)).toBe(true);
      expect(d).not.toMatch(/\b(U\.|U\.S\.|USA\.)$/);
    }
  });
});
