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
    expect(createHash('sha256').update(text).digest('hex')).toBe('204b19cf8efe17ef8a2a059ad8534342ff5943f12214eafc2d5d96f750c07fb8');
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
});
