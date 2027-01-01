// Toute l'interface, sous forme de fonctions état → HTML. Aucune modification de l'état ici.
import { esc, heure, duree, dureeMots, quand, jourCle, ajouteJours, JOURS, MOIS, deux } from './outils.js';
import { TYPES, MODES, ROLES, COMMANDES, estMedia, decris } from './modele.js';
import { phraseEtat } from './assistant.js';
import { soleil, habitudes } from './routines.js';
import { CIEL, RADIOS, lienTrajet } from './services.js';

const P = {
  lumiere: '<path d="M9 18h6M10 21h4M8.5 15c-1.6-1.2-2.5-3-2.5-5a6 6 0 0 1 12 0c0 2-.9 3.800-2.500 5z"/>',
  prise: '<path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4"/>', thermostat: '<path d="M10 13.500V5a2 2 0 0 1 4 0v8.500a4 4 0 1 1-4 0zM12 9v8"/>',
  volet: '<path d="M4 4h16M5 4v16M19 4v16M5 8h14M5 12h14M5 16h14"/>', serrure: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7.500a4 4 0 0 1 8 0V11"/>',
  ouvert: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V7.500a4 4 0 0 1 7.700-1.500"/>', camera: '<rect x="3" y="7" width="12" height="10" rx="2"/><path d="m15 11 6-3v8l-6-3z"/>',
  sonnette: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4"/>', capteur: '<circle cx="12" cy="12" r="2.500"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10"/>',
  media: '<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="14" r="3.500"/><path d="M12 7h.01"/>', tele: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>',
  aspirateur: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M7 6.500h10"/>', maison: '<path d="m3 11 9-7 9 7M6 9.500V20h12V9.500"/>', musique: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
  routine: '<path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.300L4 15M4 20v-5h5"/>', jour: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  reglages: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  lecture: '<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', croix: '<path d="m6 6 12 12M18 6 6 18"/>', ecran: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>',
  journal: '<path d="M12 7v5l3 2"/><circle cx="12" cy="12" r="9"/>', etoile: '<path d="m12 4 2.500 5.200 5.700.7-4.200 3.900 1.100 5.700-5.100-2.800-5.100 2.800L8 13.800 3.800 9.900l5.700-.7z"/>', haut: '<path d="M4 10v4h4l5 4V6L8 10zM17 9a4 4 0 0 1 0 6"/>', envoi: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>', nuage: '<path d="M7 18a4 4 0 0 1-.3-8A5.500 5.500 0 0 1 17.300 11 3.500 3.500 0 0 1 17 18z"/>',
  voile: '<path d="M8 19a3.500 3.500 0 0 1 0-7 5 5 0 0 1 9.500 1.200A3 3 0 0 1 17 19z"/><path d="M6.500 9A4 4 0 0 1 14 7.500M10 2v1.500M4 5l1 1M16 5l-1 1"/>', pluie: '<path d="M7 14a4 4 0 0 1-.3-8A5.500 5.500 0 0 1 17.300 7 3.500 3.500 0 0 1 17 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  neige: '<path d="M7 14a4 4 0 0 1-.3-8A5.500 5.500 0 0 1 17.300 7 3.500 3.500 0 0 1 17 14zM8 18h.01M12 20h.01M16 18h.01"/>', orage: '<path d="M7 14a4 4 0 0 1-.3-8A5.500 5.500 0 0 1 17.300 7 3.500 3.500 0 0 1 17 14zM12 13l-2 4h3l-2 4"/>',
};
export const ico = (n, c = '') => `<svg class="ico ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.capteur}</svg>`;
const btn = (a, t, d = '', c = '') => `<button type="button" class="b ${c}" data-a="${a}" ${d}>${t}</button>`;
const icoBtn = (a, i, label, d = '', c = '') => `<button type="button" class="ib ${c}" data-a="${a}" ${d} aria-label="${esc(label)}" title="${esc(label)}">${ico(i)}</button>`;
const inter = (a, on, label, d = '') => `<button type="button" role="switch" aria-checked="${!!on}" class="inter" data-a="${a}" ${d} aria-label="${esc(label)}"><i></i></button>`;
const opt = (v, t, sel) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`;
const virg = v => String(v).replace('.', ',');
const vide = (t, b = '') => `<div class="vide"><p>${t}</p>${b}</div>`;
const titre = (t, droite = '', sous = '') => `<header class="tete"><div><h1>${t}</h1>${sous ? `<p class="doux">${sous}</p>` : ''}</div><div class="rang">${droite}</div></header>`;

/* ---------- couleurs des lampes ---------- */
const hexSur = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : null;
export const teinte = s => hexSur(s.couleur) || (s.ct < 3000 ? '#ffb238' : s.ct < 4600 ? '#ffd58a' : '#dcecff');
const allumees = l => l.filter(d => d.type === 'lumiere' && d.s.on && d.dispo);

/* ---------- la maison en coupe ---------- */
function piece(A, p) {
  const l = A.etat.appareils.filter(d => d.piece === p.id), on = allumees(l), lampes = l.filter(d => d.type === 'lumiere');
  const force = on.length ? Math.max(...on.map(d => d.s.bri ?? 100)) / 100 : 0, c = on.length ? teinte(on.reduce((a, b) => (a.s.bri ?? 100) >= (b.s.bri ?? 100) ? a : b).s) : '#ffb238';
  const volet = l.find(d => d.type === 'volet'), t = l.find(d => d.type === 'thermostat') || l.find(d => d.type === 'capteur' && d.s.sorte === 'temp'), temp = t && (t.s.temp ?? t.s.val);
  const son = l.some(d => estMedia(d) && d.s.lecture), alerte = l.some(d => d.type === 'capteur' && d.s.val === true), ouverte = l.some(d => d.type === 'serrure' && !d.s.ferme);
  const etat = [on.length ? `${on.length} lampe${on.length > 1 ? 's' : ''} allumée${on.length > 1 ? 's' : ''}` : 'éteinte', volet ? `volet ${volet.s.pos === 0 ? 'fermé' : 'ouvert'}` : '', temp != null ? virg(temp) + ' degrés' : ''].filter(Boolean).join(', ');
  return `<button type="button" class="piece ${p.dehors ? 'dehors' : ''}" data-a="piece" data-id="${esc(p.id)}" aria-label="${esc(p.nom)}, ${etat}" style="--f:${force.toFixed(2)};--c:${c}">
    <span class="decor" aria-hidden="true">${p.dehors ? '<span class="arbre"></span><span class="arbre petit"></span>' : `<span class="fenetre"><i style="height:${volet ? 100 - volet.s.pos : 0}%"></i></span>`}
    <span class="lampes">${lampes.slice(0, 4).map(d => `<i class="${d.s.on && d.dispo ? 'on' : ''}" style="--c:${teinte(d.s)};--h:${14 + (d.id.charCodeAt(0) * 7 + d.id.length * 5) % 16}px"></i>`).join('')}</span></span>
    <span class="plinthe"><b>${esc(p.nom)}</b><small>${son ? ico('musique') : ''}${alerte ? ico('capteur', 'alerte') : ''}${ouverte ? ico('ouvert', 'alerte') : ''}${temp != null ? virg(temp) + '°' : ''}</small></span></button>`;
}
function coupe(A) {
  const e = A.etat, dedans = e.pieces.filter(p => !p.dehors), dehors = e.pieces.filter(p => p.dehors), m = A.meteoData;
  const s = soleil(new Date(), e.maison.lat, e.maison.lon), n = Date.now(), jour = s.jour ?? (n > s.lever && n < s.coucher);
  const chauffe = e.appareils.some(d => d.type === 'thermostat' && d.s.mode === 'chauffe' && d.s.cible > d.s.temp);
  const prochain = s.lever ? (n < s.lever ? ['Lever du soleil', s.lever] : n < s.coucher ? ['Coucher du soleil', s.coucher] : null) : null;
  return `<section class="scene ${jour ? 'jour' : 'nuit'}" aria-label="Vue de la maison">
    <div class="ciel"><button type="button" class="temps" data-a="onglet" data-v="quotidien">${m ? `${ico(CIEL(m.ici.code)[0])}<b>${Math.round(m.ici.temp)}°</b><span>${esc(e.maison.ville)}, ${CIEL(m.ici.code)[1]}</span>` : `<span>${esc(e.maison.ville)}</span>`}</button>
    ${prochain ? `<small>${prochain[0]} ${heure(prochain[1]).replace(':', ' h ')}</small>` : ''}</div>
    <div class="batisse">${chauffe ? '<span class="fumee" aria-hidden="true"><i></i><i></i><i></i></span>' : ''}
      <svg class="toit" viewBox="0 0 400 62" preserveAspectRatio="none" aria-hidden="true"><path class="chem" d="M296-16h24v40h-24z"/><path d="M0 62 46 8q4-6 12-6h284q8 0 12 6l46 54z"/></svg>
      <div class="pieces n${Math.min(dedans.length, 9)}">${dedans.map(p => piece(A, p)).join('')}</div></div>
    <div class="sol">${dehors.map(p => piece(A, p)).join('')}</div></section>`;
}

/* ---------- appareils ---------- */
const resume = d => {
  if (!d.dispo) return 'Ne répond pas';
  const t = phraseEtat(d).slice(d.nom.length + 3); return t[0].toUpperCase() + t.slice(1);
};
const nomPiece = (A, id) => A.etat.pieces.find(p => p.id === id)?.nom || 'Sans pièce';
const actif = d => d.dispo && (d.type === 'volet' ? d.s.pos > 0 : d.type === 'serrure' ? !d.s.ferme : d.type === 'thermostat' ? d.s.mode !== 'off' : estMedia(d) ? d.s.lecture || (d.type === 'tele' && d.s.on) : d.type === 'capteur' ? d.s.val === true : !!d.s.on);
function carte(A, d, avecPiece) {
  const id = `data-id="${esc(d.id)}"`, s = d.s; let cmd = '';
  const peut = d.dispo && A.peut('appareil.regler', { id: d.id });
  if (peut) switch (d.type) {
    case 'lumiere': case 'prise': case 'aspirateur': cmd = inter('regler', s.on, d.nom, `${id} data-k="on" data-v="${!s.on}"`); break;
    case 'volet': cmd = `<span class="duo">${btn('regler', 'Ouvrir', `${id} data-k="pos" data-v="100" ${s.pos === 100 ? 'disabled' : ''}`, 'mini')}${btn('regler', 'Fermer', `${id} data-k="pos" data-v="0" ${s.pos === 0 ? 'disabled' : ''}`, 'mini')}</span>`; break;
    case 'serrure': cmd = s.ferme ? btn('deverrouiller', 'Déverrouiller', id, 'mini') : btn('regler', 'Verrouiller', `${id} data-k="ferme" data-v="true"`, 'mini plein'); break;
    case 'thermostat': cmd = `<span class="pas">${btn('pas', '−', `${id} data-v="-0.5" aria-label="Baisser"`, 'mini')}<b>${virg(s.cible ?? '–')}°</b>${btn('pas', '+', `${id} data-v="0.5" aria-label="Monter"`, 'mini')}</span>`; break;
    case 'media': case 'tele': if (s.titre || d.source === 'ha') cmd = icoBtn('regler', s.lecture ? 'pause' : 'lecture', s.lecture ? 'Pause' : 'Lecture', `${id} data-k="lecture" data-v="${!s.lecture}"`); break;
  }
  return `<article class="carte ${actif(d) ? 'actif' : ''} ${d.dispo ? '' : 'absent'}" style="--c:${d.type === 'lumiere' ? teinte(s) : 'var(--p)'}"><button type="button" class="corps" data-a="appareil" ${id}><span class="pion">${ico(d.type === 'serrure' && !s.ferme ? 'ouvert' : d.type)}</span><span class="txt"><b>${esc(d.nom)}</b><small>${avecPiece ? esc(nomPiece(A, d.piece)) + ' · ' : ''}${esc(resume(d))}</small></span></button>${cmd}</article>`;
}
function vueCamera(A, d) {
  if (!d.dispo || !d.s.on) return '<div class="camera eteinte"><span>Caméra à l’arrêt</span></div>';
  if (d.source === 'ha') return d.s.image ? `<div class="camera"><img src="${esc(d.s.image.replace('/api/camera_proxy/', '/api/camera_proxy_stream/'))}" alt="Image en direct : ${esc(d.nom)}"></div>` : '<div class="camera eteinte"><span>Cette caméra ne donne pas d’image à Home Assistant</span></div>';
  return `<div class="camera simu" role="img" aria-label="Image simulée"><svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><path class="c1" d="M0 0h320v110H0z"/><path class="c2" d="M0 108q80-22 160-6t160-4v82H0z"/><path class="c3" d="M30 110V70l34-26 34 26v42zM230 120V74m0 6q-30-30-2-46 34-4 30 24-4 20-28 22"/><path class="chat" d="M0 150q6-10 20-8l6-7 2 7 7-1q3 6-3 9v10h-4v-7H12v7H8v-9z"/></svg><span>Image simulée · ${heure()}</span></div>`;
}

/* ---------- onglets ---------- */
function ongletMaison(A) {
  const e = A.etat, l = e.appareils, fav = l.filter(d => d.fav), sans = l.filter(d => !d.piece), nl = allumees(l).length;
  const alertes = l.filter(d => d.type === 'capteur' && d.s.val === true && ['fumee', 'eau'].includes(d.s.sorte));
  const sous = nl ? `${nl} lumière${nl > 1 ? 's' : ''} allumée${nl > 1 ? 's' : ''}` : 'Tout est éteint';
  return titre(esc(e.maison.nom), `${A.role !== 'invite' ? icoBtn('feuille', 'journal', 'Historique', 'data-k="journal"') : ''}${icoBtn('ecran', 'ecran', 'Mode écran')}`, sous)
    + alertes.map(d => `<p class="bandeau grave">${ico('capteur')}<b>${esc(d.nom)} : ${d.s.sorte === 'eau' ? 'fuite d’eau' : 'fumée ou gaz'} détecté.</b></p>`).join('')
    + (e.pieces.length ? coupe(A) : '')
    + (!l.length ? vide('Aucun appareil pour l’instant. Relie Home Assistant pour piloter tes vrais appareils, ou ajoute un appareil simulé pour essayer.', A.peut('appareil.ajouter') ? `<div class="rang">${btn('feuille', 'Relier Home Assistant', 'data-k="ha"', 'plein')}${btn('feuille', 'Ajouter un appareil', 'data-k="ajout"')}</div>` : '') : '')
    + (e.ambiances.length || (l.length && A.peut('ambiance.garder')) ? `<section><h2>Ambiances</h2><div class="puces">${e.ambiances.map(a => `<button type="button" class="puce" data-a="ambiance" data-id="${esc(a.id)}">${esc(a.nom)}</button>`).join('')}${A.peut('ambiance.garder') ? `<button type="button" class="puce creux" data-a="feuille" data-k="ambiances">Modifier</button>` : ''}</div></section>` : '')
    + (fav.length ? `<section><h2>Favoris</h2><div class="grille">${fav.map(d => carte(A, d, true)).join('')}</div></section>` : '')
    + (l.some(d => d.type === 'camera') ? `<section><h2>Caméras</h2><div class="grille cams">${l.filter(d => d.type === 'camera').map(d => `<button type="button" class="nu" data-a="appareil" data-id="${esc(d.id)}">${vueCamera(A, d)}<span class="sousimg">${esc(d.nom)}</span></button>`).join('')}</div></section>` : '')
    + (sans.length ? `<section><h2>Sans pièce</h2><div class="grille">${sans.map(d => carte(A, d)).join('')}</div></section>` : '')
    + (l.length && A.peut('appareil.ajouter') ? `<div class="rang fin">${btn('feuille', 'Ajouter un appareil', 'data-k="ajout"')}${btn('feuille', 'Ajouter une pièce', 'data-k="pieces"')}</div>` : '');
}

export function sorties(A) {
  const e = A.etat;
  return [{ id: 'ici', nom: 'Cet appareil', ids: ['ici'] }, ...e.groupes.map(g => ({ id: g.id, nom: g.nom, ids: g.ids })), ...e.appareils.filter(d => estMedia(d) && d.dispo).map(d => ({ id: d.id, nom: d.nom, ids: [d.id] })), ...(A.ecrans || []).filter(x => x.id !== A.monId).map(x => ({ id: 'ecran:' + x.id, nom: `${x.appareil} (${x.nom})`, ids: ['ecran:' + x.id] }))];
}
const ligneMedia = (A, m, src, i) => `<button type="button" class="piste" data-a="jouer" data-src="${src}" data-i="${i}">${m.image ? `<img src="${esc(m.image)}" alt="" loading="lazy">` : `<span class="poch">${ico('musique')}</span>`}<span class="txt"><b>${esc(m.titre)}</b><small>${esc(m.sous || '')}</small></span>${ico('lecture', 'joue')}</button>`;
export function videoLocale(A) {
  const m = A.lecteur.media; if (!m || m.genre === 'audio') return '';
  return m.genre === 'youtube' ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(m.yt)}?autoplay=1" title="${esc(m.titre)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` : `<div class="video"><video src="${esc(m.url)}" controls autoplay playsinline></video></div>`;
}
function ongletMedias(A) {
  const e = A.etat, r = A.ui.media, s = sorties(A), lus = e.appareils.filter(d => estMedia(d) && d.s.lecture);
  return titre('Médias', A.peut('groupe.garder') ? btn('feuille', 'Groupes', 'data-k="groupes"') : '')
    + `<label class="champ sortie">Lire sur<select data-c="sortie">${s.map(x => opt(x.id, x.nom, A.sortie)).join('')}</select></label>` + videoLocale(A)
    + (lus.length ? `<section><h2>En cours dans la maison</h2><div class="grille">${lus.map(d => carte(A, d, true)).join('')}</div></section>` : '')
    + `<form class="cherche" data-f="media"><div class="segments" role="group" aria-label="Type de recherche">${[['radio', 'Radios'], ['podcast', 'Podcasts'], ['lien', 'Lien ou vidéo']].map(([k, t]) => `<button type="button" aria-pressed="${r.genre === k}" data-a="genre" data-v="${k}">${t}</button>`).join('')}</div>
      <div class="rang"><input name="q" data-c="mediaq" value="${esc(r.q)}" aria-label="Recherche" placeholder="${{ radio: 'Nom d’une radio', podcast: 'Nom d’un podcast', lien: 'Lien YouTube, mp3 ou mp4' }[r.genre]}" required><button class="b plein">${r.genre === 'lien' ? 'Lire' : 'Chercher'}</button></div></form>`
    + (r.charge ? '<p class="doux">Recherche…</p>' : '') + (r.err ? `<p class="bandeau">${esc(r.err)}</p>` : '')
    + (r.podcasts ? `<section><h2>Podcasts trouvés</h2><div class="pistes">${r.podcasts.map((p, i) => `<button type="button" class="piste" data-a="podcast" data-i="${i}">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : ''}<span class="txt"><b>${esc(p.titre)}</b><small>${esc(p.sous)}</small></span></button>`).join('') || '<p class="doux">Aucun résultat.</p>'}</div></section>` : '')
    + (r.res ? `<section><h2>${esc(r.titreRes)}</h2><div class="pistes">${r.res.map((m, i) => ligneMedia(A, m, 'res', i)).join('') || '<p class="doux">Aucun résultat.</p>'}</div></section>` : '')
    + (e.radios.length ? `<section><h2>Mes radios</h2><div class="pistes">${e.radios.map((m, i) => ligneMedia(A, m, 'mes', i)).join('')}</div></section>` : '')
    + `<section><h2>Radios françaises</h2><div class="pistes">${RADIOS.map((m, i) => ligneMedia(A, m, 'base', i)).join('')}</div></section>`
    + `<section><h2>Ma musique</h2><label class="b fichier">Choisir des fichiers audio<input type="file" accept="audio/*" multiple data-c="fichiers"></label><p class="doux">Lus sur cet appareil seulement, rien n’est envoyé.</p>${A.fichiers.length ? `<div class="pistes">${A.fichiers.map((m, i) => ligneMedia(A, m, 'fichiers', i)).join('')}</div>` : ''}</section>`;
}

