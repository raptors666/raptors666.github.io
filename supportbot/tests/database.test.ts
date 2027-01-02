// Vérifie sur une vraie base Supabase locale que les données sont isolées et les limites
// appliquées. Nécessite `npx supabase start` et .env.local.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PLANS, type PlanId } from "@/lib/plans";

try { process.loadEnvFile(".env.local"); } catch {}
const url = process.env.SUPABASE_URL ?? "";
// Ces tests créent et suppriment des comptes : jamais sur un projet distant.
const local = /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);

describe.skipIf(!local)("base de données", () => {
  const options = { auth: { persistSession: false } };
  const admin = local ? createClient(url, process.env.SUPABASE_SECRET_KEY!, options) : (null as unknown as SupabaseClient);
  const users: { id: string; db: SupabaseClient }[] = [];

  async function account() {
    const email = `t${crypto.randomUUID()}@example.com`;
    const password = crypto.randomUUID();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    const db = createClient(url, process.env.SUPABASE_PUBLISHABLE_KEY!, options);
    await db.auth.signInWithPassword({ email, password });
    const user = { id: data.user.id, db };
    users.push(user);
    return user;
  }
  const setPlan = async (id: string, plan: string, status = "active") => {
    const { error } = await admin.from("subscriptions").upsert({ user_id: id, stripe_customer_id: `cus_${id}`, plan, status });
    if (error) throw error;
  };
  async function conversation(owner: string, bot: string, handoff = false) {
    const c = await admin.from("conversations").insert({
      owner_id: owner, chatbot_id: bot, token_hash: "x", consent_at: new Date().toISOString(),
      ...(handoff && { handoff_at: new Date().toISOString(), status: "needs_human", handoff_reason: "contact_form" }),
    }).select().single();
    if (c.error) throw c.error;
    const row = { owner_id: owner, chatbot_id: bot, conversation_id: c.data.id };
    const m = await admin.from("messages").insert([{ ...row, role: "visitor", source: "visitor", content: "secret 100%" }, { ...row, role: "assistant", source: "ai", content: "réponse" }]);
    if (m.error) throw m.error;
    return c.data.id as string;
  }

  let alice: (typeof users)[0], bob: (typeof users)[0], bot: string;
  beforeAll(async () => {
    [alice, bob] = await Promise.all([account(), account()]);
    const { data, error } = await alice.db.from("chatbots").insert({ name: "A" }).select().single();
    if (error) throw error;
    bot = data.id;
  });
  afterAll(async () => { await Promise.all(users.map((u) => admin.auth.admin.deleteUser(u.id))); });

  it("les formules affichées sont celles de la base", async () => {
    const { data } = await admin.from("plans").select("*");
    expect(data).toHaveLength(3);
    for (const p of data!) expect(PLANS[p.id as PlanId]).toMatchObject({
      priceCents: p.price_cents, maxChatbots: p.max_chatbots, maxMessages: p.max_messages, hasHistory: p.has_history, hasAdvancedStats: p.has_advanced_stats,
    });
  });

  it("un client ne lit ni ne modifie rien chez un autre", async () => {
    await setPlan(bob.id, "business");
    await conversation(alice.id, bot, true);
    await admin.from("documents").insert({ chatbot_id: bot, owner_id: alice.id, kind: "text", title: "privé" });
    await admin.from("usage_counters").upsert({ owner_id: alice.id, period: "2020-01-01", messages: 1 });
    for (const table of ["chatbots", "documents", "conversations", "messages", "auto_replies", "usage_counters"]) {
      const { data, error } = await bob.db.from(table).select("*").eq("owner_id", alice.id);
      expect(error, table).toBeNull();
      expect(data, table).toEqual([]);
    }
    expect((await bob.db.from("profiles").select("id")).data).toEqual([{ id: bob.id }]);
    await bob.db.from("chatbots").update({ name: "piraté" }).eq("id", bot);
    await bob.db.from("chatbots").delete().eq("id", bot);
    await bob.db.from("conversations").delete().eq("chatbot_id", bot);
    expect((await admin.from("chatbots").select("name").eq("id", bot).single()).data).toEqual({ name: "A" });
    expect((await admin.from("conversations").select("id").eq("chatbot_id", bot)).data).toHaveLength(1);
    expect((await bob.db.from("auto_replies").insert({ chatbot_id: bot, keywords: ["x"], response: "x" })).error).toBeTruthy();
    expect((await bob.db.rpc("search_conversations", { p_chatbot: bot })).data).toEqual([]);
    expect(((await bob.db.rpc("dashboard_stats", { p_chatbot: bot })).data as { total_conversations: number }).total_conversations).toBe(0);
  });

  it("un client ne peut pas changer sa formule, son compteur ou ses droits", async () => {
    const attempts = await Promise.all([
      alice.db.from("subscriptions").insert({ user_id: alice.id, stripe_customer_id: "x", plan: "business", status: "active" }),
      alice.db.from("usage_counters").update({ messages: 0 }).eq("owner_id", alice.id),
      alice.db.from("admins").insert({ user_id: alice.id }),
      alice.db.from("admins").select("*"),
      alice.db.from("error_logs").select("*"),
      alice.db.from("document_chunks").select("*"),
      alice.db.from("profiles").update({ email: "x@x.fr" }).eq("id", alice.id),
      alice.db.from("chatbots").update({ created_at: "2000-01-01" }).eq("id", bot),
      alice.db.from("messages").insert({ conversation_id: bot, chatbot_id: bot, owner_id: alice.id, role: "visitor", source: "visitor", content: "x" }),
      alice.db.rpc("consume_message", { p_owner: alice.id }),
      alice.db.rpc("refund_message", { p_owner: alice.id, p_period: "2020-01-01" }),
      alice.db.rpc("plan_of", { p_owner: bob.id }),
      alice.db.rpc("search_chunks", { p_chatbot: bot, p_query: "x" }),
      alice.db.rpc("admin_stats"),
      alice.db.rpc("admin_users"),
      alice.db.rpc("sync_subscription", { p_customer: "x", p_subscription: "x", p_plan: "pro", p_status: "active", p_unit_amount: 0, p_period_end: null, p_cancel_at_period_end: false, p_synced_at: "2030-01-01" }),
      alice.db.rpc("purge_expired_data"),
    ]);
    attempts.forEach((r, i) => expect(r.error, `tentative ${i}`).toBeTruthy());
  });

  it("un visiteur anonyme ne voit que les formules", async () => {
    const anon = createClient(url, process.env.SUPABASE_PUBLISHABLE_KEY!, options);
    expect((await anon.from("plans").select("id")).data).toHaveLength(3);
    for (const table of ["profiles", "chatbots", "conversations", "messages", "documents", "subscriptions"]) expect((await anon.from(table).select("*")).error, table).toBeTruthy();
  });

  it("50 messages exactement en FREE, même avec 80 requêtes simultanées", async () => {
    const u = await account();
    const results = await Promise.all(Array.from({ length: 80 }, () => admin.rpc("consume_message", { p_owner: u.id })));
    expect(results.filter((r) => r.data).length).toBe(50);
    await admin.rpc("refund_message", { p_owner: u.id, p_period: results.find((r) => r.data)!.data });
    expect((await admin.rpc("consume_message", { p_owner: u.id })).data).toBeTruthy();
    expect((await admin.rpc("consume_message", { p_owner: u.id })).data).toBeNull();
    await setPlan(u.id, "pro");
    expect((await admin.rpc("consume_message", { p_owner: u.id })).data).toBeTruthy();
  });

  it("le nombre de chatbots est limité, même en parallèle, et se réduit avec la formule", async () => {
    const u = await account();
    const create = () => Promise.all(Array.from({ length: 6 }, () => u.db.from("chatbots").insert({ name: "x" }).select("id").single()));
    expect((await create()).filter((r) => !r.error)).toHaveLength(1);
    await setPlan(u.id, "pro");
    expect((await create()).filter((r) => !r.error)).toHaveLength(2);
    await setPlan(u.id, "pro", "canceled");
    const { data } = await admin.from("chatbots").select("id").eq("owner_id", u.id).order("created_at").order("id");
    const inPlan = await Promise.all(data!.map(async (b) => (await admin.rpc("chatbot_in_plan", { p_chatbot: b.id })).data));
    expect(inPlan).toEqual([true, false, false]);
  });

  it("l'historique et les statistiques avancées demandent une formule payante", async () => {
    const u = await account();
    const b = (await u.db.from("chatbots").insert({ name: "x" }).select().single()).data!.id;
    const [plain, handed] = [await conversation(u.id, b), await conversation(u.id, b, true)];
    expect((await u.db.from("conversations").select("id")).data).toEqual([{ id: handed }]);
    expect((await u.db.from("messages").select("id").eq("conversation_id", plain)).data).toEqual([]);
    expect((await u.db.rpc("dashboard_stats", { p_days: 30 })).error).toBeTruthy();
    await setPlan(u.id, "pro");
    expect((await u.db.from("conversations").select("id")).data).toHaveLength(2);
    const { data } = await u.db.rpc("dashboard_stats", { p_days: 30 });
    expect(data.current).toEqual({ conversations: 2, answered: 2, resolved: 1, handed: 1, received: 2, replies: 2 });
    expect(data.daily).toHaveLength(30);
    expect((await u.db.rpc("search_conversations", { p_query: "100%" })).data).toHaveLength(2);
    expect((await u.db.rpc("search_conversations", { p_query: "s_cret" })).data).toHaveLength(0);
  });

  it("un état Stripe ancien n'écrase pas un état récent", async () => {
    const u = await account();
    await setPlan(u.id, "free", "none");
    const sync = (plan: string, at: string) => admin.rpc("sync_subscription", { p_customer: `cus_${u.id}`, p_subscription: `sub_${u.id}`, p_plan: plan, p_status: "active", p_unit_amount: 1, p_period_end: null, p_cancel_at_period_end: false, p_synced_at: at });
    await sync("business", "2030-01-02");
    await sync("pro", "2030-01-01");
    expect((await u.db.rpc("my_plan")).data.id).toBe("business");
  });

  it("la recherche trouve malgré accents et pluriels, dans le bon chatbot", async () => {
    const doc = (await admin.from("documents").insert({ chatbot_id: bot, owner_id: alice.id, kind: "text", title: "Livraison" }).select().single()).data!;
    await admin.from("document_chunks").insert({ document_id: doc.id, chatbot_id: bot, owner_id: alice.id, position: 0, content: "Les délais de livraison sont de trois jours." });
    expect((await admin.rpc("search_chunks", { p_chatbot: bot, p_query: "Quel est le delai pour les livraisons ?" })).data).toHaveLength(1);
    expect((await admin.rpc("search_chunks", { p_chatbot: crypto.randomUUID(), p_query: "livraison" })).data).toEqual([]);
    expect((await admin.rpc("search_chunks", { p_chatbot: bot, p_query: "' | & ! ?" })).data).toEqual([]);
  });

  it("supprimer le compte efface tout", async () => {
    const u = await account();
    const b = (await u.db.from("chatbots").insert({ name: "x" }).select().single()).data!.id;
    await conversation(u.id, b);
    expect((await admin.auth.admin.deleteUser(u.id)).error).toBeNull();
    for (const t of ["chatbots", "conversations", "messages"]) expect((await admin.from(t).select("id").eq("owner_id", u.id)).data, t).toEqual([]);
  });
});
