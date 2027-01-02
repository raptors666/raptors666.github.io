"use client";
import { ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const KEY = "supportbot:setup-hidden";
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

export function SetupCard({ steps }: { steps: { title: string; text: string; href: string; done: boolean }[] }) {
  const hidden = useSyncExternalStore(subscribe, read, () => false);
  if (hidden) return null;
  const next = steps.findIndex((s) => !s.done);
  return (
    <section className="card relative overflow-hidden p-5" aria-label="Configuration rapide">
      <button type="button" aria-label="Masquer la configuration rapide" className="absolute top-3.5 right-3.5 grid size-9 place-items-center rounded-lg hover:bg-sunken"
        onClick={() => { try { localStorage.setItem(KEY, "1"); } catch {} listeners.forEach((l) => l()); }}><X className="size-5" aria-hidden /></button>
      <h2 className="text-lg font-bold">Configuration rapide</h2>
      <p className="text-[15px] text-muted">{steps.filter((s) => s.done).length} étape{steps.filter((s) => s.done).length > 1 ? "s" : ""} sur {steps.length} terminée{steps.filter((s) => s.done).length > 1 ? "s" : ""}</p>
      <ol className="mt-4 grid gap-x-8 gap-y-4 border-t border-line pt-5 lg:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-start gap-3">
            <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${s.done ? "bg-[#1f9d55] text-white" : i === next ? "bg-accent text-white" : "bg-soft"}`}>{s.done ? <Check className="size-4" strokeWidth={3} aria-label="Terminé" /> : i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{s.title}</p>
              <p className="text-[14.5px] text-muted">{s.text}</p>
              {!s.done && <Link href={s.href} className={`btn mt-2.5 px-3.5 py-2 text-sm ${i === next ? "btn-primary" : "btn-ghost"}`}>{i === next ? <>Commencer <ArrowRight className="size-4" aria-hidden /></> : "Ouvrir"}</Link>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