const nomsJours = j => !j?.length || j.length === 7 ? 'tous les jours' : j.join() === '1,2,3,4,5' ? 'en semaine' : j.join() === '0,6' ? 'le week-end' : j.map(x => JOURS[x].slice(0, 3)).join(', ');
const appNom = (A, id) => A.etat.appareils.find(d => d.id === id)?.nom || 'appareil supprimé';
const PROPS = { on: ['est allumé', 'est éteint'], ferme: ['est verrouillé', 'est déverrouillé'], lecture: ['joue', 's’arrête'], val: ['se déclenche', 'revient au calme'] };
const ditDecl = (A, d) => d.k === 'heure' ? `À ${d.at.replace(':', ' h ')}, ${nomsJours(d.jours)}` : d.k === 'soleil' ? `${d.decal ? `${Math.abs(d.decal)} min ${d.decal < 0 ? 'avant' : 'après'} le` : 'Au'} ${d.ev} du soleil, ${nomsJours(d.jours)}` : d.k === 'phrase' ? `Quand on dit « ${esc(d.texte)} »` : `Quand ${esc(appNom(A, d.id))} ${ditEtat(d)}`;
const ditEtat = d => d.prop === 'appui' ? 'sonne' : typeof d.val === 'boolean' ? PROPS[d.prop]?.[d.val ? 0 : 1] : `${{ '<': 'passe sous', '>': 'dépasse', '=': 'vaut' }[d.cmp]} ${virg(d.val)}`;
const ditAction = (A, a) => a.k === 'appareil' ? esc(decris({ nom: appNom(A, a.id) }, a.patch)) : a.k === 'ambiance' ? `ambiance « ${esc(A.etat.ambiances.find(x => x.id === a.id)?.nom || '?')} »` : a.k === 'attendre' ? `attendre ${dureeMots(a.s)}` : a.k === 'dire' ? `annoncer « ${esc(a.texte)} »` : a.k === 'notifier' ? `notification « ${esc(a.texte)} »` : `lire ${esc(a.media.titre)}`;
function ongletRoutines(A) {
  const e = A.etat, h = A.peut('routine.garder') ? habitudes(e).filter(x => !A.local.ignorees?.includes(x.id + JSON.stringify(x.patch))) : [];
  return titre('Routines', A.peut('routine.garder') ? btn('routine', 'Nouvelle routine', '', 'plein') : '')
    + h.map(x => `<div class="bandeau habit"><p>Tu fais souvent ceci vers ${x.at.replace(':', ' h ')} : <b>${esc(decris({ nom: appNom(A, x.id) }, x.patch))}</b>. En faire une routine ?</p><div class="rang">${btn('habitude', 'Créer la routine', `data-v="${esc(JSON.stringify(x))}"`, 'plein mini')}${btn('ignorer', 'Non merci', `data-v="${esc(x.id + JSON.stringify(x.patch))}"`, 'mini')}</div></div>`).join('')
    + (e.routines.length ? `<div class="liste">${e.routines.map(r => `<article class="routine ${r.active ? '' : 'off'}"><button type="button" class="corps" data-a="routine" data-id="${esc(r.id)}"><b>${esc(r.nom)}</b><small>${r.declencheurs.map(d => ditDecl(A, d)).join(' ou ')}${r.conditions.length ? `, seulement ${r.conditions.map(c => c.k === 'entre' ? `entre ${c.de} et ${c.a}` : `si ${esc(appNom(A, c.id))} ${ditEtat(c)}`).join(' et ')}` : ''}</small><small class="alors">${r.actions.map(a => ditAction(A, a)).join(', puis ')}</small></button>${A.peut('routine.lancer') ? icoBtn('lancer', 'lecture', 'Lancer maintenant', `data-id="${esc(r.id)}"`) + inter('activer', r.active, r.nom, `data-id="${esc(r.id)}" data-v="${!r.active}"`) : ''}</article>`).join('')}</div>` : vide('Aucune routine. Une routine relie un moment ou un capteur à des actions : « à 7 h, ouvrir les volets ».'))
    + `<p class="doux note">Les routines tournent sur la centrale : elle doit rester allumée, page ouverte. N’en fais pas un système de sécurité : pour la fumée, l’intrusion ou la santé, garde des équipements dédiés et certifiés.</p>`;
}

