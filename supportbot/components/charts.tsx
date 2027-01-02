"use client";
import { useEffect, useRef, useState } from "react";
import { nombre, shortDay } from "@/lib/format";

/** Échelle dont les graduations sont des nombres ronds et entiers. */
function scale(max: number) {
  const raw = Math.max(max, 4) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw && Number.isInteger(s)) ?? 10 * p);
  return [0, 1, 2, 3, 4].map((i) => i * step);
}

export function AreaChart({ data, unit, height = 230 }: { data: { day: string; value: number }[]; unit: string; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(e.contentRect.width, 240)));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const ticks = scale(Math.max(...data.map((d) => d.value)));
  const top = ticks[4];
  const m = { l: 12 + String(nombre(top)).length * 8, r: 10, t: 12, b: 28 };
  const x = (i: number) => m.l + (i * (width - m.l - m.r)) / Math.max(data.length - 1, 1);
  const y = (v: number) => m.t + (1 - v / top) * (height - m.t - m.b);
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join("");
  const every = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(width / 92))));
  const d = active === null ? null : data[active];
  const last = data.length - 1;

  return (
    <div ref={box} className="relative w-full">
      <svg width={width} height={height} role="img" tabIndex={0} className="block max-w-full touch-pan-y rounded-lg"
        aria-label={`${unit} par jour, du ${shortDay(data[0].day)} au ${shortDay(data[last].day)}. Flèches gauche et droite pour lire les valeurs.`}
        onPointerMove={(e) => {
          const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
          setActive(Math.min(last, Math.max(0, Math.round(((px - m.l) / (width - m.l - m.r)) * last))));
        }}
        onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onFocus={() => setActive((a) => a ?? last)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? last) - 1));
          if (e.key === "ArrowRight") setActive((a) => Math.min(last, (a ?? -1) + 1));
        }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={m.l} x2={width - m.r} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={m.l - 9} y={y(t) + 4} textAnchor="end" fontSize="12.5" fill="var(--muted)" className="tabular-nums">{nombre(t)}</text>
          </g>
        ))}
        {data.map((p, i) => (last - i) % every === 0 && (
          <text key={p.day} x={x(i)} y={height - 7} textAnchor={i === last ? "end" : x(i) < m.l + 18 ? "start" : "middle"} fontSize="12.5" fill="var(--muted)">{shortDay(p.day)}</text>
        ))}
        <path d={`${line}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`} fill="var(--chart-1)" opacity=".11" />
        <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {active !== null && <line x1={x(active)} x2={x(active)} y1={m.t} y2={y(0)} stroke="var(--muted)" strokeOpacity=".45" />}
        <circle cx={x(active ?? last)} cy={y(data[active ?? last].value)} r="5" fill="var(--chart-1)" stroke="var(--surface)" strokeWidth="2" />
      </svg>
      {d && active !== null && (
        <div className="pointer-events-none absolute top-0 z-10 rounded-xl bg-[#14111f] px-3 py-2 text-white shadow-lg dark:bg-[#332b52]"
          style={{ left: Math.min(Math.max(x(active), 62), width - 62), transform: "translateX(-50%)" }}>
          <div className="text-base leading-tight font-bold">{nombre(d.value)}</div>
          <div className="text-[12.5px] whitespace-nowrap opacity-80">{shortDay(d.day, true)}</div>
        </div>
      )}
      <table className="sr-only">
        <caption>{unit} par jour</caption>
        <thead><tr><th>Jour</th><th>{unit}</th></tr></thead>
        <tbody>{data.map((p) => <tr key={p.day}><td>{shortDay(p.day)}</td><td>{p.value}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${i ? "L" : "M"}${((i * 92) / Math.max(values.length - 1, 1) + 2).toFixed(1)},${(30 - (v / max) * 26).toFixed(1)}`).join("");
  return (
    <svg viewBox="0 0 96 34" className="h-9 w-24 min-w-0" aria-hidden>
      <path d={`${pts}L94,32L2,32Z`} fill="var(--chart-1)" opacity=".1" />
      <path d={pts} fill="none" stroke="var(--chart-1)" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Donut({ parts, center }: { parts: { label: string; value: number; color: string }[]; center: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = parts.reduce((n, p) => n + p.value, 0);
  const R = 52, C = 2 * Math.PI * R;
  const shown = parts.filter((p) => p.value > 0);
  const offsets = shown.map((_, i) => shown.slice(0, i).reduce((n, p) => n + (p.value / total) * C, 0));
  const focus = hover === null ? null : shown[hover];
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-5">
      <svg viewBox="0 0 140 140" className="size-36 shrink-0" role="img" aria-label={parts.map((p) => `${p.label} : ${p.value}`).join(", ")}>
        {!total && <circle cx="70" cy="70" r={R} fill="none" stroke="var(--line)" strokeWidth="20" />}
        {shown.map((p, i) => {
          const len = (p.value / total) * C;
          const gap = shown.length > 1 ? 2 : 0;
          return (
            <circle key={p.label} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth={hover === i ? 24 : 20} className="transition-[stroke-width]"
              strokeDasharray={`${Math.max(len - gap, 1)} ${C}`} strokeDashoffset={-offsets[i]} transform="rotate(-90 70 70)"
              onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} />
          );
        })}
        <text x="70" y="71" textAnchor="middle" fontSize="22" fontWeight="700" fill="var(--ink)">{nombre(focus ? focus.value : total)}</text>
        <text x="70" y="87" textAnchor="middle" fontSize="10.5" fill="var(--muted)">{focus ? "conversations" : center}</text>
      </svg>
      <ul className="grid gap-2.5 text-[15px]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2.5">
            <span className="size-2.5 rounded-full" style={{ background: p.color }} aria-hidden />
            <span className="flex-1">{p.label}</span>
            <span className="pl-3 font-semibold tabular-nums">{total ? Math.round((p.value / total) * 100) : 0} %</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
