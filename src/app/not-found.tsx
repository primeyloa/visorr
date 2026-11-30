import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty">
      <h1>Nothing here</h1>
      <p>We could not find that page, or that user has no songs yet.</p>
      <Link href="/monster" className="btn">Make a Monster</Link>
    </div>
  );
}
