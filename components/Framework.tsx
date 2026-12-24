import { framework } from "@/lib/site";

export default function Framework() {
  return (
    <section id="framework" className="framework">
      <div className="container">
        <div className="section-head">
          <div className="eyebrow">{framework.eyebrow}</div>
          <h2>
            {framework.title} <span className="muted-line">{framework.subtitle}</span>
          </h2>
          <p>{framework.text}</p>
        </div>
        <div className="waves">
          {framework.waves.map((w, i) => (
            <div className={`wave wave-${i + 1}`} key={w.wave}>
              <div className="wave-bar" aria-hidden="true" />
              <div className="wave-label">{w.wave}</div>
              <h3>{w.title}</h3>
              <p>{w.text}</p>
            </div>
          ))}
        </div>
        <p className="framework-note">{framework.note}</p>
        <div className="center">
          <a href={framework.cta.href} className="btn btn-primary">{framework.cta.label}</a>
        </div>
      </div>
    </section>
  );
}
