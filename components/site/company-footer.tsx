import Link from 'next/link';
import { ConsultingLink } from '../consulting/client-bits';
import { MediaNetworkLink } from '../media-network/home-link';
import { homeSection } from '../../lib/consulting/content';

export function CompanyFooter() {
  return (
      <footer className="company-footer" id="footer">
        <div className="footer-intro">
          <h2>SaaSolutions</h2>
          <p>Practical software for international markets.</p>
          <span>SaaSolutions builds and operates useful software for businesses, governments and international markets.</span>
        </div>
        <div className="footer-menu">
          <section>
            <h3>Company</h3>
            <Link href="/#about">About us</Link>
            <Link href="/mission-vision">Mission &amp; vision</Link>
            <ConsultingLink page="landing" label={homeSection.links[0].label} />
            <ConsultingLink page="public" label={homeSection.links[1].label} />
            <ConsultingLink page="private" label={homeSection.links[2].label} />
            <ConsultingLink page="healthcheck" label={homeSection.links[3].label} />
            <Link href="/careers">Careers / Vacancies</Link>
            <Link href="/partners">Partners</Link>
            <a href="mailto:hello@saasolution.es">Contact</a>
          </section>
          <section>
            <h3><Link href="/products" style={{ font: 'inherit', color: 'inherit' }}>Products</Link></h3>
            <a href="https://hospitalityos.es/en" target="_blank" rel="noopener">hospitalityOS</a>
            <a href="https://hospitalitytv.es/en" target="_blank" rel="noopener">HospitalityTV</a>
            <Link href="/connectgrid">Connection Grid</Link>
            <a href="https://staging.deliciousfitness.eu" target="_blank" rel="noopener">Delicious Fitness (preview)</a>
            <a href="https://rsviponline.com" target="_blank" rel="noopener">RSViP Online</a>
            <MediaNetworkLink />
            <Link href="/drive">SaaSolution Drive</Link>
            <Link href="/drive/edge">SaaSolution Drive Edge / NAS</Link>
          </section>
          <section>
            <h3>Resources</h3>
            <Link href="/blog">Blog</Link>
            <Link href="/help-center">Help centre</Link>
            <Link href="/docs">Documentation</Link>
            <Link href="/api">API</Link>
            <Link href="/support">Support</Link>
          </section>
          <section>
            <h3>Legal</h3>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/cookies">Cookies</Link>
            <Link href="/legal">Legal notice</Link>
          </section>
        </div>
        <div className="footer-bottom"><small>© 2026 SaaSolution SL · Ceuta, Spain</small><Link className="footer-locations" href="/#global-presence"><span>Ceuta · Current</span><span>Asunción · Q2 2027 · Planned</span><span>Cebu City · Q4 2027 · Planned</span></Link></div>
      </footer>
  );
}
