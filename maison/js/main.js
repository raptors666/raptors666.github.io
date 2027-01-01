import { alea, borne, esc, copie, duree, heure, jourCle, urlSure } from './outils.js';
import { etatVide, etatDemo, executer, autorise, vuePour, nettoie, estMedia, note, decris, TYPES } from './modele.js';
import { duesHeure, duesEtat, franchie, emballee, conditionsOk } from './routines.js';
import { PontHA, adresseWS } from './ha.js';
import { Centrale, Membre } from './foyer.js';
import * as son from './son.js';
import * as sv from './services.js';
import { repondre } from './assistant.js';
import * as V from './vues.js';

const { lecteur } = son;
const lis = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const A = window.maisonnee = {
  etat: null, role: 'admin', local: lis('maisonnee.local', { mode: null, appareil: /iPhone|Android.*Mobile/.test(navigator.userAgent) ? 'Téléphone' : /iPad|Android/.test(navigator.userAgent) ? 'Tablette' : 'Ordinateur' }),
  ui: { onglet: 'maison', feuille: null, assistant: null, ecran: false, media: { genre: 'radio', q: '' } },
  lecteur, fichiers: [], trajets: {}, ecrans: [], haStatut: '', lien: '', meteoData: null, sortie: 'ici', voixDispo: son.voixDispo, installable: false,
  peut: (op, a) => autorise(A.etat, A.role, op, a), notifs: () => 'Notification' in window && Notification.permission === 'granted' && A.local.notifs !== false,
};
const chef = () => A.local.mode === 'centrale';
const gardeLocal = () => localStorage.setItem('maisonnee.local', JSON.stringify(A.local));
let pont, centrale, membre;

/* ---------- rendu : on ne touche que ce qui change ---------- */
let glisse = false, prevu = 0;
function accorde(a, b) {
  const av = [...a.childNodes], bv = [...b.childNodes];
  bv.forEach((n, i) => {
    const o = av[i];
    if (!o) return a.append(n);
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.dataset?.id ?? '') !== (n.dataset?.id ?? '')) return o.replaceWith(n);
    if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    if (n.nodeType !== 1) return;
    for (const t of [...o.attributes]) if (!n.hasAttribute(t.name)) o.removeAttribute(t.name);
    for (const t of n.attributes) if (o.getAttribute(t.name) !== t.value) o.setAttribute(t.name, t.value);
    accorde(o, n);
    const edite = o === document.activeElement && !['range', 'checkbox'].includes(o.type);
    if (o.nodeName === 'INPUT' && o.type !== 'file' && !edite) {
      // Un champ libre (sans valeur imposée) garde ce que la personne a tapé.
      if (['checkbox', 'radio'].includes(o.type)) { if (o.dataset.c || n.checked !== n.defaultChecked) o.checked = n.hasAttribute('checked'); } else if (n.hasAttribute('value') && (o.dataset.c || o.type === 'range') && o.value !== n.value) o.value = n.value;
    }
    if (o.nodeName === 'SELECT' && !edite && o.dataset.c) { const v = [...n.options].find(x => x.hasAttribute('selected')); if (v && o.value !== v.value) o.value = v.value; }
  });
  av.slice(bv.length).forEach(n => n.remove());
}
const zones = { page: () => A.local.mode && A.etat ? V.page(A) : A.local.mode === 'membre' ? `<main class="accueil"><h1>Maisonnée</h1><p class="chapo">${A.lien === 'refuse' ? 'Ce lien ne fonctionne plus. Demande une nouvelle invitation.' : A.lien === 'coupe' ? 'La centrale ne répond pas. Vérifie qu’elle est allumée et en ligne ; l’essai reprend tout seul.' : 'Connexion au foyer…'}</p><button type="button" class="b" data-a="quitter">Quitter ce foyer</button></main>` : V.accueil(A),
  ecran: () => A.etat ? V.ecran(A) : '', feuille: () => A.etat ? V.feuille(A) : '', assistant: () => A.etat ? V.assistant(A) : '', sonne: () => V.sonnerieVue(A) };
const dernier = {};
function rend() {
  if (prevu) return;
  prevu = setTimeout(() => {
    prevu = 0; if (glisse) return;
    for (const [k, f] of Object.entries(zones)) {
      const h = f(); if (dernier[k] === h) continue; dernier[k] = h;
      const t = document.createElement('template'); t.innerHTML = h; accorde(document.getElementById('z-' + k), t.content);
    }
    const modal = A.ui.feuille || A.ui.assistant || A.etat?.sonne.length;
    document.getElementById('z-page').inert = !!(modal || A.ui.ecran);
    document.getElementById('z-ecran').inert = !!modal; document.body.classList.toggle('fige', !!(modal || A.ui.ecran));
    son.sonnerie(A.role === 'invite' ? null : A.etat?.sonne.find(s => ['minuteur', 'reveil', 'alerte'].includes(s.genre) && Date.now() - s.t < 6e5)?.genre);
  }, 0);
}
let bulleT;
function bulle(t, grave) { const b = document.getElementById('bulle'); b.textContent = t; b.className = grave ? 'vu grave' : 'vu'; clearTimeout(bulleT); bulleT = setTimeout(() => b.className = '', 4500); }
async function notifier(titre, corps = '') {
  if (!document.hidden || !A.notifs()) return;
  const r = await navigator.serviceWorker?.getRegistration(); r ? r.showNotification(titre, { body: corps, icon: 'icones/icone-192.png' }) : new Notification(titre, { body: corps });
}

/* ---------- agir ---------- */
let sauveT;
function change() {
  rend(); clearTimeout(sauveT);
  sauveT = setTimeout(() => {
    try { localStorage.setItem('maisonnee.etat', JSON.stringify(A.etat)); } catch { bulle('Mémoire du navigateur pleine : l’enregistrement a échoué.', true); }
    diffuseEtat();
  }, 120);
}
const diffuseEtat = () => centrale?.tous(x => ({ t: 'etat', e: vuePour(A.etat, x.role), ecrans: x.role === 'invite' ? [] : [{ id: 'centrale', nom: 'Centrale', appareil: A.local.appareil }, ...centrale.liste()] }));

