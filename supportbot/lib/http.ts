import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { required } from "./env";
import { adminClient } from "./supabase/server";

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(24).toString("base64url");
export const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Adresse IP rendue anonyme : elle ne sert qu'à limiter le débit et disparaît sous deux jours. */
export function clientId(headers: Headers) {
  const ip = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "inconnue";
  return createHmac("sha256", required("SUPABASE_SECRET_KEY")).update(ip).digest("hex").slice(0, 24);
}

export async function allow(key: string, max: number, windowSeconds: number) {
  const { data, error } = await adminClient().rpc("hit_rate_limit", { p_key: key, p_max: max, p_window_seconds: windowSeconds });
  if (error) throw error;
  return data;
}

export const problem = (status: number, code: string, message: string) => Response.json({ code, message }, { status });
