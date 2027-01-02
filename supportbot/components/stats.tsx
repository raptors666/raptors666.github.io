import { ArrowDownRight, ArrowUpRight, Lock, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { nombre } from "@/lib/format";
import { RANGE_LABELS, RANGES, type Stats } from "@/lib/stats";
import { Sparkline } from "./charts";

function Delta({ now, before, points }: { now: number | null; before: number | null; points?: boolean }) {
  if (now === null || before === null || (!points && before === 0)) return <span className="text-sm text-muted">Pas de comparaison</span>;
  const diff = Math.round(points ? now - before : ((now - before) / before) * 100);
  if (!diff) return <span className="text-sm text-muted">Stable</span>;
  const Icon = diff > 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold whitespace-nowrap sm:text-[15px] ${diff > 0 ? "text-good" : "text-bad"}`}><Icon className="size-4" aria-hidden />{diff > 0 ? "+" : "−"}{nombre(Math.abs(diff))} {points ? "pts" : "%"}</span>;
}

const rate = (s: { resolved: number; answered: number }) => (s.answered ? (s.resolved / s.answered) * 100 : null);

export function StatTile({ icon: Icon, tint, label, stats, metric }: {
  icon: LucideIcon; tint: string; label: string; stats: Stats; metric: "conversations" | "received" | "replies" | "rate";
}) {
  const isRate = metric === "rate";
  const now = isRate ? rate(stats.current) : stats.current[metric];
  const before = isRate ? rate(stats.previous) : stats.previous[metric];
  // Au plus une vingtaine de points, pour que la miniature reste lisible sur un an.
  const size = Math.ceil(stats.daily.length / 20);
  const values: number[] = [];
  for (let i = 0; i < stats.daily.length; i += size) {
    const days = stats.daily.slice(i, i + size);
    const sum = (k: "resolved" | "answered" | "conversations" | "received" | "replies") => days.reduce((n, d) => n + d[k], 0);
    values.push(isRate ? rate({ resolved: sum("resolved"), answered: sum("answered") }) ?? 0 : sum(metric));
  }
  return (
    <div className="card p-5">
      <span className="grid size-11 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${tint} 16%, transparent)`, color: tint }}><Icon className="size-[22px]" strokeWidth={2.2} aria-hidden /></span>
      <div className="mt-2.5 text-[1.7rem] leading-tight font-extrabold tracking-tight">{now === null ? "—" : isRate ? `${Math.round(now)} %` : nombre(now)}</div>
      <div className="text-[15px] text-muted">{label}</div>
      <div className="mt-2 flex items-end justify-between gap-2"><Delta now={now} before={before} points={isRate} />{values.some(Boolean) && <Sparkline values={values} />}</div>
    </div>
  );
}

export function RangePicker({ current, advanced, base }: { current: number; advanced: boolean; base: string }) {
  return (
    <div className="flex rounded-xl border border-line p-1 text-sm font-semibold" role="group" aria-label="Période">
      {RANGES.map((r) => {
        const locked = r > 7 && !advanced;
        return (
          <Link key={r} href={locked ? "/app/facturation" : `${base}${base.includes("?") ? "&" : "?"}jours=${r}`} scroll={false} aria-current={r === current ? "true" : undefined}
            title={locked ? "Disponible avec la formule Pro" : undefined}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition-colors ${r === current ? "bg-accent text-white" : locked ? "text-muted hover:bg-sunken" : "hover:bg-sunken"}`}>
            {RANGE_LABELS[r]}{locked && <Lock className="size-3" aria-label="Formule Pro" />}
          </Link>
        );
      })}
    </div>
  );
}