function ongletQuotidien(A) {
  const e = A.etat, m = A.meteoData, n = Date.now(), auj = jourCle(), dem = jourCle(ajouteJours(new Date(), 1));
  const ev = e.agenda.filter(x => x.t > n - 36e5 || jourCle(new Date(x.t)) === auj).slice(0, 12), g = A.role === 'invite';
  return titre('Quotidien', g ? '' : btn('feuille', 'Diffuser un message', 'data-k="diffuser"', 'plein'))
    + `<section class="meteo">${m ? `<div class="grande">${ico(CIEL(m.ici.code)[0])}<b>${Math.round(m.ici.temp)}°</b><span>${esc(e.maison.ville)}<small>${CIEL(m.ici.code)[1]}, ressenti ${Math.round(m.ici.ressenti)}°, vent ${Math.round(m.ici.vent)} km/h</small></span></div><div class="jours">${m.jours.map((j, i) => `<div><small>${i ? JOURS[new Date(j.j + 'T12:00').getDay()].slice(0, 3) : 'auj.'}</small>${ico(CIEL(j.code)[0])}<b>${Math.round(j.max)}°</b><small>${Math.round(j.min)}°</small><small class="eau">${j.pluie} %</small></div>`).join('')}</div>` : `<p class="doux">${A.meteoErr ? 'Météo indisponible pour le moment.' : 'Météo en cours de chargement…'} ${btn('meteo', 'Réessayer', '', 'mini')}</p>`}</section>`
    + (g ? '' : `<div class="colonnes">
    <section><h2>Minuteurs</h2>${e.minuteurs.map(x => `<div class="ligne"><b class="compte" data-fin="${x.fin}">${duree((x.fin - n) / 1000)}</b><span class="txt">${esc(x.nom)}</span>${icoBtn('op', 'croix', 'Supprimer le minuteur', `data-op="minuteur.suppr" data-id="${esc(x.id)}"`)}</div>`).join('')}<div class="puces">${[1, 5, 10, 20, 45].map(x => `<button type="button" class="puce" data-a="minuteur" data-v="${x * 60}">${x} min</button>`).join('')}</div></section>
    <section><h2>Réveils</h2>${e.reveils.map(r => `<div class="ligne"><b>${r.at}</b><span class="txt">${esc(r.nom)}<small>${r.jours.length ? nomsJours(r.jours) : 'une seule fois'}</small></span>${inter('reveil', r.actif, 'Réveil ' + r.at, `data-id="${esc(r.id)}"`)}${icoBtn('op', 'croix', 'Supprimer le réveil', `data-op="reveil.suppr" data-id="${esc(r.id)}"`)}</div>`).join('')}<form class="rang" data-f="reveil"><input type="time" name="at" required aria-label="Heure du réveil"><select name="jours" aria-label="Répétition">${opt('', 'Une fois')}${opt('1,2,3,4,5', 'En semaine')}${opt('0,1,2,3,4,5,6', 'Tous les jours')}${opt('0,6', 'Week-end')}</select><button class="b">Ajouter</button></form></section>
    <section><h2>Rappels</h2>${e.rappels.map(r => `<div class="ligne"><span class="txt">${esc(r.texte)}<small>${quand(r.t)}</small></span>${icoBtn('op', 'croix', 'Supprimer le rappel', `data-op="rappel.suppr" data-id="${esc(r.id)}"`)}</div>`).join('')}<form class="pile" data-f="rappel"><input name="texte" placeholder="Sortir les poubelles" aria-label="Rappel" required maxlength="160"><div class="rang"><input type="datetime-local" name="t" aria-label="Date et heure" required><button class="b">Ajouter</button></div></form></section>
    ${e.listes.map(l => `<section><h2>${esc(l.nom)}</h2><ul class="items">${l.items.map(i => `<li><label><input type="checkbox" data-c="item" data-liste="${esc(l.id)}" data-id="${esc(i.id)}" ${i.ok ? 'checked' : ''}><span>${esc(i.t)}</span></label></li>`).join('')}</ul><form class="rang" data-f="item" data-liste="${esc(l.id)}"><input name="t" placeholder="Ajouter à la liste" aria-label="Ajouter à ${esc(l.nom)}" required maxlength="120"><button class="b">Ajouter</button></form><div class="rang">${l.items.some(i => i.ok) ? btn('op', 'Retirer les cochés', `data-op="item.nettoyer" data-liste="${esc(l.id)}"`, 'mini') : ''}${l.id !== 'courses' ? btn('op', 'Supprimer la liste', `data-op="liste.suppr" data-id="${esc(l.id)}" data-sur="Supprimer la liste ${esc(l.nom)} ?"`, 'mini') : ''}</div></section>`).join('')}
    <section><h2>Agenda</h2>${ev.map(x => { const j = jourCle(new Date(x.t)), d = new Date(x.t); return `<div class="ligne"><span class="date"><b>${d.getDate()}</b><small>${MOIS[d.getMonth()].slice(0, 4)}</small></span><span class="txt">${esc(x.titre)}<small>${j === auj ? 'aujourd’hui' : j === dem ? 'demain' : JOURS[d.getDay()]}${x.jour ? '' : ', ' + heure(d).replace(':', ' h ')}${x.lieu ? ' · ' + esc(x.lieu) : ''}</small></span>${icoBtn('op', 'croix', 'Supprimer', `data-op="agenda.suppr" data-id="${esc(x.id)}"`)}</div>`; }).join('') || '<p class="doux">Rien de prévu.</p>'}<form class="pile" data-f="agenda"><input name="titre" placeholder="Nouvel événement" aria-label="Titre" required maxlength="60"><div class="rang"><input type="datetime-local" name="t" aria-label="Date et heure" required><button class="b">Ajouter</button></div></form><div class="rang"><label class="b mini fichier">Importer un .ics<input type="file" accept=".ics,text/calendar" data-c="ics"></label>${e.agenda.length ? btn('ics', 'Exporter', '', 'mini') : ''}</div></section>
    <section><h2>Trajets</h2>${e.maison.lieux.map((l, i) => { const t = A.trajets[i]; return `<div class="ligne"><span class="txt">${esc(l.nom)}<small>${t?.err ? esc(t.err) : t ? `${dureeMots(Math.round(t.s / 60) * 60)}, ${Math.round(t.km)} km${t.reel ? (t.retard > 60 ? ` (bouchons : ${dureeMots(Math.round(t.retard / 60) * 60)})` : ' (fluide)') : ' hors trafic'}` : esc(l.adresse)}</small></span>${btn('trajet', 'Durée', `data-i="${i}"`, 'mini')}<a class="b mini" href="${esc(lienTrajet(e.maison, l))}" target="_blank" rel="noopener">Trafic</a></div>`; }).join('') || '<p class="doux">Ajoute ton travail ou l’école pour connaître la durée du trajet.</p>'}${A.peut('maison.modifier') ? btn('feuille', 'Gérer les destinations', 'data-k="lieux"', 'mini') : ''}</section></div>
    <form class="rang fin" data-f="liste"><input name="nom" placeholder="Nom d’une nouvelle liste" aria-label="Nouvelle liste" required maxlength="40"><button class="b">Créer la liste</button></form>`);
}

