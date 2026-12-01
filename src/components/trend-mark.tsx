import { trend } from "@/lib/charts/trend";
import s from "@/app/charts/charts.module.css";

export default function TrendMark({ rank, prev }: { rank: number; prev: number | null }) {
  const t = trend(rank, prev);
  if (t.kind === "new") return <span className={`${s.mark} ${s.new}`} title="New this week">NEW</span>;
  if (t.kind === "up") return <span className={`${s.mark} ${s.up}`} title={`Up ${t.by}`}>▲ {t.by}</span>;
  if (t.kind === "down") return <span className={`${s.mark} ${s.down}`} title={`Down ${t.by}`}>▼ {t.by}</span>;
  return <span className={`${s.mark} ${s.same}`} title="Same spot">–</span>;
}
