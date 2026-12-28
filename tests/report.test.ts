import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('botid/server', () => ({ checkBotId: async () => ({ isBot: false }) }));
vi.mock('../lib/ratelimit', () => ({ allow: () => true, clientIp: () => 'test', tooLarge: () => false }));
import { POST } from '../app/api/report/route';
import { BY_HAND, filed, hint } from '../lib/report-words';

const send = (issue: string, details = 'This is not right at all.') => POST(new Request('https://example.test/api/report', {
  method: 'POST',
  body: JSON.stringify({ contestId: 'controller-ca', office: 'Controller CA', candidate: 'Malia M. Cohen', issue, details }),
}));

/** The issue the site would file on GitHub. */
async function filedIssue(issue: string, details?: string) {
  const fetch = vi.fn(async (...args: [string, RequestInit]) => args && new Response(JSON.stringify({ html_url: 'https://example.test/1', number: 1 }), { status: 201 }));
  vi.stubGlobal('fetch', fetch);
  vi.stubEnv('GITHUB_REPORT_TOKEN', 'stand-in');
  await send(issue, details);
  return JSON.parse(String(fetch.mock.calls[0][1].body)) as { body: string; labels: string[] };
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('what a report says happens next', () => {
  it('a position is in line for a recheck', async () => {
    const i = await filedIssue('abortion');
    expect(i.labels).toEqual(['claim-report']);
    expect(i.body).toContain('in line for an automatic recheck');
    expect(i.body).not.toContain('pull request');
    expect(filed(1, 'abortion')).toContain('in line for an automatic recheck');
    expect(hint('abortion')).toContain('Research agents recheck it.');
  });

  it.each(['roster', 'other'])('%s goes to a person, with no recheck promised', async (issue) => {
    const i = await filedIssue(issue);
    expect(i.body).toContain('This report needs a person. No automatic recheck runs for it.');
    expect(filed(1, issue)).toBe('Thanks. Report #1 is filed for a person to review. You can follow it on GitHub.');
    expect(hint(issue)).not.toContain('agents');
  });

  it('never notifies someone a voter names', async () => {
    const i = await filedIssue('other', 'Ask @octocat about this one.');
    expect(i.body).not.toContain('@octocat');
    expect(i.body).toContain('octocat about this one.');
  });

  it('filed by hand, without a token, promises no recheck', async () => {
    vi.stubEnv('GITHUB_REPORT_TOKEN', '');
    const { fallbackUrl } = await (await send('abortion')).json();
    expect(new URL(fallbackUrl).searchParams.get('body')).toContain('No automatic recheck has started.');
    expect(BY_HAND).not.toContain('recheck');
  });
});