const STATUT_HA = { connexion: 'Connexion…', ok: 'Connecté', coupe: 'Connexion perdue, nouvel essai en cours', refuse: 'Jeton refusé : crée un nouveau jeton dans Home Assistant', bloque: 'Le navigateur bloque cette adresse : une page https ne peut ouvrir qu’une adresse https' };
function ongletReglages(A) {
  const e = A.etat, L = A.local, chef = L.mode === 'centrale';
  return titre('Réglages') + `<div class="colonnes">
  <section><h2>Le foyer</h2>${chef ? `<p>Cet appareil est la <b>centrale</b> : il garde les données et exécute les routines.</p>${A.ecrans.map(x => `<div class="ligne"><span class="txt">${esc(x.nom)}<small>${esc(x.appareil)}, ${ROLES[x.role].toLowerCase()}, connecté</small></span></div>`).join('')}` : `<p>Relié au foyer en tant que <b>${ROLES[A.role].toLowerCase()}</b>.</p>${btn('quitter', 'Quitter ce foyer')}`}
  ${A.peut('invitation.creer') && chef ? `<h3>Accès donnés</h3>${e.invitations.map(i => `<div class="ligne"><span class="txt">${esc(i.nom)}<small>${ROLES[i.role]}</small></span>${btn('partager', 'Lien', `data-id="${esc(i.id)}"`, 'mini')}${icoBtn('op', 'croix', 'Retirer l’accès de ' + i.nom, `data-op="invitation.suppr" data-id="${esc(i.id)}" data-sur="Retirer l’accès de ${esc(i.nom)} ?"`)}</div>`).join('') || '<p class="doux">Personne d’autre pour l’instant.</p>'}
  <form class="rang" data-f="invitation"><input name="nom" placeholder="Prénom ou écran" aria-label="Nom" required maxlength="40"><select name="role" aria-label="Rôle">${opt('membre', 'Membre')}${opt('invite', 'Invité')}${opt('admin', 'Administrateur')}</select><button class="b plein">Inviter</button></form><p class="doux">Un invité règle lumières, chauffage et musique, sans voir caméras, serrures, agenda ni listes. Le lien donne l’accès à qui le possède : envoie-le en privé.</p>` : ''}</section>
  ${chef ? `<section><h2>Vrais appareils</h2><p>Home Assistant relie Nest, Matter, Hue, Netatmo, Somfy et des centaines d’autres marques.</p>${L.ha ? `<p class="statut ${A.haStatut}"><i></i>${STATUT_HA[A.haStatut] || ''}</p>` : ''}<div class="rang">${btn('feuille', L.ha ? 'Modifier la connexion' : 'Relier Home Assistant', 'data-k="ha"', L.ha ? '' : 'plein')}${L.ha ? btn('ha-couper', 'Déconnecter') : ''}</div>${e.appareils.some(d => d.source === 'simule') ? btn('purge', 'Retirer les appareils simulés', '', 'mini') : ''}</section>` : ''}
  <section><h2>Voix</h2><div class="ligne"><span class="txt">Réponses parlées</span>${inter('pref', L.parle !== false, 'Réponses parlées', 'data-k="parle"')}</div><div class="ligne"><span class="txt">Mains libres : « OK Maison »<small>${A.voixDispo ? 'Le micro reste ouvert tant que la page est affichée. Le navigateur peut envoyer le son à son service de reconnaissance (Google pour Chrome).' : 'Ce navigateur ne propose pas la reconnaissance vocale.'}</small></span>${A.voixDispo ? inter('pref', L.motcle, 'Mains libres', 'data-k="motcle"') : ''}</div></section>
  <section><h2>Cet appareil</h2><form class="rang" data-f="nomappareil"><input name="v" value="${esc(L.appareil)}" aria-label="Nom de cet appareil" maxlength="40" required><button class="b">Renommer</button></form><div class="ligne"><span class="txt">Notifications<small>Sonneries et alertes quand la page est en arrière-plan.</small></span>${inter('notifs', A.notifs(), 'Notifications')}</div><label class="champ">Apparence<select data-c="theme">${opt('', 'Comme le système', L.theme || '')}${opt('clair', 'Claire', L.theme || '')}${opt('sombre', 'Sombre', L.theme || '')}</select></label>${A.installable ? btn('installer', 'Installer l’application', '', 'plein') : '<p class="doux">Pour l’installer : menu du navigateur, puis « Installer » ou « Sur l’écran d’accueil ».</p>'}</section>
  ${A.peut('maison.modifier') ? `<section><h2>Maison</h2><form class="rang" data-f="nommaison"><input name="v" value="${esc(e.maison.nom)}" aria-label="Nom de la maison" maxlength="60" required><button class="b">Renommer</button></form><p>Position : <b>${esc(e.maison.ville)}</b> (météo, soleil et trajets)</p><form class="rang" data-f="ville"><input name="q" placeholder="Ville" aria-label="Ville" required><button class="b">Chercher</button></form>${A.ui.villes ? `<div class="puces">${A.ui.villes.map((v, i) => `<button type="button" class="puce" data-a="ville" data-i="${i}">${esc(v.ville)} <small>${esc(v.detail)}</small></button>`).join('') || '<p class="doux">Aucune ville trouvée.</p>'}</div>` : ''}<div class="rang">${btn('feuille', 'Pièces', 'data-k="pieces"')}${btn('feuille', 'Destinations', 'data-k="lieux"')}</div></section>` : ''}
  <section><h2>Trafic en direct</h2><p>Sans clé, les durées sont calculées hors trafic. Une clé TomTom gratuite ajoute les bouchons.</p><form class="rang" data-f="tomtom"><input name="v" type="password" autocomplete="off" value="${esc(L.tomtom || '')}" aria-label="Clé TomTom" placeholder="Clé TomTom"><button class="b">Enregistrer</button></form></section>
  ${chef ? `<section><h2>Sauvegarde</h2><div class="rang">${btn('exporter', 'Exporter le foyer')}<label class="b fichier">Restaurer<input type="file" accept="application/json,.json" data-c="restaurer"></label></div><p class="doux">Tout est gardé dans ce navigateur. Le jeton Home Assistant et les accès donnés ne sont pas dans le fichier.</p>${btn('effacer', 'Tout effacer', '', 'danger mini')}</section>` : ''}</div>`;
}

