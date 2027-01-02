import { getUser } from "@/lib/session";
import { adminClient } from "@/lib/supabase/server";

/** RGPD, droit à la portabilité : toutes les données du compte, quelle que soit la formule. */
export async function GET() {
  const user = await getUser();
  if (!user) return new Response("Non connecté", { status: 401 });
  const db = adminClient();
  const all = async (table: "chatbots" | "auto_replies" | "documents" | "document_chunks" | "conversations" | "messages" | "usage_counters", columns = "*") => {
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from(table).select(columns).eq("owner_id", user.id)
        .order(table === "usage_counters" ? "period" : "id").range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  };
  const [profile, subscription] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).single(),
    db.from("subscriptions").select("plan, status, current_period_end").eq("user_id", user.id).maybeSingle(),
  ]);
  const data = {
    exporte_le: new Date().toISOString(),
    profil: profile.data,
    abonnement: subscription.data,
    usage: await all("usage_counters"),
    chatbots: await all("chatbots"),
    reponses_automatiques: await all("auto_replies"),
    documents: await all("documents"),
    contenus: await all("document_chunks", "document_id, position, content"),
    conversations: await all("conversations", "id, chatbot_id, status, handoff_at, handoff_reason, visitor_name, visitor_email, page_url, consent_at, is_test, created_at, last_message_at"),
    messages: await all("messages"),
  };
  // En flux : Vercel limite à 4,5 Mo les réponses envoyées d'un bloc.
  return new Response(new Blob([JSON.stringify(data, null, 2)]).stream(), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="supportbot-export.json"', "Cache-Control": "no-store" },
  });
}
