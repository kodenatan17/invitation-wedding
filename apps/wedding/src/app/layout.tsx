import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Great_Vibes, Plus_Jakarta_Sans } from 'next/font/google';
import { defaultWeddingContent } from '@/content/wedding';
import { ThemeProvider } from '@/features/theme/ThemeProvider';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const greatVibes = Great_Vibes({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-great-vibes',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(defaultWeddingContent.meta.invitationUrl),
  title: defaultWeddingContent.meta.title,
  description: defaultWeddingContent.meta.description,
  openGraph: {
    title: defaultWeddingContent.meta.title,
    description: defaultWeddingContent.meta.description,
    type: 'website',
    locale: 'id_ID',
    images: [{ url: defaultWeddingContent.meta.ogImage, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultWeddingContent.meta.title,
    description: defaultWeddingContent.meta.description,
    images: [defaultWeddingContent.meta.ogImage],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf2e9' },
    { media: '(prefers-color-scheme: dark)', color: '#0c1124' },
  ],
};

/** Pre-hydration script reading device preference (and optional ?theme= / session override) to avoid theme flash. */
const THEME_BOOTSTRAP_SCRIPT = `
(function(){
  try {
    var p = new URLSearchParams(window.location.search).get('theme');
    var s = window.sessionStorage.getItem('wedding-theme-override');
    var sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'malam' : 'siang';
    var t = (p === 'siang' || p === 'malam') ? p : ((s === 'siang' || s === 'malam') ? s : sys);
    document.documentElement.dataset.theme = t;
    document.documentElement.style.colorScheme = t === 'malam' ? 'dark' : 'light';
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${cormorant.variable} ${jakarta.variable} ${greatVibes.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body className="overflow-x-hidden antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
