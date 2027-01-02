import { loadBot, publicConfig } from "@/lib/chatbots";

const cors = { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" };

/** Lu par widget.js depuis le site du client pour dessiner la bulle. Uniquement des données publiques. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string }> }) {
  const loaded = await loadBot((await params).key);
  if (!loaded) return Response.json({ available: false }, { status: 404, headers: cors });
  const { available, color, position, name, logo } = publicConfig(loaded);
  return Response.json({ available, color, position, name, logo }, { headers: cors });
}
