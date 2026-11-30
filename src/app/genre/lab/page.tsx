import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { genreCounts, loadHybrid } from "@/lib/genre-lab/data";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ a?: string | string[]; b?: string | string[] }> };

export const metadata: Metadata = { title: "Genre Lab - Visorr" };

const one = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v)?.trim() || "";

export default async function GenreLab({ searchParams }: Props) {
  const sp = await searchParams;
  const a = one(sp.a);
  const b = one(sp.b);
  const genres = await genreCounts();
  const h = a && b ? await loadHybrid(a, b) : null; // throws on DB errors -> 500
  if (a && b && !h) notFound();

  return (
    <div>
      <h1>Genre Lab</h1>
      <p className="muted">Pick two genres. Get one hybrid.</p>
      <form action="/genre/lab" className="stack">
        <div className="row">
          <select name="a" defaultValue={a} required aria-label="First genre">
            <option value="" disabled>First genre</option>
            {genres.map((g) => <option key={g.genre} value={g.genre}>{g.genre}</option>)}
          </select>
          <select name="b" defaultValue={b} required aria-label="Second genre">
            <option value="" disabled>Second genre</option>
            {genres.map((g) => <option key={g.genre} value={g.genre}>{g.genre}</option>)}
          </select>
        </div>
        <button type="submit">Stitch hybrid</button>
      </form>
      {h && (
        <>
          <section className="monster" style={{ marginTop: "1.5rem" }}>
            <p className="users">{a} x {b}</p>
            <h1>{h.name}</h1>
            <p className="muted">
              {h.shared.length ? `Shared artists: ${h.shared.join(", ")}` : "No shared artists"}
            </p>
          </section>
          <ol className="list">
            {h.list.map((t) => (
              <li key={t.id} className="item">
                {t.art_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.art_url} alt="" width={56} height={56} />
                ) : (
                  <span />
                )}
                <div>
                  <div className="title">{t.title}</div>
                  <div className="sub">{t.artist}{t.genre ? ` · ${t.genre}` : ""}</div>
                </div>
                {t.preview_url && (
                  <div className="extra">
                    <audio controls preload="none" src={t.preview_url} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
