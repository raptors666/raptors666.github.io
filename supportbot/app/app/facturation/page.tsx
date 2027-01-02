import { Download } from "lucide-react";
import { redirect } from "next/navigation";
import { openPortal, subscribe } from "@/app/actions/account";
import { ActionForm, Submit } from "@/components/client";
import { PlanBody } from "@/components/plan-features";
import { Meter, Notice, PageHeader } from "@/components/ui";
import { stripeConfigured } from "@/lib/env";
import { logError } from "@/lib/errors";
import { dateOnly, euros, nombre } from "@/lib/format";
import { PLAN_ORDER, PLANS } from "@/lib/plans";
import { requireAccount } from "@/lib/session";
import { listInvoices, syncCustomer } from "@/lib/stripe";

export const metadata = { title: "Abonnement" };
const INVOICE: Record<string, string> = { paid: "Payée", open: "À régler", void: "Annulée", uncollectible: "Impayée" };

export default async function Page({ searchParams }: { searchParams: Promise<{ retour?: string }> }) {
  const { db, user, plan, subscription, messagesUsed } = await requireAccount();
  const ready = stripeConfigured();
  const customer = subscription?.stripe_customer_id;
  // Retour de Stripe : on relit l'abonnement sans attendre le webhook.
  if ((await searchParams).retour && ready && customer) {
    try {
      await syncCustomer(customer);
    } catch (e) {
      await logError("stripe.retour", e, user.id);
    }
    redirect("/app/facturation");
  }
  const { count } = await db.from("chatbots").select("id", { count: "exact", head: true });
  const invoices = ready && customer
    ? await listInvoices(customer).catch(async (e) => { await logError("stripe.factures", e, user.id); return null; })
    : [];
  const live = plan.id !== "free" && subscription;
  return (
    <>
      <PageHeader title="Abonnement" />
      <div className="grid grid-cols-1 gap-5">
        {!ready && <Notice>Le paiement n&apos;est pas encore activé sur ce site. Les formules payantes seront disponibles dès que Stripe sera configuré.</Notice>}
        {subscription?.status === "past_due" && <Notice tone="bad">Votre dernier paiement a échoué. Mettez à jour votre carte pour conserver votre formule.</Notice>}
        <section className="card grid gap-6 p-6 md:grid-cols-[1.1fr_1fr_1fr_auto] md:items-center">
          <div>
            <p className="text-2xl font-extrabold">Formule {plan.name}</p>
            <p className="text-[15px] text-muted">{live && subscription.current_period_end ? subscription.cancel_at_period_end ? `Résiliée. Active jusqu'au ${dateOnly(subscription.current_period_end)}.` : `Renouvellement le ${dateOnly(subscription.current_period_end)}.` : "Gratuite, sans limite de durée."}</p>
          </div>
          <div><p className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">Messages ce mois-ci</span><span className="tabular-nums">{nombre(messagesUsed)} / {nombre(plan.maxMessages)}</span></p><Meter value={messagesUsed} max={plan.maxMessages} label="Messages" /></div>
          <div><p className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">Chatbots</span><span className="tabular-nums">{count ?? 0} / {plan.maxChatbots}</span></p><Meter value={count ?? 0} max={plan.maxChatbots} label="Chatbots" /></div>
          {ready && customer && <ActionForm action={openPortal} className="grid gap-2"><Submit className="btn btn-ghost">Carte, résiliation</Submit></ActionForm>}
        </section>
        <p className="text-sm text-muted">Quand la limite de messages est atteinte, le chatbot affiche un formulaire de contact jusqu&apos;au 1er du mois suivant. Aucun dépassement n&apos;est facturé.</p>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {PLAN_ORDER.map((id) => {
            const p = PLANS[id];
            const current = id === plan.id;
            return (
              <section key={id} className={`card flex flex-col p-6 ${current ? "border-accent ring-1 ring-accent" : ""}`}>
                <PlanBody plan={p} />
                <div className="mt-auto">
                  {current ? <p className="py-2.5 text-center font-semibold text-accent-ink">Votre formule actuelle</p>
                    : id === "free" ? <p className="py-2.5 text-center text-[15px] text-muted">Résiliez pour revenir à Free</p>
                    : ready ? <ActionForm action={subscribe.bind(null, id)} className="grid gap-3"><Submit pendingLabel="Ouverture de Stripe…">Passer à {p.name}</Submit></ActionForm>
                    : <button disabled className="btn btn-primary w-full">Bientôt disponible</button>}
                </div>
              </section>
            );
          })}
        </div>
        <section className="card relative overflow-x-auto p-6">
          <h2 className="mb-3 text-lg font-bold">Factures</h2>
          {invoices === null ? <p className="text-bad">Vos factures ne peuvent pas être affichées pour le moment.</p> : invoices.length ? (
            <table className="w-full min-w-[480px] text-[15px]">
              <thead><tr className="text-left text-sm text-muted [&_th]:pb-2 [&_th]:font-medium"><th>Numéro</th><th>Date</th><th>Montant</th><th>État</th><th><span className="sr-only">Télécharger</span></th></tr></thead>
              <tbody>{invoices.map((i) => <tr key={i.id} className="border-t border-line [&_td]:py-2.5"><td className="font-semibold">{i.url ? <a href={i.url} target="_blank" rel="noopener" className="hover:underline">{i.number}</a> : i.number}</td><td>{dateOnly(i.date)}</td><td className="tabular-nums">{euros(i.total)}</td><td>{INVOICE[i.status ?? ""] ?? i.status}</td><td className="text-right">{i.pdf && <a href={i.pdf} className="inline-flex items-center gap-1.5 font-semibold text-accent-ink hover:underline"><Download className="size-4" aria-hidden />PDF</a>}</td></tr>)}</tbody>
            </table>
          ) : <p className="text-[15px] text-muted">Aucune facture. Elles apparaîtront ici après votre premier paiement.</p>}
        </section>
      </div>
    </>
  );
}
