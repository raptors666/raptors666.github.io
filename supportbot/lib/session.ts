import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { adminClient, userClient } from "./supabase/server";
import { PLANS, type PlanId } from "./plans";

export const getUser = cache(async () => {
  const db = await userClient();
  const { data } = await db.auth.getUser();
  return data.user;
});

/** Compte connecté, formule effective et usage du mois. Redirige vers la connexion sinon. */
export const requireAccount = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/connexion");
  const db = await userClient();
  const [profile, plan, period, subscription, admin] = await Promise.all([
    db.from("profiles").select("*").eq("id", user.id).single(),
    db.rpc("my_plan"),
    db.rpc("current_period"),
    db.from("subscriptions").select("*").maybeSingle(),
    isAdmin(user.id),
  ]);
  if (profile.error) throw profile.error;
  if (plan.error) throw plan.error;
  const usage = await db.from("usage_counters").select("messages").eq("period", period.data!).maybeSingle();
  return {
    user,
    db,
    profile: profile.data,
    plan: PLANS[plan.data!.id as PlanId],
    subscription: subscription.data,
    messagesUsed: usage.data?.messages ?? 0,
    isAdmin: admin,
  };
});

export async function isAdmin(userId: string) {
  const { data } = await adminClient().from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

/** 404 et non 403 : l'existence de l'espace administrateur n'est pas révélée. */
export async function requireAdmin() {
  const user = await getUser();
  if (!user) redirect("/connexion");
  if (!(await isAdmin(user.id))) notFound();
  return user;
}
