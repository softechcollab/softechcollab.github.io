// All page content lives here.
// Anything in [square brackets] is a PLACEHOLDER — replace it with your real
// clients, results, partners, locations and numbers before going live.

export const site = {
  name: "Softech Collaboration",
  domain: "softechcollaboration.dpdns.org",
  url: "https://softechcollaboration.dpdns.org",
  email: "info@softechcollaboration.dpdns.org",
  title: "Softech Collaboration | Software Development & IT Solutions",
  description:
    "Softech Collaboration builds custom software, web and mobile apps, cloud solutions and AI integrations for growing businesses.",
};

export type Link = { href: string; label: string };

/* ---------------- Header ---------------- */
export const navLinks: Link[] = [
  { href: "#expertise", label: "Expertise" },
  { href: "#engage", label: "Services" },
  { href: "#partners", label: "Partners" },
  { href: "#community", label: "Company" },
  { href: "#contact", label: "Careers" },
  { href: "#insights", label: "Thoughts" },
];

/* ---------------- Hero ---------------- */
export const hero = {
  eyebrow: "AI · Data · Applications · Platform",
  titleStart: "Software engineering that",
  titleHighlight: "turns ideas into results",
  text: "We help startups and growing companies plan, build and scale the software, data and AI systems that move their business forward.",
  primary: { href: "#engage", label: "How We Engage" },
  secondary: { href: "#framework", label: "See Our AI Framework" },
};

/* ---------------- Logo strip (client logos) ---------------- */
export const logoStripLabel = "Trusted by teams at";
export const clientLogos: string[] = ["[Client 1]", "[Client 2]", "[Client 3]", "[Client 4]", "[Client 5]"];

/* ---------------- Stats band ---------------- */
export type Stat = { value: string; label: string; text: string };

export const stats: Stat[] = [
  { value: "[00+]", label: "Client satisfaction", text: "[Short supporting line]" },
  { value: "[0 Years]", label: "Average client relationship", text: "[Short supporting line]" },
  { value: "[Client type]", label: "Clients served", text: "[Short supporting line]" },
  { value: "[00]", label: "Countries served", text: "[Short supporting line]" },
];

/* ---------------- What we do + pillars ---------------- */
export const whatWeDo = {
  eyebrow: "What we do",
  title: "Four areas of expertise.",
  subtitle: "One accountable team.",
  text: "Whether you need a single feature or a complete platform, we bring engineering depth across the whole stack and stay with you after launch.",
};

export type Proof = { value: string; label: string };
export type Pillar = {
  id: string;
  eyebrow: string;
  title: string;
  text: string;
  services: string[];
  proof: Proof[];
  cta: string;
  icon: string;
};

export const pillars: Pillar[] = [
  {
    id: "ai",
    eyebrow: "AI",
    title: "Put AI to work inside your product",
    text: "We help you move from AI experiments to features your customers actually use, with careful attention to accuracy, cost and data privacy.",
    services: ["Chat assistants & copilots", "Document processing & automation", "Smart search & retrieval (RAG)", "AI strategy & prototyping"],
    proof: [
      { value: "[00 Days]", label: "[Result description]" },
      { value: "[$0.0M]", label: "[Result description]" },
      { value: "[#1]", label: "[Result description]" },
    ],
    cta: "Explore AI Expertise",
    icon: "🤖",
  },
  {
    id: "data",
    eyebrow: "Data",
    title: "Turn raw data into clear decisions",
    text: "We design reliable pipelines and reporting so your team can trust the numbers and spend less time stitching spreadsheets together.",
    services: ["Data pipelines & ETL", "Dashboards & reporting", "Data warehouse design", "Real-time streaming"],
    proof: [
      { value: "[Real-Time]", label: "[Result description]" },
      { value: "[0]", label: "[Result description]" },
      { value: "[00x]", label: "[Result description]" },
    ],
    cta: "Explore Data Expertise",
    icon: "📊",
  },
  {
    id: "applications",
    eyebrow: "Applications",
    title: "Web and mobile apps built to last",
    text: "From customer-facing products to internal tools, we build fast, accessible applications with clean architecture that is easy to extend.",
    services: ["Custom web applications", "iOS & Android apps", "APIs & integrations", "Legacy modernization"],
    proof: [
      { value: "[00%]", label: "[Result description]" },
      { value: "[0x]", label: "[Result description]" },
      { value: "[00k]", label: "[Result description]" },
    ],
    cta: "Explore Application Expertise",
    icon: "💻",
  },
  {
    id: "platform",
    eyebrow: "Platform",
    title: "Cloud infrastructure that ships with confidence",
    text: "We set up cloud environments, CI/CD and monitoring so releases become routine and your systems stay secure and available.",
    services: ["Cloud migration", "CI/CD pipelines", "Containers & Kubernetes", "Monitoring & security"],
    proof: [
      { value: "[99.9%]", label: "[Result description]" },
      { value: "[00%]", label: "[Result description]" },
      { value: "[0 min]", label: "[Result description]" },
    ],
    cta: "Explore Platform Expertise",
    icon: "☁️",
  },
];

