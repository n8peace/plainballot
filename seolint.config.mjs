// Checks the built pages for search and social tags before every deploy (npm run build).
// Errors fail the build; warnings only print. Docs: https://seolint.io/docs/
const config = {
  host: 'https://plainballot.com',
  inputs: ['.next/server/app'],
  // Not real pages: Next's error shells, and /paper, which only redirects home.
  ignore: ['_global-error.html', '_not-found.html', 'paper.html'],
  rules: {
    // robots.txt and sitemap.xml are served by route handlers (app/robots.ts, app/sitemap.ts), not files in this folder.
    'site.robots': false,
    'site.sitemap': false,
    // security.txt is a static file in public/, outside the built pages this checks (tests/studio.test.ts checks it exists).
    // security.txt is in public/. Ballot words is rendered dynamically from current research.
    'site.link.exists': { ignore: ['.well-known/security.txt', 'what-is'] },
  },
};

export default config;
