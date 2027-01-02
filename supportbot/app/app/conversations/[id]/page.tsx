import { ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteConversation, setStatus } from "@/app/actions/conversations";
import { ActionForm, ConfirmForm, Submit } from "@/components/client";
import { HANDOFF_LABELS, StatusBadge } from "@/components/ui";
import { dateTime } from "@/lib/format";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Conversation" };
const SOURCES: Record<string, string> = { ai: "IA", auto_reply: "Réponse automatique", form: "Formulaire de contact", visitor: "Visiteur" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { db } = await requireAccount();
  const { data: c } = await db.from("conversations").select("*, chatbots(name)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const { data: messages, error } = await db.from("messages").select("*").eq("conversation_id", id).order("id").limit(1000);
  if (error) throw error;
  const reply = c.visitor_email && `mailto:${encodeURIComponent(c.visitor_email)}?subject=${encodeURIComponent("Votre question")}&body=${encodeURIComponent(`Bonjour${c.visitor_name ? ` ${c.visitor_name}` : ""},\n\n`)}`;
  const info: [string, React.ReactNode][] = [
    ["Chatbot", c.chatbots?.name], ["Début", dateTime(c.created_at)], ["Dernier message", dateTime(c.last_message_at)],
    ["Nom", c.visitor_name], ["E-mail", c.visitor_email], ["Motif", c.handoff_reason && HANDOFF_LABELS[c.handoff_reason]],
    ["Page d'origine", c.page_url], ["Consentement", dateTime(c.consent_at)],
  ];
  return (
    <>
      <Link href="/app/conversations" className="mb-4 inline-flex items-center gap-1.5 text-[15px] font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Conversations</Link>
      <div className="mb-5 flex flex-wrap items-center gap-3"><h1 className="text-2xl font-extrabold">{c.visitor_name || c.visitor_email || `Visiteur ${c.id.slice(0, 4).toUpperCase()}`}</h1><StatusBadge status={c.status} />{c.is_test && <span className="text-muted">Conversation de test</span>}</div>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
        <section className="card grid gap-4 p-5 sm:p-7" aria-label="Messages">
          {messages.map((m) => (
            <article key={m.id} className={`max-w-[min(620px,88%)] ${m.role === "visitor" ? "justify-self-start" : "justify-self-end"}`}>
              <p className={`mb-1 text-[13px] text-muted ${m.role === "visitor" ? "" : "text-right"}`}>{SOURCES[m.source]}, {dateTime(m.created_at)}{m.unanswered && <span className="font-semibold text-warn"> · information manquante</span>}</p>
              <div className={`rounded-2xl px-4 py-2.5 whitespace-pre-wrap [overflow-wrap:anywhere] ${m.role === "visitor" ? "rounded-tl-md bg-sunken" : "rounded-tr-md bg-soft"}`}>{m.content}</div>
            </article>
          ))}
          {!messages.length && <p className="text-muted">Ce visiteur a laissé ses coordonnées sans message.</p>}
        </section>
        <aside className="card grid gap-5 p-5">
          {reply && <a href={reply} className="btn btn-primary"><Mail className="size-4" aria-hidden />Répondre par e-mail</a>}
          <ActionForm action={async () => { "use server"; return setStatus(id, c.status === "resolved" ? "needs_human" : "resolved"); }} className="grid gap-3">
            <Submit className="btn btn-ghost w-full">{c.status === "resolved" ? "Rouvrir la conversation" : "Marquer comme résolue"}</Submit>
          </ActionForm>
          <dl className="grid gap-3 border-t border-line pt-4 text-[15px]">{info.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="[overflow-wrap:anywhere]">{v}</dd></div>)}</dl>
          <ConfirmForm className="btn btn-danger w-full" action={deleteConversation.bind(null, id)} question="Effacer définitivement cette conversation et les coordonnées du visiteur ?">Supprimer la conversation</ConfirmForm>
        </aside>
      </div>
    </>
  );
}
