import { hero } from "@/lib/site";

export default function Hero() {
  return (
    <section className="hero dark">
      <div className="container">
        <div className="hero-eyebrow">{hero.eyebrow}</div>
        <h1>
          {hero.titleStart} <span>{hero.titleHighlight}</span>
        </h1>
        <p>{hero.text}</p>
        <div className="hero-actions">
          <a href={hero.primary.href} className="btn btn-primary">{hero.primary.label}</a>
          <a href={hero.secondary.href} className="btn btn-outline">{hero.secondary.label}</a>
        </div>
      </div>
    </section>
  );
}
