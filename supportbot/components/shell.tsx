"use client";
import { BarChart3, BookOpen, Bot, ChevronsUpDown, CreditCard, Crown, Home, LogOut, Menu, MessageSquareText, Settings, ShieldCheck, X, Zap, ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { signOut } from "@/app/actions/auth";
import { initials } from "@/lib/format";
import { Logo } from "./brand";

const NAV = [
  ["/app", "Accueil", Home],
  ["/app/chatbots", "Mes chatbots", Bot],
  ["/app/conversations", "Conversations", MessageSquareText],
  ["/app/analyses", "Analyses", BarChart3],
  ["/app/connaissances", "Base de connaissances", BookOpen],
  ["/app/automatisations", "Automatisations", Zap],
  ["/app/facturation", "Abonnement", CreditCard],
  ["/app/parametres", "Paramètres", Settings],
] as const;

export type ShellProps = { name: string; planName: string; isFree: boolean; needsHuman: number; isAdmin: boolean };

function SidebarContent({ name, planName, isFree, needsHuman, isAdmin }: ShellProps) {
  const path = usePathname();
  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-6">
      <div className="px-2"><Logo href="/app" /></div>
      <nav aria-label="Navigation principale" className="mt-8 grid gap-1">
        {NAV.map(([href, label, Icon]) => {
          const active = href === "/app" ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15.5px] font-medium transition-colors ${active ? "bg-soft font-semibold text-accent-ink" : "hover:bg-sunken"}`}>
              <Icon className="size-[21px] shrink-0" strokeWidth={active ? 2.4 : 1.9} aria-hidden />
              <span className="flex-1">{label}</span>
              {href === "/app/conversations" && needsHuman > 0 && (
                <span className="min-w-6 rounded-full bg-[#d9213f] px-1.5 text-center text-[13px] leading-6 font-bold text-white" title="Conversations à traiter">{needsHuman}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto grid gap-5 pt-8">
        {isFree && (
          <div className="rounded-2xl border border-line bg-sunken p-4 text-center">
            <Crown className="mx-auto size-7 fill-[#ffb02e] text-[#e08a00]" aria-hidden />
            <p className="mt-1.5 font-bold">Passer à Pro</p>
            <p className="mt-0.5 mb-3.5 text-sm text-muted">2 000 messages par mois et l&apos;historique complet.</p>
            <Link href="/app/facturation" className="btn btn-primary w-full">Voir les offres <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
        )}
        <details className="group relative border-t border-line pt-4">
          <summary className="flex list-none items-center gap-3 rounded-xl p-2 hover:bg-sunken [&::-webkit-details-marker]:hidden">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-soft font-bold text-accent-ink">{initials(name)}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{name}</span><span className="block text-sm text-muted">Formule {planName}</span></span>
            <ChevronsUpDown className="size-4 text-muted" aria-hidden />
          </summary>
          <div className="card absolute right-0 bottom-full left-0 mb-1 grid p-1.5 text-[15px]">
            {isAdmin && <Link href="/admin" className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-sunken"><ShieldCheck className="size-4" aria-hidden />Administration</Link>}
            <form action={signOut}><button className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-sunken"><LogOut className="size-4" aria-hidden />Se déconnecter</button></form>
          </div>
        </details>
      </div>
    </div>
  );
}

export function Sidebar(props: ShellProps) {
  return <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 border-r border-line bg-surface lg:block"><SidebarContent {...props} /></aside>;
}

export function MobileNav(props: ShellProps) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-label="Ouvrir le menu" onClick={() => ref.current?.showModal()} className="grid size-10 shrink-0 place-items-center rounded-xl hover:bg-sunken lg:hidden"><Menu className="size-6" aria-hidden /></button>
      <dialog ref={ref} onClick={(e) => { if (e.target === ref.current || (e.target as Element).closest("a")) ref.current?.close(); }}
        className="m-0 h-dvh max-h-none w-[min(300px,86vw)] bg-surface text-ink backdrop:bg-black/45">
        <button type="button" aria-label="Fermer le menu" onClick={() => ref.current?.close()} className="absolute top-5 right-3 z-10 grid size-10 place-items-center rounded-xl hover:bg-sunken"><X className="size-5" aria-hidden /></button>
        <SidebarContent {...props} />
      </dialog>
    </>
  );
}
