import { headers } from 'next/headers';
import localFont from 'next/font/local';
import { bootstrap } from '@/lib/intro';
import { EnquiryProvider } from '@/components/contact/EnquiryProvider';
import './globals.css';
const onest = localFont({
  src: '../../node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--onest',
  preload: true,
});
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={onest.variable}
      suppressHydrationWarning
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: bootstrap }} />
      </head>
      <body>
        <EnquiryProvider>{children}</EnquiryProvider>
      </body>
    </html>
  );
}
