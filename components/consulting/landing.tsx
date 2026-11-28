import type { Lang } from '@/lib/health-check/questions';
import { pathFor } from '@/lib/consulting/routes';
import { landing, privatePathway, publicPathway, tr, trl } from '@/lib/consulting/content';
import { ui } from '@/lib/consulting/ui';
import { TrackedLink } from './client-bits';
import { BookingButton } from './booking';
import { AfterInquiry, Cta, CtaBand, Independence, Methodology, Section, ServiceCards } from './sections';

const strategic = {
  kicker: { en: 'Strategic consultancy · Software engineering · Cybersecurity', es: 'Consultoría estratégica · Ingeniería de software · Ciberseguridad' },
  title: { en: "We don't just build websites. We engineer secure digital ecosystems.", es: 'No solo creamos sitios web. Diseñamos ecosistemas digitales seguros.' },
  text: { en: 'SaaSolution combines in-house software engineering, cybersecurity and strategic IT consultancy to build secure, scalable and sustainable digital solutions.', es: 'SaaSolution combina ingeniería de software interna, ciberseguridad y consultoría tecnológica estratégica para crear soluciones digitales seguras, escalables y sostenibles.' },
  book: { en: 'Schedule your initial consultation', es: 'Programe su consulta inicial' },
  commitments: { en: 'One technology partner. Seven commitments.', es: 'Un socio tecnológico. Siete compromisos.' },
  pillars: [
    { en: 'In-house software engineering', es: 'Ingeniería de software interna' },
    { en: 'Cybersecurity by design', es: 'Ciberseguridad desde el diseño' },
    { en: 'Rapid digital delivery', es: 'Entrega digital ágil' },
    { en: 'User-centred design', es: 'Diseño centrado en las personas' },
    { en: 'Multilingual experiences', es: 'Experiencias multilingües' },
    { en: 'Intelligent discoverability', es: 'Descubribilidad inteligente' },
    { en: 'Long-term continuity', es: 'Continuidad técnica a largo plazo' },
  ],
  technology: { en: 'The right technology for your business. Not the other way around.', es: 'La tecnología adecuada para su negocio. No al revés.' },
  technologyText: { en: 'Custom software is our preferred approach, but not the only answer. We choose between custom software, WordPress, Drupal, headless or hybrid architectures according to your objectives, existing infrastructure, security, integrations, total cost of ownership and long-term maintainability.', es: 'El software a medida es nuestro enfoque preferido, pero no la única respuesta. Elegimos entre software a medida, WordPress, Drupal y arquitecturas headless o híbridas según sus objetivos, infraestructura, seguridad, integraciones, coste total y mantenimiento a largo plazo.' },
  security: { en: 'Security is not an add-on. It is part of our architecture.', es: 'La seguridad no es un complemento. Forma parte de nuestra arquitectura.' },
  securityText: { en: 'Controlled dependencies, secure development practices, proactive maintenance and clear operational responsibility reduce avoidable exposure throughout the software lifecycle.', es: 'Las dependencias controladas, el desarrollo seguro, el mantenimiento proactivo y una responsabilidad operativa clara reducen la exposición evitable durante todo el ciclo de vida del software.' },
  delivery: { en: 'Rapid, visible delivery milestones', es: 'Hitos de entrega rápidos y visibles' },
  milestones: [
    { value: '3', unit: { en: 'business days', es: 'días laborables' }, title: { en: 'First working website preview', es: 'Primera vista previa funcional' } },
    { value: '10', unit: { en: 'business days', es: 'días laborables' }, title: { en: 'Target launch for standard websites', es: 'Lanzamiento objetivo para sitios estándar' } },
    { value: '5', unit: { en: 'languages', es: 'idiomas' }, title: { en: 'Built in Ceuta, ready for international audiences', es: 'Creado en Ceuta, preparado para audiencias internacionales' } },
  ],
  deliveryNote: { en: 'Targets apply after scope, design direction and required materials are approved. Complex software and enterprise work follow a scope-appropriate plan.', es: 'Los objetivos se aplican tras aprobar el alcance, la dirección de diseño y los materiales necesarios. El software complejo y los proyectos empresariales siguen un plan adaptado al alcance.' },
} as const;

