import { after } from 'next/server';
import { countAgentUse } from '../../lib/agents';
import { LLMS_TXT } from '../../lib/llms';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  after(() => countAgentUse('llms_txt', req));
  return new Response(LLMS_TXT, { headers: {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'public, max-age=0, must-revalidate',
  } });
}
