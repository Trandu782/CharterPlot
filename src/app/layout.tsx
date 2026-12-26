import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'CharterPlot — CFA math, made visible',
    template: '%s · CharterPlot',
  },
  description:
    'CFA math, made visible. Explore 2027 CFA Level I quantitative concepts through interactive charts, live-linked KaTeX formulas, exam-style presets, and guided intuition walkthroughs.',
  openGraph: {
    siteName: 'CharterPlot',
    title: 'CharterPlot — CFA math, made visible',
    description:
      'Interactive 2027 CFA Level I visualizers with live-linked KaTeX formulas, exam presets, and guided intuition walkthroughs.',
    type: 'website',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('cfa-viz:theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <ThemeProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </ThemeProvider>
      </body>
    </html>
  );
}
