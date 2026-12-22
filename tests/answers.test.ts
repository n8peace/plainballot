import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ANSWERS, STATE_OFFICES, answerDescription, answerJsonLd, answerTitle } from '../lib/answers';
import { pageMetadata, searchDescription, searchTitle } from '../lib/seo';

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
  it('gives the voting-booth notes page its search-specific copy', () => {
    const slug = 'bring-notes-into-the-voting-booth';
    const title = 'Can you bring notes into the voting booth? USA.gov says yes';
    const description = 'USA.gov says you can bring notes, a voter guide, or a sample ballot. Some polling places restrict cell phones, so bring paper and check with your local office.';
    const a = ANSWERS.find((candidate) => candidate.slug === slug)!;

    expect(a.q).toBe('Can I bring notes or a sample ballot into the voting booth?');
    expect(a.answer).toBe("Rules on bringing notes into the voting booth differ by state and polling place, so check your state's official election office before you go. USA.gov says you can bring notes, a voter guide or a sample ballot, that some polling places restrict cell phones, and to check the rules with your local election office.");
    expect(answerTitle(a)).toBe(title);
    expect(answerDescription(a)).toBe(description);

    const metadata = pageMetadata({ title: answerTitle(a), description: answerDescription(a), path: `/${slug}` });
    expect(metadata).toMatchObject({
      title,
      description,
      alternates: { canonical: `/${slug}` },
      openGraph: { title, description, url: `/${slug}` },
      twitter: { title, description },
    });
    expect(answerJsonLd(a, undefined)).toMatchObject({
      name: title,
      description,
      mainEntity: { name: a.q, acceptedAnswer: { text: a.answer } },
    });
  });

  it("gives the candidate positions page its search-specific copy", () => {
    const slug = 'how-to-look-up-a-candidates-positions';
    const title = "How to look up a candidate's positions: 4 places to check";
    const description = "Check the candidate's website, debates, interviews, and answers on Vote411 or Vote Smart. For officeholders, look up their votes. Always check the date.";
    const a = ANSWERS.find((candidate) => candidate.slug === slug)!;

    expect(a.q).toBe("How do I look up a candidate's positions?");
    expect(a.answer).toBe("Look for what the candidate has said in their own words: their campaign website, debates and forums, interviews and answers to nonpartisan questionnaires. For officeholders, their votes show what they did. Check the date and the source of every position you find.");
    expect(answerTitle(a)).toBe(title);
    expect(answerDescription(a)).toBe(description);

    const metadata = pageMetadata({ title: answerTitle(a), description: answerDescription(a), path: `/${slug}` });
    expect(metadata).toMatchObject({
      title,
      description,
      alternates: { canonical: `/${slug}` },
      openGraph: { title, description, url: `/${slug}` },
      twitter: { title, description },
    });
    expect(answerJsonLd(a, undefined)).toMatchObject({
      name: title,
      description,
      mainEntity: { name: a.q, acceptedAnswer: { text: a.answer } },
    });
  });

  it('leaves every other answer page on its default search copy', () => {
    const searchSpecificSlugs = [
      'bring-notes-into-the-voting-booth',
      'how-to-look-up-a-candidates-positions',
    ];
    expect(new Set(ANSWERS.filter((candidate) => candidate.title || candidate.description).map((candidate) => candidate.slug))).toEqual(new Set(searchSpecificSlugs));

    for (const other of ANSWERS.filter((candidate) => !searchSpecificSlugs.includes(candidate.slug))) {
      expect(other.title).toBeUndefined();
      expect(other.description).toBeUndefined();
      expect(answerTitle(other)).toBe(searchTitle(other.q));
      expect(answerDescription(other)).toBe(searchDescription(other.answer));
      expect(answerJsonLd(other, undefined)).toMatchObject({ name: other.q, description: other.answer });
    }
  });

  it('fit the search limits', () => {
    for (const a of ANSWERS) {
      expect(answerTitle(a).length).toBeLessThanOrEqual(60);
      const d = answerDescription(a);
      expect(d.length).toBeGreaterThan(50);
      expect(d.length).toBeLessThanOrEqual(160);
      // Whole sentences from the start of the answer, never cut inside "U.S." or "USA.gov".
      if (!a.description) {
        expect(a.answer.startsWith(d)).toBe(true);
        expect(d).not.toMatch(/\b(U\.|U\.S\.|USA\.)$/);
      }
    }
  });
});
