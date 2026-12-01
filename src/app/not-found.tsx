import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty big-state">
      <p className="state-code">404</p>
      <h1>Nothing here</h1>
      <p>We could not find that page, or it has no songs yet.</p>
      <div className="row">
        <Link href="/monster" className="btn">Make a Monster</Link>
        <Link href="/genre" className="btn ghost">Browse genres</Link>
      </div>
    </div>
  );
}
