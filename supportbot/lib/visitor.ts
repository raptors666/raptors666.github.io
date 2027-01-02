import "server-only";
import { sha256, safeEqual } from "./http";
import { adminClient } from "./supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Retrouve une conversation à partir du jeton secret gardé par le navigateur du visiteur. */
export async function visitorConversation(chatbotId: string, auth: { id?: unknown; token?: unknown }) {
  if (typeof auth.id !== "string" || typeof auth.token !== "string" || !UUID.test(auth.id)) return null;
  const { data, error } = await adminClient().from("conversations").select("*")
    .eq("id", auth.id).eq("chatbot_id", chatbotId).maybeSingle();
  if (error) throw error;
  return data && safeEqual(data.token_hash, sha256(auth.token)) ? data : null;
}

/** En-tête « Authorization: Visitor <id>.<jeton> ». */
export function visitorAuth(req: Request) {
  const [id, token] = (req.headers.get("authorization") ?? "").replace(/^Visitor /, "").split(".");
  return { id, token };
}