/* ---------------- Featured case study ---------------- */
export const caseStudy = {
  eyebrow: "Featured case study",
  title: "[Case study headline: what you achieved for the client]",
  text: "[Two or three sentences describing the client's challenge, what Softech built, and the outcome.]",
  client: "[Client name]",
  cta: { href: "#contact", label: "Read Full Case Study" },
  metrics: [
    { value: "[0x]", label: "[Metric description]" },
    { value: "[00]", label: "[Metric description]" },
    { value: "[00%]", label: "[Metric description]" },
  ],
};

/* ---------------- AI maturity framework ---------------- */
export const framework = {
  eyebrow: "AI maturity model",
  title: "Where are you on the AI journey?",
  subtitle: "A practical path from first tools to autonomous workflows.",
  text: "Most companies adopt AI in stages. We help you understand where you are today and plan the next step with clear, measurable goals.",
  waves: [
    { wave: "Wave 1", title: "Tools", text: "Give people AI assistants for writing, coding and research." },
    { wave: "Wave 2", title: "Process", text: "Build AI into business workflows such as support, documents and reporting." },
    { wave: "Wave 3", title: "Agentic Operations", text: "Let AI agents run multi-step tasks with people supervising." },
  ],
  note: "Each wave builds on the data, security and skills put in place by the one before.",
  cta: { href: "#contact", label: "Find Your Starting Point" },
};

/* ---------------- How we engage ---------------- */
export type Engagement = { num: string; icon: string; title: string; text: string; cta: string };

export const engage = {
  eyebrow: "How we engage",
  title: "Train. Build. Scale.",
  text: "Every team is different. Pick the model that matches where you are today, and change it as you grow.",
};

export const engagements: Engagement[] = [
  {
    num: "01",
    icon: "🎓",
    title: "Train",
    text: "Hands-on workshops that level up your team on modern development, cloud and AI tooling.",
    cta: "Explore Training",
  },
  {
    num: "02",
    icon: "🚀",
    title: "Build",
    text: "Hand us a product idea or a defined project. We take it from discovery and design through development and launch.",
    cta: "Explore Consulting",
  },
  {
    num: "03",
    icon: "📈",
    title: "Scale",
    text: "Add senior engineers to your team or hand over ongoing development and support on a monthly plan.",
    cta: "Explore Team Extension",
  },
];

/* ---------------- Community ---------------- */
export const community = {
  eyebrow: "Community",
  title: "We grow by helping others grow",
  text: "Sharing knowledge is part of how we work. We teach, mentor and contribute to the developer community wherever we can.",
  stats: [
    { value: "[000+]", label: "Talks & workshops" },
    { value: "[00]", label: "Open-source contributions" },
    { value: "[000+]", label: "Developers reached" },
    { value: "[00+]", label: "Mentees supported" },
  ],
};

export type Feature = { icon: string; title: string; meta: string; text: string; cta: string };

export const features: Feature[] = [
  {
    icon: "🎙️",
    title: "Softech Talks",
    meta: "[Schedule, e.g. monthly]",
    text: "Free online sessions on practical software engineering, cloud and AI topics.",
    cta: "See Upcoming Sessions",
  },
  {
    icon: "🧪",
    title: "Startup Lab",
    meta: "[Key number or offer]",
    text: "[Describe a program for startups: mentoring, discounted MVP builds, or technical advice.]",
    cta: "Learn More",
  },
  {
    icon: "👥",
    title: "Meetups & User Groups",
    meta: "[Where / how often]",
    text: "[Describe meetups or user groups you host or sponsor.]",
    cta: "Join a Meetup",
  },
];

/* ---------------- Partners ---------------- */
export const partnersIntro = {
  eyebrow: "Partner ecosystem",
  title: "Technology partners we build with",
  text: "We work with leading cloud and data platforms so you get proven, supported technology.",
};

