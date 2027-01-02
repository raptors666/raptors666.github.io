import { describe, expect, it } from "vitest";
import { buildSystem, TagFilter, toMessages } from "@/lib/ai";
import { matchAutoReply } from "@/lib/auto-reply";
import { frameAncestors, parseDomain } from "@/lib/chatbots";
import { chunkText } from "@/lib/knowledge";
import { effectiveAppearance } from "@/lib/plans";

const run = (parts: string[]) => {
  const f = new TagFilter();
  return { text: parts.map((p) => f.push(p)).join("") + f.flush(), reason: f.reason };
};

describe("étiquette de transmission", () => {
  it("est retirée même découpée en morceaux", () =>
    expect(run(["[", "[inc", "onnu]]", "\n", "Je n'ai pas", " cette information."])).toEqual({ text: "Je n'ai pas cette information.", reason: "unknown_answer" }));
  it("laisse passer une réponse normale", () => expect(run(["Bon", "jour"])).toEqual({ text: "Bonjour", reason: null }));
  it("ne perd pas un texte qui commence par un crochet", () => expect(run(["[", "1] Oui"])).toEqual({ text: "[1] Oui", reason: null }));
  it("rend un début d'étiquette jamais terminé", () => expect(run(["[[inc"])).toEqual({ text: "[[inc", reason: null }));
  it("étiquette seule : raison connue, aucun texte", () => expect(run(["[[humain]]\n"])).toEqual({ text: "", reason: "visitor_request" }));
});

describe("historique envoyé au modèle", () => {
  it("commence par le visiteur et garde 20 messages", () => {
    const turns = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 ? "assistant" as const : "visitor" as const, content: String(i) }));
    const messages = toMessages(turns);
    expect(messages[0].role).toBe("user");
    expect(messages.at(-1)).toEqual({ role: "user", content: "30" });
    expect(messages.length).toBeLessThanOrEqual(20);
  });
});

describe("consigne système", () => {
  const bot = { assistant_name: "Léa", personality: "concis", instructions: "", company_info: "Café" };
  it("met en cache la partie stable seulement quand la base est cherchée", () => {
    const [stable, extracts] = buildSystem(bot, { mode: "search", passages: [{ title: "FAQ", content: "Livraison 3 jours" }] });
    expect(stable.cache_control).toBeTruthy();
    expect(stable.text).not.toContain("Livraison");
    expect(extracts.cache_control).toBeUndefined();
    expect(extracts.text).toContain("Livraison 3 jours");
  });
});

describe("réponses automatiques", () => {
  const replies = [{ keywords: ["horaires", "heures d'ouverture"], id: 1 }, { keywords: ["prix"], id: 2 }];
  it("ignore accents, casse et ponctuation", () => expect(matchAutoReply("Vos HORAIRES ?", replies)?.id).toBe(1));
  it("reconnaît une expression", () => expect(matchAutoReply("quelles heures d’ouverture svp", replies)?.id).toBe(1));
  it("ne déclenche pas sur un morceau de mot", () => expect(matchAutoReply("une entreprise", [{ keywords: ["prise"] }])).toBeUndefined());
});

describe("découpage", () => {
  it("ne perd aucun mot et respecte la taille", () => {
    const text = Array.from({ length: 900 }, (_, i) => `mot${i}${i % 12 === 11 ? "." : ""}`).join(" ");
    const chunks = chunkText(text);
    expect(chunks.every((c) => c.length <= 1200)).toBe(true);
    expect(chunks.join(" ").split(/\s+/)).toEqual(text.split(/\s+/));
  });
  it("coupe un bloc sans espace", () => expect(chunkText("x".repeat(3000)).join("")).toHaveLength(3000));
});

describe("domaines autorisés", () => {
  it("nettoie une adresse", () => expect(parseDomain("https://www.Exemple.fr/contact")).toBe("www.exemple.fr"));
  it("refuse une injection dans l'en-tête CSP", () => expect(parseDomain("a.fr; script-src *")).toBeNull());
  it("liste vide : tous les sites", () => expect(frameAncestors([])).toBe("*"));
  it("limite aux domaines choisis", () => expect(frameAncestors(["a.fr"])).toBe("'self' https://a.fr https://*.a.fr http://a.fr"));
});

describe("apparence selon la formule", () => {
  const bot = { color: "#ff00ff", logo_path: "x.png", position: "left", hide_branding: true };
  it("free", () => expect(effectiveAppearance(bot, "free")).toEqual({ color: "#5b34f0", logoPath: null, position: "right", branding: true }));
  it("pro", () => expect(effectiveAppearance(bot, "pro")).toEqual({ color: "#ff00ff", logoPath: "x.png", position: "right", branding: true }));
  it("business", () => expect(effectiveAppearance(bot, "business")).toEqual({ color: "#ff00ff", logoPath: "x.png", position: "left", branding: false }));
});
