// L'état du foyer et la seule porte pour le modifier : executer(etat, op, args, ctx).
// L'appareil « centrale » exécute ; les autres membres lui envoient leurs demandes.
import { alea, borne, jourCle, urlSure, copie } from './outils.js';

export const TYPES = {
  lumiere: 'Lumière', prise: 'Prise', thermostat: 'Thermostat', volet: 'Volet', serrure: 'Serrure',
  camera: 'Caméra', sonnette: 'Sonnette', capteur: 'Capteur', media: 'Enceinte', tele: 'Téléviseur', aspirateur: 'Aspirateur',
};
export const MODES = { chauffe: 'Chauffage', clim: 'Clim', auto: 'Auto', off: 'Arrêt' };
export const estMedia = d => d.type === 'media' || d.type === 'tele';

const num = (a, b) => v => (v === null || v === '' || !Number.isFinite(+v)) ? undefined : borne(+v, a, b);
const bool = v => typeof v === 'boolean' ? v : undefined;
const txt = n => v => String(v ?? '').slice(0, n);
const parmi = l => v => l.includes(v) ? v : undefined;
// Ce qu'on a le droit de commander, type par type. Tout le reste est jeté.
export const COMMANDES = {
  lumiere: { on: bool, bri: num(1, 100), ct: num(2000, 6500), couleur: v => v === null ? null : /^#[0-9a-f]{6}$/i.test(v) ? v : undefined },
  prise: { on: bool },
  thermostat: { cible: num(5, 32), mode: parmi(Object.keys(MODES)) },
  volet: { pos: num(0, 100) },
  serrure: { ferme: bool },
  camera: { on: bool }, sonnette: {}, capteur: {},
  media: { lecture: bool, vol: num(0, 100) }, tele: { on: bool, lecture: bool, vol: num(0, 100) },
  aspirateur: { on: bool },
};
export function nettoie(type, patch) {
  const r = {};
  for (const [k, f] of Object.entries(COMMANDES[type] || {})) {
    if (!patch || !Object.hasOwn(patch, k)) continue;
    const v = f(patch[k]);
    if (v !== undefined) r[k] = v;
  }
  if (type === 'lumiere') {
    if (r.bri !== undefined && r.on === undefined) r.on = true;
    if (r.couleur) r.on ??= true;
    if (r.ct !== undefined && !r.couleur) { r.couleur = null; r.on ??= true; }
  }
  return r;
}

const INITIAUX = {
  lumiere: { on: false, bri: 80, ct: 2700, couleur: null }, prise: { on: false },
  thermostat: { temp: 19, cible: 19, mode: 'chauffe' }, volet: { pos: 100 }, serrure: { ferme: true },
  camera: { on: true }, sonnette: {}, capteur: { val: 20, unite: '°C' },
  media: { lecture: false, vol: 35, titre: '' }, tele: { on: false, lecture: false, vol: 30, titre: '' }, aspirateur: { on: false },
};
export const nouvelAppareil = (type, nom, piece, s = {}) =>
  ({ id: 'd' + alea(8), nom, piece, type, source: 'simule', fav: false, dispo: true, s: { ...INITIAUX[type], ...s } });

export function etatVide(nom = 'Ma maison') {
  return {
    v: 1, maison: { nom, lat: 48.8566, lon: 2.3522, ville: 'Paris', adresse: null, lieux: [] },
    pieces: [], appareils: [], ambiances: [], routines: [], groupes: [],
    minuteurs: [], reveils: [], rappels: [], listes: [{ id: 'courses', nom: 'Courses', items: [] }], agenda: [],
    journal: [], sonne: [], radios: [], invitations: [],
  };
}

export function etatDemo() {
  const e = etatVide('Maison témoin');
  const P = (id, nom, dehors) => { e.pieces.push({ id, nom, dehors: !!dehors }); return id; };
  const sa = P('salon', 'Salon'), cu = P('cuisine', 'Cuisine'), ch = P('chambre', 'Chambre'),
    en = P('enfants', 'Chambre enfants'), sb = P('sdb', 'Salle de bain'), et = P('entree', 'Entrée'), ja = P('jardin', 'Jardin', true);
  const A = (id, t, nom, p, s, fav) => e.appareils.push({ ...nouvelAppareil(t, nom, p, s), id, fav: !!fav });
  A('plafonnier', 'lumiere', 'Plafonnier', sa, { on: true, bri: 70 }, true);
  A('lampadaire', 'lumiere', 'Lampadaire', sa, { on: true, bri: 45, couleur: '#ff8a4c' });
  A('voletsalon', 'volet', 'Volet du salon', sa, { pos: 100 }, true);
  A('thermo', 'thermostat', 'Thermostat', sa, { temp: 19.4, cible: 20 }, true);
  A('ensalon', 'media', 'Enceinte du salon', sa, {}, true);
  A('tele', 'tele', 'Télé', sa);
  A('lcuisine', 'lumiere', 'Spots', cu, { bri: 100, ct: 4000 });
  A('cafetiere', 'prise', 'Cafetière', cu, {}, true);
  A('encuisine', 'media', 'Enceinte de la cuisine', cu);
  A('fumee', 'capteur', 'Détecteur de fumée', cu, { val: false, sorte: 'fumee', unite: '' });
  A('lchambre', 'lumiere', 'Lampe de chevet', ch, { bri: 30, ct: 2200 });
  A('voletchambre', 'volet', 'Volet de la chambre', ch, { pos: 0 });
  A('tchambre', 'capteur', 'Température', ch, { val: 18.2, unite: '°C', sorte: 'temp' });
  A('lenfants', 'lumiere', 'Veilleuse', en, { on: true, bri: 20, couleur: '#8f7bff' });
  A('tenfants', 'capteur', 'Température', en, { val: 18.9, unite: '°C', sorte: 'temp' });
  A('lsdb', 'lumiere', 'Miroir', sb, { ct: 5000 });
  A('hsdb', 'capteur', 'Humidité', sb, { val: 58, unite: '%', sorte: 'hum' });
  A('lentree', 'lumiere', "Plafonnier de l'entrée", et);
  A('porte', 'serrure', "Porte d'entrée", et, {}, true);
  A('sonnette', 'sonnette', 'Sonnette', et);
  A('mouvement', 'capteur', 'Mouvement', et, { val: false, unite: '', sorte: 'mouvement' });
  A('robot', 'aspirateur', 'Aspirateur', et);
  A('guirlande', 'lumiere', 'Guirlande', ja, { bri: 60, ct: 2400 });
  A('camjardin', 'camera', 'Caméra du jardin', ja, {}, true);
  e.ambiances = [
    { id: 'matin', nom: 'Bonjour', commandes: [{ id: 'voletsalon', patch: { pos: 100 } }, { id: 'voletchambre', patch: { pos: 100 } }, { id: 'cafetiere', patch: { on: true } }, { id: 'lcuisine', patch: { on: true, bri: 80 } }] },
    { id: 'film', nom: 'Soirée film', commandes: [{ id: 'plafonnier', patch: { on: false } }, { id: 'lampadaire', patch: { on: true, bri: 15, couleur: '#ff8a4c' } }, { id: 'voletsalon', patch: { pos: 0 } }, { id: 'tele', patch: { on: true } }] },
    { id: 'nuit', nom: 'Bonne nuit', commandes: [...['plafonnier', 'lampadaire', 'lcuisine', 'lsdb', 'lentree', 'guirlande', 'cafetiere', 'tele'].map(id => ({ id, patch: { on: false } })), { id: 'porte', patch: { ferme: true } }, { id: 'voletsalon', patch: { pos: 0 } }, { id: 'voletchambre', patch: { pos: 0 } }, { id: 'thermo', patch: { cible: 17 } }] },
  ];
  e.routines = [
    { id: 'rsoir', nom: 'Volets au coucher du soleil', active: true, declencheurs: [{ k: 'soleil', ev: 'coucher', decal: 15, jours: [] }], conditions: [], actions: [{ k: 'appareil', id: 'voletsalon', patch: { pos: 0 } }, { k: 'appareil', id: 'guirlande', patch: { on: true } }] },
    { id: 'rmatin', nom: 'Réveil en semaine', active: false, declencheurs: [{ k: 'heure', at: '07:00', jours: [1, 2, 3, 4, 5] }], conditions: [], actions: [{ k: 'ambiance', id: 'matin' }, { k: 'dire', texte: 'Bonjour ! Le café est lancé.' }] },
    { id: 'rpassage', nom: "Lumière de l'entrée la nuit", active: true, declencheurs: [{ k: 'etat', id: 'mouvement', prop: 'val', cmp: '=', val: true }], conditions: [{ k: 'entre', de: '20:00', a: '07:00' }], actions: [{ k: 'appareil', id: 'lentree', patch: { on: true, bri: 40 } }, { k: 'attendre', s: 120 }, { k: 'appareil', id: 'lentree', patch: { on: false } }] },
  ];
  e.groupes = [{ id: 'partout', nom: 'Partout', ids: ['ensalon', 'encuisine'] }];
  e.listes[0].items = [{ id: 'i1', t: 'Lait', ok: false }, { id: 'i2', t: 'Pain', ok: false }, { id: 'i3', t: 'Café', ok: true }];
  return e;
}

/* ---------- droits ---------- */
export const ROLES = { admin: 'Administrateur', membre: 'Membre', invite: 'Invité' };
const INVITE = new Set(['appareil.regler', 'ambiance.lancer', 'media.jouer']);
const ADMIN = new Set(['appareil.ajouter', 'appareil.modifier', 'appareil.suppr', 'piece.garder', 'piece.suppr', 'maison.modifier', 'invitation.creer', 'invitation.suppr', 'journal.vider']);
const interditInvite = d => !d || ['serrure', 'camera', 'sonnette'].includes(d.type);
export function autorise(etat, role, op, a) {
  if (role === 'admin') return true;
  if (role === 'membre') return !ADMIN.has(op);
  if (role !== 'invite' || !INVITE.has(op)) return false;
  const app = id => etat.appareils.find(d => d.id === id);
  if (op === 'appareil.regler') return !interditInvite(app(a?.id));
  if (op === 'ambiance.lancer') return !etat.ambiances.find(x => x.id === a?.id)?.commandes.some(c => interditInvite(app(c.id)));
  return true;
}
// Ce que chaque rôle reçoit : un invité ne voit ni caméras, ni serrures, ni vie privée du foyer.
export function vuePour(etat, role) {
  const e = copie(etat);
  e.invitations = [];
  if (role === 'invite') {
    Object.assign(e, { appareils: e.appareils.filter(d => !interditInvite(d)), journal: [], agenda: [], listes: [], rappels: [], minuteurs: [], reveils: [], sonne: [], routines: [] });
    e.ambiances = e.ambiances.filter(x => x.commandes.every(c => e.appareils.some(d => d.id === c.id)));
    Object.assign(e.maison, { adresse: null, lieux: [] });
  }
  return e;
}

/* ---------- opérations ---------- */
const range = (liste, x) => { const i = liste.findIndex(y => y.id === x.id); i < 0 ? liste.push(x) : liste[i] = x; };
const ote = (etat, cle, id) => { etat[cle] = etat[cle].filter(x => x.id !== id); };
const nom = (v, defaut) => txt(60)(v).trim() || defaut;
const jours = j => Array.isArray(j) ? [...new Set(j.map(Number).filter(n => n >= 0 && n <= 6))].sort() : [];
const hhmm = h => /^([01]\d|2[0-3]):[0-5]\d$/.test(h) ? h : null;
const exige = (v, msg) => { if (v === null || v === undefined || v === false || v === '') throw new Error(msg); return v; };

export function note(etat, texte, x = {}) {
  etat.journal.unshift({ t: Date.now(), texte: txt(200)(texte), ...x });
  if (etat.journal.length > 400) etat.journal.length = 400;
}
export function decris(d, p) {
  if ('ferme' in p) return p.ferme ? `${d.nom} verrouillée` : `${d.nom} déverrouillée`;
  if ('pos' in p) return p.pos === 0 ? `${d.nom} fermé` : p.pos === 100 ? `${d.nom} ouvert` : `${d.nom} à ${p.pos} %`;
  if ('cible' in p) return `${d.nom} réglé sur ${String(p.cible).replace('.', ',')} °C`;
  if ('mode' in p) return `${d.nom} : ${MODES[p.mode].toLowerCase()}`;
  if (p.on === false) return `${d.nom} : arrêt`;
  if ('bri' in p) return `${d.nom} à ${Math.round(p.bri)} %`;
  if ('couleur' in p || 'ct' in p) return `${d.nom} : couleur changée`;
  if (p.on) return `${d.nom} : marche`;
  if ('vol' in p) return `${d.nom} : volume ${Math.round(p.vol)} %`;
  if ('lecture' in p) return `${d.nom} : ${p.lecture ? 'lecture' : 'pause'}`;
  return d.nom;
}
function actionPropre(etat, a) {
  const app = etat.appareils.find(d => d.id === a.id);
  switch (a.k) {
    case 'appareil': {
      exige(app, 'Choisis un appareil pour chaque action.');
      const patch = nettoie(app.type, a.patch);
      if (patch.ferme === false) throw new Error('Une routine ne peut pas déverrouiller une porte.');
      exige(Object.keys(patch).length, `Rien à régler sur ${app.nom}.`);
      return { k: 'appareil', id: a.id, patch };
    }
    case 'ambiance': exige(etat.ambiances.some(x => x.id === a.id), 'Ambiance introuvable.'); return { k: 'ambiance', id: a.id };
    case 'attendre': return { k: 'attendre', s: exige(num(1, 7200)(a.s), 'Durée d’attente invalide.') };
    case 'dire': case 'notifier': return { k: a.k, texte: exige(txt(200)(a.texte).trim(), 'Écris le message à annoncer.') };
    case 'media': return { k: 'media', cibles: cibles(a.cibles), media: mediaPropre(a.media) };
  }
  throw new Error('Action inconnue.');
}
function declencheurPropre(etat, d) {
  switch (d.k) {
    case 'heure': return { k: 'heure', at: exige(hhmm(d.at), 'Heure invalide.'), jours: jours(d.jours) };
    case 'soleil': return { k: 'soleil', ev: d.ev === 'lever' ? 'lever' : 'coucher', decal: num(-180, 180)(d.decal) ?? 0, jours: jours(d.jours) };
    case 'phrase': return { k: 'phrase', texte: exige(txt(80)(d.texte).trim(), 'Écris la phrase qui lance la routine.') };
    case 'etat': {
      exige(etat.appareils.some(x => x.id === d.id), 'Choisis l’appareil qui déclenche la routine.');
      const val = typeof d.val === 'boolean' ? d.val : Number.isFinite(+d.val) && d.val !== '' ? +d.val : txt(40)(d.val);
      return { k: 'etat', id: d.id, prop: exige(parmi(['on', 'val', 'temp', 'pos', 'ferme', 'lecture', 'appui'])(d.prop), 'Déclencheur invalide.'), cmp: parmi(['=', '<', '>'])(d.cmp) || '=', val };
    }
  }
  throw new Error('Déclencheur inconnu.');
}
function conditionPropre(etat, c) {
  if (c.k === 'entre') return { k: 'entre', de: exige(hhmm(c.de), 'Heure invalide.'), a: exige(hhmm(c.a), 'Heure invalide.') };
  if (c.k === 'etat') return declencheurPropre(etat, c);
  throw new Error('Condition inconnue.');
}
export function mediaPropre(m) {
  const url = exige(urlSure(m?.url), 'Adresse du média invalide (il faut https://…).');
  return { url, titre: nom(m.titre, 'Sans titre'), sous: txt(80)(m.sous), genre: parmi(['audio', 'video', 'youtube'])(m.genre) || 'audio', image: urlSure(m.image) };
}
const cibles = c => (Array.isArray(c) ? c : []).slice(0, 30).map(String);

const OPS = {
  'appareil.regler'(e, a, ctx) {
    const d = exige(e.appareils.find(x => x.id === a.id), 'Appareil introuvable.');
    if (!d.dispo) throw new Error(`${d.nom} ne répond pas.`);
    const patch = nettoie(d.type, a.patch);
    exige(Object.keys(patch).length, `Commande impossible sur ${d.nom}.`);
    const avant = { ...d.s };
    Object.assign(d.s, patch);
    if (!a.muet) note(e, decris(d, patch), { qui: ctx.qui, id: d.id, patch, ...(ctx.auto && { auto: true }) });
    ctx.effets.push({ k: 'appareil', d, patch, avant });
  },
  // Capteurs et sonnettes simulés : permet d'essayer ses routines sans matériel.
  'appareil.simuler'(e, a, ctx) {
    const d = exige(e.appareils.find(x => x.id === a.id && x.source === 'simule'), 'Seul un appareil simulé peut être déclenché à la main.'), avant = { ...d.s };
    if (d.type === 'sonnette') { d.s.appui = Date.now(); note(e, `${d.nom} : quelqu’un a sonné`, { id: d.id }); }
    else if (d.type === 'capteur') { d.s.val = typeof d.s.val === 'boolean' ? !d.s.val : num(-50, 5000)(a.val) ?? d.s.val; if (d.s.val === true) note(e, `${d.nom} : détection`, { id: d.id }); }
    ctx.effets.push({ k: 'change', d, avant });
  },
  'appareil.ajouter'(e, a) {
    exige(Object.hasOwn(TYPES, a.type), 'Type d’appareil inconnu.');
    e.appareils.push(nouvelAppareil(a.type, nom(a.nom, TYPES[a.type]), e.pieces.some(p => p.id === a.piece) ? a.piece : null));
  },
  'appareil.modifier'(e, a) {
    const d = exige(e.appareils.find(x => x.id === a.id), 'Appareil introuvable.');
    if ('nom' in a) { d.nom = nom(a.nom, d.nom); d.perso = true; }
    if ('piece' in a) { d.piece = e.pieces.some(p => p.id === a.piece) ? a.piece : null; d.perso = true; }
    if ('fav' in a) d.fav = !!a.fav;
  },
  'appareil.suppr'(e, a) {
    ote(e, 'appareils', a.id);
    e.ambiances.forEach(x => x.commandes = x.commandes.filter(c => c.id !== a.id));
    e.groupes.forEach(x => x.ids = x.ids.filter(c => c !== a.id));
    e.routines.forEach(r => {
      if ([...r.declencheurs, ...r.conditions, ...r.actions].some(x => x.id === a.id)) {
        r.declencheurs = r.declencheurs.filter(x => x.id !== a.id); r.actions = r.actions.filter(x => x.id !== a.id);
        r.conditions = r.conditions.filter(x => x.id !== a.id); r.active = false;
      }
    });
  },
  'piece.garder'(e, a) { range(e.pieces, { id: a.id || 'p' + alea(6), nom: nom(a.nom, 'Pièce'), dehors: !!a.dehors }); },
  'piece.suppr'(e, a) { ote(e, 'pieces', a.id); e.appareils.forEach(d => { if (d.piece === a.id) d.piece = null; }); },
  'maison.modifier'(e, a) {
    const m = e.maison;
    if ('nom' in a) m.nom = nom(a.nom, m.nom);
    if ('lat' in a) Object.assign(m, { lat: exige(num(-90, 90)(a.lat), 'Position invalide.'), lon: exige(num(-180, 180)(a.lon), 'Position invalide.'), ville: nom(a.ville, 'Maison') });
    if ('lieux' in a) m.lieux = (a.lieux || []).slice(0, 20).map(l => ({ nom: nom(l.nom, 'Lieu'), lat: num(-90, 90)(l.lat), lon: num(-180, 180)(l.lon), adresse: txt(120)(l.adresse) }));
  },
  'ambiance.garder'(e, a) {
    const commandes = (a.commandes || []).map(c => actionPropre(e, { k: 'appareil', ...c })).map(({ id, patch }) => ({ id, patch }));
    exige(commandes.length, 'Ajoute au moins un appareil.');
    range(e.ambiances, { id: a.id || 'a' + alea(6), nom: nom(a.nom, 'Ambiance'), commandes });
  },
  'ambiance.suppr'(e, a) { ote(e, 'ambiances', a.id); e.routines.forEach(r => r.actions = r.actions.filter(x => !(x.k === 'ambiance' && x.id === a.id))); },
  'ambiance.lancer'(e, a, ctx) {
    const s = exige(e.ambiances.find(x => x.id === a.id), 'Ambiance introuvable.'), rates = [];
    for (const c of s.commandes) try { OPS['appareil.regler'](e, { ...c, muet: true }, ctx); } catch { rates.push(e.appareils.find(d => d.id === c.id)?.nom || c.id); }
    note(e, `Ambiance « ${s.nom} »${rates.length ? ` (sans réponse : ${rates.join(', ')})` : ''}`, { qui: ctx.qui });
    return rates;
  },
  'routine.garder'(e, a) {
    const r = {
      id: a.id || 'r' + alea(6), nom: nom(a.nom, 'Routine'), active: a.active !== false,
      declencheurs: (a.declencheurs || []).map(x => declencheurPropre(e, x)), conditions: (a.conditions || []).map(x => conditionPropre(e, x)),
      actions: (a.actions || []).map(x => actionPropre(e, x)),
    };
    exige(r.declencheurs.length, 'Ajoute au moins un déclencheur.'); exige(r.actions.length, 'Ajoute au moins une action.');
    range(e.routines, r);
  },
  'routine.suppr'(e, a) { ote(e, 'routines', a.id); },
  'routine.activer'(e, a) { exige(e.routines.find(r => r.id === a.id), 'Routine introuvable.').active = !!a.active; },
  'routine.lancer'(e, a, ctx) { ctx.effets.push({ k: 'routine', r: exige(e.routines.find(r => r.id === a.id), 'Routine introuvable.') }); },
  'groupe.garder'(e, a) {
    const ids = [...new Set(a.ids || [])].filter(id => e.appareils.some(d => d.id === id && estMedia(d)));
    exige(ids.length > 1, 'Un groupe contient au moins deux enceintes.');
    range(e.groupes, { id: a.id || 'g' + alea(6), nom: nom(a.nom, 'Groupe'), ids });
  },
  'groupe.suppr'(e, a) { ote(e, 'groupes', a.id); },
  'minuteur.ajouter'(e, a) {
    const s = exige(num(1, 86400)(a.s), 'Durée invalide.');
    e.minuteurs.push({ id: 'm' + alea(6), nom: txt(60)(a.nom).trim(), s, fin: Date.now() + s * 1000 });
  },
  'minuteur.suppr'(e, a) { a.id ? ote(e, 'minuteurs', a.id) : e.minuteurs = []; },
  'reveil.garder'(e, a) {
    range(e.reveils, { id: a.id || 'v' + alea(6), at: exige(hhmm(a.at), 'Heure invalide.'), jours: jours(a.jours), nom: txt(60)(a.nom).trim(), actif: a.actif !== false });
  },
  'reveil.suppr'(e, a) { ote(e, 'reveils', a.id); },
  'rappel.ajouter'(e, a) { e.rappels.push({ id: 'n' + alea(6), texte: exige(txt(160)(a.texte).trim(), 'Écris ce qu’il faut te rappeler.'), t: exige(num(0, 9e15)(a.t), 'Date invalide.') }); e.rappels.sort((x, y) => x.t - y.t); },
  'rappel.suppr'(e, a) { ote(e, 'rappels', a.id); },
  'liste.creer'(e, a) { e.listes.push({ id: 'l' + alea(6), nom: nom(a.nom, 'Liste'), items: [] }); },
  'liste.suppr'(e, a) { ote(e, 'listes', a.id); },
  'item.ajouter'(e, a) {
    const l = exige(e.listes.find(x => x.id === a.liste) || e.listes[0], 'Crée d’abord une liste.');
    for (const t of [].concat(a.t).slice(0, 30)) { const v = txt(120)(t).trim(); if (v) l.items.push({ id: 'i' + alea(6), t: v[0].toUpperCase() + v.slice(1), ok: false }); }
  },
  'item.cocher'(e, a) { const i = e.listes.find(x => x.id === a.liste)?.items.find(x => x.id === a.id); if (i) i.ok = !i.ok; },
  'item.nettoyer'(e, a) { const l = e.listes.find(x => x.id === a.liste); if (l) l.items = l.items.filter(i => !i.ok); },
  'agenda.ajouter'(e, a) {
    for (const x of [].concat(a.evs || a).slice(0, 2000)) e.agenda.push({ id: 'e' + alea(6), titre: nom(x.titre, 'Événement'), t: exige(num(0, 9e15)(x.t), 'Date invalide.'), jour: !!x.jour, lieu: txt(100)(x.lieu) });
    e.agenda.sort((x, y) => x.t - y.t);
  },
  'agenda.suppr'(e, a) { ote(e, 'agenda', a.id); },
  'sonnerie.arreter'(e, a) { if (a.encore) { const s = e.sonne.find(x => x.id === a.id); if (s) e.minuteurs.push({ id: 'm' + alea(6), nom: s.titre, s: 540, fin: Date.now() + 540e3 }); } ote(e, 'sonne', a.id); },
  'radio.garder'(e, a) { const m = mediaPropre(a.media); e.radios.some(r => r.url === m.url) || e.radios.push(m); },
  'radio.suppr'(e, a) { e.radios = e.radios.filter(r => r.url !== a.url); },
  'diffuser'(e, a, ctx) {
    const texte = exige(txt(300)(a.texte).trim() || (a.audio ? 'Message vocal' : ''), 'Écris le message à diffuser.');
    if (a.audio && !(typeof a.audio === 'string' && /^data:audio\/[\w.+-]+(;codecs=[\w.,+-]+)?;base64,/.test(a.audio) && a.audio.length < 3e6)) throw new Error('Message vocal trop long ou illisible.');
    note(e, `Message diffusé : ${texte}`, { qui: ctx.qui });
    ctx.effets.push({ k: 'diffuser', texte, audio: a.audio || null, qui: ctx.qui });
  },
  'media.jouer'(e, a, ctx) {
    const media = mediaPropre(a.media), c = cibles(a.cibles);
    exige(c.length, 'Choisis où lancer la lecture.');
    for (const d of e.appareils) if (c.includes(d.id) && estMedia(d)) {
      if (!d.dispo) throw new Error(`${d.nom} ne répond pas.`);
      Object.assign(d.s, { lecture: true, titre: media.titre }); if (d.type === 'tele') d.s.on = true;
    }
    note(e, `Lecture : ${media.titre}`, { qui: ctx.qui });
    ctx.effets.push({ k: 'media', media, cibles: c });
  },
  'invitation.creer'(e, a) { const i = { id: alea(20), nom: nom(a.nom, 'Membre'), role: exige(parmi(Object.keys(ROLES))(a.role), 'Rôle inconnu.') }; e.invitations.push(i); return i; },
  'invitation.suppr'(e, a, ctx) { ote(e, 'invitations', a.id); ctx.effets.push({ k: 'exclure', id: a.id }); },
  'journal.vider'(e) { e.journal = []; },
};
export const OPERATIONS = Object.keys(OPS);

export function executer(etat, op, args = {}, { qui = 'Moi', role = 'admin', auto = false } = {}) {
  if (!Object.hasOwn(OPS, op)) throw new Error('Commande inconnue.');
  if (!autorise(etat, role, op, args)) throw new Error('Ton accès ne permet pas cette action.');
  const ctx = { qui, auto, effets: [] };
  const retour = OPS[op](etat, args || {}, ctx);
  return { effets: ctx.effets, retour };
}
