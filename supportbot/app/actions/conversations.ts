"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/client";
import { requireAccount } from "@/lib/session";

export async function setStatus(id: string, status: "resolved" | "needs_human"): Promise<FormState> {
  const { db } = await requireAccount();
  if (!["resolved", "needs_human"].includes(status)) return { error: "État inconnu." };
  const { error } = await db.from("conversations").update({ status }).eq("id", id);
  if (error) return { error: "Modification impossible. Réessayez." };
  revalidatePath("/app", "layout");
  return null;
}

export async function deleteConversation(id: string): Promise<FormState> {
  const { db } = await requireAccount();
  const { error } = await db.from("conversations").delete().eq("id", id);
  if (error) return { error: "Suppression impossible. Réessayez." };
  revalidatePath("/app", "layout");
  redirect("/app/conversations");
}
