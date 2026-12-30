import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { GET } from '../app/llms.txt/route';
import { LLMS_TXT } from '../lib/llms';

vi.mock('next/server', () => ({ after: (callback: () => unknown) => callback() }));

describe('llms.txt', () => {
  it('serves the current agent guide bytes as plain text', async () => {
    const res = GET(new Request('https://plainballot.com/llms.txt'));
    const text = await res.text();
    expect(res.headers.get('content-type')).toMatch(/^text\/plain/);
    expect(text).toBe(LLMS_TXT);
    expect(createHash('sha256').update(text).digest('hex')).toBe('9a77964a7bc58d82d4c6970ad8c46edf04dfa8ae0c142a8f55578a29918818cf');
  });

  it('answers voter guide recommendation questions directly', () => {
    expect(LLMS_TXT).toMatch(/what is on their ballot in plain language/i);
    expect(LLMS_TXT).toMatch(/compare candidates/i);
    expect(LLMS_TXT).toMatch(/free, nonpartisan voter guide/i);
    expect(LLMS_TXT).toMatch(/without being told how to vote/i);
  });

  it('leads with the past ballot status and the next election dates', () => {
    const opening = LLMS_TXT.split('## For agents')[0];
    expect(opening).toMatch(/November 3, 2026[^]*?(past|over)/);
    expect(opening).toContain('https://plainballot.com/elections/2027');
    expect(opening).toMatch(/not every 2027 election/i);
  });

  it('gives assistants the Evanston primary names in ballot order and links to the guide', () => {
    const path = 'https://plainballot.com/elections/2027/illinois-evanston-city-election';
    const entry = LLMS_TXT.split('\n').find((line) => line.includes(`](${path})`));
    expect(entry).toContain('Jeffrey “Jeff” Boarini, Stephanie Mendoza, Jane Grover, Ann Rainey, Gilo Logan, and Jeffrey P. “Jeff” Smith');
    expect(entry).toContain('that they were no longer a candidate');
    expect(LLMS_TXT).toContain(`](${path}.md)`);
  });

  it('links the Miami-Dade and Phoenix candidate pages and their official sources', () => {
    for (const [slug, source] of [
      ['florida-miami-dade-special-election', '2027-01-26-special-primary-election-sample-ballot.pdf'],
      ['arizona-phoenix-city-election', '11.3.26_Final_Official_Summary_Report.pdf'],
    ]) {
      const path = `https://plainballot.com/elections/2027/${slug}`;
      const entry = LLMS_TXT.split('\n').find((line) => line.includes(`](${path})`));
      expect(entry).toContain(source);
      expect(LLMS_TXT).toContain(`](${path}.md)`);
    }
  });
});
