import Link from "next/link";

export default function Home() {
  return (
    <section className="hero">
      <h1>Show off your taste. Find your Taste Monster.</h1>
      <p>Post the songs you love. Pick a friend. We stitch your tastes into one monster.</p>
      <div className="row">
        <Link href="/monster" className="btn">Make a Monster</Link>
        <Link href="/feed" className="btn ghost">Feed</Link>
        <Link href="/search" className="btn ghost">Search</Link>
      </div>
      <Link href="/monster/nova/kito" className="demo">See a demo: nova x kito</Link>
    </section>
  );
}
