"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/client";
import { appUrl } from "@/lib/env";
import { logError } from "@/lib/errors";
import { allow, clientId } from "@/lib/http";
import { userClient } from "@/lib/supabase/server";

const email = z.email("Cette adresse e-mail n'est pas valide.").trim().max(200);
const password = z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères.").max(72, "Le mot de passe est limité à 72 caractères.");
const first = (e: z.ZodError) => ({ error: e.issues[0].message });
const DOWN = { error: "Le service est momentanément indisponible. Réessayez dans un instant." };

/** Toutes les demandes partent du serveur : la limite par visiteur se fait donc ici. */
async function limited(kind: string, max: number, seconds: number) {
  return !(await allow(`auth:${kind}:${clientId(await headers())}`, max, seconds));
}
const TOO_MANY = { error: "Trop de tentatives. Patientez quelques minutes." };

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1, "Saisissez votre mot de passe.") }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return first(parsed.error);
  let error;
  try {
    if (await limited("signin", 10, 300)) return TOO_MANY;
    ({ error } = await (await userClient()).auth.signInWithPassword(parsed.data));
  } catch (e) {
    await logError("auth.connexion", e);
    return DOWN;
  }
  if (error?.code === "email_not_confirmed") return { error: "Confirmez d'abord votre adresse avec le lien reçu par e-mail." };
  if (error?.code === "invalid_credentials") return { error: "E-mail ou mot de passe incorrect." };
  if (error) {
    await logError("auth.connexion", error);
    return DOWN;
  }
  redirect("/app");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({
    full_name: z.string().trim().min(1, "Indiquez votre nom.").max(120),
    company_name: z.string().trim().max(120),
    email, password,
    terms: z.literal("on", "Acceptez les conditions pour créer votre compte."),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return first(parsed.error);
  const { full_name, company_name } = parsed.data;
  let result;
  try {
    if (await limited("signup", 5, 3600)) return TOO_MANY;
    result = await (await userClient()).auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { data: { full_name, company_name, terms_accepted: "true" }, emailRedirectTo: `${appUrl()}/auth/callback` },
    });
  } catch (e) {
    await logError("auth.inscription", e);
    return DOWN;
  }
  if (result.error?.code === "weak_password") return { error: "Ce mot de passe est trop facile à deviner. Choisissez-en un autre." };
  if (result.error && result.error.code !== "user_already_exists") {
    await logError("auth.inscription", result.error);
    return DOWN;
  }
  if (result.data.session) redirect("/app");
  return { ok: "Vérifiez votre boîte e-mail : un lien de confirmation vous attend. Si vous avez déjà un compte, connectez-vous." };
}

export async function signOut() {
  await (await userClient()).auth.signOut({ scope: "local" });
  redirect("/");
}

export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return first(parsed.error);
  try {
    if (await limited("forgot", 5, 3600)) return TOO_MANY;
    const { error } = await (await userClient()).auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${appUrl()}/auth/callback?suite=mot-de-passe`,
    });
    if (error) await logError("auth.mot-de-passe", error);
  } catch (e) {
    await logError("auth.mot-de-passe", e);
    return DOWN;
  }
  // Même réponse que le compte existe ou non.
  return { ok: "Si un compte existe avec cette adresse, un lien vient d'être envoyé." };
}

export async function updatePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return first(parsed.error);
  const db = await userClient();
  const { error } = await db.auth.updateUser({ password: parsed.data.password });
  if (error?.code === "same_password") return { error: "Choisissez un mot de passe différent de l'ancien." };
  if (error) return { error: "Mot de passe non modifié. Demandez un nouveau lien, puis réessayez." };
  await db.auth.signOut({ scope: "others" });
  return { ok: "Mot de passe modifié. Vos autres appareils ont été déconnectés." };
}
