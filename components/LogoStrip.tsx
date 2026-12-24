import { clientLogos, logoStripLabel } from "@/lib/site";

export default function LogoStrip() {
  // Rendered twice so the CSS marquee loops seamlessly.
  const items = [...clientLogos, ...clientLogos, ...clientLogos, ...clientLogos];

  return (
    <div className="logo-strip dark" aria-label={logoStripLabel}>
      <div className="container strip-label">{logoStripLabel}</div>
      <div className="marquee">
        <ul className="marquee-track">
          {items.map((t, i) => (
            <li key={i} aria-hidden={i >= clientLogos.length}>{t}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
