"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/client";
import { parseDomain } from "@/lib/chatbots";
import { logError } from "@/lib/errors";
import { normalize } from "@/lib/auto-reply";
import { indexDocument, MAX_DOCUMENTS, MAX_DOCUMENT_CHARS, pdfToText, UnreadableDocument } from "@/lib/knowledge";
import { FREE_COLORS } from "@/lib/plans";
import { requireAccount } from "@/lib/session";
import { adminClient } from "@/lib/supabase/server";

const text = (max: number) => z.string().trim().max(max, `Texte trop long (${max} caractères maximum).`);
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

const Bot = z.object({
  name: text(80).min(1, "Donnez un nom à votre chatbot."),
  assistant_name: text(60).min(1, "Indiquez le nom affiché aux visiteurs."),
  personality: z.enum(["professionnel", "chaleureux", "concis", "enthousiaste"]),
  instructions: text(8000),
  company_info: text(8000),
  welcome_message: text(400).min(1, "Écrivez un message d'accueil."),
  suggested_questions: text(800).transform(lines).pipe(z.array(z.string().max(120, "Une question suggérée dépasse 120 caractères.")).max(4, "Quatre questions suggérées au maximum.")),
  color: z.string().toLowerCase().regex(/^#[0-9a-f]{6}$/, "Couleur invalide."),
  position: z.enum(["right", "left"]),
  hide_branding: z.literal("on").optional().transform(Boolean),
  contact_email: z.union([z.literal(""), z.email("L'e-mail de contact n'est pas valide.")]),
  privacy_url: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "L'adresse de la politique de confidentialité doit commencer par https://" })]),
  allowed_domains: text(2000).transform(lines),
  is_active: z.literal("on").optional().transform(Boolean),
});

