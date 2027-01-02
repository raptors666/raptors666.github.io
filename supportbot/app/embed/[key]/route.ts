import { frameAncestors, demoConfig, isOwnerPreview, loadBot, publicConfig } from "@/lib/chatbots";
import { DEMO_KEY } from "@/lib/demo-bot";
import { required } from "@/lib/env";

const escapeAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Page minimale affichée dans l'iframe : ni React ni cookies, pour rester légère chez le client. */
export async function GET(req: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const url = new URL(req.url);
  let config: ReturnType<typeof publicConfig> & { preview?: boolean };
  let ancestors = "'self'";
  if (key === DEMO_KEY) config = demoConfig();
  else {
    const loaded = await loadBot(key);
    if (!loaded) return new Response("Chatbot introuvable", { status: 404 });
    const preview = await isOwnerPreview(loaded, url.searchParams.has("apercu"));
    config = { ...publicConfig(loaded), preview };
    if (preview) config.available = true;
    else ancestors = frameAncestors(loaded.bot.allowed_domains);
  }
  const theme = url.searchParams.get("theme");
  const html = `<!doctype html>
<html lang="fr"${theme === "dark" || theme === "light" ? ` data-theme="${theme}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeAttr(config.name)}</title>
<link rel="stylesheet" href="/embed.css">
</head>
<body><div id="app" data-config="${escapeAttr(JSON.stringify(config))}"></div><script src="/embed.js"></script></body>
</html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; ` +
        `img-src 'self' ${new URL(required("SUPABASE_URL")).origin}; base-uri 'none'; form-action 'none'; frame-ancestors ${ancestors}`,
    },
  });
}
