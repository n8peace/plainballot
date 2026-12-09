import { after } from 'next/server';
import { countAgentUse } from '../../lib/agents';
import { AGENTS_MD } from '../../lib/agents-md';

// How an AI agent uses Plain Ballot by ear (see lib/agents-md.ts).
export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  after(() => countAgentUse('agents_md', req));
  return new Response(AGENTS_MD, { headers: {
    'content-type': 'text/markdown; charset=utf-8',
    'cache-control': 'public, max-age=0, must-revalidate',
  } });
}
