import { caseStudy } from "@/lib/site";

export default function CaseStudy() {
  return (
    <section id="case-study" className="case-study dark">
      <div className="container case-wrap">
        <div className="case-body">
          <div className="eyebrow">{caseStudy.eyebrow}</div>
          <h2>{caseStudy.title}</h2>
          <p>{caseStudy.text}</p>
          <div className="case-client">{caseStudy.client}</div>
          <a href={caseStudy.cta.href} className="text-link light">
            {caseStudy.cta.label} <span aria-hidden="true">→</span>
          </a>
        </div>
        <div className="case-metrics">
          {caseStudy.metrics.map((m, i) => (
            <div className="case-metric" key={i}>
              <strong>{m.value}</strong>
              <span>{m.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
