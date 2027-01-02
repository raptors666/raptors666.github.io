import { Check } from "lucide-react";
import { euros, nombre } from "@/lib/format";
import type { Plan } from "@/lib/plans";

export function PlanBody({ plan }: { plan: Plan }) {
  return (
    <>
      <h3 className="text-xl font-bold">{plan.name}</h3>
      <p className="mt-0.5 text-[15px] text-muted">{plan.tagline}</p>
      <p className="mt-4"><span className="text-4xl font-extrabold tracking-tight">{euros(plan.priceCents)}</span><span className="text-muted"> / mois</span></p>
      <dl className="mt-5 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-sunken px-3.5 py-2.5"><dd className="text-lg font-bold">{plan.maxChatbots}</dd><dt className="text-sm text-muted">chatbot{plan.maxChatbots > 1 ? "s" : ""}</dt></div>
        <div className="rounded-xl bg-sunken px-3.5 py-2.5"><dd className="text-lg font-bold">{nombre(plan.maxMessages)}</dd><dt className="text-sm text-muted">messages / mois</dt></div>
      </dl>
      <ul className="mt-5 mb-7 grid gap-2.5 text-[15px]">{plan.features.map((f) => <li key={f} className="flex gap-2.5"><Check className="mt-0.5 size-[18px] shrink-0 text-accent-ink" strokeWidth={2.6} aria-hidden />{f}</li>)}</ul>
    </>
  );
}
