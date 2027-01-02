import { ArrowRight, ChevronDown, FileText, Hand, Languages, MessageCircleQuestion, Paintbrush, ShieldCheck, TrendingUp } from "lucide-react";
import Link from "next/link";
import { Mascot } from "@/components/brand";
import { Demo } from "@/components/demo";
import { PlanBody } from "@/components/plan-features";
import { PLAN_ORDER, PLANS } from "@/lib/plans";

const FAQ = [
  ["Que se passe-t-il si le chatbot ne connaît pas la réponse ?", "Il le dit clairement et propose au visiteur de laisser ses coordonnées. La conversation apparaît dans votre tableau de bord avec la mention « À traiter », et la question rejoint la liste des informations à ajouter."],
  ["Faut-il savoir coder pour l'installer ?", "Non. Vous copiez une ligne et vous la collez dans votre site. WordPress, Shopify, Wix, Squarespace et Webflow ont tous un emplacement prévu pour cela."],
  ["Qu'est-ce qui compte comme un message ?", "Chaque question d'un visiteur à laquelle le chatbot répond, y compris pendant vos essais. Si l'IA est indisponible et ne répond pas, le message n'est pas décompté."],
  ["Et si j'atteins ma limite du mois ?", "Le chatbot affiche un formulaire de contact à la place des réponses, jusqu'au 1er du mois suivant ou jusqu'à votre changement de formule. Vous n'êtes jamais facturé en plus."],
  ["Puis-je résilier quand je veux ?", "Oui, depuis votre tableau de bord. Votre formule reste active jusqu'à la fin du mois payé, puis votre compte repasse en Free."],
  ["Où vont les données de mes clients ?", "Elles sont isolées des autres comptes et servent uniquement à répondre. Le visiteur donne son accord avant d'écrire et peut effacer sa conversation. Vous choisissez la durée de conservation."],
] as const;

// Heures d'ouverture d'un commerce type, pour situer les questions posées en dehors.
const DAY = [
  [3, "Insomnie. « Livrez-vous en Belgique ? »"], [7.5, "Dans le train. « Quelle taille choisir ? »"], [12.5, "Pause déjeuner. « Comment retourner un article ? »"],
  [19.5, "Après le travail. « Êtes-vous ouverts samedi ? »"], [22.5, "Sur le canapé. « Où est ma facture ? »"],
] as const;

