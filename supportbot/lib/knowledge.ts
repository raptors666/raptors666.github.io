import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { adminClient } from "./supabase/server";

const CHUNK_CHARS = 1200;
/** En dessous, toute la base est donnée au modèle ; au-dessus, seulement les passages pertinents. */
const FULL_CONTEXT_CHARS = 60_000;
const MAX_CHUNKS = 12;
export const MAX_DOCUMENTS = 25;
export const MAX_DOCUMENT_CHARS = 500_000;

/** Découpe en passages d'environ 1 200 caractères, sans couper les phrases quand c'est possible. */
export function chunkText(text: string): string[] {
  const clean = text.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const pieces = clean.split(/(?<=\n\n)/).flatMap((p) => (p.length <= CHUNK_CHARS ? [p] : p.split(/(?<=[.!?…]\s|\n)/)));
  const chunks: string[] = [];
  let current = "";
  for (const piece of pieces) {
    if (current && current.length + piece.length > CHUNK_CHARS) {
      chunks.push(current.trim());
      current = "";
    }
    current += piece;
    while (current.length > CHUNK_CHARS) {
      chunks.push(current.slice(0, CHUNK_CHARS).trim());
      current = current.slice(CHUNK_CHARS);
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter(Boolean);
}

export class UnreadableDocument extends Error {}

export async function pdfToText(data: Uint8Array): Promise<string> {
  let text: string[];
  try {
    const pdf = await getDocumentProxy(data);
    text = (await extractText(pdf, { mergePages: false })).text;
  } catch (e) {
    throw new UnreadableDocument(
      (e as Error).name === "PasswordException" ? "Ce PDF est protégé par un mot de passe." : "Ce fichier n'est pas un PDF lisible.",
    );
  }
  const merged = text.join("\n\n").trim();
  if (!merged) throw new UnreadableDocument("Aucun texte trouvé. Ce PDF est sans doute un scan : copiez son contenu dans un texte.");
  return merged;
}

export async function indexDocument(doc: { id: string; chatbot_id: string; owner_id: string }, text: string) {
  if (text.length > MAX_DOCUMENT_CHARS) throw new UnreadableDocument("Ce document dépasse 500 000 caractères. Découpez-le en plusieurs fichiers.");
  const db = adminClient();
  const rows = chunkText(text).map((content, position) => ({
    document_id: doc.id, chatbot_id: doc.chatbot_id, owner_id: doc.owner_id, position, content,
  }));
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await db.from("document_chunks").insert(rows.slice(i, i + 200));
    if (error) throw error;
  }
  const { error } = await db.from("documents").update({ status: "ready", error: null, char_count: text.length }).eq("id", doc.id);
  if (error) throw error;
}

export type Knowledge = { mode: "full" | "search"; passages: { title: string; content: string }[] };

export async function loadKnowledge(chatbotId: string, query: string): Promise<Knowledge> {
  const db = adminClient();
  const { data: docs, error } = await db.from("documents").select("id, title, char_count")
    .eq("chatbot_id", chatbotId).eq("status", "ready").order("created_at").order("id");
  if (error) throw error;
  if (docs.reduce((n, d) => n + d.char_count, 0) <= FULL_CONTEXT_CHARS) {
    if (!docs.length) return { mode: "full", passages: [] };
    const chunks = await db.from("document_chunks").select("document_id, content").eq("chatbot_id", chatbotId).order("position");
    if (chunks.error) throw chunks.error;
    return {
      mode: "full",
      passages: docs.map((d) => ({
        title: d.title,
        content: chunks.data.filter((c) => c.document_id === d.id).map((c) => c.content).join("\n"),
      })),
    };
  }
  const found = await db.rpc("search_chunks", { p_chatbot: chatbotId, p_query: query, p_limit: MAX_CHUNKS });
  if (found.error) throw found.error;
  return { mode: "search", passages: found.data };
}
