import { footerAbout, footerExtra, footerGroups, locations, site, socials } from "@/lib/site";

export default function Footer() {
  // Year is set at build time (static export); the deploy workflow rebuilds on every push.
  const year = new Date().getFullYear();

  return (
    <footer>
      <div className="container footer-top">
        <div className="footer-brand">
          <a href="#" className="logo">
            <span className="logo-mark">S</span> {site.name}
          </a>
          <p>{footerAbout}</p>
          <a href="#contact" className="btn btn-outline">Get in Touch</a>
        </div>
        <div className="footer-links">
          {footerGroups.map((g) => (
            <div className="footer-col" key={g.title}>
              <h4>{g.title}</h4>
              <ul>
                {g.links.map((l) => (
                  <li key={l.label}><a href={l.href}>{l.label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="container footer-mid">
        <div className="footer-locations">
          <h4>Locations</h4>
          {locations.map((loc, i) => (
            <details key={i}>
              <summary>
                <span aria-hidden="true">{loc.flag}</span> {loc.country}
              </summary>
              <ul>
                {loc.cities.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
        {footerExtra.map((g) => (
          <div className="footer-col" key={g.title}>
            <h4>{g.title}</h4>
            <ul>
              {g.links.map((l) => (
                <li key={l.label}><a href={l.href}>{l.label}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container footer-bottom">
        <div className="footer-legal">
          <span>© {year} {site.name}. All rights reserved.</span>
          <a href="#">Privacy Policy</a>
          <a href="#">Sitemap</a>
        </div>
        <div className="socials">
          {socials.map((s) => (
            <a key={s.label} href={s.href} aria-label={s.label} title={s.label}>{s.short}</a>
          ))}
        </div>
      </div>
    </footer>
  );
}