function executeIci(op, args, ctx) {
  const { effets, retour } = executer(A.etat, op, args, ctx);
  const attentes = effets.map(f => effet(f, ctx)); change();
  return Promise.all(attentes).then(() => retour);
}
async function effet(f, ctx = {}) {
  switch (f.k) {
    case 'appareil': {
      const { d, patch, avant } = f;
      if (d.source === 'ha') {
        try { if (!pont) throw new Error('Home Assistant n’est pas relié.'); await pont.commande(d, patch); } catch (e) { Object.assign(d.s, avant); note(A.etat, `${d.nom} : échec (${e.message})`, { id: d.id }); change(); throw e; }
      } else if (estMedia(d) && lecteur.pour.includes(d.id)) {
        if ('lecture' in patch) lecteur.bascule(patch.lecture); if (patch.on === false) { d.s.lecture = false; lecteur.stop(); } if ('vol' in patch) lecteur.volume(patch.vol);
      }
      return surChangement(d, avant);
    }
    case 'change': if (f.d.type === 'sonnette') onSonne(f.d); if (f.d.type === 'capteur') alerte(f.d, f.avant); return surChangement(f.d, f.avant);
    case 'routine': lanceRoutine(f.r); return;
    case 'diffuser': {
      const m = { t: 'diffuser', texte: f.texte, audio: f.audio, qui: f.qui }; centrale?.tous(x => x.role === 'invite' ? null : m); recoitMessage(m);
      if (!f.audio) pont?.dit(A.etat.appareils.filter(d => d.source === 'ha' && d.type === 'media' && d.dispo).map(d => d.id), f.texte).catch(e => bulle(e.message, true));
      return;
    }
    case 'media': {
      const ha = f.cibles.filter(id => A.etat.appareils.find(d => d.id === id)?.source === 'ha'), simu = f.cibles.filter(id => A.etat.appareils.find(d => d.id === id)?.source === 'simule');
      if (ha.length && f.media.genre === 'youtube') throw new Error('Une vidéo YouTube ne peut se lancer que sur un écran Maisonnée.');
      for (const c of f.cibles) if (c === 'ecran:centrale') joueIci(f.media); else if (c.startsWith('ecran:')) centrale?.envoie(c.slice(6), { t: 'media', media: f.media });
      if (simu.length || f.cibles.includes('ici')) joueIci(f.media, simu.length ? simu : ['ici']);
      if (ha.length) { if (!pont) throw new Error('Home Assistant n’est pas relié.'); await pont.joue(ha, f.media); }
      return;
    }
    case 'exclure': centrale?.exclure(f.id);
  }
}
// Porte d'entrée unique pour l'interface et l'assistant.
A.agir = async (op, args = {}, remonte) => {
  try {
    if (!A.peut(op, args)) throw new Error('Ton accès ne permet pas cette action.');
    if (chef()) return await executeIci(op, args, { qui: A.local.appareil });
    if (op === 'appareil.regler') { const d = A.etat.appareils.find(x => x.id === args.id); if (d) Object.assign(d.s, nettoie(d.type, args.patch)); rend(); }
    return await membre.agit(op, args);
  } catch (e) { if (remonte) throw e; bulle(e.message, true); return undefined; }
};

