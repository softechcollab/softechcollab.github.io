import SectionHead from "./SectionHead";
import { engage, engagements } from "@/lib/site";

export default function Engage() {
  return (
    <section id="engage" className="engage dark">
      <div className="container">
        <SectionHead eyebrow={engage.eyebrow} title={engage.title} text={engage.text} />
        <div className="grid grid-3">
          {engagements.map((e) => (
            <div className="engage-card" key={e.num}>
              <div className="engage-top">
                <span className="engage-num">{e.num}</span>
                <span className="engage-icon" aria-hidden="true">{e.icon}</span>
              </div>
              <h3>{e.title}</h3>
              <p>{e.text}</p>
              <a href="#contact" className="text-link light">
                {e.cta} <span aria-hidden="true">→</span>
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
