import { track } from '@vercel/analytics/server';
import { ballotBoxHasNames, ballotBoxOffice } from '@/lib/ballot-box';
import { ballotBoxFallback, ballotBoxHtml } from '@/lib/ballot-box-html';
import { cityCandidates } from '@/lib/city-candidates';
import { electionPage } from '@/lib/election-pages';
import { todayEastern } from '@/lib/next-election';
import { SITE_URL } from '@/lib/share';

export const dynamic = 'force-dynamic';

function referringSite(value: string | null): string | null {
  if (!value) return null;
  try {
    const site = new URL(value).hostname.toLowerCase();
    return site && site.replace(/^www\./, '') !== new URL(SITE_URL).hostname.toLowerCase().replace(/^www\./, '') ? site.slice(0, 100) : null;
  } catch { return null; }
}

export async function GET(request: Request, { params }: RouteContext<'/embed/[slug]'>) {
  const { slug } = await params;
  const today = todayEastern();
  let html: string | null = null;
  let current = false;
  try {
    current = ballotBoxHasNames(cityCandidates(slug), today);
    html = ballotBoxHtml(slug, today);
  } catch { /* Missing or invalid data must never reveal names. */ }
  const page = electionPage(slug);
  if (!page || !ballotBoxOffice(slug)) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300', 'X-Robots-Tag': 'noindex' } });
  if (!html) {
    // The ordinary renderer failed. This branch contains no candidate data.
    current = false;
    html = `<!doctype html><html lang="en"><meta name="robots" content="noindex"><body><main>${ballotBoxFallback(slug)}</main></body></html>`;
  }
  const site = referringSite(request.headers.get('referer'));
  if (process.env.VERCEL_ENV === 'production' && site) {
    process.env.VERCEL_WEB_ANALYTICS_ENDPOINT ??= `${SITE_URL}/_vercel/insights/event`;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        track('Ballot box in use', { box: slug, site }, { headers: new Headers({ referer: `${SITE_URL}/embed/${slug}` }) }),
        new Promise<void>((resolve) => { timer = setTimeout(resolve, 1000); }),
      ]);
    } catch { /* Counting never breaks the box. */ }
    finally { if (timer) clearTimeout(timer); }
  }
  return new Response(html, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': `public, max-age=0, s-maxage=${current ? 3600 : 300}`,
    Vary: 'Referer',
    'X-Robots-Tag': 'noindex, nofollow',
    Link: `<${page.url}>; rel="canonical"`,
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors *; base-uri 'none'; form-action 'none'",
  } });
}
