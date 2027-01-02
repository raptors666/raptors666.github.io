/* SupportBot : bulle de discussion à coller dans n'importe quel site.
   <script src="https://VOTRE-APP/widget.js" data-chatbot="sb_..." async></script> */
(function () {
  "use strict";
  var script = document.currentScript || document.querySelector("script[data-chatbot]");
  if (!script || window.__supportbot) return;
  window.__supportbot = true;
  var key = script.getAttribute("data-chatbot");
  var origin = new URL(script.src, location.href).origin;
  if (!key) return console.warn("[SupportBot] attribut data-chatbot manquant");

  fetch(origin + "/api/widget/" + encodeURIComponent(key) + "/config")
    .then(function (r) { return r.json(); })
    .then(function (config) {
      if (!config.available) return console.warn("[SupportBot] chatbot introuvable ou désactivé");
      if (document.body) mount(config);
      else document.addEventListener("DOMContentLoaded", function () { mount(config); });
    })
    .catch(function (e) { console.warn("[SupportBot] chargement impossible", e); });

  // Noir ou blanc, selon ce qui se lit le mieux sur la couleur choisie.
  function ink(hex) {
    var c = [1, 3, 5].map(function (i) {
      var v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.4 ? "#0b0d12" : "#ffffff";
  }

  function mount(config) {
    // Shadow DOM : les styles du site n'abîment pas la bulle, et inversement.
    var host = document.createElement("div");
    var root = host.attachShadow({ mode: "open" });
    var side = config.position === "left" ? "left" : "right";
    var style = document.createElement("style");
    style.textContent =
      ":host{all:initial}" +
      "button{position:fixed;bottom:20px;" + side + ":20px;width:60px;height:60px;border:0;border-radius:50%;cursor:pointer;" +
      "background:" + config.color + ";color:" + ink(config.color) + ";display:grid;place-items:center;z-index:2147483646;" +
      "box-shadow:0 8px 28px rgba(0,0,0,.26);transition:transform .18s cubic-bezier(.2,.8,.2,1)}" +
      "button:hover{transform:scale(1.06)}button:focus-visible{outline:3px solid " + config.color + ";outline-offset:3px}" +
      "svg{width:28px;height:28px}.x{display:none}.open .x{display:block}.open .b{display:none}" +
      "iframe{position:fixed;bottom:92px;" + side + ":20px;width:390px;height:min(640px,calc(100dvh - 112px));border:0;border-radius:18px;" +
      "background:transparent;color-scheme:normal;z-index:2147483647;box-shadow:0 18px 60px rgba(0,0,0,.28);opacity:0;visibility:hidden;transform:translateY(12px);" +
      "transition:opacity .2s,transform .2s,visibility 0s .2s}" +
      "iframe.open{opacity:1;visibility:visible;transform:none;transition:opacity .2s,transform .2s}" +
      "@media(max-width:480px){iframe{inset:0;width:100%;height:100%;border-radius:0}}" +
      "@media(prefers-reduced-motion:reduce){*{transition:none!important}}";

    var button = document.createElement("button");
    button.type = "button";
    button.innerHTML =
      '<svg class="b" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M16 3.5V8"/><path d="M9.5 8h13A4.5 4.5 0 0 1 27 12.5v7a4.5 4.5 0 0 1-4.5 4.5H15l-5.5 4.5V24A4.5 4.5 0 0 1 5 19.5v-7A4.5 4.5 0 0 1 9.5 8Z"/><path d="M12.5 14.5v3M19.5 14.5v3"/></svg>' +
      '<svg class="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

    var frame = null;
    function toggle(open) {
      if (open && !frame) {
        frame = document.createElement("iframe");
        frame.title = "Discussion avec " + config.name;
        frame.src = origin + "/embed/" + encodeURIComponent(key) + "?page=" + encodeURIComponent(location.origin + location.pathname);
        root.appendChild(frame);
        frame.getBoundingClientRect(); // pour que l'ouverture soit animée
      }
      if (frame) frame.classList.toggle("open", open);
      button.classList.toggle("open", open);
      button.setAttribute("aria-expanded", String(open));
      button.setAttribute("aria-label", open ? "Fermer la discussion" : "Ouvrir la discussion avec " + config.name);
      if (!open) button.focus();
    }
    button.addEventListener("click", function () { toggle(!button.classList.contains("open")); });
    window.addEventListener("message", function (e) {
      if (frame && e.source === frame.contentWindow && e.origin === origin && e.data === "supportbot:close") toggle(false);
    });
    root.append(style, button);
    document.body.appendChild(host);
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-label", "Ouvrir la discussion avec " + config.name);
  }
})();
