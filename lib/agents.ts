// Counts what AI agents do through the MCP server, by day (Vercel adds the time) and by which
// app sent them. Events carry only the tool, the app and the state; never the address.
import { AsyncLocalStorage } from 'node:async_hooks';
import { track } from '@vercel/analytics/server';
import { SITE_URL } from './share';

/** Which AI app a request came from, read from its User-Agent. */
export function agentClient(userAgent: string | null): string {
  const ua = userAgent ?? '';
  if (/claude|anthropic/i.test(ua)) return 'claude';
  if (/openai|chatgpt/i.test(ua)) return 'chatgpt';
  if (/gemini|google/i.test(ua)) return 'gemini';
  if (/cursor/i.test(ua)) return 'cursor';
  if (/grok|xai/i.test(ua)) return 'grok';
  if (/perplexity/i.test(ua)) return 'perplexity';
  return 'other';
}

/** Requests made by Plain Ballot's own checks and third-party uptime monitors. */
export function isMonitor(userAgent: string | null): boolean {
  return /spooky|uptimerobot|betteruptime|pingdom|vercel-(screenshot|favicon)|plainballot-?check/i.test(userAgent ?? '');
}

export type Door = 'mcp' | 'api' | 'agents_md' | 'llms_txt' | 'setup_md' | 'md_twin';

function configureProductionAnalytics(): boolean {
  if (process.env.VERCEL_ENV !== 'production') return false;
  // By default server-side events go to the deployment's own vercel.app URL, which Deployment
  // Protection answers with a 401, so every event is sent to the public domain.
  process.env.VERCEL_WEB_ANALYTICS_ENDPOINT ??= `${SITE_URL}/_vercel/insights/event`;
  return true;
}

// One MCP request at a time per async context, so concurrent requests on a reused instance
// each count under their own app.
const current = new AsyncLocalStorage<{ client: string; headers: Headers; userAgent: string | null }>();

export function withAgent<T>(req: Request, fn: () => T): T {
  const userAgent = req.headers.get('user-agent');
  return current.run({ client: agentClient(userAgent), headers: req.headers, userAgent }, fn);
}

export async function countAgent(event: 'Agent tool call' | 'Agent ballot pulled', props: Record<string, string>) {
  if (!configureProductionAnalytics()) return;
  const ctx = current.getStore();
  try {
    await track(event, { ...props, client: ctx?.client ?? 'other' }, { headers: ctx?.headers });
    if (event === 'Agent tool call' && !isMonitor(ctx?.userAgent ?? null)) {
      await track('agent_use', { door: 'mcp', agent: ctx?.client ?? 'other' }, { headers: ctx?.headers });
    }
  } catch { /* counting never breaks a lookup */ }
}

/** Count one request through an agent-facing door, without delaying or breaking the response. */
export async function countAgentUse(door: Door, req: Request) {
  try {
    const userAgent = req.headers.get('user-agent');
    const client = agentClient(userAgent);
    if (
      isMonitor(userAgent)
      || (req.headers.get('sec-fetch-mode')?.toLowerCase() === 'navigate' && client === 'other')
      || !configureProductionAnalytics()
    ) return;
    await track('agent_use', { door, agent: client }, { headers: req.headers });
  } catch { /* counting never breaks a request */ }
}
