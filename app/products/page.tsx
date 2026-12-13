import type { Metadata } from 'next';
import { CompanyHeader } from '../../components/site/company-header';
import { CompanyFooter } from '../../components/site/company-footer';
import { ProductsContent } from '../../components/site/products-content';
import './products.css';

export const metadata: Metadata = {
  title: 'Products — SaaSolution SL',
  description: 'Explore SaaSolution SL products for governments, businesses and partners.',
  alternates: { canonical: '/products' },
  openGraph: { title: 'Products — SaaSolution SL', description: 'Explore SaaSolution SL products for governments, businesses and partners.', url: '/products', type: 'website' },
};

export default function ProductsPage() {
  return <div className="company-home products-page">
    <CompanyHeader />
    <ProductsContent />
    <CompanyFooter />
  </div>;
}
