import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { required } from "@/lib/env";
import type { Database } from "./types";

/** Client qui agit au nom de l'utilisateur connecté : les règles RLS s'appliquent. */
export async function userClient() {
  const store = await cookies();
  return createServerClient<Database>(required("SUPABASE_URL"), required("SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, { ...options, httpOnly: true });
        } catch {
          // Composant serveur : les cookies y sont en lecture seule, proxy.ts s'en charge.
        }
      },
    },
  });
}

/** Client serveur qui contourne RLS. Toujours filtrer par propriétaire avant de l'utiliser. */
export const adminClient = () =>
  createClient<Database>(required("SUPABASE_URL"), required("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
