// Crée dans Stripe les produits, tarifs, portail client et webhook de SupportBot.
// Peut être relancé sans risque : ce qui existe déjà est réutilisé.
//   STRIPE_SECRET_KEY=sk_test_... NEXT_PUBLIC_APP_URL=https://... npm run stripe:setup
import Stripe from "stripe";

try { process.loadEnvFile(".env.local"); } catch {}
const key = process.env.STRIPE_SECRET_KEY;
if (!key) throw new Error("STRIPE_SECRET_KEY manquante.");
const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
const base = process.env.STRIPE_API_BASE && new URL(process.env.STRIPE_API_BASE);
const stripe = new Stripe(key, base ? { host: base.hostname, port: Number(base.port), protocol: "http" } : {});

const PLANS = [
  { plan: "pro", name: "SupportBot Pro", amount: 1999 },
  { plan: "business", name: "SupportBot Business", amount: 4999 },
];
const products = [];
for (const { plan, name, amount } of PLANS) {
  const lookup_key = `supportbot_${plan}_monthly`;
  let price = (await stripe.prices.list({ lookup_keys: [lookup_key], active: true })).data[0];
  if (price && price.unit_amount !== amount) throw new Error(`Le tarif ${lookup_key} existe avec un autre montant (${price.unit_amount}).`);
  if (!price) {
    const product = await stripe.products.create({ name, metadata: { plan } });
    // Prix affichés TTC.
    price = await stripe.prices.create({ product: product.id, currency: "eur", unit_amount: amount, recurring: { interval: "month" }, lookup_key, tax_behavior: "inclusive" });
  }
  products.push({ product: typeof price.product === "string" ? price.product : price.product.id, prices: [price.id] });
  console.log(`✓ ${name} : ${price.id}`);
}

const portal = {
  business_profile: { headline: "SupportBot : gérez votre abonnement", privacy_policy_url: `${appUrl}/confidentialite`, terms_of_service_url: `${appUrl}/conditions` },
  default_return_url: `${appUrl}/app/facturation`,
  features: {
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    customer_update: { enabled: true, allowed_updates: ["address", "name", "tax_id"] },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
    subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "always_invoice", products },
  },
};
const existing = (await stripe.billingPortal.configurations.list({ is_default: true, limit: 1 })).data[0];
if (existing) await stripe.billingPortal.configurations.update(existing.id, portal);
else await stripe.billingPortal.configurations.create(portal);
console.log("✓ Portail client");

const url = `${appUrl}/api/stripe/webhook`;
if (!appUrl.startsWith("https://")) {
  console.log("– Webhook non créé (adresse locale). En local : stripe listen --forward-to localhost:3000/api/stripe/webhook");
} else if ((await stripe.webhookEndpoints.list({ limit: 100 })).data.some((w) => w.url === url)) {
  console.log("✓ Webhook déjà présent");
} else {
  const hook = await stripe.webhookEndpoints.create({
    url,
    enabled_events: ["checkout.session.completed", "checkout.session.async_payment_succeeded", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted", "customer.subscription.paused", "customer.subscription.resumed", "invoice.paid", "invoice.payment_failed"],
  });
  console.log(`✓ Webhook créé. À mettre dans Vercel, affiché une seule fois :\nSTRIPE_WEBHOOK_SECRET=${hook.secret}`);
}
