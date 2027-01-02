/* Fenêtre de discussion, affichée dans l'iframe /embed/<clé>.
   Tout texte venant du serveur est inséré avec textContent : jamais de HTML. */
(() => {
  "use strict";
  const app = document.getElementById("app");
  const config = JSON.parse(app.dataset.config);
  const api = `/api/widget/${encodeURIComponent(config.key)}`;
  const storageKey = `supportbot:${config.key}`;
  const pageUrl = new URLSearchParams(location.search).get("page") || undefined;

  // ------------------------------------------------------------- Outils
  const el = (tag, props = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null) continue;
      if (k in node && k !== "form") node[k] = v;
      else node.setAttribute(k, v);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  };
  const icon = (path) => {
    const t = document.createElement("template");
    t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    return t.content.firstChild;
  };
  const ROBOT = '<path d="M12 2.5V6"/><path d="M7 6h10a3.5 3.5 0 0 1 3.5 3.5v5.5a3.5 3.5 0 0 1-3.5 3.5h-5.5l-4.5 3.5V18.5A3.5 3.5 0 0 1 3.5 15V9.5A3.5 3.5 0 0 1 7 6Z"/><path d="M9.2 11v2.2M14.8 11v2.2"/>';

  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const light = luminance(config.color);
  const root = document.documentElement.style;
  root.setProperty("--accent", config.color);
  root.setProperty("--on-accent", light > 0.4 ? "#0b0d12" : "#ffffff");
  // Une couleur trop claire ou trop sombre ne se verrait pas comme contour de focus.
  root.setProperty("--focus", light > 0.03 && light < 0.5 ? config.color : "var(--muted)");

  // Le stockage peut être bloqué dans une iframe : la conversation vit alors le temps de la page.
  const store = {
    read() { try { return JSON.parse(localStorage.getItem(storageKey)); } catch { return null; } },
    write(v) { try { localStorage.setItem(storageKey, JSON.stringify(v)); } catch {} },
    clear() { try { localStorage.removeItem(storageKey); } catch {} },
  };
  const persistent = !config.demo && !config.preview;
  let session = persistent ? store.read() : null; // { id, token }
  let consent = Boolean(session) || config.demo || config.preview;
  let history = [];
  let busy = false;

  const headers = () => ({
    "Content-Type": "application/json",
    ...(session && { Authorization: `Visitor ${session.id}.${session.token}` }),
  });
  const keep = (s) => { session = s; if (persistent) store.write(s); };

  // ------------------------------------------------------------- Mise en forme : gras, listes, liens
  function inline(text) {
    const out = [];
    const re = /\*\*(.+?)\*\*|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?])|([\w.+-]+@[\w-]+\.[\w.-]*\w)/g;
    let last = 0;
    for (const m of text.matchAll(re)) {
      if (m.index > last) out.push(text.slice(last, m.index));
      if (m[1]) out.push(el("strong", {}, ...inline(m[1])));
      else if (m[2]) out.push(el("a", { href: m[2], target: "_blank", rel: "noopener noreferrer nofollow" }, m[2]));
      else out.push(el("a", { href: `mailto:${m[3]}` }, m[3]));
      last = m.index + m[0].length;
    }
    out.push(text.slice(last));
    return out;
  }
  function render(target, text) {
    const nodes = [];
    let list = null;
    for (const line of text.split("\n")) {
      const item = line.match(/^\s*[-*•]\s+(.*)/);
      if (item) {
        if (!list) nodes.push((list = el("ul")));
        list.append(el("li", {}, ...inline(item[1])));
      } else {
        list = null;
        if (line.trim()) nodes.push(el("p", {}, ...inline(line)));
      }
    }
    target.replaceChildren(...nodes);
  }

  // ------------------------------------------------------------- Structure
  const log = el("div", { id: "log", role: "log", "aria-live": "polite" });
  const input = el("textarea", { rows: 1, maxLength: 2000, placeholder: "Écrivez votre question…", "aria-label": "Votre message" });
  const send = el("button", { className: "send", type: "submit", "aria-label": "Envoyer", disabled: true }, icon('<path d="M12 19V5M5 12l7-7 7 7"/>'));
  const composer = el("form", { className: "composer" }, input, send);
  const human = el("button", { type: "button" }, "Parler à un humain");
  const erase = el("button", { type: "button", hidden: true }, "Effacer la conversation");
  app.append(
    el("header", {},
      el("div", { className: "avatar" }, config.logo ? el("img", { src: config.logo, alt: "" }) : icon(ROBOT)),
      el("div", { className: "who" }, el("strong", {}, config.name), el("span", {}, config.preview ? "Aperçu : vos messages sont décomptés" : "Assistant virtuel (IA)")),
      window.parent !== window && !config.demo && !config.preview &&
        el("button", { className: "icon", type: "button", "aria-label": "Fermer", onclick: () => parent.postMessage("supportbot:close", "*") }, icon('<path d="M6 6l12 12M18 6 6 18"/>')),
    ),
    log, composer,
    el("footer", {}, !config.demo && human, erase,
      config.branding && el("a", { href: "/", target: "_blank", rel: "noopener" }, "Propulsé par SupportBot")),
  );

  const scroll = () => { log.scrollTop = log.scrollHeight; };
  const bubble = (role, text) => {
    const node = el("div", { className: `msg ${role === "visitor" ? "me" : "bot"}` });
    if (role === "visitor") node.textContent = text;
    else render(node, text);
    log.append(node);
    scroll();
    return node;
  };
  const note = (text, error) => {
    const node = el("p", { className: `note${error ? " err" : ""}`, role: error ? "alert" : null }, text);
    log.append(node);
    scroll();
    return node;
  };
  const refresh = () => {
    send.disabled = busy || !input.value.trim();
    erase.hidden = !session || config.preview;
  };

  // ------------------------------------------------------------- Consentement, recueilli avant tout envoi
  function askConsent(then) {
    if (consent) return then();
    log.querySelector(".consent")?.remove();
    const text = el("p", { style: "font-size:13.5px;color:var(--muted)" },
      "Une IA répond à vos messages. Ils sont enregistrés pour traiter votre demande, et vous pouvez les effacer à tout moment. ");
    if (config.privacyUrl) text.append(el("a", { href: config.privacyUrl, target: "_blank", rel: "noopener", style: "color:inherit" }, "Politique de confidentialité"));
    const ok = el("button", { className: "primary", type: "button", onclick: () => { consent = true; card.remove(); then(); } }, "J'accepte et je continue");
    const card = el("div", { className: "card consent" }, text, ok);
    log.append(card);
    scroll();
    ok.focus();
  }

  // ------------------------------------------------------------- Formulaire de contact
  function contactForm(message = "") {
    log.querySelector("form.card")?.remove();
    const name = el("input", { autocomplete: "name", maxLength: 120 });
    const email = el("input", { type: "email", autocomplete: "email", required: true, maxLength: 200 });
    const text = el("textarea", { maxLength: 2000, value: message });
    const submit = el("button", { className: "primary", type: "submit" }, "Être recontacté");
    const form = el("form", { className: "card" },
      el("strong", {}, "Laissez vos coordonnées"),
      el("label", {}, "Nom (facultatif)", name),
      el("label", {}, "E-mail", email),
      el("label", {}, "Votre demande", text),
      submit,
      config.contactEmail && el("p", { style: "font-size:13px;color:var(--muted)" }, "Ou écrivez à ", el("a", { href: `mailto:${config.contactEmail}`, style: "color:inherit" }, config.contactEmail)),
    );
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      askConsent(async () => {
        submit.disabled = true;
        try {
          const res = await fetch(`${api}/handoff`, {
            method: "POST", headers: headers(),
            body: JSON.stringify({ name: name.value, email: email.value, message: text.value, consent: true, preview: config.preview, pageUrl }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.message || "Envoi impossible. Réessayez.");
          if (data.conversation) keep(data.conversation);
          form.remove();
          note("Votre demande est transmise. Une personne de l'équipe vous répondra par e-mail.");
        } catch (err) {
          submit.disabled = false;
          note(err instanceof TypeError ? "Connexion perdue. Réessayez." : err.message, true);
        }
        refresh();
      });
    });
    log.append(form);
    scroll();
  }
  human.addEventListener("click", () => contactForm());

  erase.addEventListener("click", async () => {
    if (erase.dataset.sure !== "1") {
      erase.dataset.sure = "1";
      erase.textContent = "Confirmer l'effacement";
      setTimeout(() => { erase.dataset.sure = ""; erase.textContent = "Effacer la conversation"; }, 4000);
      return;
    }
    const res = await fetch(`${api}/conversation`, { method: "DELETE", headers: headers() }).catch(() => null);
    if (!res || (!res.ok && res.status !== 404)) return note("Effacement impossible. Réessayez.", true);
    store.clear();
    session = null;
    consent = false;
    history = [];
    start();
    note("Conversation effacée de nos serveurs.");
  });

  // ------------------------------------------------------------- Envoi et lecture du flux
  async function ask(message) {
    if (busy) return;
    busy = true;
    refresh();
    log.querySelector(".chips")?.remove();
    log.querySelector("form.card")?.remove();
    bubble("visitor", message);
    const reply = el("div", { className: "msg bot" }, el("div", { className: "dots", "aria-label": "Réponse en cours" }, el("i"), el("i"), el("i")));
    log.append(reply);
    scroll();
    let text = "";
    try {
      const res = await fetch(`${api}/messages`, {
        method: "POST", headers: headers(),
        body: JSON.stringify({ message, consent: true, preview: config.preview, pageUrl, history: config.demo ? history.slice(-12) : undefined }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw Object.assign(new Error(data.message || "Une erreur est survenue. Réessayez."), { code: data.code });
      }
      let finished = false;
      await readEvents(res.body, (event, data) => {
        if (event === "conversation") keep(data);
        if (event === "delta") {
          text += data.text;
          const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
          render(reply, text);
          if (follow) scroll();
        }
        if (event === "error") throw Object.assign(new Error(data.message), { code: data.code });
        if (event === "done") {
          finished = true;
          if (data.reason && !config.demo) contactForm(message);
        }
      });
      if (!finished) throw new Error("La réponse a été interrompue. Réessayez.");
      history.push({ role: "visitor", content: message }, { role: "assistant", content: text.slice(0, 4000) });
    } catch (err) {
      if (!text) reply.remove();
      note(err instanceof TypeError ? "Connexion perdue. Vérifiez votre réseau et réessayez." : err.message, true);
      if (!config.demo && ["quota_reached", "ai_unavailable", "inactive"].includes(err.code)) contactForm(message);
    }
    busy = false;
    refresh();
  }

  async function readEvents(body, on) {
    const reader = body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += value;
      let end;
      while ((end = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        const event = /^event: (.*)$/m.exec(block)?.[1];
        const data = /^data: (.*)$/m.exec(block)?.[1];
        if (event && data) on(event, JSON.parse(data));
      }
    }
  }

  const submit = (message) => askConsent(() => ask(message));
  composer.addEventListener("submit", (e) => {
    e.preventDefault();
    const message = input.value.trim();
    if (!message || busy) return;
    input.value = "";
    input.style.height = "auto";
    refresh();
    submit(message);
  });
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
    refresh();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); composer.requestSubmit(); }
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") parent.postMessage("supportbot:close", "*"); });
  // Aperçu du tableau de bord : le thème suit celui de la page.
  addEventListener("message", (e) => {
    if (e.origin === location.origin && (e.data === "theme:dark" || e.data === "theme:light")) document.documentElement.dataset.theme = e.data.slice(6);
  });

  function start() {
    log.replaceChildren();
    bubble("assistant", config.welcome);
    if (config.suggestions.length)
      log.append(el("div", { className: "chips" }, ...config.suggestions.map((q) => el("button", { type: "button", onclick: () => submit(q) }, q))));
    refresh();
  }

  start();
  if (!config.available) {
    note("L'assistant n'est pas disponible pour le moment.");
    composer.hidden = true;
    human.hidden = true;
  } else if (session) {
    fetch(`${api}/conversation`, { headers: headers() }).then(async (res) => {
      if (res.status === 404) { store.clear(); session = null; consent = false; return refresh(); }
      if (!res.ok || busy) return;
      const { messages } = await res.json();
      if (messages.length) log.querySelector(".chips")?.remove();
      for (const m of messages) bubble(m.role, m.content);
    }).catch(() => {});
  }
})();
