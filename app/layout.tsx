import { RefCount } from '@/components/RefCount';
import { SiteAnalytics } from '@/components/SiteAnalytics';
import type { Metadata, Viewport } from 'next';
import { Libre_Franklin, Newsreader } from 'next/font/google';
import { SITE_DESCRIPTION } from '@/lib/seo';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

const newsreader = Newsreader({ variable: '--font-newsreader', subsets: ['latin'], style: ['normal', 'italic'], weight: ['400', '500', '600'] });
const franklin = Libre_Franklin({ variable: '--font-franklin', subsets: ['latin'], weight: ['400', '500', '600', '700'] });

const description = SITE_DESCRIPTION;

export const metadata: Metadata = {
  // Canonical and social URLs always identify the public site, including local builds.
  metadataBase: new URL('https://plainballot.com'),
  title: 'Plain Ballot',
  description,
  openGraph: { title: 'Plain Ballot', description, siteName: 'Plain Ballot', type: 'website' },
  twitter: { card: 'summary_large_image', title: 'Plain Ballot', description, creator: '@n8peace' },
};

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#131313' },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // The head script may set data-theme before React hydrates, hence suppressHydrationWarning.
    <html lang="en" className={`${newsreader.variable} ${franklin.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <SiteAnalytics />
        <RefCount />
      </body>
    </html>
  );
}
