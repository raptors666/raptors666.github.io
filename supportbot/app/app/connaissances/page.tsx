import { FileText, Trash2, Type } from "lucide-react";
import { addText, deleteDocument } from "@/app/actions/chatbots";
import { BotTabs, NoBot } from "@/components/bot-select";
import { ActionForm, ConfirmForm, Submit } from "@/components/client";
import { PdfUpload } from "@/components/pdf-upload";
import { Empty, Field, PageHeader } from "@/components/ui";
import { dateOnly, nombre } from "@/lib/format";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Base de connaissances" };
export const maxDuration = 60;

export default async function Page({ searchParams }: { searchParams: Promise<{ bot?: string }> }) {
  const { db } = await requireAccount();
  const { data: bots, error } = await db.from("chatbots").select("id, name").order("created_at");
  if (error) throw error;
  const wanted = (await searchParams).bot;
  const bot = bots.find((b) => b.id === wanted) ?? bots[0];
  const header = <PageHeader title="Base de connaissances" text="Le chatbot répond uniquement à partir de ces contenus et des informations de votre entreprise." />;
  if (!bot) return <>{header}<NoBot /></>;
  const docs = await db.from("documents").select("*").eq("chatbot_id", bot.id).order("created_at", { ascending: false });
  if (docs.error) throw docs.error;
  return (
    <>
      {header}
      <BotTabs bots={bots} current={bot.id} base="/app/connaissances" />
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.2fr]" key={bot.id}>
        <div className="grid gap-5">
          <section className="card p-6"><h2 className="mb-4 text-lg font-bold">Ajouter des PDF</h2><PdfUpload chatbotId={bot.id} /></section>
          <section className="card p-6">
            <h2 className="mb-4 text-lg font-bold">Ajouter un texte</h2>
            <ActionForm action={addText.bind(null, bot.id)} resetOnOk>
              <Field label="Titre"><input className="input" name="title" required maxLength={200} placeholder="Conditions de retour" /></Field>
              <Field label="Contenu"><textarea className="input min-h-44" name="content" required placeholder="Collez ici une FAQ, une procédure, une grille de prix…" /></Field>
              <Submit className="btn btn-primary justify-self-start" pendingLabel="Ajout…">Ajouter le texte</Submit>
            </ActionForm>
          </section>
        </div>
        <section className="card overflow-hidden">
          <h2 className="px-6 pt-6 pb-4 text-lg font-bold">Contenus de {bot.name}</h2>
          {docs.data.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {docs.data.map((d) => (
                <li key={d.id} className="flex items-center gap-3.5 px-6 py-3.5">
                  {d.kind === "pdf" ? <FileText className="size-5 shrink-0 text-accent-ink" aria-label="PDF" /> : <Type className="size-5 shrink-0 text-accent-ink" aria-label="Texte" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{d.title}</p>
                    <p className={`text-sm ${d.status === "error" ? "text-bad" : "text-muted"}`}>{d.status === "ready" ? `${nombre(d.char_count)} caractères, ajouté le ${dateOnly(d.created_at)}` : d.status === "error" ? d.error : "Envoi non terminé"}</p>
                  </div>
                  <ConfirmForm action={deleteDocument.bind(null, d.id)} question={`Supprimer « ${d.title} » ?`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-bad disabled:opacity-50"><Trash2 className="size-[18px]" aria-label={`Supprimer ${d.title}`} /></ConfirmForm>
                </li>
              ))}
            </ul>
          ) : <Empty title="Aucun contenu">Sans contenu, le chatbot ne connaît que les informations de l&apos;entreprise saisies dans ses réglages.</Empty>}
        </section>
      </div>
    </>
  );
}
