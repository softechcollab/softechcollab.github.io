import { stats } from "@/lib/site";

export default function Stats() {
  return (
    <section className="stats">
      <div className="container stats-grid">
        {stats.map((s) => (
          <div className="stat" key={s.label}>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
            <p>{s.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
