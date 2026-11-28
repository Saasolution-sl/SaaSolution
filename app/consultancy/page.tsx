import type { Metadata } from 'next';
import { ConsultancyGateway } from './consultancy-gateway';

export const metadata: Metadata = {
  title: 'Consulting & Auditing | SaaSolution',
  description: 'Strategic technology consultancy, secure software engineering and independent technical assurance.',
  alternates: { canonical: '/en/consulting-auditing' },
  robots: { index: false, follow: true },
};

export default function ConsultancyLegacyPage() {
  return <ConsultancyGateway />;
}
