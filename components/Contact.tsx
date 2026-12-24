import ContactForm from "./ContactForm";
import { contact, site } from "@/lib/site";

export default function Contact() {
  return (
    <section id="contact" className="contact dark">
      <div className="container contact-wrap">
        <div className="contact-intro">
          <div className="eyebrow">{contact.eyebrow}</div>
          <h2>{contact.title}</h2>
          <p>{contact.text}</p>
          <ul className="checks">
            {contact.checks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p className="contact-alt">
            Prefer email? Write to <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
