import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  getBallot: vi.fn(async (address: string): Promise<{ address?: string; electionDate?: string; electionPassed?: boolean; nextElections?: string; contests: never[] }> => ({ address, contests: [] })),
  checkBotId: vi.fn(async () => ({ isBot: false })),
  countAgentUse: vi.fn(),
}));

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return { ...actual, after: (callback: () => unknown) => callback() };
});

vi.mock('@/lib/agents', () => ({ countAgentUse: mocks.countAgentUse }));
vi.mock('@/lib/share', () => ({ SITE_URL: 'https://plainballot.com' }));

vi.mock('@/lib/ballot', () => ({
  BallotLookupError: class BallotLookupError extends Error {
    retryable = false;
  },
  getBallot: mocks.getBallot,
}));

vi.mock('botid/server', () => ({ checkBotId: mocks.checkBotId }));

vi.mock('@/lib/ratelimit', () => ({
  allow: vi.fn(() => true),
  clientIp: vi.fn(() => 'test'),
}));

import { GET, POST } from '../app/api/ballot/route';

describe('ballot route', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns a ballot from a POST JSON body', async () => {
    const req = new Request('http://localhost/api/ballot', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.1' },
      body: JSON.stringify({ address: '  1315 10th St, Sacramento, CA 95814  ' }),
    });
    const res = await POST(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ address: '1315 10th St, Sacramento, CA 95814', contests: [] });
    expect(mocks.getBallot).toHaveBeenCalledWith('1315 10th St, Sacramento, CA 95814');
  });

  it('passes the election status and next dates through POST', async () => {
    mocks.getBallot.mockResolvedValueOnce({ electionDate: '2026-11-03', electionPassed: true, nextElections: 'https://plainballot.com/elections/2027', contests: [] });
    const res = await POST(new Request('https://plainballot.com/api/ballot', {
      method: 'POST',
      body: JSON.stringify({ address: '1315 10th St, Sacramento, CA 95814' }),
    }));
    expect(await res.json()).toMatchObject({
      electionDate: '2026-11-03',
      electionPassed: true,
      nextElections: 'https://plainballot.com/elections/2027',
    });
  });

  it('keeps GET working', async () => {
    const req = new NextRequest('http://localhost/api/ballot?address=sample', {
      headers: { 'x-forwarded-for': '192.0.2.2' },
    });
    const res = await GET(req);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ address: 'sample', contests: [] });
    expect(mocks.getBallot).toHaveBeenCalledWith('sample');
  });

  it('never tracks GET because its URL carries the address', async () => {
    const req = new NextRequest('https://plainballot.com/api/ballot?address=1315%2010th%20St', {
      headers: { 'user-agent': 'Claude-User' },
    });
    await GET(req);
    expect(mocks.countAgentUse).not.toHaveBeenCalled();
  });

  it.each([
    ['Sec-Fetch-Site', { 'sec-fetch-site': 'same-origin' }],
    ['site Origin', { origin: 'https://plainballot.com' }],
  ])('does not count a request from our pages identified by %s', async (_name, headers) => {
    const req = new Request('https://plainballot.com/api/ballot', {
      method: 'POST',
      headers,
      body: JSON.stringify({ address: '1315 10th St, Sacramento, CA 95814' }),
    });
    await POST(req);
    expect(mocks.countAgentUse).not.toHaveBeenCalled();
  });

  it('counts a third-party API door once', async () => {
    const req = new Request('https://plainballot.com/api/ballot', {
      method: 'POST',
      headers: { 'user-agent': 'Claude-User' },
      body: JSON.stringify({ address: '1315 10th St, Sacramento, CA 95814' }),
    });
    await POST(req);
    expect(mocks.countAgentUse).toHaveBeenCalledOnce();
    expect(mocks.countAgentUse).toHaveBeenCalledWith('api', req);
  });

  it.each([
    ['malformed JSON', '{'],
    ['a non-string address', JSON.stringify({ address: 123 })],
    ['a short address', JSON.stringify({ address: '123' })],
  ])('returns the bad address error for %s', async (_name, body) => {
    const res = await POST(new Request('http://localhost/api/ballot', { method: 'POST', body }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Enter your street address and ZIP code.' });
    expect(mocks.getBallot).not.toHaveBeenCalled();
  });

  it('refuses a large body before reading it', async () => {
    const res = await POST(new Request('http://localhost/api/ballot', {
      method: 'POST',
      headers: { 'content-length': '100000' },
      body: JSON.stringify({ address: '1315 10th St, Sacramento, CA 95814' }),
    }));

    expect(res.status).toBe(400);
    expect(mocks.getBallot).not.toHaveBeenCalled();
  });

  it('refuses a large body that sends no content-length', async () => {
    const big = new TextEncoder().encode(JSON.stringify({ address: 'x'.repeat(100000) }));
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(big);
        controller.close();
      },
    });
    const res = await POST(new Request('http://localhost/api/ballot', { method: 'POST', body, duplex: 'half' } as RequestInit));

    expect(res.status).toBe(400);
    expect(mocks.getBallot).not.toHaveBeenCalled();
  });
});
