import { logError } from "@/lib/errors";
import { adminClient } from "@/lib/supabase/server";

/** Appelé chaque nuit par Vercel Cron (vercel.json). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Non autorisé", { status: 401 });
  const { data, error } = await adminClient().rpc("purge_expired_data");
  if (error) {
    await logError("cron.purge", error.message);
    return new Response("Échec", { status: 500 });
  }
  return Response.json(data);
}
