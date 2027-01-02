import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Renouvelle la session et écarte les visiteurs non connectés. Chaque page revérifie l'accès elle-même. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;
  const db = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, httpOnly: true });
      },
    },
  });
  const { data } = await db.auth.getUser();
  if (!data.user) return NextResponse.redirect(new URL("/connexion", request.url));
  return response;
}

export const config = { matcher: ["/app/:path*", "/admin/:path*"] };