/* ---------- événements de la maison (centrale) ---------- */
function surChangement(d, avant) {
  for (const r of duesEtat(A.etat, d.id, avant, d.s)) lanceRoutine(r);
}
function onSonne(d) { A.etat.sonne.push({ id: 's' + alea(6), genre: 'sonnette', titre: d.nom, t: Date.now() }); son.carillon(); notifier('On sonne à la porte', d.nom); change(); }
function alerte(d, avant) {
  if (d.s.val === true && avant.val !== true && ['fumee', 'eau'].includes(d.s.sorte)) { A.etat.sonne.unshift({ id: 's' + alea(6), genre: 'alerte', titre: `${d.nom} : ${d.s.sorte === 'eau' ? 'fuite d’eau' : 'fumée ou gaz'}`, t: Date.now() }); notifier('Alerte', d.nom); }
}
async function lanceRoutine(r) {
  if (emballee(r.id)) { r.active = false; note(A.etat, `Routine « ${r.nom} » coupée : elle se relançait en boucle`); bulle(`« ${r.nom} » se relançait en boucle, elle est coupée.`, true); return change(); }
  note(A.etat, `Routine « ${r.nom} »`, { auto: true }); change();
  const ctx = { qui: `Routine « ${r.nom} »`, auto: true };
  for (const a of copie(r.actions)) {
    try {
      if (a.k === 'appareil') await executeIci('appareil.regler', { id: a.id, patch: a.patch }, ctx);
      else if (a.k === 'ambiance') await executeIci('ambiance.lancer', { id: a.id }, ctx);
      else if (a.k === 'media') await executeIci('media.jouer', { cibles: a.cibles, media: a.media }, ctx);
      else if (a.k === 'dire') await executeIci('diffuser', { texte: a.texte }, ctx);
      else if (a.k === 'notifier') { const m = { t: 'notif', texte: a.texte }; centrale?.tous(x => x.role === 'invite' ? null : m); recoitMessage(m); }
      else if (a.k === 'attendre') await new Promise(ok => setTimeout(ok, a.s * 1000));
    } catch (e) { note(A.etat, `Routine « ${r.nom} » : ${e.message}`, { auto: true }); change(); }
  }
}
let passe = new Date();
function tic() {
  const n = new Date();
  for (const c of document.querySelectorAll('.compte')) c.textContent = duree((+c.dataset.fin - n) / 1000);
  if (A.ui.ecran || n.getMinutes() !== passe.getMinutes()) rend();
  if (chef() && A.etat && actifIci) {
    const e = A.etat, avant = n - passe > 6e5 ? new Date(n - 6e5) : passe; let bouge = false;
    const sonne = (genre, titre) => { e.sonne.push({ id: 's' + alea(6), genre, titre, t: +n }); notifier({ minuteur: 'Minuteur terminé', reveil: 'Réveil', rappel: 'Rappel' }[genre], titre); bouge = true; };
    for (const m of e.minuteurs.filter(m => m.fin <= n)) { e.minuteurs.splice(e.minuteurs.indexOf(m), 1); sonne('minuteur', m.nom || `Minuteur de ${duree(m.s)}`); }
    for (const r of e.rappels.filter(r => r.t <= n)) { e.rappels.splice(e.rappels.indexOf(r), 1); sonne('rappel', r.texte); son.carillon(); if (A.local.parle !== false) son.dire('Rappel : ' + r.texte); }
    for (const r of e.reveils) if (r.actif && franchie(r.at, r.jours, avant, n)) { if (!r.jours.length) r.actif = false; sonne('reveil', r.nom || r.at.replace(':', ' h ')); }
    for (const x of e.agenda) if (!x.jour && x.t - 6e5 > avant && x.t - 6e5 <= n) { const m = { t: 'notif', texte: `${x.titre} dans 10 minutes` }; centrale?.tous(y => y.role === 'invite' ? null : m); recoitMessage(m); }
    duesHeure(e, avant, n).forEach(lanceRoutine);
    const vieux = e.sonne.filter(s => s.genre === 'sonnette' ? n - s.t < 45e3 : s.genre === 'rappel' || s.genre === 'alerte' || n - s.t < 9e5);
    if (vieux.length !== e.sonne.length) { e.sonne = vieux; bouge = true; }
    if (n.getSeconds() % 20 === 0) for (const d of e.appareils) if (d.source === 'simule' && d.type === 'thermostat') {
      const but = d.s.mode === 'off' ? 17 : d.s.cible, av = { ...d.s }, pas = borne(but - d.s.temp, -0.1, 0.1);
      if (Math.abs(pas) >= 0.05) { d.s.temp = Math.round((d.s.temp + pas) * 10) / 10; surChangement(d, av); bouge = true; }
    }
    if (bouge) change();
  }
  passe = n;
}

/* ---------- messages reçus ---------- */
async function recoitMessage(m) {
  if (m.t === 'diffuser') { bulle(`${m.qui ? m.qui + ' : ' : ''}${m.texte}`); notifier('Message', m.texte); son.carillon([523, 659, 784]); await new Promise(r => setTimeout(r, 900)); m.audio ? son.joueMessage(m.audio) : son.dire(m.texte); }
  if (m.t === 'notif') { bulle(m.texte); son.carillon(); notifier('Maisonnée', m.texte); }
  if (m.t === 'media') joueIci(m.media);
  if (m.t === 'etat') { const avant = A.etat; A.etat = m.e; A.ecrans = m.ecrans || []; nouveauxSons(avant, m.e); if (!avant) chargeMeteo(); rend(); }
}
function nouveauxSons(a, b) { for (const s of b.sonne) if (!a?.sonne.some(x => x.id === s.id)) { if (['sonnette', 'rappel'].includes(s.genre)) son.carillon(); notifier(s.genre === 'sonnette' ? 'On sonne à la porte' : 'Maisonnée', s.titre); } }

/* ---------- médias ---------- */
function joueIci(m, pour = ['ici']) { const yt = m.genre === 'youtube' && sv.youtubeId(m.url); lecteur.joue(yt ? { ...m, yt } : m, pour); if (m.genre !== 'audio' && A.ui.onglet !== 'medias') { A.ui.onglet = 'medias'; } rend(); }
lecteur.surChange = () => {
  if (chef() && A.etat) { const on = lecteur.enLecture(); let b = false; for (const d of A.etat.appareils) if (d.source === 'simule' && estMedia(d)) { const v = lecteur.pour.includes(d.id) && on; if (d.s.lecture !== v) { d.s.lecture = v; b = true; } } if (b) change(); }
  rend();
};
A.jouer = async (media, ids) => {
  const c = ids || V.sorties(A).find(s => s.id === A.sortie)?.ids || ['ici'], autres = c.filter(x => x !== 'ici');
  if (c.includes('ici')) joueIci(media);
  if (autres.length) { if (media.url.startsWith('blob:')) throw new Error('Un fichier de cet appareil ne se lit que sur cet appareil.'); await A.agir('media.jouer', { media, cibles: autres }, true); }
};
A.lectureGlobale = async v => {
  let n = 0;
  if (lecteur.media && lecteur.pour.includes('ici')) { lecteur.bascule(v); n++; }
  for (const d of A.etat.appareils) if (estMedia(d) && d.dispo && (v ? d.s.titre && !d.s.lecture : d.s.lecture)) { await A.agir('appareil.regler', { id: d.id, patch: { lecture: v } }, true); n++; if (v) break; }
  if (!n) throw new Error(v ? 'Rien à reprendre. Dis par exemple « mets FIP ».' : 'Rien n’est en lecture.');
};
A.volumeGlobal = async ({ ids, vol, delta }) => {
  const l = A.etat.appareils.filter(d => estMedia(d) && d.dispo && (ids.length ? ids.includes(d.id) : d.s.lecture)), f = v => borne(vol ?? v + delta, 0, 100);
  for (const d of l) await A.agir('appareil.regler', { id: d.id, patch: { vol: f(d.s.vol) } }, true);
  if (!l.length) lecteur.volume(f(lecteur.vol));
  return `Volume à ${Math.round(l[0]?.s.vol ?? lecteur.vol)} %.`;
};

