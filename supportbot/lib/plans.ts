// Présentation des formules. Les limites réellement appliquées sont dans la table
// `plans` de la base ; tests/plans.test.ts vérifie que les deux concordent.
export type PlanId = "free" | "pro" | "business";

export type Plan = {
  id: PlanId;
  name: string;
  priceCents: number;
  maxChatbots: number;
  maxMessages: number;
  hasHistory: boolean;
  hasAdvancedStats: boolean;
  tagline: string;
  features: string[];
};

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: "free", name: "Free", priceCents: 0, maxChatbots: 1, maxMessages: 50, hasHistory: false, hasAdvancedStats: false,
    tagline: "Pour essayer sur votre site",
    features: ["Personnalisation limitée : 4 couleurs", "Documents PDF et textes", "Demandes de contact des visiteurs", "Mention « Propulsé par SupportBot »"],
  },
  pro: {
    id: "pro", name: "Pro", priceCents: 1999, maxChatbots: 3, maxMessages: 2000, hasHistory: true, hasAdvancedStats: true,
    tagline: "Pour un support qui tourne tous les jours",
    features: ["Personnalisation complète : couleur libre et logo", "Historique de toutes les conversations", "Statistiques avancées et questions sans réponse"],
  },
  business: {
    id: "business", name: "Business", priceCents: 4999, maxChatbots: 10, maxMessages: 10000, hasHistory: true, hasAdvancedStats: true,
    tagline: "Pour plusieurs sites ou plusieurs marques",
    features: ["Toutes les fonctionnalités Pro", "Personnalisation avancée : sans mention SupportBot, position au choix", "Support prioritaire"],
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "pro", "business"];
export const FREE_COLORS = ["#5b34f0", "#14111f", "#0f7a55", "#b3261e"];

export const isPaidPlan = (v: unknown): v is "pro" | "business" => v === "pro" || v === "business";

/** Apparence réellement servie : les options hors formule sont ignorées, sans être effacées. */
export function effectiveAppearance(
  bot: { color: string; logo_path: string | null; position: string; hide_branding: boolean },
  plan: PlanId,
) {
  return {
    color: plan === "free" && !FREE_COLORS.includes(bot.color) ? FREE_COLORS[0] : bot.color,
    logoPath: plan === "free" ? null : bot.logo_path,
    position: plan === "business" ? bot.position : "right",
    branding: !(plan === "business" && bot.hide_branding),
  };
}
