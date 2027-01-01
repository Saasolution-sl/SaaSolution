import type { Metadata } from 'next';
import { CompanyFooter } from '../../components/site/company-footer';
import { OSolutionPage } from '../../components/osolution/osolution-page';
import { InlineScript } from '../../components/osolution/inline-script';
import { copy } from '../../components/osolution/copy';
import './osolution.css';
import './devcore.css';

const { title, description } = copy.en;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/osolution' },
  openGraph: { title, description, url: '/osolution', type: 'website', images: [{ url: '/osolution/og.jpg', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', images: ['/osolution/og.jpg'] },
};

// Chooses film or still page before the first paint.
const chooseFilm = "if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('cine');";

export default function Page() {
  return <>
    <InlineScript html={chooseFilm} />
    <OSolutionPage />
    <CompanyFooter />
  </>;
}
