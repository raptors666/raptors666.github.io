import { Menu } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/client";
import { contactEmail, LEGAL } from "@/lib/legal";

const NAV = [["/", "Accueil"], ["/#fonctionnalites", "Fonctionnalités"], ["/#tarifs", "Tarifs"], ["/connexion", "Connexion"]] as const;

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-6 px-5">
          <Logo />
          <nav aria-label="Navigation principale" className="ml-auto hidden items-center gap-7 font-medium md:flex">{NAV.map(([h, l]) => <Link key={h} href={h} className="transition-colors hover:text-accent-ink">{l}</Link>)}</nav>
          <div className="ml-auto flex items-center gap-2.5 md:ml-0">
            <ThemeToggle />
            <Link href="/inscription" className="btn btn-primary hidden sm:inline-flex">Essayer gratuitement</Link>
            <details className="relative md:hidden">
              <summary aria-label="Menu" className="grid size-10 list-none place-items-center rounded-xl hover:bg-sunken [&::-webkit-details-marker]:hidden"><Menu className="size-6" aria-hidden /></summary>
              <nav className="card absolute right-0 mt-2 grid w-60 p-2 text-[17px] font-medium">{NAV.map(([h, l]) => <Link key={h} href={h} className="rounded-lg px-3.5 py-2.5 hover:bg-sunken">{l}</Link>)}<Link href="/inscription" className="btn btn-primary mt-2">Essayer gratuitement</Link></nav>
            </details>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-[1200px] gap-9 px-5 py-12 md:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          <div><Logo /><p className="mt-3 max-w-[34ch] text-[15px] text-muted">Le chatbot IA qui répond à vos clients à partir de vos propres contenus.</p></div>
          <nav aria-label="Produit" className="grid content-start gap-2 text-[15px]"><p className="mb-1 font-bold">Produit</p><Link href="/#fonctionnalites" className="text-muted hover:text-ink">Fonctionnalités</Link><Link href="/#tarifs" className="text-muted hover:text-ink">Tarifs</Link><Link href="/#faq" className="text-muted hover:text-ink">Questions fréquentes</Link></nav>
          <nav aria-label="Informations légales" className="grid content-start gap-2 text-[15px]"><p className="mb-1 font-bold">Informations</p><Link href="/mentions-legales" className="text-muted hover:text-ink">Mentions légales</Link><Link href="/conditions" className="text-muted hover:text-ink">Conditions de vente</Link><Link href="/confidentialite" className="text-muted hover:text-ink">Confidentialité</Link></nav>
          <div className="text-[15px]"><p className="mb-3 font-bold">Contact</p>{LEGAL.email ? <a href={`mailto:${LEGAL.email}`} className="text-muted underline underline-offset-2 hover:text-ink">{LEGAL.email}</a> : <p className="text-muted">{contactEmail}</p>}</div>
        </div>
      </footer>
    </>
  );
}
