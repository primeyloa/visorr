// A whole number that counts up when it appears. CSS only (see .cu in polish.css).
// Without @property support, or with reduced motion, the final number just shows.
export default function Count({ n }: { n: number }) {
  const v = Math.max(0, Math.round(n));
  return <span className="cu" role="img" aria-label={String(v)} style={{ "--to": v } as React.CSSProperties} />;
}
