import type { Metadata } from 'next';
import './globals.css';
import './consulting.css';
import { LanguageProvider } from './i18n/language-provider';

export const metadata: Metadata = {
  openGraph: { type: 'website', siteName: 'SaaSolution', images: ['/og.png'] },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  metadataBase: new URL('https://saasolution.es'),
  title: 'SaaSolution — Software, consulting and digital media',
  description: 'Software, independent IT consulting and digital media services from SaaSolution SL in Spain.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth"><body><LanguageProvider>{children}</LanguageProvider></body></html>;
}