export default async function Home({ searchParams }: { searchParams: Promise<{ compte?: string }> }) {
  const deleted = (await searchParams).compte === "supprime";
  return (
    <>
      {deleted && <p role="status" className="bg-soft px-5 py-3 text-center font-semibold">Votre compte et toutes ses données ont été supprimés.</p>}

      <section className="relative overflow-hidden">
        <div aria-hidden className="absolute inset-y-0 right-0 w-[62%] bg-soft [clip-path:ellipse(78%_92%_at_88%_28%)] max-lg:inset-x-0 max-lg:top-[46%] max-lg:w-full max-lg:[clip-path:none]" />
        <div className="relative mx-auto grid max-w-[1200px] items-center gap-x-14 gap-y-10 px-5 pt-14 pb-16 lg:grid-cols-[1.08fr_1fr] lg:pt-16 lg:pb-24">
          <div className="rise">
            <h1 className="text-[clamp(2.5rem,5.6vw,4.25rem)] leading-[1.03] font-extrabold tracking-[-0.035em]">Votre support client fonctionne même quand vous dormez.</h1>
            <p className="mt-6 max-w-[48ch] text-lg leading-relaxed text-muted">Donnez vos documents à SupportBot, collez une ligne de code dans votre site : vos clients obtiennent leurs réponses tout de suite, à toute heure.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3"><Link href="/inscription" className="btn btn-primary px-6 py-3.5 text-base">Essayer gratuitement <ArrowRight className="size-[18px]" aria-hidden /></Link><a href="#fonctionnalites" className="btn btn-ghost px-6 py-3.5 text-base">Voir comment ça marche</a></div>
            <p className="mt-4 text-[15px] text-muted">50 messages par mois offerts, sans carte bancaire.</p>
          </div>
          <div className="rise relative mx-auto w-full max-w-[430px] pt-[132px] [animation-delay:120ms]">
            <Mascot className="absolute top-0 left-1/2 h-[152px] w-auto -translate-x-[54%]" />
            <div className="relative"><Demo /></div>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-[#100d1c] text-white" aria-labelledby="journee">
        <div className="mx-auto max-w-[1200px] px-5 py-16 sm:py-20">
          <h2 id="journee" className="max-w-[22ch] text-3xl font-extrabold sm:text-4xl">Vous ouvrez 9 heures par jour. Vos clients en ont 24.</h2>
          <div className="mt-12 hidden md:block">
            <div className="relative h-14 overflow-hidden rounded-2xl bg-[#6a47f5]">
              <div className="absolute inset-y-0 grid place-items-center bg-[#f4f1ff] text-[15px] font-semibold text-[#14111f]" style={{ left: `${(9 / 24) * 100}%`, width: `${(9 / 24) * 100}%` }}>Votre équipe, et SupportBot</div>
              <span className="absolute inset-y-0 left-5 grid place-items-center text-[15px] font-semibold">SupportBot</span><span className="absolute inset-y-0 right-5 grid place-items-center text-[15px] font-semibold">SupportBot</span>
            </div>
            <div className="mt-2 flex justify-between text-sm text-[#b7b0d3] tabular-nums" aria-hidden>{[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h}>{h} h</span>)}</div>
          </div>
          <ol className="mt-9 grid gap-x-7 gap-y-5 md:grid-cols-5">
            {DAY.map(([h, text]) => <li key={h} className="border-l-2 border-[#8467ff] pl-4"><p className="text-lg font-bold tabular-nums">{Math.floor(h)} h {h % 1 ? "30" : "00"}</p><p className="mt-1 text-[15px] leading-snug text-[#cfc9e6]">{text}</p></li>)}
          </ol>
        </div>
      </section>

      <section id="fonctionnalites" className="mx-auto max-w-[1200px] px-5 py-20 sm:py-24">
        <h2 className="max-w-[20ch] text-3xl font-extrabold sm:text-4xl">En ligne en trois étapes</h2>
        <ol className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {[["Présentez votre entreprise", "Horaires, livraison, retours. Ajoutez vos PDF et vos textes : ils deviennent sa base de connaissances."], ["Essayez, puis ajustez", "Discutez avec lui dans le tableau de bord. Réglez son ton, sa couleur et ses consignes."], ["Collez la ligne de code", "La bulle apparaît en bas à droite de votre site, sur ordinateur comme sur téléphone."]].map(([t, d], i) => (
            <li key={t}><span className="grid size-10 place-items-center rounded-full bg-accent text-lg font-bold text-white">{i + 1}</span><h3 className="mt-4 text-xl font-bold">{t}</h3><p className="mt-1.5 text-muted">{d}</p></li>
          ))}
        </ol>

        <div className="mt-20 grid gap-4 md:grid-cols-6">
          <article className="rounded-3xl bg-accent p-8 text-white md:col-span-4 md:p-10">
            <MessageCircleQuestion className="size-9" aria-hidden />
            <h3 className="mt-5 max-w-[20ch] text-3xl font-extrabold">Il ne sait pas ? Il le dit.</h3>
            <p className="mt-3 max-w-[52ch] text-lg text-white/85">SupportBot répond à partir de vos contenus, pas de ce qu&apos;il imagine. Quand une information manque, il l&apos;annonce et propose de vous transmettre la question.</p>
          </article>
          <article className="card rounded-3xl p-8 md:col-span-2"><Hand className="size-8 text-accent-ink" aria-hidden /><h3 className="mt-4 text-xl font-bold">Un humain prend le relais</h3><p className="mt-1.5 text-muted">Les demandes à traiter arrivent en tête, avec le nom et l&apos;e-mail du client.</p></article>
          <article className="card rounded-3xl p-8 md:col-span-2"><FileText className="size-8 text-accent-ink" aria-hidden /><h3 className="mt-4 text-xl font-bold">Vos documents suffisent</h3><p className="mt-1.5 text-muted">Catalogue, conditions de vente, notice : déposez le PDF, il est lu dans la foulée.</p></article>
          <article className="card rounded-3xl p-8 md:col-span-2"><TrendingUp className="size-8 text-accent-ink" aria-hidden /><h3 className="mt-4 text-xl font-bold">Vous voyez ce qui manque</h3><p className="mt-1.5 text-muted">La liste des questions sans réponse vous dit quoi ajouter à votre base.</p></article>
          <article className="card rounded-3xl p-8 md:col-span-2"><Languages className="size-8 text-accent-ink" aria-hidden /><h3 className="mt-4 text-xl font-bold">La langue du visiteur</h3><p className="mt-1.5 text-muted">Vous rédigez en français, il répond dans la langue où on lui écrit.</p></article>
          <article className="card rounded-3xl p-8 md:col-span-3"><Paintbrush className="size-8 text-accent-ink" aria-hidden /><h3 className="mt-4 text-xl font-bold">À vos couleurs</h3><p className="mt-1.5 text-muted">Nom, couleur, logo, personnalité et message d&apos;accueil : il fait partie de votre site.</p></article>
          <article className="card rounded-3xl p-8 md:col-span-3"><ShieldCheck className="size-8 text-accent-ink" aria-hidden /><h3 className="mt-4 text-xl font-bold">Pensé pour le RGPD</h3><p className="mt-1.5 text-muted">Accord du visiteur avant la discussion, durée de conservation au choix, export et suppression en libre-service.</p></article>
        </div>
      </section>

      <section id="tarifs" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-[1200px] px-5 py-20 sm:py-24">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Un prix fixe, jamais de dépassement</h2>
          <p className="mt-3 max-w-[56ch] text-lg text-muted">Sans engagement. Vous changez de formule ou résiliez depuis votre tableau de bord.</p>
          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {PLAN_ORDER.map((id) => (
              <article key={id} className={`flex flex-col rounded-3xl border p-7 ${id === "pro" ? "border-accent bg-surface shadow-[0_20px_60px_rgb(60_30_160/0.14)] ring-1 ring-accent" : "border-line bg-surface"}`}>
                <PlanBody plan={PLANS[id]} />
                <Link href="/inscription" className={`btn mt-auto ${id === "pro" ? "btn-primary" : "btn-ghost"}`}>{id === "free" ? "Essayer gratuitement" : `Commencer avec ${PLANS[id].name}`}</Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto grid max-w-[1200px] gap-x-14 gap-y-8 px-5 py-20 sm:py-24 lg:grid-cols-[1fr_1.7fr]">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Questions fréquentes</h2>
        <div className="divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => <details key={q} className="group"><summary className="flex list-none items-center justify-between gap-5 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<ChevronDown className="size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden /></summary><p className="max-w-[65ch] pb-6 text-muted">{a}</p></details>)}
        </div>
      </section>

      <section className="px-5 pb-20">
        <div className="relative mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-8 overflow-hidden rounded-[2rem] bg-soft px-7 pt-10 sm:px-14">
          <div className="pb-10"><h2 className="max-w-[18ch] text-3xl font-extrabold sm:text-4xl">Cette nuit, laissez-lui le premier message.</h2><Link href="/inscription" className="btn btn-primary mt-6 px-6 py-3.5 text-base">Créer mon chatbot <ArrowRight className="size-[18px]" aria-hidden /></Link></div>
          <Mascot className="mx-auto -mb-1 h-52 w-auto md:mx-0" />
        </div>
      </section>
    </>
  );
}
