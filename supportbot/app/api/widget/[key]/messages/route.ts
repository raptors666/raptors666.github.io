import { z } from "zod";
import { streamAnswer, type Turn } from "@/lib/ai";
import { matchAutoReply } from "@/lib/auto-reply";
import { isOwnerPreview, loadBot, type LoadedBot } from "@/lib/chatbots";
import { DEMO_KEY, demoBot } from "@/lib/demo-bot";
import { logError } from "@/lib/errors";
import { allow, clientId, newToken, problem, sha256 } from "@/lib/http";
import { loadKnowledge } from "@/lib/knowledge";
import { adminClient } from "@/lib/supabase/server";
import { visitorAuth, visitorConversation } from "@/lib/visitor";

export const maxDuration = 60;

const Body = z.object({
  message: z.string().trim().min(1).max(2000),
  consent: z.literal(true),
  preview: z.boolean().optional(),
  pageUrl: z.string().max(500).optional(),
  // Uniquement pour la démonstration de la page d'accueil, qui n'enregistre rien.
  history: z.array(z.object({ role: z.enum(["visitor", "assistant"]), content: z.string().max(4000) })).max(12).optional(),
});

type Send = (event: string, data: unknown) => void;

/** Flux SSE. Le travail va à son terme même si le visiteur ferme la page : la réponse est alors enregistrée. */
function sse(work: (send: Send) => Promise<void>) {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(controller) {
        const send: Send = (event, data) => {
          try {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
          } catch {
            // visiteur parti
          }
        };
        await work(send);
        try {
          controller.close();
        } catch {}
      },
    }),
    { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" } },
  );
}

const AI_DOWN = { code: "ai_unavailable", message: "L'assistant n'a pas pu répondre. Réessayez dans un instant, ou laissez vos coordonnées." };

export async function POST(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(400, "invalid", "Message invalide (2 000 caractères maximum).");
  const body = parsed.data;
  const ip = clientId(req.headers);

  if (!(await allow(`msg:${ip}`, 12, 60)) || !(await allow(`msgday:${ip}`, 300, 86400)))
    return problem(429, "rate_limited", "Trop de messages d'un coup. Patientez une minute.");

  if (key === DEMO_KEY) {
    if (!(await allow(`demo:${ip}`, 15, 3600)) || !(await allow("demo:global", Number(process.env.DEMO_DAILY_LIMIT ?? 300), 86400)))
      return problem(429, "rate_limited", "La démonstration a atteint sa limite. Créez un compte gratuit pour continuer.");
    return sse(async (send) => {
      try {
        const turns: Turn[] = [...(body.history ?? []), { role: "visitor", content: body.message }];
        const answer = await streamAnswer(demoBot, { mode: "full", passages: [] }, turns, (text) => send("delta", { text }));
        send("done", { reason: answer.reason });
      } catch (e) {
        await logError("ia.demo", e);
        send("error", { code: "ai_unavailable", message: "La démonstration est momentanément indisponible." });
      }
    });
  }

  const loaded = await loadBot(key);
  if (!loaded) return problem(404, "not_found", "Chatbot introuvable.");
  const preview = await isOwnerPreview(loaded, body.preview === true);
  if (!loaded.available && !preview) return problem(403, "inactive", "Ce chatbot est désactivé.");
  return answerVisitor(req, loaded, preview, body);
}

async function answerVisitor(req: Request, { bot }: LoadedBot, preview: boolean, body: z.infer<typeof Body>) {
  const db = adminClient();
  const auth = visitorAuth(req);
  let conversation = await visitorConversation(bot.id, auth);

  const { data: period, error: quotaError } = await db.rpc("consume_message", { p_owner: bot.owner_id });
  if (quotaError) throw quotaError;
  if (!period)
    return problem(402, "quota_reached", preview
      ? "Votre limite de messages du mois est atteinte. Changez de formule pour continuer."
      : "L'assistant n'est pas disponible pour le moment. Laissez vos coordonnées, l'équipe vous répondra.");

  let token: string | undefined;
  const ids = { chatbot_id: bot.id, owner_id: bot.owner_id };
  try {
    if (!conversation) {
      token = newToken();
      const created = await db.from("conversations").insert({
        ...ids, token_hash: sha256(token), consent_at: new Date().toISOString(), is_test: preview,
        page_url: preview ? null : body.pageUrl ?? null,
      }).select().single();
      if (created.error) throw created.error;
      conversation = created.data;
    }
    const saved = await db.from("messages").insert({
      ...ids, conversation_id: conversation.id, role: "visitor", source: "visitor", content: body.message,
    });
    if (saved.error) throw saved.error;
  } catch (e) {
    await db.rpc("refund_message", { p_owner: bot.owner_id, p_period: period });
    await logError("widget.messages", e, bot.owner_id);
    return problem(500, "server", "Une erreur est survenue. Réessayez.");
  }
  const conv = conversation;

  return sse(async (send) => {
    if (token) send("conversation", { id: conv.id, token });
    try {
      const replies = await db.from("auto_replies").select("keywords, response").eq("chatbot_id", bot.id).order("created_at");
      if (replies.error) throw replies.error;
      const auto = matchAutoReply(body.message, replies.data);
      if (auto) {
        await saveAnswer(conv.id, ids, { content: auto.response, source: "auto_reply" });
        send("delta", { text: auto.response });
        send("done", { reason: null });
        return;
      }

      const history = await db.from("messages").select("role, content, unanswered, source")
        .eq("conversation_id", conv.id).neq("source", "form").order("id", { ascending: false }).limit(20);
      if (history.error) throw history.error;
      const turns = history.data.reverse() as Turn[];
      const query = turns.filter((t) => t.role === "visitor").slice(-3).map((t) => t.content).join("\n");
      const answer = await streamAnswer(bot, await loadKnowledge(bot.id, query), turns, (text) => send("delta", { text }));
      await saveAnswer(conv.id, ids, {
        content: answer.text, source: "ai", unanswered: answer.reason === "unknown_answer",
        input_tokens: answer.inputTokens, output_tokens: answer.outputTokens,
      }, answer.reason);
      send("done", { reason: answer.reason });
    } catch (e) {
      await db.rpc("refund_message", { p_owner: bot.owner_id, p_period: period });
      await logError("ia.reponse", e, bot.owner_id);
      send("error", AI_DOWN);
    }
  });
}

async function saveAnswer(
  conversationId: string,
  ids: { chatbot_id: string; owner_id: string },
  message: { content: string; source: string; unanswered?: boolean; input_tokens?: number; output_tokens?: number },
  reason: string | null = null,
) {
  const db = adminClient();
  const now = new Date().toISOString();
  const saved = await db.from("messages").insert({ ...ids, conversation_id: conversationId, role: "assistant", ...message });
  if (saved.error) throw saved.error;
  const updated = await db.from("conversations").update({
    last_message_at: now,
    ...(reason && { status: "needs_human", handoff_at: now, handoff_reason: reason }),
  }).eq("id", conversationId);
  if (updated.error) throw updated.error;
}