/* ---------- feuilles (panneaux) ---------- */
const jauge = (d, k, min, max, v, t, u = '', pas = 1) => `<label class="jauge">${t}<output>${Math.round(v * 2) / 2}${u}</output><input type="range" min="${min}" max="${max}" step="${pas}" value="${v}" data-c="jauge" data-id="${esc(d.id)}" data-k="${k}" data-u="${u}" ${d.dispo ? '' : 'disabled'}></label>`;
const a_ = (d, k) => !d.caps || d.caps.includes(k);
function reglagesAppareil(A, d) {
  const s = d.s, id = `data-id="${esc(d.id)}"`; if (!A.peut('appareil.regler', { id: d.id })) return '';
  switch (d.type) {
    case 'lumiere': return `<div class="ligne"><span class="txt">${s.on ? 'Allumée' : 'Éteinte'}</span>${inter('regler', s.on, d.nom, `${id} data-k="on" data-v="${!s.on}"`)}</div>${a_(d, 'bri') ? jauge(d, 'bri', 1, 100, s.bri, 'Intensité', ' %') : ''}${a_(d, 'ct') ? jauge(d, 'ct', 2200, 6500, s.ct, 'Blanc, de chaud à froid', ' K', 100) : ''}${a_(d, 'couleur') ? `<div class="couleurs">${[['#ff3b30', 'Rouge'], ['#ff8a1f', 'Orange'], ['#ffd02f', 'Jaune'], ['#34c759', 'Vert'], ['#22d3c5', 'Turquoise'], ['#2f6bff', 'Bleu'], ['#9b4dff', 'Violet'], ['#ff5fa2', 'Rose']].map(([c, n]) => `<button type="button" data-a="regler" ${id} data-k="couleur" data-v="${c}" style="--c:${c}" aria-label="${n}" aria-pressed="${s.couleur === c}"></button>`).join('')}</div>` : ''}`;
    case 'volet': return (a_(d, 'pos') ? jauge(d, 'pos', 0, 100, s.pos, 'Ouverture', ' %', 5) : '') + `<div class="rang">${btn('regler', 'Ouvrir', `${id} data-k="pos" data-v="100"`)}${btn('regler', 'Fermer', `${id} data-k="pos" data-v="0"`)}</div>`;
    case 'thermostat': return `<div class="thermo"><small>Actuellement ${s.temp != null ? virg(s.temp) + ' °C' : 'inconnu'}</small>${s.cible != null ? `<span class="pas geant">${btn('pas', '−', `${id} data-v="-0.5" aria-label="Baisser"`)}<b>${virg(s.cible)}°</b>${btn('pas', '+', `${id} data-v="0.5" aria-label="Monter"`)}</span>` : ''}</div><div class="segments">${Object.entries(MODES).filter(([k]) => a_(d, k)).map(([k, t]) => `<button type="button" data-a="regler" ${id} data-k="mode" data-v="${k}" aria-pressed="${s.mode === k}">${t}</button>`).join('')}</div>`;
    case 'serrure': return s.ferme ? btn('deverrouiller', 'Déverrouiller', id, 'danger') : btn('regler', 'Verrouiller', `${id} data-k="ferme" data-v="true"`, 'plein');
    case 'media': case 'tele': return `${d.type === 'tele' ? `<div class="ligne"><span class="txt">${s.on ? 'Allumé' : 'Éteint'}</span>${inter('regler', s.on, d.nom, `${id} data-k="on" data-v="${!s.on}"`)}</div>` : ''}<div class="ligne"><span class="txt">${esc(s.titre || 'Rien en lecture')}</span>${s.titre ? icoBtn('regler', s.lecture ? 'pause' : 'lecture', s.lecture ? 'Pause' : 'Lecture', `${id} data-k="lecture" data-v="${!s.lecture}"`) : ''}</div>${jauge(d, 'vol', 0, 100, s.vol, 'Volume', ' %')}${btn('choisir-sortie', 'Choisir une radio ou un podcast', id)}`;
    case 'camera': return vueCamera(A, d) + `<div class="ligne"><span class="txt">${s.on ? 'En marche' : 'À l’arrêt'}</span>${inter('regler', s.on, d.nom, `${id} data-k="on" data-v="${!s.on}"`)}</div>`;
    case 'prise': case 'aspirateur': return `<div class="ligne"><span class="txt">${s.on ? 'En marche' : 'À l’arrêt'}</span>${inter('regler', s.on, d.nom, `${id} data-k="on" data-v="${!s.on}"`)}</div>`;
    default: return `<p class="valeur">${esc(resume(d))}</p>`;
  }
}
const piecesOpt = (A, sel) => opt('', 'Sans pièce', sel || '') + A.etat.pieces.map(p => opt(p.id, p.nom, sel)).join('');
const F = {
  piece(A, f) {
    const p = A.etat.pieces.find(x => x.id === f.id); if (!p) return null;
    const l = A.etat.appareils.filter(d => d.piece === p.id), lum = l.filter(d => d.type === 'lumiere' && d.dispo);
    return [esc(p.nom), (lum.length > 1 ? `<div class="rang">${btn('toutes', 'Tout allumer', `data-id="${esc(p.id)}" data-v="true"`, 'mini')}${btn('toutes', 'Tout éteindre', `data-id="${esc(p.id)}" data-v="false"`, 'mini')}</div>` : '') + `<div class="liste">${l.map(d => carte(A, d)).join('') || '<p class="doux">Aucun appareil dans cette pièce.</p>'}</div>` + (A.peut('appareil.ajouter') ? btn('feuille', 'Ajouter un appareil ici', `data-k="ajout" data-piece="${esc(p.id)}"`) : '')];
  },
  appareil(A, f) {
    const d = A.etat.appareils.find(x => x.id === f.id); if (!d) return null; const id = `data-id="${esc(d.id)}"`;
    const h = A.etat.journal.filter(j => j.id === d.id).slice(0, 8);
    return [esc(d.nom), (d.dispo ? '' : '<p class="bandeau">Cet appareil ne répond pas. Vérifie qu’il est alimenté et relié au réseau.</p>') + `<div class="reglages">${reglagesAppareil(A, d)}</div>` + (d.source === 'simule' && ['capteur', 'sonnette'].includes(d.type) && A.peut('appareil.simuler') ? (typeof d.s.val === 'number' ? `<form class="rang" data-f="simuler" ${id}><input type="number" step="0.1" name="v" value="${d.s.val}" aria-label="Valeur simulée"><button class="b">Simuler cette valeur</button></form>` : btn('simuler', d.type === 'sonnette' ? 'Simuler un appui' : d.s.val ? 'Simuler la fin' : 'Simuler une détection', id)) : '')
      + (A.peut('appareil.modifier') ? `<form class="pile" data-f="appareil" ${id}><label class="champ">Nom<input name="nom" value="${esc(d.nom)}" maxlength="60" required></label><label class="champ">Pièce<select name="piece">${piecesOpt(A, d.piece)}</select></label><div class="rang"><button class="b">Enregistrer</button>${btn('favori', d.fav ? 'Retirer des favoris' : 'Mettre en favori', id)}${d.source === 'simule' ? btn('op', 'Supprimer', `${id} data-op="appareil.suppr" data-ferme data-sur="Supprimer ${esc(d.nom)} ?"`, 'danger') : ''}</div></form>` : '')
      + (h.length ? `<h3>Historique</h3>${h.map(j => ligneJournal(j)).join('')}` : '') + `<p class="doux">${d.source === 'simule' ? 'Appareil simulé, aucun vrai matériel n’est commandé.' : 'Via Home Assistant : ' + esc(d.id)}</p>`];
  },
  ajout(A, f) {
    return ['Ajouter un appareil', `<p>Tes vrais appareils arrivent tout seuls quand <button type="button" class="lien" data-a="feuille" data-k="ha">Home Assistant est relié</button>. Ici, tu crées un appareil simulé pour préparer et essayer tes routines.</p><form class="pile" data-f="ajout"><label class="champ">Type<select name="type">${Object.entries(TYPES).map(([k, t]) => opt(k, t)).join('')}</select></label><label class="champ">Nom<input name="nom" required maxlength="60" placeholder="Lampe du bureau"></label><label class="champ">Pièce<select name="piece">${piecesOpt(A, f.piece)}</select></label><button class="b plein">Ajouter</button></form>`];
  },
  pieces(A) {
    return ['Pièces', `${A.etat.pieces.map(p => `<form class="rang" data-f="piece" data-id="${esc(p.id)}"><input name="nom" value="${esc(p.nom)}" aria-label="Nom de la pièce" required maxlength="40"><label class="coche"><input type="checkbox" name="dehors" ${p.dehors ? 'checked' : ''}>Dehors</label><button class="b mini">OK</button>${icoBtn('op', 'croix', 'Supprimer ' + p.nom, `data-op="piece.suppr" data-id="${esc(p.id)}" data-sur="Supprimer ${esc(p.nom)} ? Ses appareils resteront, sans pièce."`)}</form>`).join('')}<h3>Nouvelle pièce</h3><form class="rang" data-f="piece"><input name="nom" placeholder="Bureau" aria-label="Nom" required maxlength="40"><label class="coche"><input type="checkbox" name="dehors">Dehors</label><button class="b plein">Ajouter</button></form>`];
  },
  ha(A) {
    const L = A.local, s = location.protocol === 'https:';
    return ['Relier Home Assistant', `<ol class="etapes"><li>Dans Home Assistant, ajoute tes appareils (Google Nest, Matter, Hue…).</li><li>Ouvre ton profil, onglet Sécurité, puis crée un <b>jeton d’accès longue durée</b>.</li><li>Colle l’adresse et le jeton ici.</li></ol>${s ? '<p class="bandeau">Cette page est en https : l’adresse doit commencer par <b>https://</b> (Nabu Casa ou ton propre certificat). Pour une adresse locale en http, installe Maisonnée dans Home Assistant : voir le fichier README.</p>' : ''}<form class="pile" data-f="ha"><label class="champ">Adresse<input name="url" inputmode="url" value="${esc(L.ha?.url || '')}" placeholder="https://xxxx.ui.nabu.casa" required></label><label class="champ">Jeton<input name="jeton" type="password" autocomplete="off" required placeholder="${L.ha ? 'Colle un nouveau jeton' : ''}"></label><button class="b plein">Relier</button></form>${L.ha ? `<p class="statut ${A.haStatut}"><i></i>${STATUT_HA[A.haStatut] || ''}</p>` : ''}<p class="doux">Le jeton reste dans ce navigateur. Il donne un accès complet à ta maison : ne relie que depuis un appareil de confiance.</p>`];
  },
  journal(A) {
    let j = ''; const l = A.etat.journal.slice(0, 200);
    return ['Historique', (l.map(x => { const c = jourCle(new Date(x.t)), t = c !== j ? `<h3>${c === jourCle() ? 'Aujourd’hui' : c === jourCle(ajouteJours(new Date(), -1)) ? 'Hier' : new Date(x.t).getDate() + ' ' + MOIS[new Date(x.t).getMonth()]}</h3>` : ''; j = c; return t + ligneJournal(x, true); }).join('') || '<p class="doux">Rien pour l’instant.</p>') + (l.length && A.peut('journal.vider') ? btn('op', 'Vider l’historique', 'data-op="journal.vider" data-sur="Vider tout l’historique ?"', 'mini') : '')];
  },
  ambiances(A) { return ['Ambiances', A.etat.ambiances.map(a => `<div class="ligne"><span class="txt">${esc(a.nom)}<small>${a.commandes.length} réglage${a.commandes.length > 1 ? 's' : ''}</small></span>${btn('ambiance-edit', 'Modifier', `data-id="${esc(a.id)}"`, 'mini')}</div>`).join('') + btn('ambiance-edit', 'Nouvelle ambiance', '', 'plein')]; },
  ambiance(A, f) {
    const b = f.b; return [b.id ? 'Modifier l’ambiance' : 'Nouvelle ambiance', `<div class="pile"><label class="champ">Nom<input data-c="b" data-p="nom" value="${esc(b.nom)}" maxlength="60" placeholder="Soirée lecture"></label><h3>Réglages</h3>${b.commandes.map((c, i) => `<div class="bloc">${editCommande(A, c, `commandes.${i}`)}${icoBtn('b-ote', 'croix', 'Retirer', `data-p="commandes" data-i="${i}"`)}</div>`).join('')}<div class="rang">${btn('b-plus', 'Ajouter un appareil', 'data-p="commandes" data-k="appareil"')}${btn('b-copie', 'Copier l’état actuel de la maison')}</div>${f.err ? `<p class="bandeau">${esc(f.err)}</p>` : ''}<div class="rang">${btn('b-garder', 'Enregistrer', 'data-op="ambiance.garder"', 'plein')}${b.id ? btn('op', 'Supprimer', `data-op="ambiance.suppr" data-id="${esc(b.id)}" data-ferme data-sur="Supprimer cette ambiance ?"`, 'danger') : ''}</div></div>`];
  },
  routine(A, f) {
    const b = f.b, sec = (cle, t, vides, edit, ajouts) => `<h3>${t}</h3>${b[cle].map((x, i) => `<div class="bloc">${edit(A, x, `${cle}.${i}`)}${icoBtn('b-ote', 'croix', 'Retirer', `data-p="${cle}" data-i="${i}"`)}</div>`).join('') || (vides ? `<p class="doux">${vides}</p>` : '')}<div class="puces">${ajouts.map(([k, n]) => `<button type="button" class="puce creux" data-a="b-plus" data-p="${cle}" data-k="${k}">${n}</button>`).join('')}</div>`;
    return [b.id ? 'Modifier la routine' : 'Nouvelle routine', `<div class="pile"><label class="champ">Nom<input data-c="b" data-p="nom" value="${esc(b.nom)}" maxlength="60" placeholder="Réveil en douceur"></label>
      ${sec('declencheurs', 'Quand', '', editDecl, [['heure', 'À une heure'], ['soleil', 'Lever ou coucher du soleil'], ['etat', 'Un appareil change'], ['phrase', 'Une phrase dite']])}
      ${sec('conditions', 'Seulement si (facultatif)', 'Aucune condition.', editDecl, [['entre', 'Entre deux heures'], ['etat', 'État d’un appareil']])}
      ${sec('actions', 'Alors', '', editAction, [['appareil', 'Régler un appareil'], ...(A.etat.ambiances.length ? [['ambiance', 'Lancer une ambiance']] : []), ['attendre', 'Attendre'], ['dire', 'Annoncer à voix haute'], ['notifier', 'Envoyer une notification'], ['media', 'Lancer une radio']])}
      ${f.err ? `<p class="bandeau">${esc(f.err)}</p>` : ''}<div class="rang">${btn('b-garder', 'Enregistrer', 'data-op="routine.garder"', 'plein')}${b.id ? btn('op', 'Supprimer', `data-op="routine.suppr" data-id="${esc(b.id)}" data-ferme data-sur="Supprimer cette routine ?"`, 'danger') : ''}</div></div>`];
  },
  groupes(A) {
    const m = A.etat.appareils.filter(estMedia);
    return ['Groupes d’enceintes', A.etat.groupes.map(g => `<div class="ligne"><span class="txt">${esc(g.nom)}<small>${g.ids.map(i => esc(appNom(A, i))).join(', ')}</small></span>${icoBtn('op', 'croix', 'Supprimer ' + g.nom, `data-op="groupe.suppr" data-id="${esc(g.id)}" data-sur="Supprimer le groupe ${esc(g.nom)} ?"`)}</div>`).join('') + (m.length > 1 ? `<h3>Nouveau groupe</h3><form class="pile" data-f="groupe"><input name="nom" placeholder="Étage" aria-label="Nom du groupe" required maxlength="40">${m.map(d => `<label class="coche"><input type="checkbox" name="ids" value="${esc(d.id)}">${esc(d.nom)}</label>`).join('')}<button class="b plein">Créer le groupe</button></form>` : '<p class="doux">Il faut au moins deux enceintes ou téléviseurs.</p>')];
  },
  lieux(A) {
    return ['Destinations', `<p>Départ : <b>${esc(A.etat.maison.ville)}</b></p>${A.etat.maison.lieux.map((l, i) => `<div class="ligne"><span class="txt">${esc(l.nom)}<small>${esc(l.adresse)}</small></span>${icoBtn('lieu-ote', 'croix', 'Supprimer ' + l.nom, `data-i="${i}"`)}</div>`).join('')}<form class="pile" data-f="lieu"><label class="champ">Nom<input name="nom" placeholder="Travail" required maxlength="40"></label><label class="champ">Adresse<input name="q" placeholder="10 rue de la Paix, Paris" required></label><button class="b plein">Chercher l’adresse</button></form>${A.ui.adresses ? `<div class="liste">${A.ui.adresses.map((x, i) => `<button type="button" class="piste" data-a="lieu" data-i="${i}"><span class="txt">${esc(x.adresse)}</span></button>`).join('') || '<p class="doux">Adresse introuvable.</p>'}</div>` : ''}`];
  },
  diffuser(A, f) {
    return ['Diffuser un message', `<p>Annoncé sur tous les écrans connectés du foyer${A.etat.appareils.some(d => d.source === 'ha' && estMedia(d)) ? ' et sur les enceintes reliées à Home Assistant' : ''}.</p><form class="pile" data-f="diffuser"><input name="texte" placeholder="À table !" aria-label="Message" maxlength="300" required><button class="b plein">Diffuser</button></form><div class="puces">${['À table !', 'On part dans 5 minutes', 'Au lit !'].map(t => `<button type="button" class="puce" data-a="diffuse" data-v="${t}">${t}</button>`).join('')}</div><h3>Avec ta voix</h3>${btn('enregistrer', f.rec ? 'Arrêter et diffuser' : 'Enregistrer un message', '', f.rec ? 'danger' : '')}<p class="doux">20 secondes maximum, sur les écrans Maisonnée.</p>`];
  },
  partage(A, f) { return ['Lien d’accès pour ' + esc(f.nom), `<p>Ouvre ce lien sur le téléphone, la tablette ou l’écran à relier.</p><textarea readonly rows="4" aria-label="Lien">${esc(f.url)}</textarea><div class="rang">${btn('copier', 'Copier le lien', `data-v="${esc(f.url)}"`, 'plein')}${navigator.share ? btn('envoyer', 'Envoyer…', `data-v="${esc(f.url)}"`) : ''}</div><p class="doux">La centrale doit être allumée pour que les autres appareils se connectent, à la maison comme à distance.</p>`]; },
};
const ligneJournal = (j, h) => `<div class="ligne jl"><time>${heure(new Date(j.t))}</time><span class="txt">${esc(j.texte)}${j.qui ? `<small>${esc(j.qui)}</small>` : ''}</span></div>`;

