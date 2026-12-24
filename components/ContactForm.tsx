"use client";

import { useState, type FormEvent } from "react";
import { contactSubjects, site } from "@/lib/site";

// The site is a static export (no server), so the form opens the visitor's
// email app with the message pre-filled instead of posting to an API.
export default function ContactForm() {
  const [sent, setSent] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (k: string) => String(data.get(k) ?? "").trim();

    const subject = `${get("subject")} — ${get("name")}`;
    const header = [`Name: ${get("name")}`, `Email: ${get("email")}`];
    if (get("phone")) header.push(`Phone: ${get("phone")}`);
    const body = `${header.join("\n")}\n\n${get("message")}`;

    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  }

  return (
    <form className="contact-form" onSubmit={handleSubmit}>
      <div className="form-row">
        <label>
          Name
          <input name="name" type="text" required autoComplete="name" />
        </label>
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
      </div>
      <div className="form-row">
        <label>
          <span>Phone <span className="optional">(optional)</span></span>
          <input name="phone" type="tel" autoComplete="tel" />
        </label>
        <label>
          Subject
          <select name="subject" defaultValue={contactSubjects[0]}>
            {contactSubjects.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Tell us more
        <textarea name="message" rows={5} required placeholder="What are you building, and what do you need help with?" />
      </label>
      <button type="submit" className="btn btn-primary btn-block">
        Send Message
      </button>
      {sent && (
        <p className="form-note" role="status">
          Your email app should open with the message ready to send. If it didn&apos;t, email us at{" "}
          <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>
      )}
    </form>
  );
}
