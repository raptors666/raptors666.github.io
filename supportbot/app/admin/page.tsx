import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { AreaChart } from "@/components/charts";
import { ThemeToggle } from "@/components/client";
import { Empty } from "@/components/ui";
import { dateOnly, dateTime, euros, nombre } from "@/lib/format";
import { PLANS, type PlanId } from "@/lib/plans";
import { requireAdmin } from "@/lib/session";
import { adminClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };
const SIZE = 50;

type AdminStats = {
  users: number; users_30d: number; chatbots: number; conversations: number; messages: number; needs_human: number; errors_24h: number;
  mrr_cents: number; subscriptions: Partial<Record<PlanId, number>>; tokens_30d: { input: number; output: number }; daily_signups: { day: string; count: number }[];
};
const SUB: Record<string, string> = { none: "—", active: "Actif", trialing: "Essai", past_due: "Paiement en retard", canceled: "Résilié", unpaid: "Impayé", incomplete: "Incomplet", incomplete_expired: "Expiré", paused: "En pause" };

/** Chiffres et comptes uniquement : le contenu des conversations des clients n'est jamais affiché ici. */
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const { q = "", page: p } = await searchParams;
  const page = Math.max(1, Math.floor(Number(p)) || 1);
  const db = adminClient();
  const [statsRes, users, errors] = await Promise.all([
    db.rpc("admin_stats"),
    db.rpc("admin_users", { p_query: q.trim(), p_limit: SIZE, p_offset: (page - 1) * SIZE }),
    db.from("error_logs").select("*").order("id", { ascending: false }).limit(30),
  ]);
  if (statsRes.error) throw statsRes.error;
  if (users.error) throw users.error;
  if (errors.error) throw errors.error;
  const s = statsRes.data as unknown as AdminStats;
  const active = Object.values(s.subscriptions).reduce((a, b) => a + b, 0);
  const total = users.data[0]?.total ?? 0;
  const tiles: [string, string, string][] = [
    ["Revenu récurrent mensuel", euros(s.mrr_cents), `${nombre(active)} abonnement${active > 1 ? "s" : ""} actif${active > 1 ? "s" : ""}`],
    ["Utilisateurs inscrits", nombre(s.users), `${nombre(s.users_30d)} sur 30 jours`],
    ["Conversations", nombre(s.conversations), `${nombre(s.needs_human)} en attente d'un humain`],
    ["Messages", nombre(s.messages), `${nombre(s.chatbots)} chatbot${s.chatbots > 1 ? "s" : ""}`],
    ["Erreurs techniques (24 h)", nombre(s.errors_24h), "Détail plus bas"],
    ["Jetons d'IA (30 jours)", nombre(s.tokens_30d.input + s.tokens_30d.output), `${nombre(s.tokens_30d.input)} lus, ${nombre(s.tokens_30d.output)} écrits`],
  ];
  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4"><Logo href="/app" /><div className="flex items-center gap-3"><Link href="/app" className="btn btn-ghost">Mon tableau de bord</Link><ThemeToggle /></div></header>
      <h1 className="mb-5 text-3xl font-extrabold">Administration</h1>
      <div className="grid grid-cols-1 gap-5">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">{tiles.map(([label, value, note]) => <div key={label} className="card p-5"><p className="text-[15px] text-muted">{label}</p><p className="mt-1 text-3xl font-extrabold tracking-tight">{value}</p><p className="mt-1 text-sm text-muted">{note}</p></div>)}</div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.8fr_1fr]">
          <section className="card p-5"><h2 className="mb-4 text-lg font-bold">Inscriptions sur 30 jours</h2><AreaChart unit="Inscriptions" data={s.daily_signups.map((d) => ({ day: d.day, value: d.count }))} /></section>
          <section className="card p-5"><h2 className="mb-4 text-lg font-bold">Abonnements actifs</h2><dl className="grid gap-3">{(["pro", "business"] as const).map((id) => <div key={id} className="flex items-baseline justify-between rounded-xl bg-sunken px-4 py-3"><dt className="font-semibold">{PLANS[id].name}</dt><dd className="text-2xl font-extrabold">{s.subscriptions[id] ?? 0}</dd></div>)}</dl></section>
        </div>
        <section className="card relative overflow-x-auto p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Utilisateurs</h2><form role="search"><input className="input" type="search" name="q" defaultValue={q} placeholder="E-mail, nom, entreprise" aria-label="Rechercher un utilisateur" /></form></div>
          <table className="w-full min-w-[760px] text-[15px]">
            <thead><tr className="text-left text-sm text-muted [&_th]:pb-2 [&_th]:font-medium"><th>Compte</th><th>Inscription</th><th>Formule</th><th>Abonnement</th><th className="text-right">Chatbots</th><th className="text-right">Messages du mois</th></tr></thead>
            <tbody>{users.data.map((u) => <tr key={u.id} className="border-t border-line align-top [&_td]:py-2.5"><td><span className="font-semibold">{u.full_name || "—"}</span><span className="block text-sm text-muted">{u.email}{u.company_name && `, ${u.company_name}`}</span></td><td>{dateOnly(u.created_at)}</td><td>{PLANS[u.plan as PlanId].name}</td><td>{SUB[u.status] ?? u.status}</td><td className="text-right tabular-nums">{u.chatbots}</td><td className="text-right tabular-nums">{nombre(u.messages_used)}</td></tr>)}</tbody>
          </table>
          {total > SIZE && <nav className="mt-4 flex justify-center gap-3" aria-label="Pages">{page > 1 && <Link className="btn btn-ghost" href={`?${new URLSearchParams({ q, page: String(page - 1) })}`}>Précédente</Link>}{page * SIZE < total && <Link className="btn btn-ghost" href={`?${new URLSearchParams({ q, page: String(page + 1) })}`}>Suivante</Link>}</nav>}
        </section>
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-bold">Erreurs techniques récentes</h2>
          {errors.data.length ? <ul className="divide-y divide-line text-[15px]">{errors.data.map((e) => <li key={e.id} className="grid gap-x-4 py-2.5 sm:grid-cols-[170px_180px_1fr]"><span className="text-muted">{dateTime(e.created_at)}</span><span className="font-semibold">{e.source}</span><span className="[overflow-wrap:anywhere]">{e.message}</span></li>)}</ul> : <Empty title="Aucune erreur enregistrée" />}
        </section>
      </div>
    </div>
  );
}