/** Type réel du fichier d'après ses premiers octets, sans se fier à son nom. */
function imageType(b: Uint8Array) {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

export async function createChatbot(_: FormState, form: FormData): Promise<FormState> {
  const { db, profile } = await requireAccount();
  const parsed = z.object({ name: Bot.shape.name, company_info: Bot.shape.company_info }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { data, error } = await db.from("chatbots")
    .insert({ ...parsed.data, assistant_name: profile.company_name ? `Assistant ${profile.company_name}`.slice(0, 60) : "Assistant" })
    .select("id").single();
  if (error?.message.includes("chatbot_limit_reached")) return { error: "Vous avez atteint le nombre de chatbots de votre formule. Changez de formule pour en créer un autre." };
  if (error) {
    await logError("chatbot.creation", error, profile.id);
    return { error: "Création impossible. Réessayez." };
  }
  revalidatePath("/app", "layout");
  redirect(`/app/chatbots/${data.id}`);
}

export async function saveChatbot(id: string, _: FormState, form: FormData): Promise<FormState> {
  const { db, plan, profile } = await requireAccount();
  const fields = Object.fromEntries([...form].filter(([k]) => k !== "logo"));
  const parsed = Bot.safeParse(fields);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const domains = parsed.data.allowed_domains.map(parseDomain);
  const wrong = domains.indexOf(null);
  if (wrong >= 0) return { error: `« ${parsed.data.allowed_domains[wrong]} » n'est pas un nom de domaine valide.` };
  if (domains.length > 20) return { error: "Vingt domaines autorisés au maximum." };

  const current = await db.from("chatbots").select("*").eq("id", id).maybeSingle();
  if (!current.data) return { error: "Chatbot introuvable." };
  const { color } = parsed.data;
  if (plan.id === "free" && color !== current.data.color && !FREE_COLORS.includes(color)) return { error: "La couleur libre est disponible avec la formule Pro." };

  const { error } = await db.from("chatbots").update({ ...parsed.data, allowed_domains: domains as string[] }).eq("id", id);
  if (error) {
    await logError("chatbot.modification", error, profile.id);
    return { error: "Enregistrement impossible. Réessayez." };
  }

  const logo = form.get("logo");
  const remove = form.get("remove_logo") === "on";
  const hasFile = logo instanceof File && logo.size > 0;
  if (hasFile || remove) {
    if (hasFile && plan.id === "free") return { error: "Le logo personnalisé est disponible avec la formule Pro. Le reste est enregistré." };
    let path: string | null = null;
    const storage = adminClient().storage.from("logos");
    if (hasFile) {
      const bytes = new Uint8Array(await logo.arrayBuffer());
      const type = imageType(bytes);
      if (!type || logo.size > 1024 * 1024) return { error: "Logo refusé : image PNG, JPEG ou WebP de 1 Mo maximum. Le reste est enregistré." };
      path = `${profile.id}/${id}-${Date.now()}.${type}`;
      const up = await storage.upload(path, bytes, { contentType: `image/${type}`, cacheControl: "31536000" });
      if (up.error) {
        await logError("chatbot.logo", up.error, profile.id);
        return { error: "Le logo n'a pas pu être envoyé. Le reste est enregistré." };
      }
    }
    const saved = await adminClient().from("chatbots").update({ logo_path: path }).eq("id", id).eq("owner_id", profile.id);
    if (saved.error) throw saved.error;
    if (current.data.logo_path) await storage.remove([current.data.logo_path]);
  }
  revalidatePath("/app", "layout");
  return { ok: "Modifications enregistrées. Elles sont déjà en ligne." };
}

export async function deleteChatbot(id: string): Promise<FormState> {
  const { db, profile } = await requireAccount();
  const [bot, docs] = await Promise.all([
    db.from("chatbots").select("logo_path").eq("id", id).maybeSingle(),
    db.from("documents").select("storage_path").eq("chatbot_id", id),
  ]);
  if (!bot.data) return { error: "Chatbot introuvable." };
  const { error } = await db.from("chatbots").delete().eq("id", id);
  if (error) return { error: "Suppression impossible. Réessayez." };
  const storage = adminClient().storage;
  const files = (docs.data ?? []).flatMap((d) => d.storage_path ?? []);
  const results = await Promise.all([
    files.length ? storage.from("documents").remove(files) : null,
    bot.data.logo_path ? storage.from("logos").remove([bot.data.logo_path]) : null,
  ]);
  for (const r of results) if (r?.error) await logError("chatbot.fichiers", r.error, profile.id);
  revalidatePath("/app", "layout");
  redirect("/app/chatbots");
}

// ------------------------------------------------------------------ Connaissances

/** Vérifie que le chatbot appartient au client connecté et qu'il reste de la place. */
async function room(chatbotId: string) {
  const account = await requireAccount();
  const bot = await account.db.from("chatbots").select("id").eq("id", chatbotId).maybeSingle();
  if (!bot.data) return { ...account, error: "Chatbot introuvable." };
  const { count } = await account.db.from("documents").select("id", { count: "exact", head: true }).eq("chatbot_id", chatbotId);
  return { ...account, error: (count ?? 0) >= MAX_DOCUMENTS ? `${MAX_DOCUMENTS} documents au maximum par chatbot.` : undefined };
}

export async function addText(chatbotId: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({
    title: text(200).min(1, "Donnez un titre à ce contenu."),
    content: z.string().trim().min(1, "Ajoutez du texte.").max(MAX_DOCUMENT_CHARS, "Ce texte dépasse 500 000 caractères."),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { profile, error } = await room(chatbotId);
  if (error) return { error };
  const db = adminClient();
  const doc = await db.from("documents").insert({ chatbot_id: chatbotId, owner_id: profile.id, kind: "text", title: parsed.data.title }).select().single();
  if (doc.error) throw doc.error;
  try {
    await indexDocument(doc.data, parsed.data.content);
  } catch (e) {
    await logError("connaissances.texte", e, profile.id);
    await db.from("documents").delete().eq("id", doc.data.id);
    return { error: "Ce texte n'a pas pu être enregistré. Réessayez." };
  }
  revalidatePath("/app", "layout");
  return { ok: "Contenu ajouté. Le chatbot l'utilise dès maintenant." };
}

/** Étape 1 : adresse d'envoi à usage unique, pour envoyer le PDF directement au stockage. */
export async function startPdf(chatbotId: string, filename: string, size: number): Promise<{ error: string } | { id: string; url: string }> {
  if (typeof filename !== "string" || !/\.pdf$/i.test(filename)) return { error: "Seuls les fichiers PDF sont acceptés." };
  if (!(size > 0 && size <= 10 * 1024 * 1024)) return { error: "Ce PDF dépasse 10 Mo." };
  const { profile, error } = await room(chatbotId);
  if (error) return { error };
  const db = adminClient();
  const id = crypto.randomUUID();
  const path = `${profile.id}/${chatbotId}/${id}.pdf`;
  const doc = await db.from("documents").insert({
    id, chatbot_id: chatbotId, owner_id: profile.id, kind: "pdf", title: filename.slice(0, 200), storage_path: path,
  });
  if (doc.error) throw doc.error;
  const signed = await db.storage.from("documents").createSignedUploadUrl(path);
  if (signed.error) {
    await logError("connaissances.envoi", signed.error, profile.id);
    await db.from("documents").delete().eq("id", id);
    return { error: "Envoi impossible pour le moment. Réessayez." };
  }
  return { id, url: signed.data.signedUrl };
}

/** Étape 2 : lecture du PDF et indexation de son texte. */
export async function finishPdf(documentId: string): Promise<{ error?: string }> {
  const { db: userDb, profile } = await requireAccount();
  const { data: doc } = await userDb.from("documents").select("*").eq("id", documentId).maybeSingle();
  if (!doc?.storage_path || doc.status !== "pending") return { error: "Document introuvable." };
  const db = adminClient();
  let error: string | undefined;
  try {
    const file = await db.storage.from("documents").download(doc.storage_path);
    if (file.error) throw new UnreadableDocument("Le fichier n'est pas arrivé. Réessayez.");
    await indexDocument(doc, await pdfToText(new Uint8Array(await file.data.arrayBuffer())));
  } catch (e) {
    if (e instanceof UnreadableDocument) error = e.message;
    else {
      await logError("connaissances.pdf", e, profile.id);
      error = "La lecture du PDF a échoué. Réessayez.";
    }
    await db.from("document_chunks").delete().eq("document_id", doc.id);
    await db.from("documents").update({ status: "error", error }).eq("id", doc.id);
  }
  revalidatePath("/app", "layout");
  return { error };
}

export async function deleteDocument(id: string): Promise<FormState> {
  const { db: userDb, profile } = await requireAccount();
  const { data: doc } = await userDb.from("documents").select("id, storage_path").eq("id", id).maybeSingle();
  if (!doc) return { error: "Document introuvable." };
  const db = adminClient();
  const { error } = await db.from("documents").delete().eq("id", doc.id).eq("owner_id", profile.id);
  if (error) return { error: "Suppression impossible. Réessayez." };
  if (doc.storage_path) {
    const removed = await db.storage.from("documents").remove([doc.storage_path]);
    if (removed.error) await logError("connaissances.suppression", removed.error, profile.id);
  }
  revalidatePath("/app", "layout");
  return { ok: "Document supprimé." };
}

// ------------------------------------------------------------------ Réponses automatiques

export async function addAutoReply(chatbotId: string, _: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({
    keywords: text(600).transform((s) => s.split(/[,\n]/).map((k) => k.trim()).filter((k) => normalize(k)))
      .pipe(z.array(z.string()).min(1, "Indiquez au moins un mot-clé.").max(10, "Dix mots-clés au maximum.")),
    response: text(2000).min(1, "Écrivez la réponse."),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { db } = await requireAccount();
  const { count } = await db.from("auto_replies").select("id", { count: "exact", head: true }).eq("chatbot_id", chatbotId);
  if ((count ?? 0) >= 50) return { error: "Cinquante réponses automatiques au maximum par chatbot." };
  const { error } = await db.from("auto_replies").insert({ chatbot_id: chatbotId, ...parsed.data });
  if (error) return { error: "Enregistrement impossible. Réessayez." };
  revalidatePath("/app/automatisations");
  return { ok: "Réponse automatique ajoutée." };
}

export async function deleteAutoReply(id: string): Promise<FormState> {
  const { db } = await requireAccount();
  const { error } = await db.from("auto_replies").delete().eq("id", id);
  if (error) return { error: "Suppression impossible." };
  revalidatePath("/app/automatisations");
  return { ok: "Réponse supprimée." };
}
