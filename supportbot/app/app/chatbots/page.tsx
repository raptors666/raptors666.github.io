import { Plus } from "lucide-react";
import Link from "next/link";
import { LogoMark } from "@/components/brand";
import { Empty, Notice, PageHeader } from "@/components/ui";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Mes chatbots" };

export default async function Page() {
  const { db, plan } = await requireAccount();
  const { data: bots, error } = await db.from("chatbots").select("id, name, assistant_name, color, is_active, documents(count)").order("created_at");
  if (error) throw error;
  const full = bots.length >= plan.maxChatbots;
  return (
    <>
      <PageHeader title="Mes chatbots" text={`${bots.length} sur ${plan.maxChatbots} avec la formule ${plan.name}.`}>
        {full ? <Link href="/app/facturation" className="btn btn-ghost">Augmenter la limite</Link>
          : <Link href="/app/chatbots/nouveau" className="btn btn-primary"><Plus className="size-4" aria-hidden />Créer un chatbot</Link>}
      </PageHeader>
      {bots.length > plan.maxChatbots && <div className="mb-5"><Notice>Votre formule couvre {plan.maxChatbots} chatbot(s). Les plus récents restent enregistrés, mais ne répondent plus aux visiteurs.</Notice></div>}
      {bots.length ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {bots.map((b, i) => (
            <li key={b.id}>
              <Link href={`/app/chatbots/${b.id}`} className="card flex h-full items-center gap-4 p-5 transition-colors hover:border-accent-ink">
                <span className="size-12 shrink-0 rounded-2xl" style={{ background: b.color }} aria-hidden />
                <span className="min-w-0 flex-1"><span className="block truncate text-lg font-bold">{b.name}</span><span className="block truncate text-[15px] text-muted">{b.assistant_name}, {b.documents[0].count} document{b.documents[0].count > 1 ? "s" : ""}</span></span>
                <span className={`text-sm font-semibold ${i < plan.maxChatbots && b.is_active ? "text-good" : "text-muted"}`}>{i >= plan.maxChatbots ? "Hors formule" : b.is_active ? "En ligne" : "Désactivé"}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card"><Empty title="Aucun chatbot pour l'instant"><p>Donnez-lui un nom, présentez votre entreprise, et il peut déjà répondre.</p><LogoMark className="mx-auto mt-5 size-14" /></Empty></div>
      )}
    </>
  );
}
