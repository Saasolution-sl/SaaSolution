import type { Metadata } from 'next';
import Image from 'next/image';
import { Blocks, Bot, Globe2, Handshake, Network, Scale, Sprout, Workflow } from 'lucide-react';
import { CompanyHeader } from '../../components/site/company-header';
import { CompanyFooter } from '../../components/site/company-footer';
import { AboutActions } from '../../components/site/about-actions';
import { projects } from '../../lib/company-projects';
import './about.css';

export const metadata: Metadata = {
  title: 'About SaaSolution SL — Quality software. Lasting relationships.',
  description: 'SaaSolution SL brings software products, custom development and professional services together for governments, businesses and partners, at a fair price.',
  // Like the homepage, company pages share one URL across the seven display languages.
  // Only the consulting division has separate /en and /es routes and hreflang alternates.
  alternates: { canonical: '/about' },
  openGraph: {
    title: 'About SaaSolution SL',
    description: 'Quality software, fair pricing and long-term relationships.',
    url: '/about',
    type: 'website',
  },
};

const offerings = [
  { icon: Blocks, title: 'Our own software products', text: 'SaaSolution SL develops and operates its own products, from scheduling tools to cloud storage and integration platforms.' },
  { icon: Workflow, title: 'Custom software and automation', text: 'We develop software, connect systems and improve workflows around the needs of each organisation.' },
  { icon: Handshake, title: 'Professional services and skilled specialists', text: 'We bring professional advice and skilled people to technology challenges, including IT consultancy, systems management and process improvement.' },
];

const values = [
  { icon: Scale, title: 'Fair pricing. Clear expectations.', text: 'Professional quality should come at an honest, reasonable price. We aim to make scope, priorities and costs clear from the start.' },
  { icon: Bot, title: 'AI supports people. People take responsibility.', text: 'We use AI to support our work. People remain responsible for decisions, review and the quality of what we deliver.' },
  { icon: Handshake, title: 'Built for the relationship.', text: 'We look beyond initial delivery to maintenance, adaptability and the changing needs of customers.' },
  { icon: Sprout, title: 'Room to do meaningful work.', text: 'Our ambition is to build an organisation people want to work for: flexible working conditions, fair compensation, meaningful work and opportunities to grow.' },
  { icon: Globe2, title: 'International outlook. Local opportunity.', text: 'We want to make quality technology and professional opportunities more accessible across international markets, including outside the US and EU, while creating opportunities for local talent.' },
];

const work = projects.filter(({ tone }) => tone === 'rsvip' || tone === 'connectgrid');

