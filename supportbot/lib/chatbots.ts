import "server-only";
import { required } from "./env";
import { DEMO_KEY, demoBot } from "./demo-bot";
import { effectiveAppearance, FREE_COLORS, type PlanId } from "./plans";
import { getUser } from "./session";
import { adminClient } from "./supabase/server";

export const logoUrl = (path: string | null) =>
  path ? `${required("SUPABASE_URL")}/storage/v1/object/public/logos/${path}` : null;

/** Charge un chatbot par sa clé publique, avec sa formule. `available` : peut répondre maintenant. */
export async function loadBot(key: string) {
  const db = adminClient();
  const { data: bot, error } = await db.from("chatbots").select("*").eq("public_key", key).maybeSingle();
  if (error) throw error;
  if (!bot) return null;
  const [plan, inPlan] = await Promise.all([
    db.rpc("plan_of", { p_owner: bot.owner_id }),
    db.rpc("chatbot_in_plan", { p_chatbot: bot.id }),
  ]);
  if (plan.error) throw plan.error;
  if (inPlan.error) throw inPlan.error;
  return { bot, plan: plan.data!.id as PlanId, available: bot.is_active && Boolean(inPlan.data) };
}

export type LoadedBot = NonNullable<Awaited<ReturnType<typeof loadBot>>>;

/** Le propriétaire peut essayer son chatbot depuis le tableau de bord, même désactivé. */
export async function isOwnerPreview(loaded: LoadedBot, requested: boolean) {
  return requested && (await getUser())?.id === loaded.bot.owner_id;
}

export function publicConfig({ bot, plan, available }: LoadedBot) {
  const look = effectiveAppearance(bot, plan);
  return {
    key: bot.public_key,
    available,
    name: bot.assistant_name,
    welcome: bot.welcome_message,
    suggestions: bot.suggested_questions,
    color: look.color,
    logo: logoUrl(look.logoPath),
    position: look.position,
    branding: look.branding,
    contactEmail: bot.contact_email,
    privacyUrl: bot.privacy_url,
    demo: false,
  };
}

export const demoConfig = () => ({
  key: DEMO_KEY, available: true, name: demoBot.assistant_name, welcome: demoBot.welcome_message,
  suggestions: demoBot.suggested_questions, color: FREE_COLORS[0], logo: null, position: "right",
  branding: false, contactEmail: "", privacyUrl: "/confidentialite", demo: true,
});

const DOMAIN = /^(?:localhost|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})(?::\d{1,5})?$/;
/** « https://www.Exemple.fr/page » devient « www.exemple.fr » ; null si ce n'est pas un domaine. */
export function parseDomain(input: string): string | null {
  const host = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "");
  return DOMAIN.test(host) ? host : null;
}

/** Sites autorisés à afficher la fenêtre de discussion. Liste vide : tous. */
export const frameAncestors = (domains: string[]) =>
  domains.length
    ? ["'self'", ...domains.flatMap((d) => (d.startsWith("localhost") ? [`http://${d}`] : [`https://${d}`, `https://*.${d}`, `http://${d}`]))].join(" ")
    : "*";
