import SectionHead from "./SectionHead";
import { certifications, partners, partnersIntro } from "@/lib/site";

export default function Partners() {
  const badges = [...certifications, ...certifications];

  return (
    <section id="partners" className="partners">
      <div className="container">
        <SectionHead eyebrow={partnersIntro.eyebrow} title={partnersIntro.title} text={partnersIntro.text} />
        <div className="grid grid-3">
          {partners.map((p, i) => (
            <div className="partner-card" key={i}>
              <div className="partner-badge" aria-hidden="true">{p.badge}</div>
              <h3>{p.name}</h3>
              <p>{p.text}</p>
              <div className="partner-helped">How we helped {p.client}</div>
              <div className="partner-outcome">{p.outcome}</div>
              <a href="#contact" className="text-link">
                {p.cta} <span aria-hidden="true">→</span>
              </a>
            </div>
          ))}
        </div>
      </div>
      <div className="marquee badges">
        <ul className="marquee-track">
          {badges.map((b, i) => (
            <li key={i} aria-hidden={i >= certifications.length}>{b}</li>
          ))}
        </ul>
      </div>
      <div className="container center">
        <a href="#partners" className="text-link">
          View All Technology Partners <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