export type Partner = { badge: string; name: string; text: string; client: string; outcome: string; cta: string };

export const partners: Partner[] = [
  {
    badge: "🟦",
    name: "[Partner 1]",
    text: "[What you build on this partner's platform.]",
    client: "[Client name]",
    outcome: "[One-line outcome]",
    cta: "View Partnership",
  },
  {
    badge: "🟩",
    name: "[Partner 2]",
    text: "[What you build on this partner's platform.]",
    client: "[Client name]",
    outcome: "[One-line outcome]",
    cta: "View Partnership",
  },
  {
    badge: "🟧",
    name: "[Partner 3]",
    text: "[What you build on this partner's platform.]",
    client: "[Client name]",
    outcome: "[One-line outcome]",
    cta: "View Partnership",
  },
];

export const certifications: string[] = [
  "[Certification 1]",
  "[Certification 2]",
  "[Certification 3]",
  "[Certification 4]",
  "[Certification 5]",
  "[Certification 6]",
  "[Certification 7]",
  "[Certification 8]",
];

/* ---------------- Contact ---------------- */
export const contact = {
  eyebrow: "Let's talk",
  title: "Ready to build something great?",
  text: "Tell us a little about your project and what you are trying to achieve. Here is what you can expect when you reach out:",
  checks: [
    "A reply within one business day",
    "A conversation, not a sales pitch",
    "No commitment required",
    "An honest view on whether we're the right fit",
  ],
};

export const contactSubjects: string[] = [
  "New project",
  "Training",
  "Team extension",
  "AI or data consulting",
  "Careers",
  "Something else",
];

/* ---------------- Footer ---------------- */
export type FooterGroup = { title: string; links: Link[] };

export const footerAbout =
  "Softech Collaboration builds custom software, web and mobile apps, cloud platforms and AI integrations for startups and growing businesses.";

export const footerGroups: FooterGroup[] = [
  { title: "AI", links: [{ href: "#ai", label: "AI Solutions" }, { href: "#framework", label: "AI Maturity Model" }] },
  {
    title: "Data",
    links: [
      { href: "#data", label: "Data Pipelines" },
      { href: "#data", label: "Analytics & Reporting" },
      { href: "#data", label: "Data Warehousing" },
      { href: "#data", label: "Real-Time Streaming" },
    ],
  },
  {
    title: "Applications",
    links: [
      { href: "#applications", label: "Web Applications" },
      { href: "#applications", label: "Mobile Apps" },
      { href: "#applications", label: "APIs & Integrations" },
      { href: "#applications", label: "Modernization" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "#community", label: "About" },
      { href: "#case-study", label: "Case Studies" },
      { href: "#community", label: "Community" },
      { href: "#partners", label: "Partners" },
      { href: "#contact", label: "Contact" },
    ],
  },
  {
    title: "Services",
    links: [
      { href: "#engage", label: "Training" },
      { href: "#engage", label: "Consulting" },
      { href: "#engage", label: "Team Extension" },
      { href: "#platform", label: "Cloud & DevOps" },
    ],
  },
  {
    title: "Careers",
    links: [
      { href: "#contact", label: "Open Positions" },
      { href: "#contact", label: "Life at Softech" },
    ],
  },
];

export type Location = { country: string; flag: string; cities: string[] };

export const locations: Location[] = [
  { country: "Remote", flag: "🌍", cities: ["Serving clients worldwide"] },
  { country: "[Country]", flag: "🏳️", cities: ["[City] (HQ)", "[City]"] },
  { country: "[Country]", flag: "🏳️", cities: ["[City]"] },
];

export const footerExtra: FooterGroup[] = [
  { title: "Partnerships", links: [{ href: "#partners", label: "[Partner 1]" }, { href: "#partners", label: "[Partner 2]" }, { href: "#partners", label: "[Partner 3]" }] },
  { title: "Thoughts", links: [{ href: "#insights", label: "Talks" }, { href: "#insights", label: "Blog" }, { href: "#insights", label: "Events" }] },
];

export const socials: { label: string; short: string; href: string }[] = [
  { label: "Email", short: "✉", href: `mailto:${site.email}` },
  { label: "LinkedIn", short: "in", href: "#" },
  { label: "X", short: "X", href: "#" },
  { label: "YouTube", short: "▶", href: "#" },
  { label: "Instagram", short: "IG", href: "#" },
  { label: "Facebook", short: "f", href: "#" },
  { label: "GitHub", short: "GH", href: "#" },
];
