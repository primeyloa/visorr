import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { genreCounts, loadHybrid } from "@/lib/genre-lab/data";
import { Rail, Tile } from "@/components/media";
import { big } from "@/components/art";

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
      <header className="page-head">
        <h1>Genre Lab</h1>
        <p className="muted">Pick two genres. Get one hybrid.</p>
      </header>
      <form action="/genre/lab" className="stack lab-form">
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
      {h && (() => {
        const lead = h.list.find((t) => t.art_url);
        return (
          <>
            <section className="stage pair-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {lead && <img className="bg" src={big(lead.art_url, 300)!} alt="" />}
              <span className="shade" />
              <div>
                <p className="who">{a} x {b}</p>
                <h2>{h.name}</h2>
                <p className="muted">{h.shared.length ? `Shared artists: ${h.shared.join(", ")}` : "No shared artists"}</p>
                <Link href={`/rooms?name=${encodeURIComponent(h.name.slice(0, 40))}#start`} className="btn">Start a room</Link>
              </div>
            </section>
            <Rail label="The hybrid mix">
              {h.list.map((t) => <Tile key={t.id} track={t}>{t.genre && <span className="meta">{t.genre}</span>}</Tile>)}
            </Rail>
          </>
        );
      })()}
    </div>
  );
}
