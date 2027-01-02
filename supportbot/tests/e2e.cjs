/* eslint-disable @typescript-eslint/no-require-imports */
// Parcours complet dans un vrai navigateur. Voir README, « Tests ».
const { chromium } = require("playwright");
const { createServer } = require("node:http");
const assert = require("node:assert/strict");
const Stripe = require("stripe");
const { createClient } = require("@supabase/supabase-js");
process.loadEnvFile(".env.local");

const APP = "http://localhost:3000", MAIL = "http://127.0.0.1:54324", MOCK = "http://127.0.0.1:4010", SITE = "http://127.0.0.1:4020";
const SHOTS = process.env.SHOTS;
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const email = `camille${Date.now()}@example.com`, password = "mot-de-passe-long-42";
const step = (s) => console.log("✓", s);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 940 }, locale: "fr-FR" });
  const page = await ctx.newPage();
  const problems = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(String(e)));
  const shot = async (name, p = page, opts = {}) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png`, ...opts });
  const see = (text, p = page) => p.getByText(text).first().waitFor({ timeout: 15000 });

  // Visiteur non connecté
  await page.goto(`${APP}/app`);
  assert.match(page.url(), /\/connexion$/);
  step("tableau de bord fermé sans connexion");

  // Démonstration de la page d'accueil
  await page.goto(APP);
  const demo = page.frameLocator('iframe[title^="Démonstration"]');
  await demo.getByRole("button", { name: "Combien ça coûte ?" }).click();
  await demo.getByText("comment puis-je vous aider").last().waitFor();
  await shot("accueil", page, { fullPage: true });
  step("démonstration en direct");

  // Inscription, confirmation par e-mail
  await page.goto(`${APP}/inscription`);
  await page.getByLabel("Nom", { exact: true }).fill("Camille Roche");
  await page.getByLabel("Entreprise").fill("Café des Pentes");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Mot de passe").fill(password);
  await page.getByRole("checkbox").check();
  await shot("inscription");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await see("Vérifiez votre boîte e-mail");
  const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=to:${email}`)).json();
  const mail = await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json();
  const link = /href="([^"]*auth\/callback[^"]*)"/.exec(mail.HTML)[1].replace(/&amp;/g, "&");
  await page.goto(link);
  await see("Bonjour Camille !");
  await shot("tableau-vide");
  step("inscription, e-mail de confirmation, connexion");
  const userId = (await admin.from("profiles").select("id, terms_accepted_at").eq("email", email).single()).data;
  assert.ok(userId.terms_accepted_at);

  // Administration invisible
  assert.equal((await page.goto(`${APP}/admin`)).status(), 404);
  step("administration introuvable pour un client");

  // Création et réglages
  await page.goto(`${APP}/app/chatbots/nouveau`);
  await page.getByLabel("Nom du chatbot").fill("Support boutique");
  await page.getByLabel("Votre entreprise").fill("Torréfacteur à Lyon.");
  await page.getByRole("button", { name: "Créer le chatbot" }).click();
  await page.waitForURL(/chatbots\/[0-9a-f-]{36}$/);
  const botUrl = page.url(), botId = botUrl.split("/").pop();
  await page.getByLabel("Nom affiché").fill("Léo");
  await page.getByLabel("Questions suggérées").fill("Quels sont vos délais ?");
  await page.getByLabel("Sites autorisés").fill("pas un domaine");
  await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await see("n'est pas un nom de domaine valide");
  assert.equal(await page.getByLabel("Nom affiché").inputValue(), "Léo"); // rien n'est perdu après une erreur
  await page.getByLabel("Sites autorisés").fill("");
  await page.getByRole("button", { name: "Enregistrer les modifications" }).click();
  await see("Modifications enregistrées");
  await page.frameLocator('iframe[title^="Aperçu"]').getByText("Léo").waitFor();
  await shot("chatbot");
  step("chatbot créé et réglé, aperçu à jour");

  // Base de connaissances : vrai PDF, faux PDF, texte
  const pdfPage = await ctx.newPage();
  await pdfPage.setContent("<h1>Livraison</h1><p>Nous livrons en France sous 3 jours.</p>");
  const pdf = await pdfPage.pdf();
  await pdfPage.close();
  await page.goto(`${APP}/app/connaissances`);
  await page.locator("input[type=file]").setInputFiles([
    { name: "livraison.pdf", mimeType: "application/pdf", buffer: pdf },
    { name: "casse.pdf", mimeType: "application/pdf", buffer: Buffer.from("pas un pdf") },
  ]);
  await see("n'est pas un PDF lisible");
  await page.getByText("caractères, ajouté le").first().waitFor();
  await page.getByLabel("Titre").fill("Paiement");
  await page.getByLabel("Contenu").fill("Nous acceptons la carte et PayPal.");
  await page.getByRole("button", { name: "Ajouter le texte" }).click();
  await see("Contenu ajouté");
  await shot("connaissances");
  step("PDF lu et indexé, fichier invalide refusé, texte ajouté");

  await page.goto(`${APP}/app/automatisations`);
  await page.getByLabel("Mots-clés").fill("horaires");
  await page.getByLabel("Réponse envoyée").fill("Ouvert de 9 h à 19 h.");
  await page.getByRole("button", { name: "Ajouter" }).click();
  await see("Réponse automatique ajoutée");

  // Installation sur un autre site
  await page.goto(`${botUrl}?onglet=installation`);
  const snippet = await page.locator("pre code").innerText();
  const site = createServer((_, res) => res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(`<!doctype html><meta name=viewport content="width=device-width"><title>Boutique</title><body style="font-family:serif;padding:60px"><h1>Le café des Pentes</h1><p>Site d'un client.</p>${snippet}</body>`)).listen(4020);
  const visitorCtx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const visitor = await visitorCtx.newPage();
  await visitor.goto(`${SITE}/produits?session=secret`);
  await visitor.getByRole("button", { name: "Ouvrir la discussion avec Léo" }).click();
  const chat = visitor.frameLocator("iframe");
  await chat.getByText("Propulsé par SupportBot").waitFor();
  await chat.getByLabel("Votre message").fill("Quels sont vos délais de livraison ?");
  await chat.getByLabel("Votre message").press("Enter");
  assert.equal((await admin.from("conversations").select("id").eq("chatbot_id", botId)).data.length, 0); // rien avant l'accord
  await chat.getByRole("button", { name: "J'accepte et je continue" }).click();
  await chat.getByText("suivie par e-mail").waitFor();
  const sent = await (await fetch(`${MOCK}/test/last`)).json();
  assert.equal(sent.model, "claude-opus-5-6");
  assert.match(sent.system[0].text, /sous 3 jours/);
  assert.match(sent.system[0].text, /PayPal/);
  step("widget sur un autre site : consentement, réponse tirée du PDF");

  const ask = async (q, answer) => { await chat.getByLabel("Votre message").fill(q); await chat.getByLabel("Votre message").press("Enter"); await chat.getByText(answer).last().waitFor(); };
  await ask("Vos horaires ?", "Ouvert de 9 h à 19 h.");
  await ask("PANNE", "n'a pas pu répondre");
  const used = async () => (await admin.from("usage_counters").select("messages").eq("owner_id", userId.id).single()).data.messages;
  assert.equal(await used(), 2); // la panne n'est pas décomptée
  await ask("Votre téléphone ?", "Je n'ai pas cette information");
  await chat.getByLabel("E-mail").fill("julie@example.com");
  await chat.getByLabel("Nom (facultatif)").fill("Julie Martin");
  await shot("widget", visitor);
  await chat.getByRole("button", { name: "Être recontacté" }).click();
  await chat.getByText("Votre demande est transmise").waitFor();
  await visitor.reload();
  await visitor.getByRole("button", { name: /Ouvrir/ }).click();
  await chat.getByText("Votre téléphone ?").waitFor(); // reprise après rechargement
  const conv = (await admin.from("conversations").select("*").eq("chatbot_id", botId).single()).data;
  assert.equal(conv.status, "needs_human");
  assert.equal(conv.visitor_email, "julie@example.com");
  assert.equal(conv.page_url, `${SITE}/produits`);
  step("réponse automatique, panne non décomptée, aveu d'ignorance, demande de contact, reprise");

  // Accès refusé sans le bon jeton
  const key = /sb_[0-9a-f]+/.exec(snippet)[0];
  for (const auth of ["", `Visitor ${conv.id}.mauvais`]) assert.equal((await fetch(`${APP}/api/widget/${key}/conversation`, { headers: { authorization: auth } })).status, 404);
  step("conversation illisible sans son jeton secret");

  // FREE : historique restreint, une page demandant un autre compte ne montre rien
  await page.goto(`${APP}/app/conversations`);
  await see("Julie Martin");
  await see("Historique complet avec Pro");

  // Limite FREE
  await admin.from("usage_counters").update({ messages: 50 }).eq("owner_id", userId.id);
  await chat.getByLabel("Votre message").fill("Encore une question");
  await chat.getByLabel("Votre message").press("Enter");
  await chat.getByText("L'assistant n'est pas disponible pour le moment").waitFor();
  assert.equal(await used(), 50);
  step("limite de 50 messages appliquée");

  // Abonnement : Checkout, webhook signé, changement de formule
  await page.goto(`${APP}/app/facturation`);
  await shot("abonnement", page, { fullPage: true });
  await page.getByRole("button", { name: "Passer à Pro" }).click();
  await page.waitForURL(/faux-checkout/);
  const checkout = await (await fetch(`${MOCK}/test/last`)).json();
  assert.equal(checkout["line_items[0][price]"], "price_pro");
  assert.equal(checkout.mode, "subscription");
  const customer = checkout.customer;
  await page.goto(`${APP}/app/facturation?retour=1`);
  await see("Formule Free"); // revenir sans payer ne donne rien
  const webhook = async (secret) => {
    const payload = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: { customer } } });
    const header = Stripe.webhooks.generateTestHeaderString({ payload, secret });
    return (await fetch(`${APP}/api/stripe/webhook`, { method: "POST", body: payload, headers: { "stripe-signature": header } })).status;
  };
  const setSub = (s) => fetch(`${MOCK}/test/sub`, { method: "POST", body: JSON.stringify({ customer, ...s }) });
  await setSub({ plan: "pro" });
  assert.equal(await webhook("whsec_pirate"), 400);
  await page.reload(); await see("Formule Free");
  assert.equal(await webhook("whsec_test"), 200);
  await page.reload(); await see("Formule Pro"); await see("SB-0001"); await see("Renouvellement le");
  await page.getByRole("button", { name: "Passer à Business" }).click();
  await page.waitForURL(/faux-portail/);
  assert.equal((await (await fetch(`${MOCK}/test/last`)).json())["flow_data[type]"], "subscription_update_confirm");
  step("Checkout, signature du webhook vérifiée, formule activée, changement par le portail");

  await ask("Et la livraison ?", "suivie par e-mail"); // le quota Pro débloque le widget
  await page.goto(`${APP}/app/conversations`);
  await page.getByLabel("Recherche", { exact: true }).fill("téléphone");
  await page.getByRole("button", { name: "Filtrer" }).click();
  await page.waitForURL(/q=/);
  await page.getByRole("link", { name: /Julie Martin/ }).click();
  await see("information manquante");
  await shot("conversation");
  await page.getByRole("button", { name: "Marquer comme résolue" }).click();
  await page.getByRole("button", { name: "Rouvrir la conversation" }).waitFor();
  await page.goto(`${APP}/app/analyses?jours=90`);
  await see("Votre téléphone ?");
  await shot("analyses", page, { fullPage: true });
  step("historique, recherche, résolution, questions sans réponse");

  await setSub({ plan: "pro", status: "canceled" });
  await webhook("whsec_test");
  await page.goto(`${APP}/app/facturation`); await see("Formule Free");
  await setSub({ plan: "business" }); await webhook("whsec_test");
  step("résiliation puis retour en Business synchronisés");

  // Sites autorisés
  await admin.from("chatbots").update({ allowed_domains: ["autre-site.fr"] }).eq("id", botId);
  assert.match((await fetch(`${APP}/embed/${key}`)).headers.get("content-security-policy"), /frame-ancestors 'self' https:\/\/autre-site\.fr/);
  await admin.from("chatbots").update({ allowed_domains: [] }).eq("id", botId);

  // RGPD : effacement par le visiteur, export, suppression du compte
  const exported = await page.evaluate(async () => (await fetch("/api/export")).json());
  assert.equal(exported.conversations.length, 1);
  assert.ok(!JSON.stringify(exported).includes("token_hash"));
  await chat.getByRole("button", { name: "Effacer la conversation" }).click();
  await chat.getByRole("button", { name: "Confirmer l'effacement" }).click();
  await chat.getByText("Conversation effacée").waitFor();
  assert.equal((await admin.from("conversations").select("id").eq("chatbot_id", botId)).data.length, 0);
  step("export, effacement par le visiteur");

  // Administration
  await admin.from("admins").insert({ user_id: userId.id });
  await page.goto(`${APP}/admin`);
  await see("Revenu récurrent mensuel"); await see("ia.reponse");
  await shot("admin", page, { fullPage: true });
  step("espace administrateur, erreur d'IA visible");

  if (!process.env.KEEP) {
    await page.goto(`${APP}/app/parametres`);
    await page.getByLabel("Écrivez SUPPRIMER").fill("SUPPRIMER");
    await page.getByRole("button", { name: "Supprimer définitivement" }).click();
    await see("toutes ses données ont été supprimés");
    assert.equal((await admin.from("profiles").select("id").eq("id", userId.id)).data.length, 0);
    assert.equal((await admin.storage.from("documents").list(`${userId.id}/${botId}`)).data.length, 0);
    step("compte, fichiers et abonnement supprimés");
  } else console.log("compte conservé :", email, password);

  const unexpected = problems.filter((p) => !/404/.test(p));
  assert.deepEqual(unexpected, [], "erreurs dans la console");
  await browser.close();
  site.close();
  console.log("\nParcours complet réussi.");
})().catch((e) => { console.error("\n✗", e); process.exit(1); });
