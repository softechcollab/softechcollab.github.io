type Props = { eyebrow: string; title: string; text?: string; align?: "center" | "left" };

export default function SectionHead({ eyebrow, title, text, align = "center" }: Props) {
  return (
    <div className={`section-head${align === "left" ? " left" : ""}`}>
      <div className="eyebrow">{eyebrow}</div>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}
