// Faux serveurs Anthropic et Stripe pour les tests de bout en bout. Ils valident le format des
// requêtes de l'application, pas la qualité des réponses de l'IA ni le vrai paiement.
import { createServer } from "node:http";

const json = (res, status, body) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
const read = async (req) => { let b = ""; for await (const c of req) b += c; return b; };
const db = { customers: {}, subs: {}, prices: { pro: 1999, business: 4999 }, last: null };
const price = (plan) => ({ id: `price_${plan}`, object: "price", unit_amount: db.prices[plan], lookup_key: `supportbot_${plan}_monthly`, product: `prod_${plan}` });
const sub = (id, customer, plan, extra = {}) => ({
  id, object: "subscription", customer, status: "active", metadata: {}, cancel_at_period_end: false, cancel_at: null,
  items: { object: "list", data: [{ id: `si_${id}`, price: price(plan), current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 }] }, ...extra,
});

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const body = await read(req);

  // ---------------------------------------------------------------- Pilotage par les tests
  if (url.pathname === "/test/last") return json(res, 200, db.last);
  if (url.pathname === "/test/sub") {
    const { customer, plan, ...extra } = JSON.parse(body);
    db.subs[customer] = [sub(`sub_${customer}`, customer, plan, extra)];
    return json(res, 200, {});
  }

  // ---------------------------------------------------------------- Anthropic
  if (url.pathname === "/v1/messages") {
    const r = JSON.parse(body);
    db.last = r;
    const q = String(r.messages.at(-1).content);
    const system = r.system.map((s) => s.text).join("\n");
    if (q.includes("PANNE")) return json(res, 500, { type: "error", error: { type: "api_error", message: "panne simulée" } });
    const text = /téléphone|phone/i.test(q) ? "[[inconnu]]\nJe n'ai pas cette information. Laissez vos coordonnées ci-dessous, l'équipe vous répondra."
      : /humain/i.test(q) ? "[[humain]]\nBien sûr, laissez vos coordonnées ci-dessous."
      : system.includes("sous 3 jours") ? "La livraison prend **3 jours** en France :\n- offerte dès 40 €\n- suivie par e-mail" : "Bonjour, comment puis-je vous aider ?";
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    send("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: r.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1200, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } } });
    send("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    for (const part of text.match(/[\s\S]{1,7}/g)) { send("content_block_delta", { index: 0, delta: { type: "text_delta", text: part } }); await new Promise((d) => setTimeout(d, 15)); }
    send("content_block_stop", { index: 0 });
    send("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 60 } });
    send("message_stop", {});
    return res.end();
  }

  // ---------------------------------------------------------------- Stripe
  const q = new URLSearchParams(body || url.search);
  const list = (data) => json(res, 200, { object: "list", data, has_more: false, url: url.pathname });
  const m = `${req.method} ${url.pathname}`;
  if (m === "POST /v1/customers") { const id = `cus_${q.get("metadata[user_id]").slice(0, 8)}`; db.customers[id] = true; return json(res, 200, { id, object: "customer" }); }
  if (m.startsWith("DELETE /v1/customers/")) { const id = url.pathname.split("/").pop(); delete db.subs[id]; return json(res, 200, { id, deleted: true }); }
  if (m === "GET /v1/prices") return list([price(q.get("lookup_keys[0]").includes("business") ? "business" : "pro")]);
  if (m === "GET /v1/subscriptions") return list(db.subs[q.get("customer")] ?? []);
  if (m === "POST /v1/checkout/sessions") { db.last = Object.fromEntries(q); return json(res, 200, { id: "cs_1", object: "checkout.session", url: q.get("cancel_url") + "?faux-checkout" }); }
  if (m === "POST /v1/billing_portal/sessions") { db.last = Object.fromEntries(q); return json(res, 200, { id: "bps_1", url: q.get("return_url") + "?faux-portail" }); }
  if (m === "GET /v1/invoices") return list([{ id: "in_1", object: "invoice", number: "SB-0001", created: Math.floor(Date.now() / 1000), total: 1999, status: "paid", hosted_invoice_url: "https://invoice.stripe.com/x", invoice_pdf: "https://invoice.stripe.com/x.pdf" }]);
  json(res, 404, { error: { type: "invalid_request_error", message: `non simulé : ${m}` } });
}).listen(4010, () => console.log("faux serveurs sur :4010"));
