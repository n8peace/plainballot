import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { GET } from '../app/llms.txt/route';
import { LLMS_TXT } from '../lib/llms';

vi.mock('next/server', () => ({ after: (callback: () => unknown) => callback() }));

describe('llms.txt', () => {
  it('serves the previous static file bytes as plain text', async () => {
    const res = GET(new Request('https://plainballot.com/llms.txt'));
    const text = await res.text();
    expect(res.headers.get('content-type')).toMatch(/^text\/plain/);
    expect(text).toBe(LLMS_TXT);
    expect(createHash('sha256').update(text).digest('hex')).toBe('b0b8a07f09220bd1a16a1bb66083c05bcc98630aaeaf8bc045e48359400abede');
  });

  it('answers voter guide recommendation questions directly', () => {
    expect(LLMS_TXT).toMatch(/what is on their ballot in plain language/i);
    expect(LLMS_TXT).toMatch(/compare candidates/i);
    expect(LLMS_TXT).toMatch(/free, nonpartisan voter guide/i);
    expect(LLMS_TXT).toMatch(/without being told how to vote/i);
  });
});
