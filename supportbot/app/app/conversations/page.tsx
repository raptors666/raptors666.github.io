import { ChevronRight, Lock } from "lucide-react";
import Link from "next/link";
import { Empty, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { dateTime, nombre } from "@/lib/format";
import { requireAccount } from "@/lib/session";

export const metadata = { title: "Conversations" };
const SIZE = 25;
const isDate = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : undefined);

type Query = { q?: string; statut?: string; bot?: string; du?: string; au?: string; page?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const { db, plan } = await requireAccount();
  const bots = await db.from("chatbots").select("id, name").order("created_at");
  if (bots.error) throw bots.error;
  const status = ["open", "needs_human", "resolved"].includes(query.statut ?? "") ? query.statut : undefined;
  const bot = bots.data.find((b) => b.id === query.bot)?.id;
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const { data, error } = await db.rpc("search_conversations", {
    p_query: (query.q ?? "").trim().slice(0, 200), p_status: status, p_chatbot: bot, p_from: isDate(query.du), p_to: isDate(query.au),
    p_limit: SIZE, p_offset: (page - 1) * SIZE,
  });
  if (error) throw error;
  const total = data[0]?.total ?? 0;
  const pages = Math.ceil(total / SIZE);
  const filtered = Boolean(query.q || status || bot || query.du || query.au);
  const link = (p: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter(([, v]) => typeof v === "string" && v)) as Record<string, string>, page: String(p) })}`;
  return (
    <>
      <PageHeader title="Conversations" text={total ? `${nombre(total)} conversation${total > 1 ? "s" : ""}${filtered ? " correspondent à votre recherche" : ""}.` : undefined} />
      {!plan.hasHistory && <div className="mb-5"><Notice><span className="inline-flex items-center gap-1.5 font-semibold"><Lock className="size-4" aria-hidden />Historique complet avec Pro.</span> En formule Free, vous voyez les conversations à traiter par un humain. <Link href="/app/facturation" className="font-semibold text-accent-ink underline underline-offset-2">Voir les offres</Link></Notice></div>}
      <form className="card mb-5 grid items-end gap-3 p-4 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto_auto_auto]">
        <label className="grid gap-1 text-sm font-semibold">Recherche<input className="input" type="search" name="q" defaultValue={query.q} placeholder="Mot, nom ou e-mail" /></label>
        <label className="grid gap-1 text-sm font-semibold">État<select className="input" name="statut" defaultValue={status ?? ""}><option value="">Tous</option><option value="needs_human">À traiter</option><option value="open">En cours</option><option value="resolved">Résolues</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Chatbot<select className="input" name="bot" defaultValue={bot ?? ""}><option value="">Tous</option>{bots.data.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">Du<input className="input" type="date" name="du" defaultValue={query.du} /></label>
        <label className="grid gap-1 text-sm font-semibold">Au<input className="input" type="date" name="au" defaultValue={query.au} /></label>
        <button className="btn btn-primary">Filtrer</button>
      </form>
      <section className="card overflow-hidden">
        {data.length ? (
          <ul className="divide-y divide-line">
            {data.map((c) => (
              <li key={c.id}>
                <Link href={`/app/conversations/${c.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-sunken">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{c.visitor_name || c.visitor_email || `Visiteur ${c.id.slice(0, 4).toUpperCase()}`}{c.is_test && <span className="font-normal text-muted"> (test)</span>}<span className="font-normal text-muted">, {c.chatbot_name}</span></p>
                    <p className="truncate text-[15px] text-muted">{c.preview ?? "Demande de contact"}</p>
                    <p className="mt-0.5 text-sm text-muted sm:hidden">{dateTime(c.last_message_at)}</p>
                  </div>
                  <span className="hidden text-sm whitespace-nowrap text-muted md:block">{c.message_count} message{c.message_count > 1 ? "s" : ""}</span>
                  <span className="hidden text-sm whitespace-nowrap text-muted sm:block">{dateTime(c.last_message_at)}</span>
                  <StatusBadge status={c.status} /><ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : <Empty title={filtered ? "Aucun résultat" : "Aucune conversation"}>{filtered ? <Link href="/app/conversations" className="text-accent-ink underline underline-offset-2">Effacer les filtres</Link> : "Elles apparaîtront ici dès qu'un visiteur écrira à l'un de vos chatbots."}</Empty>}
      </section>
      {pages > 1 && <nav className="mt-5 flex items-center justify-center gap-4" aria-label="Pages">{page > 1 && <Link className="btn btn-ghost" href={link(page - 1)}>Précédente</Link>}<span className="text-sm text-muted">Page {page} sur {pages}</span>{page < pages && <Link className="btn btn-ghost" href={link(page + 1)}>Suivante</Link>}</nav>}
    </>
  );
}
