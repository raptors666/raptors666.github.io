import { AlertCircle, CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[1.75rem] leading-tight font-extrabold">{title}</h1>
        {text && <p className="mt-1.5 max-w-[65ch] text-muted">{text}</p>}
      </div>
      {children}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-[15px]">
      <span className="font-semibold">{label}</span>
      {children}
      {hint && <span className="text-[13.5px] text-muted">{hint}</span>}
    </label>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "good" | "bad"; children: ReactNode }) {
  const Icon = tone === "good" ? CheckCircle2 : AlertCircle;
  return (
    <div role={tone === "bad" ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-xl border border-line bg-sunken px-4 py-3 text-[15px] ${tone === "bad" ? "text-bad" : tone === "good" ? "text-good" : ""}`}>
      <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden /> <div>{children}</div>
    </div>
  );
}

const STATUS = {
  open: ["En cours", "bg-sunken text-muted"],
  needs_human: ["À traiter", "bg-[#fdecc8] text-[#7a4600] dark:bg-[#3c2b0c] dark:text-[#f4b860]"],
  resolved: ["Résolue", "bg-[#d9f5e4] text-[#0c5c2e] dark:bg-[#10331f] dark:text-[#58d28c]"],
} as const;
export function StatusBadge({ status }: { status: string }) {
  const [label, tone] = STATUS[status as keyof typeof STATUS] ?? STATUS.open;
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap ${tone}`}>{label}</span>;
}

export const HANDOFF_LABELS: Record<string, string> = {
  unknown_answer: "Réponse absente de la base",
  visitor_request: "Le visiteur demande un humain",
  complaint: "Réclamation",
  contact_form: "Formulaire de contact",
};

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const ratio = max ? Math.min(value / max, 1) : 0;
  const color = ratio >= 1 ? "var(--bad)" : ratio >= 0.8 ? "var(--chart-2)" : "var(--accent)";
  return (
    <div role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label} className="h-2 overflow-hidden rounded-full"
      style={{ background: `color-mix(in srgb, ${color} 18%, transparent)` }}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${ratio * 100}%`, background: color }} />
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      <div className="max-w-[48ch] text-[15px] text-muted">{children}</div>
    </div>
  );
}
