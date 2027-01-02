import { loadBot } from "@/lib/chatbots";
import { allow, clientId, problem } from "@/lib/http";
import { adminClient } from "@/lib/supabase/server";
import { visitorAuth, visitorConversation } from "@/lib/visitor";

type Ctx = { params: Promise<{ key: string }> };

async function find(req: Request, { params }: Ctx) {
  if (!(await allow(`conv:${clientId(req.headers)}`, 60, 60))) return null;
  const loaded = await loadBot((await params).key);
  return loaded && visitorConversation(loaded.bot.id, visitorAuth(req));
}

/** Reprise d'une conversation quand le visiteur change de page. */
export async function GET(req: Request, ctx: Ctx) {
  const conversation = await find(req, ctx);
  if (!conversation) return problem(404, "not_found", "Conversation introuvable.");
  const { data, error } = await adminClient().from("messages").select("role, content")
    .eq("conversation_id", conversation.id).neq("source", "form").order("id").limit(200);
  if (error) throw error;
  return Response.json({ messages: data });
}

/** RGPD : le visiteur efface lui-même sa conversation et ses coordonnées. */
export async function DELETE(req: Request, ctx: Ctx) {
  const conversation = await find(req, ctx);
  if (!conversation) return problem(404, "not_found", "Conversation introuvable.");
  const { error } = await adminClient().from("conversations").delete().eq("id", conversation.id);
  if (error) throw error;
  return new Response(null, { status: 204 });
}