export default function AboutPage() {
  return (
    <div className="company-home about-page">
      <a className="about-skip" href="#about-content">Skip to content</a>
      <CompanyHeader />
      <main id="about-content">
        <section className="about-hero about-wrap" aria-labelledby="about-title">
          <div>
            <p className="about-eyebrow">About SaaSolution SL</p>
            <h1 id="about-title"><span>Quality software.</span><em>Lasting relationships.</em></h1>
            <p className="about-lead">SaaSolution SL brings software products, custom development and professional services together for governments, businesses and partners.</p>
            <p>We believe in professional quality at a fair price, with long-term value at the heart of every relationship.</p>
            <AboutActions />
          </div>
          <div className="about-art" aria-hidden="true">
            <div className="about-art-orbit" />
            <div className="about-art-tile about-art-one"><Blocks /></div>
            <div className="about-art-tile about-art-two"><Workflow /></div>
            <div className="about-art-tile about-art-three"><Handshake /></div>
            <span className="about-art-dot" />
          </div>
        </section>

        <section className="about-purpose about-band" aria-labelledby="purpose-title">
          <div className="about-wrap about-split">
            <p className="about-eyebrow">Why SaaSolution SL exists</p>
            <div>
              <h2 id="purpose-title">Useful technology.<br /><em>More opportunity.</em></h2>
              <p>Quality software and skilled services should be accessible at a fair price. SaaSolution SL exists to help organisations put practical technology to work.</p>
              <p>Our ambition is to create opportunities for local talent and contribute to local economic growth as we develop relationships across markets.</p>
            </div>
          </div>
        </section>

        <section className="about-wrap about-section" aria-labelledby="offering-title">
          <p className="about-eyebrow">What we do</p>
          <h2 id="offering-title">Three strengths.<br /><em>One connected offering.</em></h2>
          <div className="about-offerings">
            {offerings.map(({ icon: Icon, title, text }, index) => (
              <article key={title}><div className="about-card-top"><Icon aria-hidden="true" /><span aria-hidden="true">0{index + 1}</span></div><h3>{title}</h3><p>{text}</p></article>
            ))}
          </div>
        </section>

        <section className="about-values about-band" aria-labelledby="values-title">
          <div className="about-wrap">
            <p className="about-eyebrow">How we think and work</p>
            <h2 id="values-title">Practical principles.<br /><em>Human responsibility.</em></h2>
            <div className="about-values-list">
              {values.map(({ icon: Icon, title, text }) => <article key={title}><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></article>)}
            </div>
          </div>
        </section>

        <section className="about-wrap about-section about-split" aria-labelledby="team-title">
          <p className="about-eyebrow">Our team and collective experience</p>
          <div>
            <h2 id="team-title">A practical foundation.<br /><em>A shared direction.</em></h2>
            <p>SaaSolution SL draws on experience in IT operations, functional and technical systems management, process improvement and cybersecurity. This background informs how we think about reliability, usability and responsible delivery.</p>
            <p>We bring complementary skills together, share what we learn and take responsibility for our work.</p>
          </div>
        </section>

        <section className="about-presence about-band" aria-labelledby="presence-title">
          <div className="about-wrap">
            <p className="about-eyebrow">International presence</p>
            <h2 id="presence-title">Based in Ceuta.<br /><em>Looking outward.</em></h2>
            <p className="about-intro">SaaSolution SL is based in Ceuta, Spain. Asunción and Cebu City are planned locations in our international development, with the target dates shown below.</p>
            <div className="office-grid">
              <article className="active-office"><small>Headquarters</small><h3>Ceuta</h3><p>Spain</p><b>Company base</b></article>
              <article><small>Planned · Americas hub</small><h3>Asunción</h3><p>Paraguay</p><b>Target: Q2 2027</b></article>
              <article><small>Planned · APAC hub</small><h3>Cebu City</h3><p>Philippines</p><b>Target: Q4 2027</b></article>
            </div>
          </div>
        </section>

        <section className="about-wrap about-section" aria-labelledby="work-title">
          <p className="about-eyebrow">Our work in practice</p>
          <h2 id="work-title">Products of<br /><em>our own.</em></h2>
          <p className="about-intro">A selection of SaaSolution SL products, showing how we bring practical ideas into software.</p>
          <div className="about-work-grid">
            {work.map((project) => (
              <a className="about-work-card" href={`/products#${project.id}`} key={project.name}>
                <div className={`project-visual ${project.tone}`}>
                  {project.tone === 'rsvip' ? <Image src="/rsvip/og.png" alt="" fill sizes="(max-width: 700px) 90vw, 600px" /> : <Network className="about-network" aria-hidden="true" />}
                </div>
                <div className="about-work-copy"><span className="about-status">{project.tone === 'rsvip' ? 'New' : 'In development'}</span><h3>{project.name}<span aria-hidden="true">↗</span></h3><p>{project.detail}</p></div>
              </a>
            ))}
          </div>
        </section>

        <section className="about-closing about-band" aria-labelledby="closing-title">
          <div className="about-wrap">
            <p className="about-eyebrow">Let’s talk</p>
            <h2 id="closing-title">Your needs.<br /><em>Our next conversation.</em></h2>
            <p>For governments, businesses and partners: tell SaaSolution SL what you need, and let’s explore how we can help.</p>
            <AboutActions />
          </div>
        </section>
      </main>
      <CompanyFooter />
    </div>
  );
}
