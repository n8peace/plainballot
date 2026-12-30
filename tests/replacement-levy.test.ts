import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ReplacementLevyPage, { metadata } from '../app/what-is/replacement-levy-washington/page';
import ElectionPage from '../app/elections/2027/[slug]/page';
import sitemap from '../app/sitemap';
import { ANSWER, DESCRIPTION, PATH, TITLE } from '../lib/replacement-levy';
import { SITE_URL } from '../lib/share';

vi.mock('../lib/ballot/data', async (original) => ({ ...(await original<object>()), allContests: async () => [], dataUpdated: async () => undefined }));
vi.mock('../lib/page-dates', async (original) => ({ ...(await original<object>()), lastChanged: () => '2026-12-01' }));

describe('Washington replacement levy explainer', () => {
  it('answers on the first screen, with bounded search copy and structured data', () => {
    const out = renderToStaticMarkup(ReplacementLevyPage()).replace(/&amp;/g, '&');
    expect(out).toContain('<h1 class="pp-headline sm">What is a replacement levy?</h1>');
    expect(out).toContain(ANSWER);
    expect(ANSWER.trim().split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(TITLE.length).toBeLessThanOrEqual(60);
    expect(TITLE).toMatch(/replacement levy/i);
    expect(TITLE).toContain('Washington');
    expect(DESCRIPTION.length).toBeGreaterThanOrEqual(120);
    expect(DESCRIPTION.length).toBeLessThanOrEqual(155);
    expect(metadata).toMatchObject({ title: TITLE, description: DESCRIPTION, alternates: { canonical: PATH } });
    expect(out).toContain('"@type":"FAQPage"');
    expect(out).toContain('dateTime="2026-12-29"');
    expect(out).not.toMatch(/[–—]/);
  });

  it('shows both pass rules, the cost example, dates, and official measure links', () => {
    const out = renderToStaticMarkup(ReplacementLevyPage()).replace(/&amp;/g, '&');
    expect(out).toContain('more than half of the votes');
    expect(out).toContain('no turnout rule');
    expect(out).toContain('at least 60 percent yes');
    expect(out).toContain('at least 40 percent of the voters in the last general election');
    expect(out).toContain('400 × $2.22 = $888 a year');
    expect(out).toContain('only an example rate');
    for (const date of ['January 22', 'February 1', 'February 9']) expect(out).toContain(date);
    for (const id of ['242301', '241121', '242396']) expect(out).toContain(`https://clark.wa.gov/media/document/${id}`);
    expect(out).toContain('https://ckschools.org/school-support-levy');
    expect(out).not.toContain('Mercer Island');
  });

  it('links the explainer and election page in both directions and lists the explainer in the sitemap', async () => {
    const out = renderToStaticMarkup(ReplacementLevyPage());
    expect(out).toContain('href="/elections/2027/washington-local-election-day"');
    const election = renderToStaticMarkup(await ElectionPage({ params: Promise.resolve({ slug: 'washington-local-election-day' }) } as never));
    expect(election).toContain(`href="${PATH}"`);
    expect((await sitemap()).filter((entry) => entry.url === `${SITE_URL}${PATH}`)).toHaveLength(1);
  });
});
