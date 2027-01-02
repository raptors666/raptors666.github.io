import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { appUrl } from "@/lib/env";
import { userClient } from "@/lib/supabase/server";

/** Retour des e-mails de confirmation et de réinitialisation du mot de passe. */
export async function GET(req: Request) {
  const { searchParams: q } = new URL(req.url);
  const recovery = q.get("type") === "recovery" || q.get("suite") === "mot-de-passe";
  const db = await userClient();
  const tokenHash = q.get("token_hash");
  const code = q.get("code");
  const { error } = tokenHash
    ? await db.auth.verifyOtp({ token_hash: tokenHash, type: (q.get("type") ?? "email") as EmailOtpType })
    : code
      ? await db.auth.exchangeCodeForSession(code)
      : { error: new Error("lien incomplet") };
  const target = error ? "/connexion?message=lien" : recovery ? "/nouveau-mot-de-passe" : "/app";
  return NextResponse.redirect(`${appUrl()}${target}`);
}
