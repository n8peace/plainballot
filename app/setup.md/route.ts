import { after } from 'next/server';
import { countAgentUse } from '../../lib/agents';
import { SETUP_MD } from '../../lib/setup';

// The setup guide a voter's own AI app fetches and follows (see lib/setup.ts).
export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  after(() => countAgentUse('setup_md', req));
  return new Response(SETUP_MD, { headers: {
    'content-type': 'text/markdown; charset=utf-8',
    'cache-control': 'public, max-age=0, must-revalidate',
  } });
}
