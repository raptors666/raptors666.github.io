import { Trash2 } from "lucide-react";
import { addAutoReply, deleteAutoReply } from "@/app/actions/chatbots";
import { BotTabs, NoBot } from "@/components/bot-select";
import { ActionForm, ConfirmForm, Submit } from "@/components/client";
import { Empty, Field, PageHeader } from "@/components/ui";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Automatisations" };

export default async function Page({ searchParams }: { searchParams: Promise<{ bot?: string }> }) {
  const { db } = await requireAccount();
  const { data: bots, error } = await db.from("chatbots").select("id, name").order("created_at");
  if (error) throw error;
  const wanted = (await searchParams).bot;
  const bot = bots.find((b) => b.id === wanted) ?? bots[0];
  const header = <PageHeader title="Automatisations" text="Si un message contient l'un de vos mots-clés, le chatbot envoie votre réponse telle quelle, sans passer par l'IA." />;
  if (!bot) return <>{header}<NoBot /></>;
  const replies = await db.from("auto_replies").select("*").eq("chatbot_id", bot.id).order("created_at");
  if (replies.error) throw replies.error;
  return (
    <>
      {header}
      <BotTabs bots={bots} current={bot.id} base="/app/automatisations" />
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.2fr]" key={bot.id}>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-bold">Nouvelle réponse automatique</h2>
          <ActionForm action={addAutoReply.bind(null, bot.id)} resetOnOk>
            <Field label="Mots-clés" hint="Séparés par des virgules. Mots ou expressions entières, sans tenir compte des accents."><input className="input" name="keywords" required maxLength={600} placeholder="horaires, heures d'ouverture" /></Field>
            <Field label="Réponse envoyée"><textarea className="input min-h-32" name="response" required maxLength={2000} placeholder="Nous sommes ouverts du lundi au samedi, de 9 h à 19 h." /></Field>
            <Submit className="btn btn-primary justify-self-start" pendingLabel="Ajout…">Ajouter</Submit>
          </ActionForm>
        </section>
        <section className="card overflow-hidden">
          <h2 className="px-6 pt-6 pb-4 text-lg font-bold">Réponses de {bot.name}</h2>
          {replies.data.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {replies.data.map((r) => (
                <li key={r.id} className="flex items-start gap-3 px-6 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap gap-1.5">{r.keywords.map((k) => <span key={k} className="rounded-full bg-soft px-2.5 py-0.5 text-sm font-semibold text-accent-ink">{k}</span>)}</div>
                    <p className="mt-2 text-[15px] whitespace-pre-wrap">{r.response}</p>
                  </div>
                  <ConfirmForm action={deleteAutoReply.bind(null, r.id)} question="Supprimer cette réponse automatique ?" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-bad disabled:opacity-50"><Trash2 className="size-[18px]" aria-label="Supprimer" /></ConfirmForm>
                </li>
              ))}
            </ul>
          ) : <Empty title="Aucune réponse automatique">Pratique pour les informations qui doivent toujours être formulées de la même façon. En cas de doublon, la plus ancienne l&apos;emporte.</Empty>}
        </section>
      </div>
    </>
  );
}
