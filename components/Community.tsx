import { community, features } from "@/lib/site";

export default function Community() {
  return (
    <section id="community" className="community pale">
      <div className="container">
        <div className="section-head">
          <div className="eyebrow">{community.eyebrow}</div>
          <h2>{community.title}</h2>
          <p>{community.text}</p>
        </div>
        <div className="community-stats">
          {community.stats.map((s, i) => (
            <div className="community-stat" key={i}>
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
        <div id="insights" className="grid grid-3 features">
          {features.map((f) => (
            <div className="feature-card" key={f.title}>
              <div className="feature-icon" aria-hidden="true">{f.icon}</div>
              <h3>{f.title}</h3>
              <div className="feature-meta">{f.meta}</div>
              <p>{f.text}</p>
              <a href="#contact" className="text-link">
                {f.cta} <span aria-hidden="true">→</span>
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
