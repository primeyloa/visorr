import { dnaBars, dnaName } from "@/lib/profile/dna";

export default function DnaBars({ genres }: { genres: (string | null)[] }) {
  const bars = dnaBars(genres);
  const known = genres.filter(Boolean).length;
  return (
    <section className="dna" aria-label="Taste DNA">
      <h2>Taste DNA</h2>
      <p className="dna-name">{dnaName(bars)}</p>
      {bars.length === 0 ? (
        <p className="muted">No genres yet. Post a new song to grow it.</p>
      ) : (
        <ul className="dna-list">
          {bars.map((b) => (
            <li key={b.genre}>
              <span className="dna-label">{b.genre}</span>
              <span className="dna-track"><span className="dna-fill" style={{ width: `${b.pct}%` }} /></span>
              <span className="dna-pct">{b.pct}%</span>
            </li>
          ))}
        </ul>
      )}
      {bars.length > 0 && <p className="muted dna-note">Based on {known} {known === 1 ? "song" : "songs"}</p>}
    </section>
  );
}
