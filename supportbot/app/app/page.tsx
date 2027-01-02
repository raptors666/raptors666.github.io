import { ArrowRight, BarChart3, BookOpen, Bot, ChevronRight, CircleCheck, Crown, MessageSquareText, MessagesSquare, PieChart, Settings, Zap, Check } from "lucide-react";
import Link from "next/link";
import { Mascot, Rocket } from "@/components/brand";
import { AreaChart, Donut } from "@/components/charts";
import { SetupCard } from "@/components/setup-card";
import { RangePicker, StatTile } from "@/components/stats";
import { Empty, Meter, StatusBadge } from "@/components/ui";
import { dateTime, initials, nombre } from "@/lib/format";
import { requireAccount } from "@/lib/session";
import { loadStats, readRange } from "@/lib/stats";

export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const { db, profile, plan, messagesUsed } = await requireAccount();
  const days = readRange((await searchParams).jours, plan.hasAdvancedStats);
  const [stats, recent, bots, docs] = await Promise.all([
    loadStats(db, days),
    db.rpc("search_conversations", { p_limit: 5 }),
    db.from("chatbots").select("id, name, color, is_active, company_info").order("created_at"),
    db.from("documents").select("id", { count: "exact", head: true }).eq("status", "ready"),
  ]);
  if (recent.error) throw recent.error;
  if (bots.error) throw bots.error;
  const first = bots.data[0];
  const steps = [
    { title: "Créer votre chatbot", text: "Un nom, et il existe.", href: "/app/chatbots/nouveau", done: Boolean(first) },
    { title: "Nourrir sa base", text: "Ajoutez vos PDF, textes ou FAQ.", href: "/app/connaissances", done: (docs.count ?? 0) > 0 },
    { title: "L'installer sur votre site", text: "Validé à la première conversation d'un visiteur.", href: first ? `/app/chatbots/${first.id}?onglet=installation` : "/app/chatbots/nouveau", done: stats.total_conversations > 0 },
  ];
  const { current } = stats;
  const other = current.conversations - current.resolved - current.handed;
  const quota = messagesUsed / plan.maxMessages;
  const say = stats.needs_human ? [`${nombre(stats.needs_human)} à traiter`, "Un client vous attend"] : quota >= 1 ? ["Limite atteinte", "Messages du mois épuisés"] : first ? ["Tout est", "sous contrôle !"] : ["On commence ?", "Créez votre chatbot"];

  return (
    <div className="grid gap-4">
      <section className="relative -mx-4 -mt-6 flex min-h-[132px] items-center overflow-hidden px-4 pt-5 sm:-mx-6 sm:px-6">
        <div aria-hidden className="absolute inset-y-0 right-0 left-[38%] bg-soft [clip-path:ellipse(68%_130%_at_78%_10%)] max-md:left-[55%]" />
        <div className="relative flex-1 pb-4">
          <h1 className="text-3xl font-extrabold sm:text-4xl">Bonjour {profile.full_name.split(" ")[0] || ""} !</h1>
          <p className="mt-1.5 text-lg text-muted">{first ? "Voici ce que vos clients ont demandé." : "Créez votre premier chatbot en quelques minutes."}</p>
        </div>
        <div className="relative mr-[6%] hidden items-end self-end md:flex">
          <div className="card mb-10 flex -rotate-2 items-center gap-3 px-4 py-3 leading-tight">
            <CircleCheck className="size-8 fill-accent text-white" aria-hidden /><p className="font-semibold whitespace-nowrap">{say[0]}<br /><span className="text-[15px]">{say[1]}</span></p>
          </div>
          <Mascot className="-mb-1 h-[150px] w-auto" />
        </div>
      </section>

      {steps.some((s) => !s.done) && <SetupCard steps={steps} />}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile icon={MessagesSquare} tint="var(--chart-1)" label="Conversations" stats={stats} metric="conversations" />
        <StatTile icon={MessageSquareText} tint="var(--chart-3)" label="Messages reçus" stats={stats} metric="received" />
        <StatTile icon={Zap} tint="var(--chart-1)" label="Réponses automatiques" stats={stats} metric="replies" />
        <StatTile icon={Check} tint="var(--chart-2)" label="Résolution estimée" stats={stats} metric="rate" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.75fr_1fr]">
        <section className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2.5 text-lg font-bold"><BarChart3 className="size-5 text-accent-ink" aria-hidden />Évolution des conversations</h2>
            <RangePicker current={days} advanced={plan.hasAdvancedStats} base="/app" />
          </div>
          <AreaChart unit="Conversations" data={stats.daily.map((d) => ({ day: d.day, value: d.conversations }))} />
        </section>
        <section className="card flex flex-col p-5">
          <h2 className="flex items-center gap-2.5 text-lg font-bold"><PieChart className="size-5 text-accent-ink" aria-hidden />Issue des conversations</h2>
          <div className="my-auto py-4">
            <Donut center="au total" parts={[
              { label: "Résolues par l'IA", value: current.resolved, color: "var(--chart-1)" },
              { label: "Transmises à l'équipe", value: current.handed, color: "var(--chart-2)" },
              { label: "Sans réponse", value: Math.max(other, 0), color: "var(--chart-3)" },
            ]} />
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.45fr_1fr_1fr]">
        <section className="card overflow-hidden lg:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 className="flex items-center gap-2.5 text-lg font-bold"><MessagesSquare className="size-5 text-accent-ink" aria-hidden />Activité récente</h2>
            <Link href="/app/conversations" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-accent-ink hover:underline">Voir toutes <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
          {recent.data.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {recent.data.map((c) => {
                const who = c.visitor_name || c.visitor_email || `Visiteur ${c.id.slice(0, 4).toUpperCase()}`;
                return (
                  <li key={c.id}>
                    <Link href={`/app/conversations/${c.id}`} className="flex items-center gap-3.5 px-5 py-2.5 transition-colors hover:bg-sunken">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-soft text-sm font-bold text-accent-ink" aria-hidden>{initials(who)}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{who}{c.is_test && <span className="font-normal text-muted"> (test)</span>}</span><span className="block truncate text-sm text-muted">{c.preview ?? "Demande de contact"}</span></span>
                      <span className="hidden text-sm whitespace-nowrap text-muted sm:block">{dateTime(c.last_message_at)}</span>
                      {c.status === "needs_human" && <StatusBadge status={c.status} />}
                      <ChevronRight className="size-4 text-muted" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty title="Rien pour l'instant">{plan.hasHistory ? "Les conversations de vos visiteurs s'afficheront ici." : "En formule Free, seules les conversations à traiter par un humain s'affichent ici. L'historique complet fait partie de la formule Pro."}</Empty>
          )}
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 text-lg font-bold"><Bot className="size-5 text-accent-ink" aria-hidden />Mes chatbots</h2>
            <span className="text-sm text-muted">{bots.data.length} sur {plan.maxChatbots}</span>
          </div>
          <ul className="grid gap-1">
            {bots.data.map((b, i) => (
              <li key={b.id}><Link href={`/app/chatbots/${b.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-sunken">
                <span className="size-3 rounded-full" style={{ background: b.color }} aria-hidden /><span className="flex-1 truncate font-medium">{b.name}</span>
                <span className="text-sm text-muted">{i >= plan.maxChatbots ? "Hors formule" : b.is_active ? "En ligne" : "Désactivé"}</span>
              </Link></li>
            ))}
          </ul>
          {bots.data.length < plan.maxChatbots && <Link href="/app/chatbots/nouveau" className="btn btn-ghost mt-3 w-full">Créer un chatbot</Link>}
          <div className="mt-5 border-t border-line pt-4">
            <div className="mb-2 flex justify-between text-sm"><span className="font-semibold">Messages ce mois-ci</span><span className="text-muted tabular-nums">{nombre(messagesUsed)} / {nombre(plan.maxMessages)}</span></div>
            <Meter value={messagesUsed} max={plan.maxMessages} label="Messages utilisés ce mois-ci" />
          </div>
        </section>

        {plan.id === "business" ? (
          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2.5 text-lg font-bold"><Zap className="size-5 text-accent-ink" aria-hidden />Actions rapides</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {([["/app/conversations", "Voir mes conversations", MessageSquareText], ["/app/analyses", "Consulter mes analyses", BarChart3], ["/app/connaissances", "Compléter ma base", BookOpen], ["/app/parametres", "Gérer mes paramètres", Settings]] as const).map(([href, label, Icon]) => (
                <Link key={href} href={href} className="rounded-xl bg-sunken p-3.5 text-[15px] leading-snug font-semibold transition-colors hover:bg-soft"><Icon className="mb-2 size-6 text-accent-ink" aria-hidden />{label}</Link>
              ))}
            </div>
          </section>
        ) : (
          <section className="relative overflow-hidden rounded-2xl border border-line bg-soft p-6">
            <Crown className="size-8 fill-[#ffb02e] text-[#e08a00]" aria-hidden />
            <h2 className="mt-2 max-w-[11ch] text-2xl leading-tight font-extrabold">{plan.id === "free" ? "Boostez votre service client" : "Plusieurs marques à gérer ?"}</h2>
            <p className="mt-2 max-w-[24ch] text-[15px]">{plan.id === "free" ? "Pro : 3 chatbots, 2 000 messages et toutes vos conversations." : "Business : 10 chatbots, 10 000 messages, sans mention SupportBot."}</p>
            <Link href="/app/facturation" className="btn btn-primary mt-4">Découvrir les offres <ArrowRight className="size-4" aria-hidden /></Link>
            <Rocket className="float absolute top-4 right-2 h-36 w-auto" />
          </section>
        )}
      </div>
    </div>
  );
}
