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
    expect(createHash('sha256').update(text).digest('hex')).toBe('4ed54d783c3ced3975e335cf9c24a401b08f11f4405d9a8f3463282bb24937c2');
  });
});