/* ---------- météo ---------- */
async function chargeMeteo(force) {
  if (!A.etat || (!force && A.meteoData && Date.now() - A.meteoData.t < 9e5)) return A.meteoData;
  try { A.meteoData = await sv.meteo(A.etat.maison); A.meteoErr = false; } catch { A.meteoErr = true; }
  rend(); return A.meteoData;
}
A.meteo = async () => { const m = await chargeMeteo(); if (!m) throw new Error('La météo est indisponible pour le moment.'); return m; };

/* ---------- Home Assistant ---------- */
function relieHA() {
  pont?.ferme(); pont = null; if (!A.local.ha) return;
  pont = new PontHA({
    ...A.local.ha,
    surStatut: s => { A.haStatut = s; if (s !== 'ok' && s !== 'connexion') A.etat.appareils.forEach(d => { if (d.source === 'ha') d.dispo = false; }); change(); },
    surAppareils(liste, zones) {
      const e = A.etat, vus = new Set();
      for (const d of liste) {
        vus.add(d.id); const o = e.appareils.find(x => x.id === d.id), z = zones.find(y => y.id === d.zone);
        if (z && !o?.perso && !e.pieces.some(p => p.id === 'ha_' + z.id)) e.pieces.push({ id: 'ha_' + z.id, nom: z.nom, dehors: /jardin|terrasse|dehors|ext[ée]rieur|balcon|garden/i.test(z.nom) });
        const piece = z ? 'ha_' + z.id : null; delete d.zone;
        o ? Object.assign(o, d, o.perso ? { nom: o.nom, piece: o.piece } : { piece }) : e.appareils.push({ ...d, piece, fav: false });
      }
      e.appareils = e.appareils.filter(d => d.source !== 'ha' || vus.has(d.id)); change();
    },
    surAppareil(n) {
      const d = A.etat.appareils.find(x => x.id === n.id); if (!d) return;
      const avant = { ...d.s }, etait = d.dispo; Object.assign(d, { dispo: n.dispo, caps: n.caps, s: n.s }); if (!d.perso) d.nom = n.nom;
      if (!n.dispo || !etait) return change();
      // Un changement fait ailleurs (interrupteur, autre appli) entre dans l'historique.
      const p = {}; for (const k of ['on', 'ferme']) if (typeof n.s[k] === 'boolean' && avant[k] !== n.s[k] && d.type !== 'camera') p[k] = n.s[k];
      if (d.type === 'volet' && avant.pos !== n.s.pos && [0, 100].includes(n.s.pos)) p.pos = n.s.pos;
      const der = A.etat.journal.find(j => j.id === d.id);
      if (Object.keys(p).length && !(der?.patch && Date.now() - der.t < 12e4 && JSON.stringify({ ...der.patch, ...p }) === JSON.stringify(der.patch))) note(A.etat, decris(d, p), { id: d.id, patch: p });
      if (d.type === 'capteur' && n.s.val === true && avant.val !== true) { note(A.etat, `${d.nom} : ${n.s.sorte === 'porte' ? 'ouverture' : 'détection'}`, { id: d.id }); alerte(d, avant); }
      if (d.type === 'sonnette' && n.s.appui !== avant.appui && n.s.appui) { note(A.etat, `${d.nom} : quelqu’un a sonné`, { id: d.id }); onSonne(d); }
      surChangement(d, avant); change();
    },
  });
  pont.ouvre();
}