/* éditeurs de routine */
const ch = (p, attrs, v) => `<input data-c="b" data-p="${p}" value="${esc(v ?? '')}" ${attrs}>`;
const se = (p, o, t) => `<select data-c="b" data-p="${p}" aria-label="${t}">${o}</select>`;
const joursEdit = (p, j) => `<span class="sem" role="group" aria-label="Jours">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-a="b-jour" data-p="${p}" data-v="${d}" aria-pressed="${!j.length || j.includes(d)}" aria-label="${JOURS[d]}">${JOURS[d][0].toUpperCase()}</button>`).join('')}</span>`;
export function etatsPossibles(d) {
  if (!d) return []; const o = (prop, cmp, val, t) => ({ v: JSON.stringify({ prop, cmp, val }), t });
  if (d.type === 'sonnette') return [o('appui', '>', 0, 'sonne')];
  if (d.type === 'serrure') return [o('ferme', '=', false, 'est déverrouillé'), o('ferme', '=', true, 'est verrouillé')];
  if (d.type === 'volet') return [o('pos', '=', 0, 'est fermé'), o('pos', '>', 0, 'est ouvert')];
  if (d.type === 'thermostat') return [o('temp', '<', 18, 'passe sous'), o('temp', '>', 22, 'dépasse')];
  if (d.type === 'capteur') return typeof d.s.val === 'boolean' ? [o('val', '=', true, 'se déclenche'), o('val', '=', false, 'revient au calme')] : [o('val', '<', 18, 'passe sous'), o('val', '>', 22, 'dépasse')];
  if (d.type === 'media') return [o('lecture', '=', true, 'joue'), o('lecture', '=', false, 's’arrête')];
  return [o('on', '=', true, 'est allumé'), o('on', '=', false, 'est éteint')];
}
function editDecl(A, x, p) {
  if (x.k === 'heure') return `<span class="mot">À</span>${ch(p + '.at', 'type="time" aria-label="Heure"', x.at)}${joursEdit(p, x.jours)}`;
  if (x.k === 'soleil') return `<span class="mot">Au</span>${se(p + '.ev', opt('lever', 'lever du soleil', x.ev) + opt('coucher', 'coucher du soleil', x.ev), 'Moment')}${se(p + '.decal', [-60, -30, -15, 0, 15, 30, 60].map(n => opt(n, n ? `${Math.abs(n)} min ${n < 0 ? 'avant' : 'après'}` : 'à l’heure pile', x.decal)).join(''), 'Décalage')}${joursEdit(p, x.jours)}`;
  if (x.k === 'phrase') return `<span class="mot">On dit</span>${ch(p + '.texte', 'placeholder="je suis rentré" maxlength="80" aria-label="Phrase"', x.texte)}`;
  if (x.k === 'entre') return `<span class="mot">Entre</span>${ch(p + '.de', 'type="time" aria-label="Début"', x.de)}<span class="mot">et</span>${ch(p + '.a', 'type="time" aria-label="Fin"', x.a)}`;
  const d = A.etat.appareils.find(y => y.id === x.id), l = etatsPossibles(d), num = typeof x.val === 'number' && ['val', 'temp'].includes(x.prop);
  const sel = l.find(o => { const y = JSON.parse(o.v); return y.prop === x.prop && y.cmp === x.cmp && (num || y.val === x.val); })?.v;
  return `${se(p + '.id', opt('', 'Choisir un appareil', x.id || '') + A.etat.appareils.filter(y => y.type !== 'camera').map(y => opt(y.id, `${y.nom} (${nomPiece(A, y.piece)})`, x.id)).join(''), 'Appareil')}${d ? se(p + '.etat', l.map(o => opt(o.v, o.t, sel)).join(''), 'État') : ''}${num ? ch(p + '.val', 'type="number" step="0.5" aria-label="Seuil"', x.val) : ''}`;
}
function commandesPossibles(d) {
  const o = (p, t) => ({ v: JSON.stringify(p), t });
  switch (d?.type) {
    case 'lumiere': return [o({ on: true }, 'allumer'), o({ on: false }, 'éteindre'), ...(a_(d, 'bri') ? [10, 25, 50, 75, 100].map(n => o({ on: true, bri: n }, `allumer à ${n} %`)) : []), ...(a_(d, 'couleur') ? [['#ff8a1f', 'orange'], ['#2f6bff', 'bleu'], ['#9b4dff', 'violet'], ['#ff3b30', 'rouge']].map(([c, n]) => o({ on: true, couleur: c }, `allumer en ${n}`)) : [])];
    case 'volet': return [o({ pos: 100 }, 'ouvrir'), o({ pos: 50 }, 'ouvrir à moitié'), o({ pos: 0 }, 'fermer')];
    case 'serrure': return [o({ ferme: true }, 'verrouiller')];
    case 'thermostat': return [...[15, 16, 17, 18, 19, 20, 21, 22, 24, 26].map(n => o({ cible: n }, `régler sur ${n} °C`)), ...Object.entries(MODES).map(([k, t]) => o({ mode: k }, `mode ${t.toLowerCase()}`))];
    case 'media': case 'tele': return [...(d.type === 'tele' ? [o({ on: true }, 'allumer'), o({ on: false }, 'éteindre')] : []), o({ lecture: false }, 'mettre en pause'), o({ lecture: true }, 'reprendre'), ...[10, 30, 50].map(n => o({ vol: n }, `volume à ${n} %`))];
    case 'prise': case 'aspirateur': case 'camera': return [o({ on: true }, 'allumer'), o({ on: false }, 'éteindre')];
  }
  return [];
}
export const premiereCommande = d => { const c = commandesPossibles(d)[0]; return c ? JSON.parse(c.v) : {}; };
function editCommande(A, x, p) {
  const d = A.etat.appareils.find(y => y.id === x.id), l = commandesPossibles(d), v = JSON.stringify(x.patch);
  if (d && !l.some(o => o.v === v)) l.unshift({ v, t: decris({ nom: '' }, x.patch).trim().replace(/^: /, '') });
  return `${se(p + '.id', opt('', 'Choisir un appareil', x.id || '') + A.etat.appareils.filter(y => Object.keys(COMMANDES[y.type]).length).map(y => opt(y.id, `${y.nom} (${nomPiece(A, y.piece)})`, x.id)).join(''), 'Appareil')}${d ? se(p + '.patch', l.map(o => opt(o.v, o.t, v)).join(''), 'Commande') : ''}`;
}
function editAction(A, x, p) {
  if (x.k === 'appareil') return editCommande(A, x, p);
  if (x.k === 'ambiance') return `<span class="mot">Ambiance</span>${se(p + '.id', A.etat.ambiances.map(a => opt(a.id, a.nom, x.id)).join(''), 'Ambiance')}`;
  if (x.k === 'attendre') return `<span class="mot">Attendre</span>${se(p + '.s', [...new Set([5, 30, 60, 120, 300, 600, 1800, 3600, +x.s])].sort((a, b) => a - b).map(n => opt(n, dureeMots(n), x.s)).join(''), 'Durée')}`;
  if (x.k === 'media') return `<span class="mot">Lire</span>${se(p + '.media', [...A.etat.radios, ...RADIOS].map(r => opt(r.url, r.titre, x.media.url)).join(''), 'Radio')}<span class="mot">sur</span>${se(p + '.sortie', sorties(A).filter(s => !s.id.startsWith('ecran:')).map(s => opt(s.ids.join('|'), s.id === 'ici' ? 'La centrale' : s.nom, x.cibles.join('|'))).join(''), 'Sortie')}`;
  return `<span class="mot">${x.k === 'dire' ? 'Annoncer' : 'Notifier'}</span>${ch(p + '.texte', 'maxlength="200" placeholder="Le café est prêt" aria-label="Message"', x.texte)}`;
}

/* ---------- pages entières ---------- */
export function accueil(A) {
  return `<main class="accueil"><div class="logo">${ico('maison')}</div><h1>Maisonnée</h1><p class="chapo">Lumières, chauffage, caméras, musique, routines et quotidien, depuis un seul écran ou à la voix.</p>
    <div class="choix"><button type="button" data-a="demarrer" data-v="demo"><b>Visiter la maison témoin</b><small>24 appareils simulés pour tout essayer tout de suite.</small></button>
    <button type="button" data-a="demarrer" data-v="ha"><b>Relier ma vraie maison</b><small>Avec Home Assistant : Nest, Matter et les autres marques.</small></button>
    <button type="button" data-a="demarrer" data-v="vide"><b>Partir d’une maison vide</b><small>Agenda, listes, minuteurs, radios, et tes pièces à créer.</small></button></div>
    <p class="doux">On t’a invité dans un foyer ? Ouvre le lien reçu sur cet appareil.</p></main>`;
}
const ONGLETS = [['maison', 'Maison', 'maison'], ['medias', 'Médias', 'musique'], ['routines', 'Routines', 'routine'], ['quotidien', 'Quotidien', 'jour'], ['reglages', 'Réglages', 'reglages']];
export function page(A) {
  const u = A.ui, L = A.local, v = { maison: ongletMaison, medias: ongletMedias, routines: ongletRoutines, quotidien: ongletQuotidien, reglages: ongletReglages }[u.onglet], m = A.lecteur.media;
  const nav = ONGLETS.filter(([k]) => A.role !== 'invite' || k !== 'routines');
  return `<nav class="nav" aria-label="Sections">${nav.map(([k, t, i]) => `<button type="button" data-a="onglet" data-v="${k}" ${u.onglet === k ? 'aria-current="page"' : ''}>${ico(i)}<span>${t}</span></button>`).join('')}</nav>
  <main class="vue" id="vue">${L.mode === 'membre' && A.lien !== 'ok' ? `<p class="bandeau">${{ connexion: 'Connexion à la centrale…', coupe: 'Centrale injoignable, nouvel essai en cours. Vérifie qu’elle est allumée et en ligne.' }[A.lien] || ''}</p>` : ''}${L.ha && ['coupe', 'refuse', 'bloque'].includes(A.haStatut) ? `<p class="bandeau">Home Assistant : ${STATUT_HA[A.haStatut]}</p>` : ''}${v(A)}</main>
  ${m?.genre === 'audio' ? `<aside class="lecteur" aria-label="Lecture en cours"><span class="txt"><b>${esc(m.titre)}</b><small>${A.lecteur.erreur ? esc(A.lecteur.erreur) : `${esc(m.sous || '')}${A.lecteur.pour[0] !== 'ici' ? ' · ' + A.lecteur.pour.map(i => esc(appNom(A, i))).join(', ') : ''}`}</small></span><input type="range" min="0" max="100" value="${A.lecteur.vol}" data-c="volume" aria-label="Volume">${icoBtn('bascule', A.lecteur.enLecture() ? 'pause' : 'lecture', A.lecteur.enLecture() ? 'Pause' : 'Lecture')}${icoBtn('stop', 'croix', 'Arrêter')}</aside>` : ''}
  <button type="button" class="parler" data-a="assistant" aria-label="Parler à Maisonnée">${ico('micro')}</button>`;
}
export function feuille(A) {
  const f = A.ui.feuille; if (!f) return ''; const r = F[f.k]?.(A, f); if (!r) return '';
  return `<div class="voile" data-a="fermer"></div><section class="feuille" role="dialog" aria-modal="true" aria-labelledby="ft"><header><h2 id="ft" tabindex="-1">${r[0]}</h2>${icoBtn('fermer', 'croix', 'Fermer')}</header><div class="dedans">${r[1]}</div></section>`;
}
export function assistant(A) {
  const s = A.ui.assistant; if (!s) return '';
  return `<div class="voile" data-a="assistant-fermer"></div><section class="feuille parleur ${s.ecoute ? 'ecoute' : ''}" role="dialog" aria-modal="true" aria-label="Assistant"><header><h2 tabindex="-1">${s.ecoute ? 'Je t’écoute' : s.pense ? 'Un instant…' : 'Que puis-je faire ?'}</h2>${icoBtn('assistant-fermer', 'croix', 'Fermer')}</header><div class="fil" aria-live="polite">${s.fil.slice(-8).map((m, i, l) => `<p class="${m.moi ? 'moi' : 'elle'}">${esc(m.texte)}${m.lien ? ` <a href="${esc(m.lien.url)}" target="_blank" rel="noopener">${esc(m.lien.texte)}</a>` : ''}</p>${m.confirme && i === l.length - 1 ? `<div class="rang">${btn('confirmer', m.confirme.texte, '', 'danger')}${btn('assistant-fermer', 'Annuler')}</div>` : ''}`).join('')}${s.brouillon ? `<p class="moi pale">${esc(s.brouillon)}</p>` : ''}</div>
  ${s.fil.length ? '' : `<div class="puces">${['Éteins toutes les lumières', 'Minuteur de 10 minutes', 'Quel temps demain ?', 'Ajoute du lait à la liste', 'Mets FIP'].map(t => `<button type="button" class="puce" data-a="demande" data-v="${t}">${t}</button>`).join('')}</div>`}
  <form class="rang" data-f="demande"><input name="q" placeholder="Écris ou parle" aria-label="Ta demande" autocomplete="off" maxlength="300"><button class="ib" aria-label="Envoyer">${ico('envoi')}</button><button type="button" class="ib rond ${s.ecoute ? 'on' : ''}" data-a="micro" aria-label="${s.ecoute ? 'Arrêter l’écoute' : 'Parler'}">${ico('micro')}</button></form></section>`;
}
export function sonnerieVue(A) {
  const s = A.etat?.sonne[0]; if (!s || A.role === 'invite') return '';
  return `<section class="sonne ${s.genre}" role="alertdialog" aria-modal="true" aria-label="${esc(s.titre)}"><p>${{ minuteur: 'Minuteur terminé', reveil: 'Réveil', rappel: 'Rappel', alerte: 'Alerte', sonnette: 'À la porte' }[s.genre]}</p><h1>${esc(s.titre)}</h1><div class="rang">${btn('op', s.genre === 'rappel' ? 'C’est fait' : 'Arrêter', `data-op="sonnerie.arreter" data-id="${esc(s.id)}"`, 'plein grand')}${['reveil', 'rappel'].includes(s.genre) ? `<button type="button" class="b grand" data-a="encore" data-id="${esc(s.id)}">Encore 9 minutes</button>` : ''}</div></section>`;
}
export function ecran(A) {
  if (!A.ui.ecran) return ''; const e = A.etat, d = new Date(), m = A.meteoData, x = e.agenda.find(y => y.t > Date.now() && jourCle(new Date(y.t)) === jourCle()), lum = allumees(e.appareils);
  return `<section class="ambiant" aria-label="Mode écran"><header><span>${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}</span>${icoBtn('ecran', 'croix', 'Quitter le mode écran')}</header>
  <div class="horloge" aria-label="Heure">${deux(d.getHours())}<i>:</i>${deux(d.getMinutes())}</div>
  <div class="infos">${m ? `<span>${ico(CIEL(m.ici.code)[0])}${Math.round(m.ici.temp)}°, ${CIEL(m.ici.code)[1]}</span>` : ''}${x ? `<span>${ico('jour')}${esc(x.titre)} à ${heure(new Date(x.t)).replace(':', ' h ')}</span>` : ''}${e.minuteurs.map(t => `<span>${ico('journal')}<b class="compte" data-fin="${t.fin}">${duree((t.fin - Date.now()) / 1000)}</b> ${esc(t.nom)}</span>`).join('')}${lum.length ? `<span>${ico('lumiere')}${lum.length} allumée${lum.length > 1 ? 's' : ''}</span>` : ''}${A.lecteur.media ? `<span>${ico('musique')}${esc(A.lecteur.media.titre)}</span>` : ''}</div>
  <div class="grille">${e.appareils.filter(y => y.fav && y.type !== 'camera').slice(0, 6).map(y => carte(A, y)).join('')}</div>
  <footer><div class="puces">${e.ambiances.slice(0, 5).map(a => `<button type="button" class="puce" data-a="ambiance" data-id="${esc(a.id)}">${esc(a.nom)}</button>`).join('')}</div><button type="button" class="parler" data-a="assistant" aria-label="Parler à Maisonnée">${ico('micro')}</button></footer>${A.local.motcle && A.voixDispo ? '<small class="doux">Dis « OK Maison »</small>' : ''}</section>`;
}
