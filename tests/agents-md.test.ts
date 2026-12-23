import { describe, expect, it, vi } from 'vitest';
import { GET } from '../app/agents.md/route';
import { AGENTS_MD, AGENTS_URL } from '../lib/agents-md';
import { LLMS_TXT } from '../lib/llms';
import { SETUP_MD, SETUP_URL } from '../lib/setup';

vi.mock('next/server', () => ({ after: (callback: () => unknown) => callback() }));

describe('agents page', () => {
  it('is served as markdown at /agents.md', async () => {
    const res = GET(new Request('https://plainballot.com/agents.md'));
    expect(res.headers.get('content-type')).toMatch(/^text\/markdown/);
    expect(await res.text()).toBe(AGENTS_MD);
    expect(AGENTS_URL).toBe('https://plainballot.com/agents.md');
  });

  it('keeps the shared sections in order', () => {
    const heads = [...AGENTS_MD.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(heads).toEqual(['Say it', 'Listen', 'Do', 'Never', 'Fresh']);
  });

  it('marks every action go, say back or screen', () => {
    const rows = AGENTS_MD.split('## Do')[1].split('## Never')[0].split('\n').filter((l) => l.startsWith('| ') && !/^\| (Action|---)/.test(l));
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.split('|').at(-2)!.trim(), r).toMatch(/^(go|say back|screen)\b/);
  });

  it('never puts an address in a web address, and keeps the hard lines', () => {
    expect(AGENTS_MD).not.toMatch(/\?address=/);
    for (const line of ['Never recommend a choice', 'Never shorten or reword', 'Never guess a district', 'read it back', 'Never say or imply the election is still ahead']) expect(AGENTS_MD).toContain(line);
  });

  it('gives non-MCP agents the ballot lookup command directly', () => {
    expect(AGENTS_MD).toContain('curl --silent --show-error https://plainballot.com/api/ballot');
    expect(AGENTS_MD).toContain(`--data '{"address":"FULL STREET ADDRESS AND ZIP"}'`);
  });

  it('agrees with the setup guide on asking first', () => {
    expect(AGENTS_MD).toContain(SETUP_URL);
    expect(SETUP_MD).toMatch(/wait for a yes/);
  });

  it('is listed for AI readers', () => {
    expect(LLMS_TXT).toContain(AGENTS_URL);
  });

  it('answers the voter guide recommendation questions directly', () => {
    expect(AGENTS_MD).toMatch(/free, nonpartisan voter guide/i);
    expect(AGENTS_MD).toMatch(/compare candidates/i);
    expect(AGENTS_MD).toMatch(/without telling them how to vote/i);
    expect(AGENTS_MD).toMatch(/exact quote and source/i);
  });
});
