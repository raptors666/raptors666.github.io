import "server-only";
import { adminClient } from "./supabase/server";

/** Journal technique visible dans l'espace administrateur. Ne jamais y mettre le contenu d'un message. */
export async function logError(source: string, error: unknown, ownerId?: string) {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : typeof error === "string" ? error : JSON.stringify(error);
  console.error(`[${source}]`, message);
  try {
    await adminClient().from("error_logs").insert({ source, message: message.slice(0, 1000), owner_id: ownerId ?? null });
  } catch (e) {
    console.error("[error_logs]", e);
  }
}
