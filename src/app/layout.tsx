import type { Metadata } from 'next';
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
export const metadata: Metadata = {
  title: 'Sanskar Sharma | Full-stack Developer',
  description:
    'Full-stack apps, client websites and AI workflows by Sanskar Sharma in Faridabad, India.',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={onest.variable}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootstrap }} />
      </head>
      <body>
        <EnquiryProvider>{children}</EnquiryProvider>
      </body>
    </html>
  );
}
