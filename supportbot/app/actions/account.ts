"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/client";
import { stripeConfigured } from "@/lib/env";
import { logError } from "@/lib/errors";
import { isPaidPlan } from "@/lib/plans";
import { requireAccount } from "@/lib/session";
import { portalUrl, stripe, subscribeUrl } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/server";

const NO_STRIPE = { error: "Le paiement n'est pas encore activé sur ce site." };
const STRIPE_DOWN = { error: "Stripe ne répond pas pour le moment. Réessayez dans un instant." };

export async function subscribe(plan: string): Promise<FormState> {
  const { user } = await requireAccount();
  if (!isPaidPlan(plan)) return { error: "Formule inconnue." };
  if (!stripeConfigured()) return NO_STRIPE;
  let url;
  try {
    url = await subscribeUrl(user, plan);
  } catch (e) {
    await logError("stripe.abonnement", e, user.id);
    return STRIPE_DOWN;
  }
  redirect(url);
}

export async function openPortal(): Promise<FormState> {
  const { user, subscription } = await requireAccount();
  if (!stripeConfigured()) return NO_STRIPE;
  if (!subscription) return { error: "Aucun abonnement à gérer." };
  let url;
  try {
    url = await portalUrl(subscription.stripe_customer_id);
  } catch (e) {
    await logError("stripe.portail", e, user.id);
    return STRIPE_DOWN;
  }
  redirect(url);
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({
    full_name: z.string().trim().min(1, "Indiquez votre nom.").max(120),
    company_name: z.string().trim().max(120),
    retention_days: z.coerce.number().int().min(30).max(1095),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { db, user } = await requireAccount();
  const { error } = await db.from("profiles").update(parsed.data).eq("id", user.id);
  if (error) return { error: "Enregistrement impossible. Réessayez." };
  revalidatePath("/app", "layout");
  return { ok: "Modifications enregistrées." };
}

/** RGPD, droit à l'effacement : abonnement, fichiers et données disparaissent ensemble. */
export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const { user, subscription, db: userDb } = await requireAccount();
  if (String(form.get("confirm")).trim().toUpperCase() !== "SUPPRIMER") return { error: "Écrivez SUPPRIMER pour confirmer." };
  // Stripe d'abord : si l'arrêt du prélèvement échoue, rien n'est effacé.
  if (subscription) {
    if (!stripeConfigured()) return NO_STRIPE;
    try {
      await stripe().customers.del(subscription.stripe_customer_id);
    } catch (e) {
      if ((e as { code?: string }).code !== "resource_missing") {
        await logError("compte.suppression", e, user.id);
        return { error: "Votre abonnement n'a pas pu être arrêté, donc rien n'a été supprimé. Réessayez." };
      }
    }
  }
  const db = adminClient();
  const [docs, bots] = await Promise.all([
    db.from("documents").select("storage_path").eq("owner_id", user.id).not("storage_path", "is", null),
    db.from("chatbots").select("logo_path").eq("owner_id", user.id).not("logo_path", "is", null),
  ]);
  const files = (docs.data ?? []).map((d) => d.storage_path!);
  const logos = (bots.data ?? []).map((b) => b.logo_path!);
  const removed = await Promise.all([
    files.length ? db.storage.from("documents").remove(files) : null,
    logos.length ? db.storage.from("logos").remove(logos) : null,
  ]);
  const failed = docs.error ?? bots.error ?? removed.find((r) => r?.error)?.error;
  if (failed) {
    await logError("compte.suppression", failed, user.id);
    return { error: "Vos fichiers n'ont pas pu être effacés. Réessayez." };
  }
  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) {
    await logError("compte.suppression", error, user.id);
    return { error: "Suppression incomplète. Réessayez." };
  }
  await userDb.auth.signOut({ scope: "local" });
  redirect("/?compte=supprime");
}
