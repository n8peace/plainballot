import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ track: vi.fn() }));

vi.mock('@vercel/analytics/server', () => ({ track: mocks.track }));

import { agentClient, countAgent, countAgentUse, isMonitor, withAgent } from '../lib/agents';
import { forAgents, RULES, USE_NOTE } from '../lib/agent-rules';
import { ballotState } from '../lib/pulled';
import type { Ballot } from '../lib/types';

describe('agentClient', () => {
  it('names the AI app from its User-Agent', () => {
    expect(agentClient('Claude-User (claude-code/2.1; +https://support.anthropic.com/)')).toBe('claude');
    expect(agentClient('openai-mcp/1.0.0')).toBe('chatgpt');
    expect(agentClient('Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)')).toBe('chatgpt');
    expect(agentClient('Cursor/1.4')).toBe('cursor');
    expect(agentClient('PerplexityBot/1.0')).toBe('perplexity');
  });

  it('counts anything else, or nothing, as other', () => {
    expect(agentClient('node')).toBe('other');
    expect(agentClient(null)).toBe('other');
  });
});

describe('isMonitor', () => {
  it('recognizes our checks and uptime bots, but not agent clients', () => {
    expect(isMonitor('Spooky Particles uptime')).toBe(true);
    expect(isMonitor('PlainBallotCheck/1')).toBe(true);
    expect(isMonitor('Claude-User')).toBe(false);
  });
});

describe('countAgentUse', () => {
  beforeEach(() => mocks.track.mockReset());
  afterEach(() => vi.unstubAllEnvs());

  it('tracks the door and agent in production', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    const req = new Request('https://plainballot.com/mcp', { headers: { 'user-agent': 'Claude-User' } });
    await countAgentUse('mcp', req);
    expect(mocks.track).toHaveBeenCalledOnce();
    expect(mocks.track).toHaveBeenCalledWith('agent_use', { door: 'mcp', agent: 'claude' }, { headers: req.headers });
  });

  it('does not track monitor traffic', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    await countAgentUse('agents_md', new Request('https://plainballot.com/agents.md', { headers: { 'user-agent': 'Spooky' } }));
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it('does not track a human browser navigation', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    await countAgentUse('agents_md', new Request('https://plainballot.com/agents.md', { headers: {
      'sec-fetch-mode': 'navigate',
      'user-agent': 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36',
    } }));
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it('tracks an agent browser navigation', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    const req = new Request('https://plainballot.com/agents.md', { headers: {
      'sec-fetch-mode': 'navigate',
      'user-agent': 'ChatGPT-User/1.0',
    } });
    await countAgentUse('agents_md', req);
    expect(mocks.track).toHaveBeenCalledWith(
      'agent_use',
      { door: 'agents_md', agent: 'chatgpt' },
      { headers: req.headers },
    );
  });

  it('tracks a plain client without a browser navigation header', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    const req = new Request('https://plainballot.com/agents.md', { headers: { 'user-agent': 'node' } });
    await countAgentUse('agents_md', req);
    expect(mocks.track).toHaveBeenCalledWith(
      'agent_use',
      { door: 'agents_md', agent: 'other' },
      { headers: req.headers },
    );
  });

  it('does not track outside production', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    await countAgentUse('llms_txt', new Request('https://plainballot.com/llms.txt', { headers: { 'user-agent': 'Claude-User' } }));
    expect(mocks.track).not.toHaveBeenCalled();
  });
});

describe('countAgent', () => {
  beforeEach(() => mocks.track.mockReset());
  afterEach(() => vi.unstubAllEnvs());

  it('counts one MCP use for one agent tool call', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    const req = new Request('https://plainballot.com/mcp', { headers: { 'user-agent': 'Claude-User' } });
    await withAgent(req, () => countAgent('Agent tool call', { tool: 'list_issues' }));

    expect(mocks.track).toHaveBeenCalledWith(
      'Agent tool call',
      { tool: 'list_issues', client: 'claude' },
      { headers: req.headers },
    );
    expect(mocks.track.mock.calls.filter(([event]) => event === 'agent_use')).toEqual([
      ['agent_use', { door: 'mcp', agent: 'claude' }, { headers: req.headers }],
    ]);
  });

  it('keeps the tool-call event but does not count monitor use', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    const req = new Request('https://plainballot.com/mcp', { headers: { 'user-agent': 'Spooky' } });
    await withAgent(req, () => countAgent('Agent tool call', { tool: 'list_issues' }));

    expect(mocks.track).toHaveBeenCalledOnce();
    expect(mocks.track).toHaveBeenCalledWith(
      'Agent tool call',
      { tool: 'list_issues', client: 'other' },
      { headers: req.headers },
    );
  });
});

describe('ballotState', () => {
  const ballot = (districts?: Ballot['districts']): Ballot => ({
    electionName: 'General Election', electionDate: '2026-11-03', place: 'Austin', sample: false, contests: [], districts,
  });

  it('gives only the 2-letter state', () => {
    expect(ballotState(ballot([{ key: 'tx/cd-37', label: 'U.S. House District 37' }]))).toBe('TX');
  });

  it('gives nothing when no districts were found', () => {
    expect(ballotState(ballot())).toBeNull();
  });
});

describe('agent rules', () => {
  const ballot = { electionName: 'General', electionDate: '2026-11-03', place: 'Austin, TX', sample: false, contests: [] } as unknown as Ballot;

  it('tell agents never to pair the data with a partisan take', () => {
    expect(RULES).toMatch(/never pair plain ballot's data with a partisan take/i);
    expect(USE_NOTE).toMatch(/never pair them with a partisan take/i);
  });

  it('tell agents to say which answers came from their own search', () => {
    expect(RULES).toMatch(/which positions came from your own search/i);
    expect(USE_NOTE).toMatch(/from your own search, tell the voter which ones did not come from Plain Ballot/i);
  });

  it('say whose words each quote is, in the same words as the site', () => {
    const withVoice = { ...ballot, contests: [{ id: 'x', office: 'Governor', kind: 'candidate', issues: ['housing'], choices: [
      { id: 'a', name: 'A', stances: { housing: { pos: 1, text: 't', quote: 'q', sourceUrl: 'https://a.gov', voice: 'reported' } } },
      { id: 'b', name: 'B', stances: { housing: { pos: 1, text: 't', quote: 'q', sourceUrl: 'https://b.gov' } } },
    ] }] } as unknown as Ballot;
    const [a, b] = forAgents(withVoice).contests[0].choices;
    expect(a.positions.housing.quoteIs).toBe('A description, not their words');
    expect(b.positions.housing.quoteIs).toBeNull();
  });

  it('put the note on every ballot answer, since many apps drop server instructions', () => {
    expect(forAgents(ballot).note).toBe(USE_NOTE);
  });

  it('passes the election status and next dates to ballot readers', () => {
    expect(forAgents({ ...ballot, electionPassed: true })).toMatchObject({
      electionPassed: true,
      nextElections: 'https://plainballot.com/elections/2027',
    });
  });
});
