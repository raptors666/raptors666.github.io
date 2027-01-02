import { BarChart3, Check, Lock, MessageSquareText, MessagesSquare, Zap } from "lucide-react";
import Link from "next/link";
import { AreaChart, Donut } from "@/components/charts";
import { RangePicker, StatTile } from "@/components/stats";
import { Empty, Notice, PageHeader } from "@/components/ui";
import { dateTime, nombre, percent } from "@/lib/format";
import { requireAccount } from "@/lib/session";
import { loadStats, readRange } from "@/lib/stats";

export const metadata = { title: "Analyses" };

export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string; bot?: string }> }) {
  const query = await searchParams;
  const { db, plan } = await requireAccount();
  const pro = plan.hasAdvancedStats;
  const days = readRange(query.jours ?? (pro ? "30" : "7"), pro);
  const bots = await db.from("chatbots").select("id, name").order("created_at");
  if (bots.error) throw bots.error;
  const bot = pro ? bots.data.find((b) => b.id === query.bot) : undefined;
  const [stats, perBot, unanswered] = await Promise.all([
    loadStats(db, days, bot?.id),
    pro ? Promise.all(bots.data.map(async (b) => ({ ...b, ...(await loadStats(db, days, b.id)).current }))) : [],
    pro ? db.rpc("unanswered_questions", { p_days: Math.min(days, 90) }) : null,
  ]);
  if (unanswered?.error) throw unanswered.error;
  const questions = unanswered?.data.filter((q) => !bot || q.chatbot_id === bot.id) ?? [];
  const { current } = stats;
  return (
    <>
      <PageHeader title="Analyses" text="Les conversations de test ne sont pas comptées.">
        <RangePicker current={days} advanced={pro} base={bot ? `/app/analyses?bot=${bot.id}` : "/app/analyses"} />
      </PageHeader>
      {pro && bots.data.length > 1 && (
        <nav aria-label="Chatbot" className="mb-5 flex flex-wrap gap-2">
          {[{ id: "", name: "Tous les chatbots" }, ...bots.data].map((b) => <Link key={b.id} href={`/app/analyses?jours=${days}${b.id ? `&bot=${b.id}` : ""}`} aria-current={(bot?.id ?? "") === b.id ? "page" : undefined} className={`rounded-full border px-4 py-1.5 text-[15px] font-semibold ${(bot?.id ?? "") === b.id ? "border-accent bg-accent text-white" : "border-line bg-surface hover:bg-sunken"}`}>{b.name}</Link>)}
        </nav>
      )}
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatTile icon={MessagesSquare} tint="var(--chart-1)" label="Conversations" stats={stats} metric="conversations" />
          <StatTile icon={MessageSquareText} tint="var(--chart-3)" label="Messages reçus" stats={stats} metric="received" />
          <StatTile icon={Zap} tint="var(--chart-1)" label="Réponses automatiques" stats={stats} metric="replies" />
          <StatTile icon={Check} tint="var(--chart-2)" label="Résolution estimée" stats={stats} metric="rate" />
        </div>
        <div className="grid gap-4 xl:grid-cols-[1.75fr_1fr]">
          <section className="card p-5"><h2 className="mb-4 flex items-center gap-2.5 text-lg font-bold"><BarChart3 className="size-5 text-accent-ink" aria-hidden />Messages reçus par jour</h2><AreaChart unit="Messages reçus" data={stats.daily.map((d) => ({ day: d.day, value: d.received }))} /></section>
          <section className="card flex flex-col p-5"><h2 className="text-lg font-bold">Issue des conversations</h2><div className="my-auto py-4"><Donut center="au total" parts={[
            { label: "Résolues par l'IA", value: current.resolved, color: "var(--chart-1)" }, { label: "Transmises à l'équipe", value: current.handed, color: "var(--chart-2)" },
            { label: "Sans réponse", value: Math.max(current.conversations - current.resolved - current.handed, 0), color: "var(--chart-3)" }]} /></div></section>
        </div>
        <p className="text-sm text-muted">Résolution estimée : part des conversations où le chatbot a répondu sans qu&apos;une personne de l&apos;équipe soit nécessaire.</p>
        {pro ? (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <section className="card overflow-hidden">
              <div className="px-5 pt-5 pb-4"><h2 className="text-lg font-bold">Questions sans réponse</h2><p className="text-[15px] text-muted">Ajoutez ces informations à votre base de connaissances.</p></div>
              {questions.length ? <ul className="divide-y divide-line border-t border-line">{questions.map((q) => <li key={`${q.conversation_id}-${q.asked_at}`}><Link href={`/app/conversations/${q.conversation_id}`} className="block px-5 py-3 hover:bg-sunken"><p className="line-clamp-2 font-medium">{q.question}</p><p className="text-sm text-muted">{dateTime(q.asked_at)}</p></Link></li>)}</ul>
                : <Empty title="Aucune question sans réponse">Sur cette période, vos contenus ont suffi.</Empty>}
            </section>
            <section className="card relative overflow-x-auto p-5">
              <h2 className="mb-3 text-lg font-bold">Par chatbot</h2>
              <table className="w-full min-w-[420px] text-[15px]">
                <thead><tr className="text-left text-sm text-muted [&_th]:pb-2 [&_th]:font-medium"><th>Chatbot</th><th className="text-right">Conversations</th><th className="text-right">Messages</th><th className="text-right">Résolution</th></tr></thead>
                <tbody>{perBot.map((b) => <tr key={b.id} className="border-t border-line [&_td]:py-2.5 [&_td]:tabular-nums"><td className="font-semibold">{b.name}</td><td className="text-right">{nombre(b.conversations)}</td><td className="text-right">{nombre(b.received)}</td><td className="text-right">{percent(b.resolved, b.answered)}</td></tr>)}</tbody>
              </table>
            </section>
          </div>
        ) : <Notice><span className="inline-flex items-center gap-1.5 font-semibold"><Lock className="size-4" aria-hidden />Statistiques avancées avec Pro :</span> historique sur un an, détail par chatbot et questions restées sans réponse. <Link href="/app/facturation" className="font-semibold text-accent-ink underline underline-offset-2">Voir les offres</Link></Notice>}
      </div>
    </>
  );
}
