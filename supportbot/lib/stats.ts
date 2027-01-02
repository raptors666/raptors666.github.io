import "server-only";
import type { requireAccount } from "./session";

type Sums = { conversations: number; answered: number; resolved: number; handed: number; received: number; replies: number };
export type Stats = {
  current: Sums; previous: Sums; total_conversations: number; needs_human: number; daily: (Sums & { day: string })[];
};
export const RANGES = [7, 30, 90, 365] as const;
export const RANGE_LABELS: Record<number, string> = { 7: "7 j", 30: "30 j", 90: "90 j", 365: "1 an" };

export async function loadStats(db: Awaited<ReturnType<typeof requireAccount>>["db"], days: number, chatbot?: string) {
  const { data, error } = await db.rpc("dashboard_stats", { p_days: days, p_chatbot: chatbot });
  if (error) throw error;
  return data as unknown as Stats;
}
export const readRange = (value: string | undefined, advanced: boolean) =>
  advanced && RANGES.includes(Number(value) as 7) ? Number(value) : 7;