export function LandingPage({ lang }: { lang: Lang }) {
  return (
    <>
      <section className="cx-hero">
        <p className="cx-eyebrow">{tr(strategic.kicker, lang)}</p>
        <h1>{tr(strategic.title, lang)}</h1>
        <p className="cx-lead">{tr(strategic.text, lang)}</p>
        <div className="cx-actions">
          <BookingButton lang={lang} location="consulting-hero">{tr(strategic.book, lang)} <span aria-hidden="true">↗</span></BookingButton>
          <Cta lang={lang} page="healthcheck" location="hero-health" secondary />
        </div>
        <ul className="cx-pillars" aria-label={tr({ en: 'What we do', es: 'Qué hacemos' }, lang)}>
          {landing.pillars.map((p) => (
            <li key={p.name.en}><strong>{tr(p.name, lang)}</strong><span>{tr(p.text, lang)}</span></li>
          ))}
        </ul>
      </section>

      <Section title={tr(strategic.commitments, lang)} id="commitments" tone="soft">
        <ol className="cx-strategic-pillars">
          {strategic.pillars.map((pillar, index) => <li key={pillar.en}><span>{String(index + 1).padStart(2, '0')}</span><h3>{tr(pillar, lang)}</h3></li>)}
        </ol>
      </Section>

      <section className="cx-strategic-split" aria-label={tr({ en: 'Our engineering approach', es: 'Nuestro enfoque de ingeniería' }, lang)}>
        <article><p className="cx-eyebrow">{tr({ en: 'Technology independence', es: 'Independencia tecnológica' }, lang)}</p><h2>{tr(strategic.technology, lang)}</h2><p>{tr(strategic.technologyText, lang)}</p></article>
        <article><p className="cx-eyebrow">{tr({ en: 'Cybersecurity by design', es: 'Ciberseguridad desde el diseño' }, lang)}</p><h2>{tr(strategic.security, lang)}</h2><p>{tr(strategic.securityText, lang)}</p></article>
      </section>

      <Section title={tr(landing.problemsHeading, lang)} id="problems">
        <ul className="cx-cards cx-cards-plain">
          {landing.problems.map((p) => (
            <li key={p.q.en}>
              <h3>{tr(p.q, lang)}</h3>
              <TrackedLink href={pathFor(lang, p.page)} event="service_engaged" props={{ service: p.page, location: 'problem' }}>
                {tr(ui.ctaLearn, lang)} <span aria-hidden="true">→</span>
              </TrackedLink>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={tr(landing.servicesHeading, lang)} id="services" tone="soft">
        <ServiceCards lang={lang} location="landing" />
        <div className="cx-actions"><Cta lang={lang} location="after-services" /></div>
      </Section>

      <Section title={tr(landing.pathwaysHeading, lang)} id="pathways">
        <p className="cx-body">{tr(landing.pathwayLead, lang)}</p>
        <ul className="cx-cards cx-pathways">
          {[publicPathway, privatePathway].map((p) => (
            <li key={p.page}>
              <h3>{tr(p.name, lang)}</h3>
              <p>{tr(p.summary, lang)}</p>
              <ul className="cx-mini">{trl(p.audiences, lang).slice(0, 4).map((a) => <li key={a}>{a}</li>)}</ul>
              <TrackedLink href={pathFor(lang, p.page)} event="pathway_selected" props={{ pathway: p.page }} className="cx-btn cx-btn-secondary" aria-label={`${tr(ui.ctaLearn, lang)}: ${tr(p.name, lang)}`}>
                {tr(ui.ctaLearn, lang)}
              </TrackedLink>
            </li>
          ))}
        </ul>
      </Section>

      <Methodology lang={lang} />
      <Section title={tr(strategic.delivery, lang)} id="delivery" tone="soft">
        <ol className="cx-milestones">
          {strategic.milestones.map((item) => <li key={item.value}><strong>{item.value}</strong><span>{tr(item.unit, lang)}</span><h3>{tr(item.title, lang)}</h3></li>)}
        </ol>
        <p className="cx-note">{tr(strategic.deliveryNote, lang)}</p>
        <div className="cx-actions"><BookingButton lang={lang} location="delivery-milestones">{tr(strategic.book, lang)} <span aria-hidden="true">↗</span></BookingButton></div>
      </Section>
      <Independence lang={lang} />

      <Section title={tr(landing.healthCheck.heading, lang)} id="health-check-promo">
        <p className="cx-body">{tr(landing.healthCheck.text, lang)}</p>
        <div className="cx-actions"><Cta lang={lang} page="healthcheck" location="promo" /></div>
      </Section>

      <Section title={tr(landing.trust.heading, lang)} id="trust" tone="soft">
        <ul className="cx-list cx-list-check">{trl(landing.trust.items, lang).map((i) => <li key={i}>{i}</li>)}</ul>
        <p className="cx-note">{tr(landing.trust.note, lang)}</p>
      </Section>

      <AfterInquiry lang={lang} />
      <CtaBand lang={lang} location="bottom" />
    </>
  );
}
