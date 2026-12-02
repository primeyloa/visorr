import { ShieldQuestion } from "lucide-react";

export default function AccessNotice() {
  return (
    <aside
      aria-labelledby="access-notice-title"
      style={{ background: "var(--s1)", border: "1px solid var(--s3)", borderRadius: 16, padding: 28, display: "grid", gap: 14 }}
    >
      <h2 id="access-notice-title" style={{ display: "flex", alignItems: "center", gap: 10, margin: 0, fontSize: "1.05rem" }}>
        <ShieldQuestion size={20} aria-hidden="true" />
        Seeing a browser warning?
      </h2>
      <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 8, color: "var(--ink-2)" }}>
        <li>Set your phone&rsquo;s date and time to automatic.</li>
        <li>Try mobile data instead of Wi-Fi, or pause your antivirus web scanning.</li>
        <li>Type https://visorr-ten.vercel.app by hand instead of using an old long link.</li>
      </ul>
      <p className="muted" style={{ margin: 0 }}>
        Visorr uses HTTPS. The warning is usually from your device or network.
      </p>
    </aside>
  );
}
