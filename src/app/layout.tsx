import { website } from '@/lib/cms/server';
import { SiteProvider } from '@/lib/cms/context';
import { Analytics } from '@/components/Analytics';
import { stream } from '@/lib/analytics/server';
import { Launcher } from '@/components/ask/Launcher';
import { providerEnabled } from '@/lib/ask/access';
import { owner } from '@/lib/portfolio-admin/server';
import { PrivateSession } from '@/components/journal/PrivateSession';
import { headers } from 'next/headers';
import localFont from 'next/font/local';
import { PageBootstrap } from '@/components/PageBootstrap';
import { EnquiryProvider } from '@/components/contact/EnquiryProvider';
import './globals.css';
import './managed.css';
import { InteractionLayer } from '@/components/interactions/InteractionLayer';
import '@/components/interactions/motion.css';
const onest = localFont({
  src: '../../node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--onest',
  preload: true,
});
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const [account, site] = await Promise.all([owner(), website()]);
  const theme = site.theme[0],
    ai = site.ai[0];
  const analytics = !account && stream((await headers()).get('host'));
  return (
    <html
      lang="en"
      data-palette={theme.preset}
      data-motion={theme.reduced === 'Always reduce' ? 'Reduced' : theme.motion}
      data-transition={theme.transitions}
      data-initial-theme={theme.theme}
      style={
        {
          '--site-accent': theme.accent || undefined,
          '--site-night': theme.night || undefined,
        } as React.CSSProperties
      }
      data-scroll-behavior="smooth"
      className={onest.variable}
      suppressHydrationWarning
    >
      <body>
        <PageBootstrap nonce={nonce} />
        {analytics && <Analytics mode={analytics} />}
        {account && <PrivateSession expires={account.expires} />}
        <SiteProvider site={site}>
          <EnquiryProvider>
            {children}
            <InteractionLayer />
            {ai.enabled === '1' && <Launcher live={ai.model === '1' && providerEnabled()} />}
          </EnquiryProvider>
        </SiteProvider>
      </body>
    </html>
  );
}
