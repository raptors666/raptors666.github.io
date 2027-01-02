import { Bell, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/client";
import { MobileNav, Sidebar } from "@/components/shell";
import { initials } from "@/lib/format";
import { requireAccount } from "@/lib/session";

export const metadata: Metadata = { title: "Tableau de bord", robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { db, profile, plan, isAdmin } = await requireAccount();
  const { count } = await db.from("conversations").select("id", { count: "exact", head: true }).eq("status", "needs_human").eq("is_test", false);
  const needsHuman = count ?? 0;
  const shell = { name: profile.full_name || profile.email, planName: plan.name, isFree: plan.id === "free", needsHuman, isAdmin };
  return (
    <div className="flex min-h-dvh">
      <Sidebar {...shell} />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[72px] items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6">
          <MobileNav {...shell} />
          <form action="/app/conversations" role="search" className="relative max-w-[530px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2" aria-hidden />
            <input name="q" type="search" aria-label="Rechercher une conversation" placeholder="Rechercher une conversation, un client…" className="input bg-sunken pl-11" />
          </form>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link href="/app/conversations?statut=needs_human" aria-label={needsHuman ? `${needsHuman} conversation(s) à traiter` : "Aucune conversation à traiter"} className="relative grid size-10 place-items-center rounded-full hover:bg-sunken">
              <Bell className="size-[22px]" aria-hidden />
              {needsHuman > 0 && <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-[#d9213f] ring-2 ring-surface" />}
            </Link>
            <ThemeToggle />
            <Link href="/app/parametres" aria-label="Paramètres du compte" className="hidden size-10 place-items-center rounded-full bg-soft font-bold text-accent-ink sm:grid">{initials(shell.name)}</Link>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