/* ---------- démarrage ---------- */
let actifIci = true;
function demarreCentrale() {
  A.role = 'admin'; A.local.hub ||= alea(18); gardeLocal();
  A.etat = Object.assign(etatVide(), A.etat || lis('maisonnee.etat', null)); passe = new Date(); // migration douce : les nouveaux champs prennent leur valeur vide
  centrale?.ferme();
  centrale = new Centrale({ hub: A.local.hub, verifie: s => A.etat.invitations.find(i => i.id === s), surOp: (moi, op, args) => executeIci(op, args, { qui: moi.nom, role: moi.role }), surChange: () => { A.ecrans = centrale.liste(); rend(); diffuseEtat(); } });
  // La centrale ne s'annonce en ligne que si un accès a été donné.
  if (A.etat.invitations.length) centrale.ouvre();
  relieHA(); change(); chargeMeteo();
}
function demarreMembre() {
  A.etat = null; membre?.ferme();
  membre = new Membre({ ...A.local.invite, appareil: A.local.appareil, recoit: recoitMessage, surStatut: (s, m) => { A.lien = s; if (m) { A.role = m.role; A.monNom = m.nom; A.monId = membre.peer.id; } if (s === 'refuse') A.etat = null; rend(); } });
  membre.ouvre(); rend();
}
function demarre() {
  document.documentElement.dataset.theme = A.local.theme || '';
  const inv = location.hash.match(/^#rejoindre=([a-z0-9]+)\.([a-z0-9]+)$/);
  if (inv) {
    history.replaceState(null, '', location.pathname);
    if (!A.local.mode || confirm('Rejoindre ce foyer ? Cet appareil suivra la centrale qui t’invite. Ton foyer actuel reste enregistré ici et revient si tu quittes.')) { A.local = { ...A.local, mode: 'membre', invite: { hub: inv[1], secret: inv[2] } }; gardeLocal(); }
  }
  A.local.mode === 'centrale' ? verrouCentrale() : A.local.mode === 'membre' ? demarreMembre() : rend();
}
// Deux onglets ouverts ne doivent pas exécuter deux fois les routines.
function verrouCentrale() {
  if (!navigator.locks) return demarreCentrale();
  navigator.locks.request('maisonnee-centrale', { ifAvailable: true }, v => {
    if (!v) { actifIci = false; document.getElementById('z-page').innerHTML = '<main class="accueil"><h1>Maisonnée est déjà ouverte</h1><p class="chapo">La centrale tourne dans un autre onglet de ce navigateur. Continue là-bas, ou ferme-le puis recharge cette page.</p></main>'; return; }
    demarreCentrale(); return new Promise(() => {});
  });
}

/* ---------- assistant ---------- */
async function demande(q) {
  const s = A.ui.assistant ||= { fil: [] }; q = q.trim(); if (!q) { s.ecoute = false; return rend(); }
  Object.assign(s, { brouillon: '', ecoute: false, pense: true }); s.fil.push({ moi: true, texte: q }); rend();
  const r = await repondre(A, q).catch(e => ({ texte: e.message })); s.pense = false; s.fil.push(r); s.attend = r.confirme; rend();
  if (A.local.parle !== false) son.dire(r.texte);
}
async function micro() {
  const s = A.ui.assistant ||= { fil: [] };
  if (s.ecoute) return son.arreteEcoute();
  s.ecoute = true; rend();
  try { const t = await son.ecoute(x => { s.brouillon = x; rend(); }); s.brouillon = ''; await demande(t); } catch (e) { s.ecoute = false; s.fil.push({ texte: e.message }); rend(); }
}
const activeMotCle = () => son.motCle(!!A.local.motcle && son.voixDispo, c => { son.carillon([784], 0.15); A.ui.assistant ||= { fil: [] }; c ? demande(c) : setTimeout(micro, 400); });

/* ---------- interactions ---------- */
const valeur = v => v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(v) ? +v : v;
const ouvre = f => { A.ui.feuille = f; A.ui.villes = A.ui.adresses = null; rend(); setTimeout(() => document.querySelector('#z-feuille h2')?.focus(), 30); };
const fermeF = () => { A.ui.feuille = null; rend(); };
const lienDe = i => `${location.origin}${location.pathname}#rejoindre=${A.local.hub}.${i.id}`;
const telecharge = (nom, txt, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
const essaie = async f => { try { await f(); } catch (e) { bulle(e.name === 'TypeError' || e.name === 'TimeoutError' ? 'Service injoignable. Vérifie ta connexion internet.' : e.message, true); } rend(); };
const app = id => A.etat.appareils.find(d => d.id === id);
const chemin = (o, p) => p.split('.').reduce((x, k) => x[k], o);
let eveil, invite, enreg;

const GESTES = {
  onglet: d => { A.ui.onglet = d.v; rend(); scrollTo(0, 0); },
  feuille: d => ouvre({ ...d }), fermer: fermeF, piece: d => ouvre({ k: 'piece', id: d.id }), appareil: d => ouvre({ k: 'appareil', id: d.id }),
  regler: d => A.agir('appareil.regler', { id: d.id, patch: { [d.k]: valeur(d.v) } }),
  pas: d => A.agir('appareil.regler', { id: d.id, patch: { cible: app(d.id).s.cible + +d.v } }),
  deverrouiller: d => confirm(`Déverrouiller ${app(d.id).nom} ?`) && A.agir('appareil.regler', { id: d.id, patch: { ferme: false } }),
  toutes: d => A.etat.appareils.filter(x => x.piece === d.id && x.type === 'lumiere' && x.dispo).forEach(x => A.agir('appareil.regler', { id: x.id, patch: { on: d.v === 'true' } })),
  ambiance: async d => { const r = await A.agir('ambiance.lancer', { id: d.id }); if (r !== undefined) bulle(r?.length ? `Sans réponse : ${r.join(', ')}` : `${A.etat.ambiances.find(a => a.id === d.id)?.nom} : c’est lancé`, r?.length); },
  async op(d) { if (d.sur && !confirm(d.sur)) return; const { op, sur, ferme, a, ...args } = d; await A.agir(op, args); if (ferme !== undefined) fermeF(); },
  encore: d => A.agir('sonnerie.arreter', { id: d.id, encore: true }),
  favori: d => A.agir('appareil.modifier', { id: d.id, fav: !app(d.id).fav }), simuler: d => A.agir('appareil.simuler', { id: d.id }),
  lancer: d => A.agir('routine.lancer', { id: d.id }), activer: d => A.agir('routine.activer', { id: d.id, active: d.v === 'true' }),
  minuteur: d => A.agir('minuteur.ajouter', { s: +d.v }), reveil: d => { const r = A.etat.reveils.find(x => x.id === d.id); A.agir('reveil.garder', { ...r, actif: !r.actif }); },
  routine: d => { if (!A.peut('routine.garder')) return; const r = A.etat.routines.find(x => x.id === d.id); ouvre({ k: 'routine', b: r ? copie(r) : { nom: '', active: true, declencheurs: [], conditions: [], actions: [] } }); },
  'ambiance-edit': d => { const a = A.etat.ambiances.find(x => x.id === d.id); ouvre({ k: 'ambiance', b: a ? copie(a) : { nom: '', commandes: [] } }); },
  'b-plus'(d) {
    const e = A.etat, l = { heure: { at: '07:00', jours: [] }, soleil: { ev: 'coucher', decal: 0, jours: [] }, phrase: { texte: '' }, etat: { id: '', prop: 'on', cmp: '=', val: true }, entre: { de: '20:00', a: '07:00' }, appareil: { id: '', patch: {} }, ambiance: { id: e.ambiances[0]?.id }, attendre: { s: 60 }, dire: { texte: '' }, notifier: { texte: '' }, media: { cibles: ['ici'], media: sv.RADIOS[0] } }[d.k];
    A.ui.feuille.b[d.p].push({ k: d.k, ...copie(l) }); rend();
  },
  'b-ote': d => { A.ui.feuille.b[d.p].splice(+d.i, 1); rend(); },
  'b-jour': d => { const x = chemin(A.ui.feuille.b, d.p), j = x.jours.length ? x.jours : [0, 1, 2, 3, 4, 5, 6], n = j.includes(+d.v) ? j.filter(y => y !== +d.v) : [...j, +d.v].sort(); x.jours = n.length === 7 ? [] : n.length ? n : j; rend(); },
  'b-copie': () => { A.ui.feuille.b.commandes = A.etat.appareils.filter(d => ['lumiere', 'prise', 'volet', 'thermostat', 'tele'].includes(d.type)).map(d => ({ id: d.id, patch: d.type === 'volet' ? { pos: d.s.pos } : d.type === 'thermostat' ? (d.s.cible != null ? { cible: d.s.cible } : { mode: d.s.mode }) : d.type === 'lumiere' && d.s.on ? { on: true, bri: d.s.bri, ...(d.s.couleur ? { couleur: d.s.couleur } : {}) } : { on: d.s.on } })); rend(); },
  async 'b-garder'(d) { const f = A.ui.feuille; if (!f.b.nom.trim()) { f.err = 'Donne un nom.'; return rend(); } try { await A.agir(d.op, f.b, true); fermeF(); bulle('Enregistré'); } catch (e) { f.err = e.message; rend(); } },
  habitude: d => { const h = JSON.parse(d.v); ouvre({ k: 'routine', b: { nom: decris(app(h.id), h.patch), active: true, declencheurs: [{ k: 'heure', at: h.at, jours: h.jours }], conditions: [], actions: [{ k: 'appareil', id: h.id, patch: h.patch }] } }); },
  ignorer: d => { (A.local.ignorees ||= []).push(d.v); gardeLocal(); rend(); },
  genre: d => { A.ui.media = { genre: d.v, q: '' }; rend(); },
  jouer: d => essaie(async () => { const m = { res: A.ui.media.res, mes: A.etat.radios, base: sv.RADIOS, fichiers: A.fichiers }[d.src][+d.i]; await A.jouer(m, d.src === 'fichiers' ? ['ici'] : null); if (d.src === 'res' && A.ui.media.genre === 'radio' && A.peut('radio.garder')) A.agir('radio.garder', { media: m }); }),
  podcast: d => essaie(async () => { const r = A.ui.media, p = r.podcasts[+d.i]; r.charge = true; rend(); try { r.res = await sv.episodes(p.id); r.titreRes = p.titre; r.podcasts = null; } finally { r.charge = false; } }),
  'choisir-sortie': d => { A.sortie = d.id; A.ui.feuille = null; A.ui.onglet = 'medias'; rend(); },
  bascule: () => { const v = !lecteur.enLecture(); lecteur.bascule(v); }, stop: () => lecteur.stop(),
  meteo: () => chargeMeteo(true), ics: () => telecharge('agenda.ics', sv.ecrisICS(A.etat.agenda), 'text/calendar'),
  trajet: d => essaie(async () => { try { A.trajets[d.i] = await sv.trajet(A.etat.maison, A.etat.maison.lieux[d.i], A.local.tomtom); } catch { A.trajets[d.i] = { err: 'Calcul impossible pour le moment' }; } }),
  ville: d => { const v = A.ui.villes[d.i]; A.ui.villes = null; A.agir('maison.modifier', { ville: v.ville, lat: v.lat, lon: v.lon }).then(() => chargeMeteo(true)); },
  lieu: d => { A.agir('maison.modifier', { lieux: [...A.etat.maison.lieux, { nom: A.ui.nomLieu, ...A.ui.adresses[d.i] }] }); A.ui.adresses = null; A.trajets = {}; },
  'lieu-ote': d => { A.trajets = {}; A.agir('maison.modifier', { lieux: A.etat.maison.lieux.filter((_, i) => i !== +d.i) }); },
  diffuse: async d => { if (await A.agir('diffuser', { texte: d.v }) !== undefined || chef()) fermeF(); },
  enregistrer: () => essaie(async () => { const f = A.ui.feuille; if (enreg) return enreg.stop(); enreg = await son.enregistre(); f.rec = true; rend(); const audio = await enreg.fini; enreg = null; f.rec = false; await A.agir('diffuser', { audio }, true); fermeF(); }),
  partager: d => { const i = A.etat.invitations.find(x => x.id === d.id); ouvre({ k: 'partage', nom: i.nom, url: lienDe(i) }); },
  copier: d => navigator.clipboard?.writeText(d.v).then(() => bulle('Lien copié'), () => bulle('Copie impossible : sélectionne le lien à la main.', true)) ?? bulle('Copie impossible : sélectionne le lien à la main.', true),
  envoyer: d => navigator.share({ title: 'Maisonnée', text: 'Rejoins la maison', url: d.v }).catch(() => {}),
  pref: d => { A.local[d.k] = d.k === 'parle' ? A.local.parle === false : !A.local[d.k]; gardeLocal(); if (d.k === 'motcle') activeMotCle(); if (d.k === 'parle' && A.local.parle === false) son.tais(); rend(); },
  async notifs() { if (!('Notification' in window)) return bulle('Ce navigateur ne gère pas les notifications. Sur iPhone, installe d’abord l’application.', true); if (A.notifs()) A.local.notifs = false; else { const p = await Notification.requestPermission(); A.local.notifs = p === 'granted'; if (p !== 'granted') bulle('Notifications bloquées dans les réglages du navigateur.', true); } gardeLocal(); rend(); },
  installer: async () => { await invite?.prompt(); invite = null; A.installable = false; rend(); },
  'ha-couper': () => { if (!confirm('Déconnecter Home Assistant ? Le jeton sera effacé et ses appareils retirés.')) return; pont?.ferme(); pont = null; delete A.local.ha; gardeLocal(); A.haStatut = ''; A.etat.appareils.filter(d => d.source === 'ha').forEach(d => executer(A.etat, 'appareil.suppr', { id: d.id })); change(); },
  purge: () => { if (!confirm('Retirer tous les appareils simulés ? Les routines qui les utilisent seront mises en pause.')) return; const e = A.etat; e.appareils.filter(d => d.source === 'simule').forEach(d => executer(e, 'appareil.suppr', { id: d.id })); e.pieces = e.pieces.filter(p => p.id.startsWith('ha_') || e.appareils.some(d => d.piece === p.id)); e.ambiances = e.ambiances.filter(a => a.commandes.length); e.groupes = e.groupes.filter(g => g.ids.length > 1); change(); },
  exporter: () => telecharge(`maisonnee-${jourCle()}.json`, JSON.stringify({ ...A.etat, invitations: [], sonne: [], appareils: A.etat.appareils.map(d => d.s.image ? { ...d, s: { ...d.s, image: '' } } : d) }, null, 1), 'application/json'),
  effacer: () => { if (confirm('Effacer toute la maison de cet appareil ? Impossible de revenir en arrière.')) { clearTimeout(sauveT); localStorage.removeItem('maisonnee.etat'); localStorage.removeItem('maisonnee.local'); location.reload(); } },
  quitter: () => { if (!confirm('Quitter ce foyer sur cet appareil ?')) return; membre?.ferme(); delete A.local.invite; A.local.mode = localStorage.getItem('maisonnee.etat') ? 'centrale' : null; gardeLocal(); location.reload(); },
  demarrer: d => { A.etat = d.v === 'demo' ? etatDemo() : etatVide(); A.local.mode = 'centrale'; gardeLocal(); verrouCentrale(); if (d.v === 'ha') ouvre({ k: 'ha' }); rend(); },
  async ecran() { A.ui.ecran = !A.ui.ecran; rend(); if (A.ui.ecran) { document.documentElement.requestFullscreen?.().catch(() => {}); eveil = await navigator.wakeLock?.request('screen').catch(() => null); } else { if (document.fullscreenElement) document.exitFullscreen(); eveil?.release(); } },
  assistant: () => { A.ui.assistant = { fil: [] }; rend(); if (son.voixDispo) micro(); else setTimeout(() => document.querySelector('.parleur input')?.focus(), 50); },
  'assistant-fermer': () => { son.arreteEcoute(); son.tais(); A.ui.assistant = null; rend(); }, micro, demande: d => { son.arreteEcoute(); demande(d.v); },
  async confirmer() { const s = A.ui.assistant, c = s.attend; s.attend = null; s.fil.at(-1).confirme = null; try { await A.agir(c.op, c.args, true); s.fil.push({ texte: 'C’est fait.' }); } catch (e) { s.fil.push({ texte: e.message }); } rend(); },
};
const ENVOIS = {
  media: d => essaie(async () => {
    const r = A.ui.media, q = d.q.trim(); r.q = q; r.err = ''; r.res = r.podcasts = null;
    if (r.genre === 'lien') { const u = urlSure(/^https?:/.test(q) ? q : 'https://' + q); if (!u) throw new Error('Colle un lien complet, qui commence par https://'); const yt = sv.youtubeId(u); return A.jouer({ url: u, titre: yt ? 'Vidéo YouTube' : decodeURIComponent(u.split('/').pop().split('?')[0]) || u, sous: new URL(u).hostname, genre: yt ? 'youtube' : /\.(mp4|webm|m4v|mov)(\?|$)/i.test(u) ? 'video' : 'audio' }); }
    r.charge = true; rend();
    try { if (r.genre === 'radio') { r.res = await sv.chercheRadios(q); r.titreRes = 'Radios trouvées'; } else r.podcasts = await sv.cherchePodcasts(q); } catch { r.err = 'La recherche ne répond pas. Réessaie dans un instant.'; } finally { r.charge = false; }
  }),
  reveil: d => A.agir('reveil.garder', { at: d.at, jours: d.jours ? d.jours.split(',').map(Number) : [] }), rappel: d => A.agir('rappel.ajouter', { texte: d.texte, t: +new Date(d.t) }),
  item: (d, x) => A.agir('item.ajouter', { liste: x.liste, t: d.t }), liste: d => A.agir('liste.creer', d), agenda: d => A.agir('agenda.ajouter', { titre: d.titre, t: +new Date(d.t) }),
  invitation: async d => { const i = await A.agir('invitation.creer', d); if (!i) return; if (!centrale.peer) centrale.ouvre(); ouvre({ k: 'partage', nom: i.nom, url: lienDe(i) }); },
  nomappareil: d => { A.local.appareil = d.v.trim() || A.local.appareil; gardeLocal(); bulle('Nom enregistré'); rend(); }, nommaison: d => A.agir('maison.modifier', { nom: d.v }),
  ville: d => essaie(async () => { A.ui.villes = await sv.villes(d.q); }), tomtom: d => { A.local.tomtom = d.v.trim(); gardeLocal(); A.trajets = {}; bulle(d.v.trim() ? 'Clé enregistrée' : 'Clé retirée'); rend(); },
  lieu: d => essaie(async () => { A.ui.nomLieu = d.nom; A.ui.adresses = await sv.adresses(d.q); }),
  simuler: (d, x) => A.agir('appareil.simuler', { id: x.id, val: +d.v }), appareil: async (d, x) => { await A.agir('appareil.modifier', { id: x.id, ...d }); bulle('Enregistré'); },
  ajout: async d => { await A.agir('appareil.ajouter', d); fermeF(); bulle(`${d.nom} ajouté`); }, piece: (d, x) => A.agir('piece.garder', { id: x.id, nom: d.nom, dehors: !!d.dehors }),
  groupe: (d, x, f) => A.agir('groupe.garder', { nom: d.nom, ids: f.getAll('ids') }), diffuser: d => GESTES.diffuse({ v: d.texte }), demande: d => { son.arreteEcoute(); return demande(d.q); },
  ha: d => { let url = d.url.trim(); try { url = adresseWS(url).base; } catch { return bulle('Adresse invalide.', true); } if (location.protocol === 'https:' && url.startsWith('http:') && !/^http:\/\/(localhost|127\.)/.test(url)) return bulle('Depuis cette page https, il faut une adresse https://', true); A.local.ha = { url, jeton: d.jeton.trim() }; gardeLocal(); relieHA(); rend(); },
};
let jaugeT = 0;
const CHAMPS = {
  jauge(el, fin) {
    el.closest('.jauge').querySelector('output').textContent = el.value + el.dataset.u; const d = app(el.dataset.id); if (!d) return;
    if (!fin && (d.source === 'ha' || !chef()) && Date.now() - jaugeT < 400) return; jaugeT = Date.now();
    if (fin) A.agir('appareil.regler', { id: d.id, patch: { [el.dataset.k]: +el.value } }); else if (chef() && d.source === 'simule') { Object.assign(d.s, nettoie(d.type, { [el.dataset.k]: +el.value })); if (el.dataset.k === 'vol' && lecteur.pour.includes(d.id)) lecteur.volume(+el.value); }
  },
  volume: el => lecteur.volume(+el.value), mediaq: el => { A.ui.media.q = el.value; }, sortie: (el, fin) => { if (fin) { A.sortie = el.value; rend(); } },
  theme: (el, fin) => { if (fin) { A.local.theme = el.value; document.documentElement.dataset.theme = el.value; gardeLocal(); } }, item: (el, fin) => { if (fin) A.agir('item.cocher', { liste: el.dataset.liste, id: el.dataset.id }); },
  fichiers: (el, fin) => { if (fin) { A.fichiers.push(...[...el.files].map(f => ({ url: URL.createObjectURL(f), titre: f.name.replace(/\.\w+$/, ''), sous: 'Fichier de cet appareil', genre: 'audio' }))); rend(); } },
  ics: (el, fin) => fin && essaie(async () => { const evs = sv.lisICS(await el.files[0].text()); el.value = ''; if (!evs.length) throw new Error('Aucun événement lisible dans ce fichier.'); await A.agir('agenda.ajouter', { evs }, true); const r = evs.filter(e => e.repete).length; bulle(`${evs.length} événement${evs.length > 1 ? 's' : ''} importé${evs.length > 1 ? 's' : ''}${r ? ` (${r} se répètent : seule la première date est reprise)` : ''}`); }),
  restaurer: (el, fin) => fin && essaie(async () => { const j = JSON.parse(await el.files[0].text().finally(() => el.value = '')); const v = etatVide(); if (!j || j.v !== 1 || !Object.keys(v).every(k => j[k] === undefined || Array.isArray(j[k]) === Array.isArray(v[k])) || !(j.appareils || []).every(d => Object.hasOwn(TYPES, d.type) && d.s)) throw new Error('Ce fichier n’est pas une sauvegarde Maisonnée.'); if (!confirm('Remplacer le foyer actuel par cette sauvegarde ?')) return; A.etat = { ...v, ...j, invitations: A.etat.invitations }; relieHA(); change(); bulle('Foyer restauré'); }),
  b(el, fin) {
    const b = A.ui.feuille?.b; if (!b) return; const p = el.dataset.p.split('.'), k = p.pop(), x = p.length ? chemin(b, p.join('.')) : b;
    if (k === 'patch') x.patch = JSON.parse(el.value); else if (k === 'etat') Object.assign(x, JSON.parse(el.value)); else if (k === 'media') x.media = copie([...A.etat.radios, ...sv.RADIOS].find(r => r.url === el.value)); else if (k === 'sortie') x.cibles = el.value.split('|');
    else if (k === 'id') { x.id = el.value; const d = app(el.value); if ('patch' in x) x.patch = V.premiereCommande(d); else if (x.k === 'etat' && d) Object.assign(x, JSON.parse(V.etatsPossibles(d)[0].v)); } else x[k] = ['decal', 's'].includes(k) || (k === 'val' && el.type === 'number') ? +el.value : el.value;
    if (fin) { A.ui.feuille.err = ''; el.nodeName === 'SELECT' && el.blur(); rend(); }
  },
};
document.addEventListener('click', e => {
  son.deverrouilleSon();
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const f = GESTES[b.dataset.a]; if (f) { const { a, ...d } = b.dataset; f(d); }
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, fd = new FormData(f), g = ENVOIS[f.dataset.f]; if (!g) return;
  const vide = ['rappel', 'item', 'liste', 'agenda', 'invitation', 'reveil', 'demande', 'groupe', 'diffuser', 'ha'].includes(f.dataset.f) || (f.dataset.f === 'piece' && !f.dataset.id);
  g(Object.fromEntries(fd), f.dataset, fd); if (vide && f.dataset.f !== 'ha') f.reset();
});
for (const t of ['input', 'change']) document.addEventListener(t, e => { const c = e.target.dataset?.c; if (c) CHAMPS[c]?.(e.target, t === 'change'); });
document.addEventListener('pointerdown', e => { if (e.target.type === 'range') glisse = true; });
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => { if (glisse) setTimeout(() => { glisse = false; rend(); }, 50); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') A.ui.assistant ? GESTES['assistant-fermer']() : A.ui.feuille ? fermeF() : A.ui.ecran && GESTES.ecran();
  const m = e.key === 'Tab' && document.querySelector('#z-sonne > section, #z-assistant .feuille, #z-feuille .feuille');
  if (m) { const l = [...m.querySelectorAll('button,input,select,textarea,a[href]')].filter(x => !x.disabled), i = l.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === l.length - 1) { e.preventDefault(); l.at(e.shiftKey ? -1 : 0)?.focus(); } }
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; A.installable = true; rend(); });
window.addEventListener('hashchange', () => location.hash.startsWith('#rejoindre=') && demarre());
document.addEventListener('visibilitychange', async () => { if (!document.hidden) { tic(); chargeMeteo(); if (A.ui.ecran) eveil = await navigator.wakeLock?.request('screen').catch(() => null); } });
setInterval(tic, 1000); setInterval(chargeMeteo, 9e5);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
activeMotCle(); demarre();
