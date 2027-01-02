import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteChatbot } from "@/app/actions/chatbots";
import { BotEditor } from "@/components/bot-editor";
import { ConfirmForm, CopyButton } from "@/components/client";
import { PageHeader } from "@/components/ui";
import { logoUrl } from "@/lib/chatbots";
import { appUrl } from "@/lib/env";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Chatbot" };

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string }> }) {
  const { id } = await params;
  const install = (await searchParams).onglet === "installation";
  const { db, plan } = await requireAccount();
  const { data: bot } = await db.from("chatbots").select("*").eq("id", id).maybeSingle();
  if (!bot) notFound();
  const snippet = `<script src="${appUrl()}/widget.js" data-chatbot="${bot.public_key}" async></script>`;
  const tab = (active: boolean) => `border-b-2 px-1 pb-3 font-semibold transition-colors ${active ? "border-accent text-accent-ink" : "border-transparent text-muted hover:text-ink"}`;
  return (
    <>
      <PageHeader title={bot.name} />
      <nav className="mb-6 flex flex-wrap gap-6 border-b border-line" aria-label="Réglages du chatbot">
        <Link href={`/app/chatbots/${id}`} className={tab(!install)} aria-current={install ? undefined : "page"}>Réglages</Link>
        <Link href={`/app/chatbots/${id}?onglet=installation`} className={tab(install)} aria-current={install ? "page" : undefined}>Installation</Link>
        <Link href={`/app/connaissances?bot=${id}`} className={tab(false)}>Connaissances</Link>
        <Link href={`/app/automatisations?bot=${id}`} className={tab(false)}>Automatisations</Link>
      </nav>
      {install ? (
        <div className="grid max-w-3xl gap-5">
          <section className="card p-6">
            <h2 className="text-lg font-bold">Code d&apos;intégration</h2>
            <p className="mt-1 text-muted">Collez cette ligne juste avant <code>&lt;/body&gt;</code>, sur toutes les pages où la bulle doit apparaître.</p>
            <pre className="my-4 overflow-x-auto rounded-xl bg-[#14111f] p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#e9e5ff]" style={{ overflowWrap: "anywhere" }}><code>{snippet}</code></pre>
            <CopyButton text={snippet} label="Copier le code" />
          </section>
          <section className="card p-6">
            <h2 className="mb-3 text-lg font-bold">Où le coller ?</h2>
            <dl className="grid gap-3 text-[15px] [&_dd]:text-muted [&_dt]:font-semibold">
              <div><dt>WordPress</dt><dd>Une extension d&apos;insertion de code, zone « pied de page ».</dd></div>
              <div><dt>Shopify</dt><dd>Boutique en ligne, Thèmes, Modifier le code, fichier theme.liquid.</dd></div>
              <div><dt>Wix, Squarespace, Webflow</dt><dd>Réglages du site, rubrique « code personnalisé ».</dd></div>
              <div><dt>Site sur mesure</dt><dd>Le gabarit commun à toutes vos pages.</dd></div>
            </dl>
            <p className="mt-4 text-[15px] text-muted">Si votre site applique une politique CSP, autorisez <code>{appUrl()}</code> dans <code>script-src</code>, <code>connect-src</code> et <code>frame-src</code>.</p>
          </section>
          <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
            <div><h2 className="text-lg font-bold">Supprimer ce chatbot</h2><p className="text-[15px] text-muted">Ses documents et ses conversations seront effacés définitivement.</p></div>
            <ConfirmForm action={deleteChatbot.bind(null, id)} question={`Supprimer « ${bot.name} », ses documents et ses conversations ? Cette action est définitive.`}>Supprimer</ConfirmForm>
          </section>
        </div>
      ) : <BotEditor bot={bot} plan={plan.id} logo={logoUrl(bot.logo_path)} />}
    </>
  );
}
