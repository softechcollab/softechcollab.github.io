import { pillars, whatWeDo } from "@/lib/site";

export default function Pillars() {
  return (
    <section id="expertise" className="pillars">
      <div className="container">
        <div className="section-head">
          <div className="eyebrow">{whatWeDo.eyebrow}</div>
          <h2>
            {whatWeDo.title} <span className="muted-line">{whatWeDo.subtitle}</span>
          </h2>
          <p>{whatWeDo.text}</p>
        </div>
        <div className="pillar-list">
          {pillars.map((p, i) => (
            <article id={p.id} className={`pillar${i % 2 ? " reverse" : ""}`} key={p.id}>
              <div className="pillar-body">
                <div className="eyebrow">{p.eyebrow}</div>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
                <ul className="arrow-list">
                  {p.services.map((s) => (
                    <li key={s}><a href="#contact">{s}</a></li>
                  ))}
                </ul>
                <a href="#contact" className="text-link">
                  {p.cta} <span aria-hidden="true">→</span>
                </a>
              </div>
              <div className="pillar-visual">
                <div className="pillar-icon" aria-hidden="true">{p.icon}</div>
                <div className="proof-row">
                  {p.proof.map((pr, j) => (
                    <div className="proof" key={j}>
                      <strong>{pr.value}</strong>
                      <span>{pr.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
