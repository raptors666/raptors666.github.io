import { Maison, ACTIONS } from './coeur.js';

const $ = (s) => document.querySelector(s);
const JOURS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const ORDRE = [1, 2, 3, 4, 5, 6, 0];
const MARQUES = { virtuel: 'Virtuel', shelly: 'Shelly', tasmota: 'Tasmota', wled: 'WLED', hue: 'Philips Hue', kasa: 'TP-Link Kasa', tapo: 'TP-Link Tapo', wiz: 'WiZ' };
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);

// Crée un élément. Les textes passent toujours par textContent : aucun nom d'appareil n'est interprété comme du HTML.
function h(balise, props = {}, ...enfants) {
  const e = document.createElement(balise);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...enfants.flat().filter((x) => x != null && x !== false));
  return e;
}
const ICONES = {
  lumiere: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z',
  prise: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0ZM12 17v4',
};
function icone(nom) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': true })) s.setAttribute(k, v);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONES[nom]);
  s.append(p);
  return h('span', { class: 'icone' }, s);
}

/* ---------- liaison avec le programme PC, ou démo dans le navigateur ---------- */
let etat = { appareils: [], ambiances: [], programmes: [] };
let demo = null;
let connecte = true;
let enCours = 0;

async function api(nom, args = {}) {
  enCours++;
  try {
    if (demo) {
      if (!ACTIONS.includes(nom)) throw new Error('Disponible seulement avec le programme PC');
      try { return await demo[nom](args); } finally { etat = demo.etat(); }
    }
    let r;
    try {
      r = await fetch(`api/${nom}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    } catch { connecte = false; throw new Error('Le programme Ma Maison est fermé : relance Ma-Maison.bat'); }
    const j = await r.json();
    if (j.etat) etat = j.etat;
    if (!r.ok) throw new Error(j.erreur);
    return j.resultat;
  } finally { enCours--; }
}
// Lance une action, affiche l'erreur éventuelle, puis redessine.
async function faire(nom, args, bravo) {
  try {
    const r = await api(nom, args);
    if (bravo) dire(bravo);
    return r ?? true;
  } catch (e) { dire(e.message); return false; } finally { dessiner(); }
}
let minuterie;
function dire(t) {
  $('#message').textContent = t;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => { $('#message').textContent = ''; }, 6000);
}
async function rafraichir() {
  if (demo || enCours || document.hidden) return;
  try {
    const j = await (await fetch('api/etat')).json();
    if (enCours) return; // une commande est partie entre-temps
    etat = j;
    connecte = true;
  } catch { connecte = false; }
  // Ne pas effacer un formulaire en cours de saisie ni un curseur tenu à la souris.
  if (onglet === 'maison' && !glisse) dessiner(); else bandeau();
}

/* ---------- réglages ---------- */
const trouver = (id) => etat.appareils.find((d) => d.id === id);
const attente = new Map();
let glisse = false;
// Applique tout de suite à l'écran, et n'envoie que la dernière valeur d'un curseur.
function regler(d, changements, delai = 0) {
  const x = trouver(d.id);
  if (!x) return;
  x.etat = { ...x.etat, on: true, ...changements };
  if (changements.couleur) delete x.etat.temp;
  if (changements.temp) delete x.etat.couleur;
  const a = attente.get(d.id) ?? { c: {} };
  clearTimeout(a.t);
  a.c = { ...a.c, ...changements };
  if (changements.couleur) delete a.c.temp;
  if (changements.temp) delete a.c.couleur;
  a.t = setTimeout(() => { attente.delete(d.id); faire('regler', { id: d.id, changements: a.c }); }, delai);
  attente.set(d.id, a);
}

function teinte(d) {
  if (d.genre !== 'lumiere') return '#8fd6a8';
  if (d.etat.couleur) return d.etat.couleur;
  const t = ((d.etat.temp ?? 2900) - 2200) / 4300;
  return `color-mix(in oklab, #ffb04d, #cfe4ff ${Math.round(Math.min(1, Math.max(0, t)) * 100)}%)`;
}
function statut(d) {
  if (!d.enLigne) return 'Ne répond pas';
  if (!d.etat.on) return 'Éteint';
  const t = ['Allumé'];
  if (d.caps.lum && d.etat.lum) t.push(`${d.etat.lum} %`);
  if (Number.isFinite(d.etat.watts)) t.push(`${d.etat.watts.toFixed(d.etat.watts < 10 ? 1 : 0).replace('.', ',')} W`);
  return t.join(' · ');
}
function curseur(d, props) {
  return h('input', {
    type: 'range', min: 1, max: 100, value: d.etat.lum ?? 50, 'aria-label': `Luminosité de ${d.nom}`, ...props,
    onpointerdown: () => { glisse = true; },
    oninput: (e) => { const s = e.target.closest('.tuile')?.querySelector('small'); if (s) s.textContent = `Allumé · ${e.target.value} %`; regler(d, { lum: +e.target.value }, 150); },
  });
}
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { glisse = false; });

function tuile(d) {
  return h('div', { class: `tuile${d.etat.on && d.enLigne ? ' on' : ''}${d.enLigne ? '' : ' perdu'}`, style: { '--teinte': teinte(d) } },
    h('button', { class: 'bascule', 'aria-pressed': String(!!d.etat.on), 'data-cle': `b${d.id}`, onclick: () => { regler(d, { on: !trouver(d.id).etat.on }); dessiner(); } },
      icone(d.genre), h('span', {}, h('strong', {}, d.nom), h('small', {}, statut(d)))),
    h('button', { class: 'plus', 'aria-label': `Régler ${d.nom}`, title: 'Régler', 'data-cle': `p${d.id}`, onclick: () => fiche(d.id) }, '⋯'),
    d.caps.lum && curseur(d, { 'data-cle': `c${d.id}` }));
}

function fiche(id) {
  const d = trouver(id);
  const boite = $('#fiche');
  const nom = h('input', { value: d.nom, maxlength: 40, required: true });
  const piece = h('input', { value: d.piece, maxlength: 40, list: 'pieces' });
  const genre = h('select', {}, h('option', { value: 'prise', selected: d.genre === 'prise' }, 'Prise'), h('option', { value: 'lumiere', selected: d.genre === 'lumiere' }, 'Lumière'));
  const pastille = (titre, c, fond) => h('button', { type: 'button', class: 'pastille', title: titre, 'aria-label': titre, style: { background: fond }, onclick: () => { regler(d, c); dessiner(); } });
  boite.replaceChildren(h('form', { method: 'dialog', onsubmit: () => faire('modifier', { id, nom: nom.value, piece: piece.value, genre: genre.value }) },
    h('h2', {}, d.nom),
    d.caps.lum && h('label', { class: 'champ' }, h('span', {}, 'Luminosité'), curseur(d)),
    d.caps.temp && h('fieldset', {}, h('legend', {}, 'Blanc'), h('div', { class: 'pastilles' },
      pastille('Très chaud', { temp: 2200 }, '#ffa948'), pastille('Chaud', { temp: 2700 }, '#ffc987'), pastille('Neutre', { temp: 4000 }, '#fff1dc'), pastille('Froid', { temp: 6500 }, '#d6e6ff'))),
    d.caps.couleur && h('fieldset', {}, h('legend', {}, 'Couleur'), h('div', { class: 'pastilles' },
      [['Rouge', '#ff2a1f'], ['Orange', '#ff8000'], ['Vert', '#22e05a'], ['Turquoise', '#00d9d0'], ['Bleu', '#2b5cff'], ['Violet', '#8a3dff'], ['Rose', '#ff3fa4']].map(([t, c]) => pastille(t, { couleur: c }, c)),
      h('input', { type: 'color', value: d.etat.couleur ?? '#ffffff', 'aria-label': 'Autre couleur', title: 'Autre couleur', oninput: (e) => regler(d, { couleur: e.target.value }, 150) }))),
    h('label', { class: 'champ' }, h('span', {}, 'Nom'), nom),
    h('label', { class: 'champ' }, h('span', {}, 'Pièce'), piece),
    listePieces(),
    d.genre === 'prise' || !d.caps.lum ? h('label', { class: 'champ' }, h('span', {}, 'Ce que c’est'), genre) : null,
    h('p', { class: 'note' }, [MARQUES[d.type], d.ip].filter(Boolean).join(' · ')),
    h('div', { class: 'ligne entre' },
      h('button', { type: 'button', class: 'danger', onclick: () => { if (confirm(`Retirer « ${d.nom} » ?`)) { boite.close(); faire('supprimer', { id }); } } }, 'Retirer'),
      h('div', { class: 'ligne' }, h('button', { type: 'button', class: 'discret', onclick: () => boite.close() }, 'Fermer'), h('button', { class: 'fort' }, 'Enregistrer')))));
  boite.showModal();
}
const listePieces = () => h('datalist', { id: 'pieces' }, [...new Set([...etat.appareils.map((d) => d.piece), 'Salon', 'Chambre', 'Cuisine', 'Bureau'])].map((p) => h('option', { value: p })));
const champ = (titre, x) => h('label', { class: 'champ' }, h('span', {}, titre), x);

/* ---------- pages ---------- */
let onglet = 'maison';
let trouves = null;
let cherche = false;

const vide = (titre, texte, ...boutons) => h('div', { class: 'vide' }, h('h2', {}, titre), h('p', {}, texte), h('div', { class: 'ligne' }, boutons));
const versAjout = (classe = 'fort') => h('button', { class: classe, onclick: () => aller('ajouter') }, 'Ajouter un appareil');

const PAGES = {
  maison: ['Maison', () => {
    if (!etat.appareils.length) {
      return [vide('Aucun appareil pour l’instant', 'Cherche les prises et lampes de ta maison, ou essaie avec des appareils virtuels.',
        versAjout(), h('button', { onclick: () => faire('ajouterVirtuels') }, 'Essayer avec des virtuels'))];
    }
    const n = etat.appareils.filter((d) => d.etat.on && d.enLigne).length;
    const pieces = Map.groupBy(etat.appareils, (d) => d.piece);
    return [
      h('div', { class: 'ligne entre resume' }, h('p', {}, n ? `${n} allumé${n > 1 ? 's' : ''} sur ${etat.appareils.length}` : 'Tout est éteint'),
        h('div', { class: 'ligne' },
          etat.ambiances.map((a) => h('button', { 'data-cle': `a${a.id}`, onclick: () => faire('ambianceLancer', { id: a.id }) }, a.nom)),
          h('button', { 'data-cle': 'tout', disabled: !n, onclick: () => faire('tout', { on: false }) }, 'Tout éteindre'))),
      ...[...pieces].map(([piece, l]) => {
        const on = l.some((d) => d.etat.on);
        return h('section', {}, h('div', { class: 'ligne entre' }, h('h2', {}, piece),
          l.length > 1 && h('button', { class: 'discret', 'data-cle': `s${piece}`, onclick: () => faire('tout', { on: !on, piece }) }, on ? 'Éteindre la pièce' : 'Allumer la pièce')),
        h('div', { class: 'grille' }, l.map(tuile)));
      }),
    ];
  }],

  ambiances: ['Ambiances', () => {
    if (!etat.appareils.length) return [vide('Les ambiances', 'Ajoute d’abord un appareil, puis mémorise ici tes réglages préférés.', versAjout())];
    const nom = h('input', { placeholder: 'Soirée film', maxlength: 40, required: true });
    const cases = etat.appareils.map((d) => h('label', { class: 'case' }, h('input', { type: 'checkbox', value: d.id, checked: true }), `${d.nom} (${statut(d).toLowerCase()})`));
    return [
      h('form', { class: 'carte', onsubmit: (e) => { e.preventDefault(); faire('ambianceCreer', { nom: nom.value, appareils: cases.map((c) => c.firstChild).filter((c) => c.checked).map((c) => c.value) }, 'Ambiance enregistrée'); } },
        h('h2', {}, 'Nouvelle ambiance'),
        h('p', { class: 'note' }, 'Règle d’abord tes lampes dans « Maison ». L’ambiance mémorise leur état actuel, et un clic suffira pour le retrouver.'),
        champ('Nom', nom), h('fieldset', {}, h('legend', {}, 'Appareils'), h('div', {}, cases)), h('div', {}, h('button', { class: 'fort' }, 'Enregistrer l’ambiance'))),
      h('div', { class: 'liste' }, etat.ambiances.map((a) => h('div', { class: 'rang' },
        h('div', { class: 'corps' }, h('strong', {}, a.nom), h('small', {}, `${a.nombre} appareil${a.nombre > 1 ? 's' : ''}`)),
        h('button', { onclick: () => faire('ambianceLancer', { id: a.id }, `« ${a.nom} » lancée`) }, 'Lancer'),
        h('button', { class: 'danger', onclick: () => confirm(`Supprimer « ${a.nom} » et ses programmes ?`) && faire('ambianceSupprimer', { id: a.id }) }, 'Supprimer')))),
    ];
  }],

  programmes: ['Programmes', () => {
    if (!etat.appareils.length) return [vide('Les programmes', 'Ajoute d’abord un appareil, puis choisis ici à quelle heure il s’allume ou s’éteint.', versAjout())];
    const heure = h('input', { type: 'time', value: '19:00', required: true });
    const quoi = h('select', {},
      etat.appareils.flatMap((d) => [[true, 'Allumer'], [false, 'Éteindre']].map(([on, t]) => h('option', { value: JSON.stringify({ type: 'appareil', id: d.id, on }) }, `${t} : ${d.nom}`))),
      etat.ambiances.map((a) => h('option', { value: JSON.stringify({ type: 'ambiance', id: a.id }) }, `Ambiance : ${a.nom}`)));
    const jours = ORDRE.map((j) => h('label', { class: 'case' }, h('input', { type: 'checkbox', value: j, checked: true }), JOURS[j]));
    const cible = (c) => (c.type === 'ambiance' ? `Ambiance : ${etat.ambiances.find((a) => a.id === c.id)?.nom}` : `${c.on ? 'Allumer' : 'Éteindre'} : ${trouver(c.id)?.nom}`);
    return [
      h('form', { class: 'carte', onsubmit: (e) => { e.preventDefault(); faire('programmeCreer', { heure: heure.value, cible: JSON.parse(quoi.value), jours: jours.map((c) => c.firstChild).filter((c) => c.checked).map((c) => +c.value) }, 'Programme enregistré'); } },
        h('h2', {}, 'Nouveau programme'), champ('Heure', heure), champ('Action', quoi),
        h('fieldset', {}, h('legend', {}, 'Jours'), h('div', {}, jours)),
        h('p', { class: 'note' }, demo ? 'Dans la démo, les programmes marchent tant que cette page est ouverte.' : 'Le PC doit être allumé, avec Ma Maison lancée, à l’heure choisie.'),
        h('div', {}, h('button', { class: 'fort' }, 'Enregistrer le programme'))),
      h('div', { class: 'liste' }, [...etat.programmes].sort((a, b) => a.heure.localeCompare(b.heure)).map((p) => h('div', { class: 'rang' },
        h('span', { class: 'heure' }, p.heure),
        h('div', { class: 'corps' }, h('strong', {}, cible(p.cible)), h('small', {}, p.jours.length === 7 ? 'Tous les jours' : ORDRE.filter((j) => p.jours.includes(j)).map((j) => JOURS[j]).join(', '))),
        h('label', { class: 'case' }, h('input', { type: 'checkbox', checked: p.actif, onchange: (e) => faire('programmeActiver', { id: p.id, actif: e.target.checked }) }), 'Actif'),
        h('button', { class: 'danger', onclick: () => faire('programmeSupprimer', { id: p.id }) }, 'Supprimer')))),
    ];
  }],

  ajouter: ['Ajouter', () => {
    if (demo) {
      return [vide('Installe le programme sur ton PC', 'Cette page en ligne est une démo : un site web n’a pas le droit de parler aux appareils de ta maison. Le programme gratuit pour Windows, lui, le peut. Télécharge-le, double-clique dessus, et la même page s’ouvrira avec tes vrais appareils.',
        h('a', { class: 'bouton fort', href: 'Ma-Maison.bat', download: true }, 'Télécharger Ma-Maison.bat')), h('button', { class: 'discret', onclick: () => faire('ajouterVirtuels', {}, 'Appareils virtuels ajoutés') }, 'Ajouter d’autres appareils virtuels')];
    }
    const ip = h('input', { placeholder: '192.168.1.42', inputmode: 'decimal', required: true });
    return [
      h('div', { class: 'vide', style: { 'margin-bottom': '24px' } }, h('h2', {}, 'Chercher sur mon réseau'),
        h('p', {}, 'Shelly, Tapo, Kasa, Philips Hue, WiZ, WLED et Tasmota. L’appareil doit déjà être sur le même Wi-Fi ou réseau que ce PC ; la première connexion au Wi-Fi se fait avec l’appli de la marque.'),
        h('button', { class: 'fort', disabled: cherche, onclick: () => lancerRecherche('chercher') }, cherche ? 'Recherche en cours…' : 'Chercher mes appareils')),
      trouves && resultats(),
      h('form', { class: 'carte', onsubmit: (e) => { e.preventDefault(); lancerRecherche('chercherAdresse', { ip: ip.value.trim() }); } },
        h('h2', {}, 'Il n’apparaît pas ?'), champ('Son adresse IP (visible dans l’appli de la marque ou sur ta box)', ip), h('div', {}, h('button', { disabled: cherche }, 'Chercher à cette adresse'))),
      h('button', { class: 'discret', onclick: () => faire('ajouterVirtuels', {}, 'Appareils virtuels ajoutés') }, 'Ajouter des appareils virtuels pour essayer'),
    ];
  }],
};

async function lancerRecherche(nom, args) {
  cherche = true;
  dessiner();
  try { trouves = await api(nom, args); } catch (e) { dire(e.message); }
  cherche = false;
  dessiner();
}

function resultats() {
  if (!trouves.length) return vide('Rien trouvé', 'Vérifie que l’appareil est branché et sur le même réseau que ce PC, et que Windows autorise « Node.js » sur les réseaux privés. Les prises Tuya / Smart Life et les appareils purement Google Home ou Matter ne sont pas pris en charge.');
  const piece = h('input', { placeholder: 'Salon', maxlength: 40, list: 'pieces' });
  const prets = trouves.filter((d) => !d.besoin && !d.bloque);
  const cases = new Map(prets.filter((d) => !d.deja).map((d) => [d.n, h('input', { type: 'checkbox', checked: true, 'aria-label': d.nom })]));
  const rang = (d, ...suite) => h('div', { class: 'rang' }, cases.get(d.n), h('div', { class: 'corps' }, h('strong', {}, d.nom), h('small', {}, `${MARQUES[d.type]} · ${d.ip}${d.deja ? ' · déjà ajouté' : ''}`), d.bloque && h('small', {}, d.bloque)), ...suite);
  const tapos = trouves.filter((d) => d.besoin === 'tapo');
  const email = h('input', { type: 'email', required: true, autocomplete: 'username' });
  const mdp = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
  return h('section', { class: 'liste' },
    h('h2', {}, `${trouves.length} trouvé${trouves.length > 1 ? 's' : ''}`),
    trouves.filter((d) => d.besoin !== 'tapo').map((d) => rang(d, d.besoin === 'hue' && h('button', { onclick: () => lancerRecherche('lierHue', { n: d.n }) }, 'J’ai appuyé sur le bouton du pont'))),
    tapos.length > 0 && h('form', { class: 'carte', onsubmit: (e) => { e.preventDefault(); lancerRecherche('compteTapo', { email: email.value, motdepasse: mdp.value }); } },
      h('h2', {}, `${tapos.length} appareil${tapos.length > 1 ? 's' : ''} Tapo à débloquer`),
      h('p', { class: 'note' }, 'Ces appareils demandent ton compte Tapo. Il est gardé dans un fichier sur ce PC et sert seulement à parler à tes appareils. Dans l’appli Tapo, active aussi « Compatibilité tierce » (Moi > Services tiers).'),
      champ('E-mail Tapo', email), champ('Mot de passe Tapo', mdp), h('div', {}, h('button', { class: 'fort', disabled: cherche }, 'Connecter'))),
    cases.size > 0 && h('form', { class: 'carte', onsubmit: async (e) => {
      e.preventDefault();
      const numeros = [...cases].filter(([, c]) => c.checked).map(([n]) => n);
      if (!numeros.length) return dire('Coche au moins un appareil');
      if (await faire('ajouterTrouves', { numeros, piece: piece.value })) { trouves = null; aller('maison'); }
    } }, champ('Pièce', piece), listePieces(), h('div', {}, h('button', { class: 'fort' }, 'Ajouter les appareils cochés'))));
}

function bandeau() {
  const b = $('#bandeau');
  b.hidden = connecte && !demo;
  b.textContent = demo ? 'Démo : ces appareils sont virtuels. Pour commander les tiens, va dans « Ajouter ».' : 'Le programme Ma Maison est fermé. Relance Ma-Maison.bat pour reprendre la main.';
}
function dessiner() {
  bandeau();
  const cle = document.activeElement?.dataset?.cle;
  $('#onglets').replaceChildren(...Object.entries(PAGES).map(([k, [t]]) => h('button', { 'aria-current': k === onglet ? 'page' : null, 'data-cle': `o${k}`, onclick: () => aller(k) }, t)));
  if (!glisse) $('#page').replaceChildren(...PAGES[onglet][1]().filter(Boolean));
  if (cle) document.querySelector(`[data-cle="${CSS.escape(cle)}"]`)?.focus();
}
function aller(k) { onglet = k; dessiner(); }

if (LOCAL) {
  await rafraichir();
  setInterval(rafraichir, 3000);
} else {
  let config = null;
  try { config = JSON.parse(localStorage.getItem('ma-maison-demo')); } catch {}
  demo = new Maison({ config: config ?? {}, sauver: (c) => { try { localStorage.setItem('ma-maison-demo', JSON.stringify(c)); } catch {} } });
  if (!config) demo.ajouterVirtuels();
  etat = demo.etat();
  setInterval(async () => { await demo.horloge(); const neuf = demo.etat(); if (JSON.stringify(neuf) !== JSON.stringify(etat) && !enCours) { etat = neuf; if (onglet === 'maison') dessiner(); } }, 5000);
}
dessiner();
