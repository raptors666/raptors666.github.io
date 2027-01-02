import type Stripe from "stripe";
import { required } from "@/lib/env";
import { logError } from "@/lib/errors";
import { stripe, syncCustomer } from "@/lib/stripe";

const HANDLED = /^(checkout\.session\.(completed|async_payment_succeeded)|customer\.subscription\.|invoice\.(paid|payment_failed))/;

export async function POST(req: Request) {
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      await req.text(), req.headers.get("stripe-signature") ?? "", required("STRIPE_WEBHOOK_SECRET"));
  } catch (e) {
    console.warn("[stripe.webhook] signature refusée", (e as Error).message);
    return new Response("Signature invalide", { status: 400 });
  }
  if (!HANDLED.test(event.type)) return Response.json({ ignored: true });
  const customer = (event.data.object as { customer?: string | { id: string } | null }).customer;
  const customerId = typeof customer === "string" ? customer : customer?.id;
  if (!customerId) return Response.json({ ignored: true });
  try {
    await syncCustomer(customerId);
    return Response.json({ received: true });
  } catch (e) {
    await logError("stripe.webhook", e);
    return new Response("Synchronisation impossible", { status: 500 }); // Stripe réessaiera
  }
}
