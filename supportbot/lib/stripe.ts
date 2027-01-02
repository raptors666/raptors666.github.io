import "server-only";
import Stripe from "stripe";
import { appUrl, required } from "./env";
import { adminClient } from "./supabase/server";
import { isPaidPlan, type PlanId } from "./plans";

let client: Stripe | undefined;
export function stripe() {
  // STRIPE_API_BASE ne sert qu'aux tests, pour viser un faux serveur Stripe local.
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  client ??= new Stripe(required("STRIPE_SECRET_KEY"), base
    ? { host: base.hostname, port: Number(base.port), protocol: base.protocol === "http:" ? "http" : "https" }
    : {});
  return client;
}

export const LOOKUP_KEYS = { pro: "supportbot_pro_monthly", business: "supportbot_business_monthly" } as const;

async function priceFor(plan: "pro" | "business") {
  const { data } = await stripe().prices.list({ lookup_keys: [LOOKUP_KEYS[plan]], active: true, limit: 1 });
  if (!data[0]) throw new Error(`Aucun tarif Stripe « ${LOOKUP_KEYS[plan]} » : lancez npm run stripe:setup.`);
  return data[0];
}

const LIVE = new Set(["active", "trialing", "past_due"]);
/** Formule et souscription actuelles : on n'ouvre jamais un second abonnement par-dessus. */
const OPEN = new Set([...LIVE, "incomplete", "unpaid", "paused"]);

function planOf(sub: Stripe.Subscription): PlanId {
  const key = sub.items.data[0]?.price.lookup_key;
  return (Object.entries(LOOKUP_KEYS).find(([, v]) => v === key)?.[0] as PlanId | undefined)
    ?? (isPaidPlan(sub.metadata.plan) ? sub.metadata.plan : "free");
}

async function customerFor(user: { id: string; email?: string }) {
  const db = adminClient();
  const existing = await db.from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return existing.data.stripe_customer_id;
  // Clé d'idempotence : deux clics simultanés ne créent qu'un client Stripe.
  const customer = await stripe().customers.create(
    { email: user.email, preferred_locales: ["fr"], metadata: { user_id: user.id } },
    { idempotencyKey: `customer-${user.id}` },
  );
  const { error } = await db.from("subscriptions")
    .upsert({ user_id: user.id, stripe_customer_id: customer.id }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) throw error;
  return customer.id;
}

/**
 * Recopie l'état de Stripe dans la base. On relit toujours Stripe plutôt que le contenu
 * du webhook : l'ordre d'arrivée et les doublons n'ont donc aucune importance.
 */
export async function syncCustomer(customerId: string) {
  const readAt = new Date().toISOString();
  const { data } = await stripe().subscriptions.list({ customer: customerId, status: "all", limit: 20 }).catch((e) => {
    if (e.code === "resource_missing") return { data: [] }; // client supprimé avec son compte
    throw e;
  });
  const sub = data.find((s) => LIVE.has(s.status)) ?? data[0];
  const item = sub?.items.data[0];
  const { error } = await adminClient().rpc("sync_subscription", {
    p_customer: customerId,
    p_subscription: (sub?.id ?? null) as string,
    p_plan: sub ? planOf(sub) : "free",
    p_status: sub?.status ?? "none",
    p_unit_amount: item?.price.unit_amount ?? 0,
    p_period_end: (item ? new Date(item.current_period_end * 1000).toISOString() : null) as string,
    p_cancel_at_period_end: Boolean(sub && (sub.cancel_at_period_end || sub.cancel_at)),
    p_synced_at: readAt,
  });
  if (error) throw error;
}

/** URL Stripe où envoyer le client : Checkout pour s'abonner, portail pour changer de formule. */
export async function subscribeUrl(user: { id: string; email?: string }, plan: "pro" | "business") {
  const customer = await customerFor(user);
  const price = await priceFor(plan);
  const { data } = await stripe().subscriptions.list({ customer, status: "all", limit: 20 });
  const current = data.find((s) => OPEN.has(s.status));
  const back = `${appUrl()}/app/facturation`;

  if (current && LIVE.has(current.status)) {
    const session = await stripe().billingPortal.sessions.create({
      customer, return_url: back, locale: "fr",
      flow_data: planOf(current) === plan
        ? undefined
        : {
            type: "subscription_update_confirm",
            subscription_update_confirm: { subscription: current.id, items: [{ id: current.items.data[0].id, price: price.id, quantity: 1 }] },
            after_completion: { type: "redirect", redirect: { return_url: `${back}?retour=1` } },
          },
    });
    return session.url;
  }
  if (current?.status === "incomplete") await stripe().subscriptions.cancel(current.id);
  else if (current) return portalUrl(customer); // impayé : régler d'abord la facture en attente

  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: price.id, quantity: 1 }],
    client_reference_id: user.id,
    subscription_data: { metadata: { user_id: user.id, plan } },
    locale: "fr",
    billing_address_collection: "required",
    customer_update: { address: "auto", name: "auto" },
    tax_id_collection: { enabled: true },
    success_url: `${back}?retour=1`,
    cancel_url: back,
  });
  if (!session.url) throw new Error("Stripe n'a pas renvoyé d'adresse de paiement.");
  return session.url;
}

export async function portalUrl(customer: string) {
  const session = await stripe().billingPortal.sessions.create({ customer, return_url: `${appUrl()}/app/facturation`, locale: "fr" });
  return session.url;
}

export async function listInvoices(customer: string) {
  const { data } = await stripe().invoices.list({ customer, limit: 24 });
  return data.filter((i) => i.status !== "draft").map((i) => ({
    id: i.id, number: i.number, date: new Date(i.created * 1000).toISOString(), total: i.total,
    status: i.status, url: i.hosted_invoice_url, pdf: i.invoice_pdf,
  }));
}
