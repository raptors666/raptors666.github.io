import { z } from "zod";
import { isOwnerPreview, loadBot } from "@/lib/chatbots";
import { allow, clientId, newToken, problem, sha256 } from "@/lib/http";
import { adminClient } from "@/lib/supabase/server";
import { visitorAuth, visitorConversation } from "@/lib/visitor";

const Body = z.object({
  name: z.string().trim().max(120),
  email: z.email().max(200),
  message: z.string().trim().max(2000),
  consent: z.literal(true),
  preview: z.boolean().optional(),
  pageUrl: z.string().max(500).optional(),
});

/** Demande de contact humain. Reste ouverte quand le quota est épuisé : aucun client n'est perdu. */
export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(400, "invalid", "Vérifiez votre adresse e-mail.");
  if (!(await allow(`handoff:${clientId(req.headers)}`, 5, 600))) return problem(429, "rate_limited", "Trop de demandes. Réessayez plus tard.");
  const loaded = await loadBot((await params).key);
  if (!loaded) return problem(404, "not_found", "Chatbot introuvable.");
  const body = parsed.data;
  const preview = await isOwnerPreview(loaded, body.preview === true);
  if (!loaded.available && !preview) return problem(403, "inactive", "Ce chatbot est désactivé.");

  const db = adminClient();
  const { bot } = loaded;
  const ids = { chatbot_id: bot.id, owner_id: bot.owner_id };
  const now = new Date().toISOString();
  const handoff = {
    status: "needs_human", handoff_at: now, last_message_at: now,
    visitor_name: body.name || null, visitor_email: body.email,
  };
  const existing = await visitorConversation(bot.id, visitorAuth(req));
  let created: { id: string; token: string } | undefined;
  let id = existing?.id;
  if (existing) {
    const { error } = await db.from("conversations")
      .update({ ...handoff, handoff_reason: existing.handoff_reason ?? "contact_form" }).eq("id", existing.id);
    if (error) throw error;
  } else {
    const token = newToken();
    const { data, error } = await db.from("conversations").insert({
      ...ids, ...handoff, handoff_reason: "contact_form", token_hash: sha256(token), consent_at: now, is_test: preview,
      page_url: preview ? null : body.pageUrl ?? null,
    }).select("id").single();
    if (error) throw error;
    id = data.id;
    created = { id, token };
  }
  if (body.message) {
    const { error } = await db.from("messages")
      .insert({ ...ids, conversation_id: id!, role: "visitor", source: "form", content: body.message });
    if (error) throw error;
  }
  return Response.json({ conversation: created ?? null });
}
