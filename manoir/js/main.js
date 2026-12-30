import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Monde, NOMS, HQ, QUEST, gltf, matDyn } from './monde.js';
import { chargerCreatures, Corps } from './creatures.js';
import { Effets } from './effets.js';
import { Partie, C, mort, NIVEAUX, DEPARTS } from './partie.js';
import { sons } from './sons.js';
import { Station } from './station.js';
import { ARMES, LISTE, CHOIX, MenuArmes } from './armes.js';
import { voix } from './voix.js';
import { net } from './reseau.js';
const $ = i => document.getElementById(i), V3 = THREE.Vector3, Q4 = THREE.Quaternion, P = new URLSearchParams(location.search);
const lire = (k, d) => { try { return localStorage.getItem('manoir.' + k) ?? d; } catch { return d; } }, ecrire = (k, v) => { try { localStorage.setItem('manoir.' + k, v); } catch { /* stockage bloque */ } };
// ---------- rendu ----------
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(HQ ? Math.min(devicePixelRatio, 1.75) : 1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.35; R.shadowMap.enabled = HQ; R.shadowMap.type = THREE.PCFShadowMap;
R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor'); R.xr.setFoveation(1);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x04060b); scene.fog = new THREE.FogExp2(0x0a0f1c, .026);
const cam = new THREE.PerspectiveCamera(72, 1, .04, 80), rig = new THREE.Group(); rig.add(cam); scene.add(rig); cam.rotation.order = 'YXZ';
const taille = () => { if (R.xr.isPresenting) return; R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', taille); taille();
const monde = new Monde(scene); let station, fx, props = {}, partie = null, etat = 'menu', vr = false, spec = false, moiId = 0, T = 0, envPiece;
const lampe = (n) => { const l = new THREE.SpotLight(0xfff0d8, 0, 26, .52, .75, .95); l.target = new THREE.Object3D(); if (n === 0 && HQ) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .25; l.shadow.bias = -.0015; l.shadow.normalBias = .02; } scene.add(l, l.target); return l; };
const lampes = [lampe(0), lampe(1)];
// ---------- chargement ----------
const TOTAL = 10 + 6 + 4 + 36 + 1; let fait = 0; const maj = () => { fait++; $('chargeBar').value = fait / TOTAL; };
async function charger() {
  try {
    const [g] = await Promise.all([gltf.loadAsync('assets/props.glb'), monde.charger(maj), chargerCreatures(maj), sons.charger(maj)]); maj();
    for (const n of [...LISTE, 'gant', 'allie_tete', 'allie_corps', 'porte', 'sphere']) { const e = new THREE.Group(); e.add(g.scene.getObjectByName(n)); props[n] = e; } // le noeud garde l'echelle de la compression
    const pm = new THREE.PMREMGenerator(R); envPiece = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .75, roughness: .36, envMap: envPiece, envMapIntensity: .55 }), bois = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: .5, envMap: envPiece, envMapIntensity: .7 }), cuir = matDyn({ vertexColors: true }, .8);
    for (const n in props) if (n !== 'porte') props[n].traverse(o => { if (o.isMesh) o.material = o.material.name.startsWith('lueur') ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : o.material.name.startsWith('bois') ? bois : ARMES[n] ? metal : cuir; });
    monde.poserPortes(props.porte); fx = new Effets(scene); station = new Station(monde); station.preparer(R); station.afficher('STATION ORBITALE 7', 'Aucun survivant détecté', '', true); construire(); $('charge').hidden = true; $('accueil').hidden = false; vrPossible(); menuNiveaux(); R.setAnimationLoop(image); window.__pret = true;
  } catch (e) { console.error(e); $('chargeTxt').textContent = 'Le chargement a échoué. Recharge la page. (' + e.message + ')'; }
}
// ---------- mains, armes, affichages VR ----------
const mainD = new THREE.Group(), mainG = new THREE.Group();
// une arme par main : cote 0 = gauche, 1 = droite
const main = cote => ({ cote, g: new THREE.Group(), modele: null, arme: '', mun: 0, stock: {}, ecran: null, laser: null, rafale: 0, tBalle: 0, tRafale: 0, tTenu: 0, appui: false, premier: 0, tRech: 0, tVide: 0, tApres: 0, recul: 0, feu: false, clic: false, bloque: false, deux: false }), MAINS = [main(0), main(1)], arme = MAINS[1].g; let menu;
class Ecran { // petit panneau dessine
  constructor(w, h, l) { this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.m = new THREE.Mesh(new THREE.PlaneGeometry(l, l * h / w), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.m.renderOrder = 20; this.k = ''; }
  dessin(k, f) { if (k === this.k) return; this.k = k; this.x.clearRect(0, 0, this.c.width, this.c.height); f(this.x, this.c.width, this.c.height); this.t.needsUpdate = true; }
}
let eVie, eMsg, voile, balise, arc, cible;
function construire() {
  mainD.add(props.gant.clone()); const g = props.gant.clone(); const k = new THREE.Group(); k.scale.x = -1; k.add(g); mainG.add(k); rig.add(mainD, mainG); for (const h of [mainD, mainG]) h.traverse(o => { o.renderOrder = 22; });
  for (const m of MAINS) {
    rig.add(m.g); m.ecran = new Ecran(128, 72, .046); m.ecran.m.rotation.x = -.35; m.ecran.m.renderOrder = 23; m.g.add(m.ecran.m);
    m.laser = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(0, .03, -.05), new V3(0, .03, -1)]), new THREE.LineBasicMaterial({ color: 0x6ab8ff, fog: false, transparent: true, depthTest: false })); m.laser.renderOrder = 24; m.laser.frustumCulled = m.laser.visible = false; (m.cote ? mainD : mainG).add(m.laser);
  }
  menu = new MenuArmes(scene, props, Ecran);
  eVie = new Ecran(256, 128, .10); eVie.m.position.set(-.012, .062, .115); eVie.m.rotation.set(-Math.PI / 2 + .75, 0, 0); eVie.m.renderOrder = 23; mainG.add(eVie.m);
  eMsg = new Ecran(1024, 384, 1.5); eMsg.m.visible = false; scene.add(eMsg.m);
  voile = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { n: { value: 0 }, r: { value: 0 }, b: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float n,r,b; void main(){ float d=length(v)/.6; float s=smoothstep(.62,1.15,d); float a=max(s*n*.93,max(smoothstep(.35,1.1,d)*r,b)); gl_FragColor=vec4(vec3(.32,.0,.0)*step(.01,r+b),a); }' })); voile.position.z = -.6; voile.renderOrder = 30; voile.frustumCulled = false; cam.add(voile);
  balise = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 3.2, 20, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying float h; void main(){ h=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor=vec4(vec3(.12,.45,1.)*pow(1.-h,2.)*.75,1.); }' })); balise.position.y = 1.6; balise.visible = false; scene.add(balise);
  arc = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(90), 3)), new THREE.LineBasicMaterial({ color: 0x6ab8ff, fog: false })); arc.frustumCulled = false; arc.visible = false; scene.add(arc);
  cible = new THREE.Mesh(new THREE.RingGeometry(.22, .3, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6ab8ff, fog: false, transparent: true, opacity: .9 })); cible.visible = false; scene.add(cible);
}
// ---------- menu ----------
let vrOk = false; async function vrPossible() { try { vrOk = await navigator.xr?.isSessionSupported('immersive-vr') || false; } catch { vrOk = false; } }
function menuNiveaux() { const m = Math.max(+lire('niveau', 0), P.has('test') ? 4 : 0), s = $('niv'); s.innerHTML = ''; NOMS.slice(0, 5).forEach((n, i) => { const o = new Option(`${i + 1}. ${n}`, i, false, i === Math.min(m, 4)); o.disabled = i > m; s.add(o); }); $('diff').value = lire('diff', 'normal'); }
const info = t => { $('info').textContent = t; };
function pret(code) { $('accueil').hidden = true; $('pret').hidden = false; $('codeBloc').hidden = !code; $('codeTxt').textContent = code || ''; $('bVR').hidden = !vrOk; $('microBloc').hidden = net.role === 'solo'; if (net.role !== 'solo' && lire('micro', '') === '1' && voix.etat === 'absent') voix.activer().then(majMicro); majMicro(); $('bEcran').classList.toggle('p', !vrOk); }
const occupe = v => document.querySelectorAll('#accueil button').forEach(b => { b.disabled = v; });
$('bSolo').onclick = () => { net.role = 'solo'; info(''); pret(''); };
$('bCreer').onclick = async () => { occupe(true); info('Création de la partie…'); try { const c = await net.heberger(); info(''); pret(c); } catch (e) { info(e.message); } occupe(false); };
const rejoindre = async s => { const c = $('code').value; if (c.trim().length !== 4) return info('Le code a 4 lettres.'); occupe(true); info('Connexion…'); try { spec = s; await net.rejoindre(c); net.envoyer({ k: 'salut', spec: s }); info(''); if (s) entrer(false); else pret(''); } catch (e) { info(e.message); spec = false; } occupe(false); };
$('fRej').onsubmit = e => { e.preventDefault(); rejoindre(false); }; $('bVoir').onclick = () => rejoindre(true); $('bRetour').onclick = () => location.reload();
const majMicro = () => { const e = voix.etat; $('bMicro').textContent = { absent: 'Activer le micro', demande: 'Autorise le micro…', refuse: 'Réessayer le micro', ouvert: 'Micro activé', coupe: 'Micro coupé' }[e]; $('bMicro').classList.toggle('on', e === 'ouvert'); $('microTxt').textContent = e === 'refuse' ? 'Le micro est bloqué : autorise-le dans les réglages du navigateur. Tu entends quand même ton ami.' : 'Plus vous êtes proches dans le jeu, mieux vous vous entendez.'; };
$('bMicro').onclick = async () => { const f = voix.basculer(); majMicro(); await f; ecrire('micro', voix.etat === 'ouvert' ? '1' : ''); majMicro(); };
async function micro() { if (net.role === 'solo') return; if (vr && !voix.flux) return message('Micro non activé', 'Quitte la VR et active-le sur la page', 3); await voix.basculer(); message({ ouvert: 'Micro activé', coupe: 'Micro coupé', refuse: 'Micro bloqué par le navigateur' }[voix.etat] || '', '', 1.3); majMicro(); }
$('bEcran').onclick = () => { if (etat === 'pause') reprendre(); else entrer(false); }; $('bVR').onclick = () => entrer(true);
$('diff').onchange = e => ecrire('diff', e.target.value);
async function entrer(enVR) {
  const son = sons.demarrer().catch(e => console.warn('son', e));
  if (enVR) {
    try {
      const s = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] }); sons.vr = vr = true; await R.xr.setSession(s); await new Promise(r => setTimeout(r, 350)); // le temps de connaitre la position de la tete
     
      if (s.supportedFrameRates && s.updateTargetFrameRate) { const f = [...s.supportedFrameRates].includes(72) ? 72 : s.supportedFrameRates[0]; s.updateTargetFrameRate(f).catch(() => {}); }
      s.addEventListener('end', () => { vr = sons.vr = false; if (etat === 'jeu') { etat = 'pause'; $('menu').hidden = false; $('hud').hidden = true; $('bVR').textContent = 'Retourner en VR'; } taille(); });
      cam.rotation.set(0, 0, 0);
    } catch (e) { vr = sons.vr = false; $('codeBloc').hidden = false; $('codeBloc').textContent = "La VR n'a pas pu démarrer : " + e.message; return; }
  } else if (!spec) { try { await $('c').requestPointerLock?.(); } catch { /* refuse : le clic suivant reessaiera */ } }
  $('menu').hidden = true; $('hud').hidden = vr; const reprise = etat === 'pause'; etat = 'jeu'; if (!spec) { fermerMenu(); equiper(MAINS[1], lire((vr ? 'vr' : 'pc') + 1, 'blaster'), false); equiper(MAINS[0], lire((vr ? 'vr' : 'pc') + 0, vr ? 'blaster' : 'vide'), false); if (MAINS.every(m => m.arme === 'vide')) equiper(MAINS[1], 'blaster', false); } await son; if (reprise) return; if (net.role !== 'solo') { voix.demarrer(); if (net.role === 'hote') listeVoix(); else net.envoyer({ k: 'vp' }); }
  $('codeHud').textContent = net.role === 'solo' ? '' : 'Code ' + net.code.toUpperCase(); $('viseur').hidden = $('arme').hidden = $('vie').hidden = spec;
  if (net.role !== 'invite') { moiId = 0; partie = new Partie(monde, emettre, $('diff').value, QUEST ? 15 : 18); partie.joueur(0); for (const [id, s] of attente) partie.joueur(id, s); partie.lobby(+$('niv').value); } else { placer(vue.n || 0); net.envoyer({ k: 'pret' }); if (spec) message('Mode spectateur', 'Touche C : changer de caméra', 5); }
}
function reprendre() { etat = 'jeu'; $('menu').hidden = true; $('hud').hidden = false; try { $('c').requestPointerLock?.()?.catch?.(() => {}); } catch { /* rien */ } }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && etat === 'jeu' && !vr && !spec && !P.has('test')) { etat = 'pause'; $('menu').hidden = false; pret(net.role === 'hote' ? net.code : ''); $('bEcran').textContent = 'Reprendre'; touches.clear(); lacher(); } });
// ---------- evenements de jeu (hote -> tous) ----------
const attente = new Map(), vuA = new Map(), allies = new Map(); let vue = { z: [], n: 0, v: 0, ph: 'attente', r: 0, b: -1, tu: 0, te: 0 }, pv = 100, bas = false, rel = 0;
function emettre(e) { appliquer(e); if (net.role === 'hote') net.envoyer({ k: 'e', e }); }
function placer(n) { const [x, z, a] = DEPARTS[n], d = moiId ? .7 * (moiId % 2 ? 1 : -1) : 0, c = Math.cos(a), s = Math.sin(a); lacet = a; tangage = 0; rig.rotation.y = 0; rig.position.set(0, 0, 0); if (vr) { cam.getWorldDirection(v1); rig.rotation.y = a - Math.atan2(-v1.x, -v1.z); rig.updateMatrixWorld(true); cam.getWorldPosition(v1); } else v1.set(0, 0, 0); rig.position.set(x + d * c - v1.x, 0, z - d * s - v1.z); rig.updateMatrixWorld(true); }
const vec = p => p.length === 2 ? new V3(p[0], .1, p[1]) : new V3(...p);
function appliquer(e) {
  const p = e.p && vec(e.p);
  switch (e.e) {
    case 'place': placer(e.n); fermerMenu(); for (const m of MAINS) { m.stock = {}; m.mun = ARMES[m.arme]?.max ?? 0; m.tRech = 0; } for (const v of vues.values()) libererVue(v); vues.clear(); if (e.n === 5) { sons.musique('station'); if (!spec) setTimeout(() => { if (vue.ph === 'lobby' && !menu.ouvert) message('Choisis tes armes', vr ? 'Bouton B de la manette droite' : 'Touche E', 5); }, 1200); } else sons.jouer('porte', null, .5); break;
    case 'vague': { const N = NIVEAUX[e.n].v, b = N[e.v] === 'boss'; message(b ? 'Le Comte se réveille' : e.v === 0 ? `Niveau ${e.n + 1}` : e.v === N.length - 1 ? 'Dernière vague' : `Vague ${e.v + 1}`, b ? 'Vise la tête ou le cœur vert' : e.v === 0 ? NOMS[e.n] : '', 3.6); sons.jouer('vague', null, .6, 0); sons.musique(b ? 'boss' : 'combat'); if (e.v === 0 && !spec && e.n > +lire('niveau', 0)) ecrire('niveau', e.n); break; }
    case 'porte': sons.jouer('porte', { x: monde.portes[e.i].x, y: 1.5, z: monde.portes[e.i].z }, 1.3); sons.musique('ambiance'); message('La porte s’ouvre', `Suis la lumière bleue vers : ${NOMS[e.i + 1]}`, 6); break;
    case 'sortie': fx.gerbe(p, 9, 0x3a2c20, 1.4, .035, .7); if (Math.random() < .5) sons.jouer('grogne' + (1 + (Math.random() * 4 | 0)), p, .7); break;
    case 'son': sons.jouer(e.n, p, e.n === 'boss_rugit' ? 1.5 : .8); break;
    case 'mort': { const v = vues.get(e.id); sons.jouer(e.tete ? 'tete' : Math.random() < .5 ? 'mort1' : 'mort2', p, e.tete ? 1.1 : .8); if (e.tete && v) { fx.gerbe(v.corps.posTete(), 26, 0x4a0508, 1.7, .032, .8); v.corps.sansTete(); } break; }
    case 'blesse': if (e.id === moiId) { rouge = 1; sons.jouer('blesse', null, .9); vibrer(0, .9, 160); vibrer(1, .9, 160); } break;
    case 'bas': if (e.id === moiId) { if (net.role !== 'solo') message('Tu es à terre', 'Ton ami doit rester près de toi 3 secondes', 5); } else message('Ton ami est à terre', 'Reste près de lui pour le relever', 4); break;
    case 'releve': if (e.id === moiId) message('Debout !', '', 2); break;
    case 'choc': sons.jouer('boss_frappe', p, 1.6); fx.gerbe(p, 40, 0x6a5b48, 3.2, .05, .8); if (camPos().distanceTo(p) < 5) { secousse = .35; vibrer(0, .7, 200); vibrer(1, .7, 200); } break;
    case 'boule': fx.boule(e.id, vec(e.o), vec(e.v)); sons.jouer('boule', vec(e.o), 1.1); break;
    case 'finboule': fx.finBoule(e.id, q => sons.jouer('explosion', q, 1)); break;
    case 'perdu': message('Le manoir vous a eus', 'Le niveau recommence…', 4.6); sons.musique('rien'); sons.jouer('defaite', null, .8, 0); break;
    case 'gagne': message('Le Comte est vaincu !', 'Le manoir est libre', 9); sons.musique('rien'); setTimeout(() => sons.jouer('victoire', null, .9, 0), 1600); break;
    case 'tir': if (e.id !== moiId) { const o = vec(e.o), d = vec(e.d); const A = ARMES[LISTE[e.a]] || ARMES.blaster; fx.tirer(o, d, false, e.id, A); if (e.r) sons.jouer(A.son || (e.r === 2 ? 'rafale' : 'tir'), o, .42, .03); } break;
  }
}
// ---------- reseau ----------
net.arrivee = () => {};
net.depart = id => { if (net.role === 'invite') { message('Connexion perdue', 'Retour au menu…', 4); setTimeout(() => location.reload(), 3500); return; } attente.delete(id); voixPrets.delete(id); listeVoix(); absent(id); if (etat === 'jeu') message('Ton ami est parti', '', 3); };
// l'hote dit a chacun qui peut parler avec qui
const voixPrets = new Set(); function listeVoix() { if (!voix.pret) return; const l = [[0, net.pair.id, 0], ...[...voixPrets].map(i => [i, net.cons.get(i)?.peer, +!!attente.get(i)]).filter(e => e[1])]; voix.maj(l, 0); net.envoyer({ k: 'v', l }); }
// plus de nouvelles (casque enleve, page fermee) : il ne bloque pas la partie, et revient s'il se reconnecte
function absent(id) { vuA.delete(id); partie?.retirer(id); const a = allies.get(id); if (a) { scene.remove(a.g); allies.delete(id); } net.envoyer({ k: 'parti', id }); }
net.recu = (d, id) => {
  if (net.role === 'hote') {
    if (d.k === 'salut') { attente.set(id, !!d.spec); net.envoyer({ k: 'moi', id }, id); }
    else if (d.k === 'pret') { if (partie && !partie.j.has(id)) { partie.joueur(id, attente.get(id)); const j = partie.j.get(id); j.x = camPos().x; j.z = camPos().z; } if (partie) net.envoyer({ k: 'e', e: { e: 'place', n: partie.niveau } }, id); if (etat === 'jeu') message(attente.get(id) ? 'Quelqu’un regarde la partie' : 'Ton ami est arrivé', '', 3); }
    else if (d.k === 'p') { vuA.set(id, T); if (partie && attente.has(id) && !partie.j.has(id)) { partie.joueur(id); message('Ton ami est de retour', '', 2); } const j = partie?.j.get(id); if (j && !j.spec) { j.x = d.p[0]; j.y = d.p[1]; j.z = d.p[2]; allie(id, d.p, d.f, undefined, undefined, d.w); } }
    else if (d.k === 'vp') { voixPrets.add(id); listeVoix(); }
    else if (d.k === 'h') partie?.touche(d.id, d.z, id, Math.min(2, +d.g || 1)); else if (d.k === 'x') partie?.detruireBoule(d.id);
    else if (d.k === 'tir') { const e = { e: 'tir', id, o: d.o, d: d.d, r: d.r, a: d.a }; appliquer(e); for (const c of net.cons.keys()) if (c !== id) net.envoyer({ k: 'e', e }, c); }
    return;
  }
  if (d.k === 'moi') moiId = d.id; else if (d.k === 'v') voix.maj(d.l, moiId); else if (d.k === 'e') { if (etat !== 'menu') appliquer(d.e); }
  else if (d.k === 'parti') { const a = allies.get(d.id); if (a) { scene.remove(a.g); allies.delete(d.id); } }
  else if (d.k === 's') { vue = d; vuA.set(0, T); d.po.forEach((v, i) => monde.ouvrir(i, !!v)); for (const j of d.j) { if (j[0] === moiId) { pv = j[1]; bas = !!j[2]; rel = j[3]; } else if (j[4]) allie(j[0], j[4], j[5], j[1], !!j[2], j[6]); } }
};
function allie(id, p, f, hp, b, w) {
  let a = allies.get(id);
  if (!a) { a = { g: new THREE.Group(), tete: props.allie_tete.clone(), corps: props.allie_corps.clone(), arme: new THREE.Group(), g2: new THREE.Group(), n: p, hp: 100 }; a.w = []; a.arme.add(props.gant.clone()); const k = props.gant.clone(); k.scale.x = -1; a.g2.add(k); a.g.add(a.tete, a.corps, a.arme, a.g2); a.g.traverse(o => { o.castShadow = HQ; }); scene.add(a.g); allies.set(id, a); for (const [o, i] of [[a.tete, 0], [a.arme, 7], [a.g2, 14]]) { o.position.fromArray(p, i); o.quaternion.fromArray(p, i + 3); } }
  a.n = p; a.f = f; if (w) [a.g2, a.arme].forEach((g, i) => { if (a.w[i] === w[i]) return; a.w[i] = w[i]; const v = g.getObjectByName('arme'); if (v) g.remove(v); if (LISTE[w[i]]) { const m = props[LISTE[w[i]]].clone(); m.name = 'arme'; m.traverse(o => { o.castShadow = HQ; }); g.add(m); } }); if (hp !== undefined) { a.hp = hp; a.bas = b; }
}
const arr = (o, q) => [...o.toArray(), ...q.toArray()].map(v => Math.round(v * 1000) / 1000);
const mesArmes = () => MAINS.map(m => LISTE.indexOf(m.arme));
function maPose() { cam.getWorldPosition(v1); cam.getWorldQuaternion(q1); const r = arr(v1, q1); arme.getWorldPosition(v1); arme.getWorldQuaternion(q1); r.push(...arr(v1, q1)); const o = MAINS[0].arme === 'vide' ? mainG : MAINS[0].g; if (vr || MAINS[0].arme !== 'vide' || mainG.visible) { o.getWorldPosition(v1); o.getWorldQuaternion(q1); } else { cam.getWorldDirection(v2); v2.y = 0; v2.normalize(); cam.getWorldPosition(v1); v1.addScaledVector(v2, .28); v1.y -= .55; v1.x += v2.z * .2; v1.z -= v2.x * .2; } r.push(...arr(v1, q1)); return r; }
let tNet = 0;
function reseau(dt) {
  for (const [id, t] of vuA) if (T - t > 6) { if (net.role === 'hote') { absent(id); message('Ton ami ne répond plus', '', 3); } else if (msgT < .3) message('Partie en pause', 'L’autre joueur a quitté l’écran de jeu', 1); }
  if (net.role === 'solo' || (tNet += dt) < 1 / 18) return; tNet = 0;
  if (net.role === 'hote' && partie) { const s = partie.photo(); s.k = 's'; s.j = [...partie.j.values()].filter(j => !j.spec).map(j => [j.id, Math.round(j.hp), +j.bas, Math.round(j.rel * 100) / 100, j.id === 0 ? maPose() : allies.get(j.id)?.n, j.id === 0 ? +torche : allies.get(j.id)?.f, j.id === 0 ? mesArmes() : allies.get(j.id)?.w]); net.envoyer(s); }
  else if (net.role === 'invite' && !spec) net.envoyer({ k: 'p', p: maPose(), f: +torche, w: mesArmes() });
}
// ---------- entrees PC ----------
const touches = new Set(); let lacet = 0, tangage = 0, torche = true, camSpec = 0; const lacher = () => { for (const m of MAINS) m.feu = m.clic = false; };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || etat !== 'jeu') return; touches.add(e.code); if (e.code === 'KeyR') MAINS.forEach(recharger); if (e.code === 'KeyE' && !e.repeat) basculerMenu(); if (/^Digit[1-5]$/.test(e.code) && !spec) equiper(MAINS[1], LISTE[e.code[5] - 1]); if (e.code === 'KeyF') torche = !torche; if (e.code === 'KeyV' && !e.repeat) micro(); if (e.code === 'KeyC' && spec) camSpec ^= 1; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => touches.delete(e.code)); addEventListener('blur', () => { touches.clear(); lacher(); });
addEventListener('mousemove', e => { if (etat !== 'jeu' || vr || !document.pointerLockElement) return; lacet -= e.movementX * .0021; tangage = Math.max(-1.45, Math.min(1.45, tangage - e.movementY * .0021)); });
$('c').addEventListener('mousedown', e => { if (etat !== 'jeu' || vr || spec) return; if (!document.pointerLockElement && !P.has('test')) { $('c').requestPointerLock?.(); return; } const m = e.button === 0 ? MAINS[1] : e.button === 2 ? MAINS[0] : null; if (m) m.feu = m.clic = true; }); addEventListener('mouseup', e => { if (e.button === 0) MAINS[1].feu = false; if (e.button === 2) MAINS[0].feu = false; }); addEventListener('contextmenu', e => { if (etat === 'jeu') e.preventDefault(); });
// ---------- tir (blaster : un clic = 1 balle ; gachette maintenue = rafales de 4) ----------
const MAINTIEN = .2, PAS_RAFALE = .0875; // cale sur les impulsions du son de rafale
const v1 = new V3(), v2 = new V3(), v3 = new V3(), v4 = new V3(), q1 = new Q4(), q2 = new Q4(), AV = new V3(0, 0, -1), camPos = () => cam.getWorldPosition(new V3());
let rouge = 0, secousse = 0;
function vibrer(cote, f, ms) { if (!vr) return; for (const s of R.xr.getSession()?.inputSources || []) if (s.handedness === (cote ? 'right' : 'left')) { const g = s.gamepad; (g?.hapticActuators?.[0])?.pulse?.(f, ms); } }
function recharger(m) { const A = ARMES[m.arme]; if (!A || m.tRech > 0 || m.mun === A.max || m.rafale) return; m.tRech = A.rech; sons.jouer(A.sonR, null, .6, 0); vibrer(m.cote, .3, 60); }
// change l'arme d'une main ; chaque chargeur garde ses balles
function equiper(m, id, bruit = true) {
  if (!CHOIX.includes(id)) id = 'blaster'; if (id === m.arme) return; if (m.arme) m.stock[m.arme] = m.mun; m.arme = id; const A = ARMES[id]; m.mun = A ? m.stock[id] ?? A.max : 0; m.rafale = m.tRech = m.tVide = m.tApres = 0; m.tRafale = .2; m.bloque = true;
  if (m.modele) m.g.remove(m.modele); m.modele = null; if (A) { m.modele = props[id].clone(); m.modele.traverse(o => { o.renderOrder = 22; }); m.g.add(m.modele); m.ecran.m.position.fromArray(A.ecran); }
  ecrire((vr ? 'vr' : 'pc') + m.cote, id); if (bruit) { sons.jouer('chargeur', null, .5, 0); vibrer(m.cote, .5, 50); } if (A && m.mun < 1) recharger(m);
}
function vider(m) { sons.jouer('vide', null, .6); recharger(m); }
function detente(m, n) { if (bas || spec || m.rafale || m.tRech > 0) return; if (m.mun < 1) return vider(m); m.rafale = Math.min(n, m.mun); m.premier = n > 1 ? 2 : 1; m.tBalle = 0; m.tRafale = n > 1 ? .5 : .12; }
function gachettes(dt) {
  if (etat !== 'jeu') for (const m of MAINS) m.feu = m.clic = false;
  if (partie?.phase === 'gagne' && partie.t > 6 && MAINS.some(m => m.clic)) { for (const m of MAINS) { m.clic = false; m.bloque = true; } partie.lobby(0); return; }
  if (menu.ouvert) return choisir();
  for (const m of MAINS) {
    const A = ARMES[m.arme]; m.tRafale -= dt; if (m.tVide > 0 && (m.tVide -= dt) <= 0) recharger(m); if (m.tApres > 0 && (m.tApres -= dt) <= 0) { sons.jouer(A.apres, null, .55, .03); vibrer(m.cote, .4, 40); } if (!m.feu) m.bloque = false; if (!A || m.bloque) { m.clic = false; m.appui = m.feu; m.rafale = 0; if (!A) continue; }
    if (m.tRech > 0 && (m.tRech -= dt) <= 0) { m.mun = A.max; vibrer(m.cote, .6, 40); } if (bas) m.rafale = 0;
    const neuf = m.clic || (m.feu && !m.appui && !m.bloque);
    if (A.mode === 'rafale') { if (neuf) { m.clic = false; m.tTenu = 0; if (!m.rafale) detente(m, 1); } else if (m.feu && !m.bloque) { m.tTenu += dt; if (m.tTenu >= MAINTIEN && m.tRafale <= 0) detente(m, 4); } if (m.rafale && (m.tBalle -= dt) <= 0) { m.rafale--; m.tBalle += PAS_RAFALE; tirer(m, A, m.premier); m.premier = 0; } }
    else if (neuf || (A.mode === 'auto' && m.feu && !m.bloque)) { // clic un peu trop tot : garde pour la balle suivante
      if (bas || spec || m.tRech > 0) m.clic = false; else if (m.tRafale <= 0) { m.clic = false; if (m.mun < 1) { if (neuf) vider(m); } else { m.tRafale = A.cad; tirer(m, A, 1); } } else if (neuf) m.clic = m.tRafale < .22;
    }
    m.appui = m.feu;
  }
}
function tirer(m, A, son) {
  m.mun--; m.recul = Math.min(3, m.recul + A.recul); m.g.updateWorldMatrix(true, false); const o = v1.fromArray(A.canon).applyMatrix4(m.g.matrixWorld).clone(), d = AV.clone().applyQuaternion(m.g.getWorldQuaternion(q1));
  if (!vr) { cam.getWorldDirection(d); const p = camPos(); let L = monde.rayon(p, d, 40); for (const v of vues.values()) { if (mort(v.c)) continue; const h = v.corps.toucher(p, d, L); if (h) L = Math.min(L, h.t); } d.multiplyScalar(Math.max(L, 1)).add(p).sub(o).normalize(); }
  fx.tirer(o, d, true, moiId, A); if (son) sons.jouer(A.son || (son === 2 ? 'rafale' : 'tir'), vr ? o : null, vr ? .6 : .35, A.son ? .05 : .02); vibrer(m.cote, ...A.vib);
  const e = { o: arrondi(o), d: arrondi(d), r: son, a: LISTE.indexOf(m.arme) }; if (net.role === 'hote') net.envoyer({ k: 'e', e: { e: 'tir', id: 0, ...e } }); else if (net.role === 'invite') net.envoyer({ k: 'tir', ...e });
  if (!m.rafale && m.mun < 1) m.tVide = A.apres ? .42 : .16; if (A.apres) m.tApres = .27;
}
// ---------- menu des armes : chaque main pointe, sa gachette choisit ----------
const visees = [null, null];
const fermerMenu = () => { menu.fermer(); for (const m of MAINS) { m.laser.visible = false; m.bloque = true; } };
function basculerMenu() { if (etat !== 'jeu' || spec || bas) return; for (const m of MAINS) { m.clic = false; m.bloque = true; m.rafale = 0; } if (menu.ouvert) fermerMenu(); else { msgT = 0; menu.ouvrir(cam); sons.jouer('vide', null, .5); } }
function choisir() {
  for (const m of MAINS) {
    let o, d; if (vr) { const h = m.cote ? mainD : mainG; h.updateWorldMatrix(true, false); o = v1.set(0, .03, -.05).applyMatrix4(h.matrixWorld); d = v2.copy(AV).applyQuaternion(h.getWorldQuaternion(q1)); } else { o = cam.getWorldPosition(v1); d = cam.getWorldDirection(v2); }
    const h = !vr || (m.cote ? mainD : mainG).visible ? menu.viser(o, d) : null; if (h && h.id !== visees[m.cote] && vr) vibrer(m.cote, .15, 12); visees[m.cote] = h?.id ?? null; m.laser.visible = vr; m.laser.scale.z = h ? h.t : 1.6;
    if (m.clic) { m.clic = false; if (!h) return fermerMenu(); const autre = MAINS[1 - m.cote]; if (h.id === 'vide' && autre.arme === 'vide') { message('Garde au moins une arme', '', 1.5); continue; } equiper(m, h.id); menu.choisies.add(m.cote); if (!vr || menu.choisies.size > 1) return fermerMenu(); }
  }
  menu.animer(T, visees, MAINS.map(m => m.arme), vr); if (bas || menu.g.position.distanceTo(camPos()) > 2.6) fermerMenu();
}
const arrondi = v => v.toArray().map(q => Math.round(q * 1000) / 1000);
function testBalle(r, L) {
  let t = monde.rayon(r.o, r.d, L), h = null, b = null; for (const v of vues.values()) { if (mort(v.c)) continue; const k = v.corps.toucher(r.o, r.d, t); if (k) { h = k; t = k.t; b = v; } }
  for (const [id, q] of fx.boules) { v2.subVectors(q.m.position, r.o); const u = Math.max(0, Math.min(t, v2.dot(r.d))); if (v2.addScaledVector(r.d, -u).lengthSq() < .13) { if (r.moi) { if (partie) partie.detruireBoule(id); else net.envoyer({ k: 'x', id }); } return true; } }
  if (!h && t >= L) return false; v1.copy(r.o).addScaledVector(r.d, t);
  if (h) { const tete = h.zone === 'tete'; fx.gerbe(v1, tete ? 9 : 5, b.type === 3 ? 0x1f7a33 : 0x5a0709, 1.3, .022, .5); if (!r.muet) { fx.eclair(v1, 5); sons.jouer('impact', v1, .7); } if (r.moi) { touchT = .12; $('viseur').classList.toggle('x', tete); if (partie) partie.touche(b.id, h.zone, 0, r.deg); else net.envoyer({ k: 'h', id: b.id, z: h.zone, g: r.deg }); } }
  else { fx.gerbe(v1.addScaledVector(r.d, -.03), r.feu ? 4 : 6, r.feu ? 0xd8a860 : 0x7fc2ff, 1.4, .013, .28); if (!r.muet) fx.eclair(v1, r.feu ? 3 : 5, r.feu ? 0xffa040 : undefined); }
  return true;
}
let touchT = 0;
// ---------- VR (manettes Touch Plus) ----------
let tourne = false, vise = false, baisse = false, sprint = false; const prec = {};
function entreesVR(dt) {
  for (const m of MAINS) m.feu = false; const s = R.xr.getSession(); if (!s) return; const cs = {}; s.inputSources.forEach((src) => { if (src.gamepad && src.handedness !== 'none') cs[src.handedness] = src; });
  const f = R.xr.getFrame(), ref = R.xr.getReferenceSpace(); if (!f || !ref) return; let mx = 0, my = 0;
  for (const h of ['left', 'right']) {
    const src = cs[h], m = h === 'right' ? mainD : mainG; if (!src) { m.visible = false; continue; }
    const g = src.gripSpace && f.getPose(src.gripSpace, ref), r = f.getPose(src.targetRaySpace, ref); if (g && r) { m.visible = true; const p = g.transform.position, o = r.transform.orientation; m.position.set(p.x, p.y, p.z); m.quaternion.set(o.x, o.y, o.z, o.w); }
    const G = src.gamepad, B = i => (G.buttons[i]?.value ?? 0) > .5, front = (i) => { const k = h + i, v = B(i), a = prec[k]; prec[k] = v; return v && !a; }, M = MAINS[+(h === 'right')];
    if (front(0)) M.clic = true; M.feu = B(0) && etat === 'jeu';
    if (front(1)) recharger(M); const b4 = front(4), b5 = front(5); if (h === 'right') { if (b5) basculerMenu(); if (b4) MAINS.forEach(recharger); } else if (b5 && net.role !== 'solo') micro(); else if (b4 || b5) torche = !torche;
    const ax = G.axes[2] ?? 0, ay = G.axes[3] ?? 0;
    if (h === 'left') { if (front(3)) sprint = !sprint; mx = Math.abs(ax) > .15 ? ax : 0; my = Math.abs(ay) > .15 ? ay : 0; if (!mx && !my) sprint = false; }
    else {
      if (Math.abs(ax) > .7 && Math.abs(ax) > Math.abs(ay)) { if (!tourne) { tourne = true; const p = camPos(), a = -Math.sign(ax) * Math.PI / 6; rig.position.sub(p).applyAxisAngle(new V3(0, 1, 0), a).add(p); rig.rotation.y += a; } } else if (Math.abs(ax) < .4) tourne = false;
      if (ay < -.7 && !tourne && !bas) vise = true; if (vise) { const ok = viser(m); if (ay > -.3) { vise = false; arc.visible = cible.visible = false; if (ok) { const p = camPos(); rig.position.x += ok.x - p.x; rig.position.z += ok.z - p.z; noir = 1; sons.jouer('pas1', null, .5); } } }
    }
  }
  for (const M of MAINS) {
    const h = M.cote ? mainD : mainG, a = M.cote ? mainG : mainD, A = ARMES[M.arme]; M.g.position.copy(h.position); M.g.quaternion.copy(h.quaternion); M.g.visible = h.visible && !!A; if (!M.g.visible) { M.deux = false; continue; }
    // arme longue et autre main vide pres du garde-main : tenue a deux mains, l'arme suit la ligne entre les mains
    if (A.fut && a.visible && MAINS[1 - M.cote].arme === 'vide') { v1.fromArray(A.fut).applyQuaternion(M.g.quaternion); v2.subVectors(a.position, h.position); const e = v3.copy(v1).add(h.position).distanceTo(a.position); if (M.deux ? e > .32 : e < .15) { M.deux = !M.deux; vibrer(1 - M.cote, .4, 30); } if (M.deux) M.g.quaternion.premultiply(q2.setFromUnitVectors(v1.normalize(), v2.normalize())); } else M.deux = false;
    const k = M.recul * (M.deux ? .45 : 1); if (k > .02) { M.g.translateZ(.018 * k); M.g.rotateX(.05 * k); } h.position.copy(M.g.position); h.quaternion.copy(M.g.quaternion); if (M.deux) poserFut(M, a);
  }
  if ((mx || my) && !bas) { cam.getWorldDirection(v1); v1.y = 0; v1.normalize(); const v = sprint ? 3.4 : 2.2, x = (-v1.x * my - v1.z * mx) * v * dt, z = (-v1.z * my + v1.x * mx) * v * dt, p = camPos(), c = { x: p.x, z: p.z }; const l = monde.libre(p.x, p.z, .22); if (l) monde.glisser(c, x, z, .22); else { /* tete dans un meuble ou un mur : on laisse ressortir */ c.x += x; c.z += z; if (dedans(p) && !dedans(c)) { c.x = p.x; c.z = p.z; } } rig.position.x += c.x - p.x; rig.position.z += c.z - p.z; marche(Math.hypot(x, z)); noir = Math.max(noir, Math.min(1, noir + dt * 6)); if (noir > .8) noir = .8; bouge = true; } else bouge = false;
}
// l'autre main se pose sous le garde-main : paume dessous, avant-bras vers l'exterieur
const SOUTIEN = new Q4().setFromAxisAngle(new V3(0, 1, 0), .6).multiply(new Q4().setFromAxisAngle(new V3(0, 0, 1), -.75)).multiply(new Q4(0, -Math.SQRT1_2, Math.SQRT1_2, 0));
function poserFut(M, a) { const s = M.cote ? 1 : -1; a.quaternion.copy(M.g.quaternion).multiply(q2.copy(SOUTIEN).set(SOUTIEN.x, SOUTIEN.y * s, SOUTIEN.z * s, SOUTIEN.w)); a.position.fromArray(ARMES[M.arme].fut).applyQuaternion(M.g.quaternion).add(M.g.position).sub(v3.set(0, 0, -.012).applyQuaternion(a.quaternion)); }
const dedans = c => { const q = monde.pieces[monde.pieceDe(c.x, c.z)].r; return c.x > q.x0 + .2 && c.x < q.x1 - .2 && c.z > q.z0 + .2 && c.z < q.z1 - .2; };
let noir = 0, bouge = false, pasD = 0, pied = 0; function marche(d) { if ((pasD += d) > 1.15) { pasD = 0; pied ^= 1; sons.jouer(pied ? 'pas1' : 'pas2', null, .22); } }
function viser(m) { m.getWorldPosition(v1); v2.copy(AV).applyQuaternion(m.getWorldQuaternion(q1)).multiplyScalar(6.5); const a = arc.geometry.attributes.position; let ok = null, n = 0; for (; n < 30; n++) { a.setXYZ(n, v1.x, v1.y, v1.z); v3.copy(v2).multiplyScalar(.045); v2.y -= 9.8 * .045; const L = v3.length(), t = monde.rayon(v1, v3.normalize(), L); v1.addScaledVector(v3, t); if (t < L - 1e-4) { if (v1.y < .06 && monde.libre(v1.x, v1.z, .28)) ok = { x: v1.x, z: v1.z }; n++; break; } } for (let k = n; k < 30; k++) a.setXYZ(k, v1.x, v1.y, v1.z); a.needsUpdate = true; arc.visible = true; cible.visible = !!ok; if (ok) cible.position.set(ok.x, .03, ok.z); arc.material.color.set(ok ? 0x6ab8ff : 0xff5a3c); return ok; }
// ---------- PC ----------
let hauteur = 1.68, bob = 0;
function entreesPC(dt) {
  const t = c => touches.has(c); let x = (t('KeyD') || t('ArrowRight')) - (t('KeyA') || t('ArrowLeft')), z = (t('KeyS') || t('ArrowDown')) - (t('KeyW') || t('ArrowUp')); const n = Math.hypot(x, z);
  if (n && !bas) { const v = (t('ShiftLeft') || t('ShiftRight') ? 4 : 2.6) * dt / n, c = Math.cos(lacet), s = Math.sin(lacet); monde.glisser(rig.position, (x * c + z * s) * v, (z * c - x * s) * v, .25); marche(v * n / n); bob += v * 5.2; }
  hauteur += ((bas ? .45 : 1.68) - hauteur) * Math.min(1, dt * 6); cam.position.set(0, hauteur + Math.sin(bob) * .022, 0); cam.rotation.set(tangage, lacet, 0); if (secousse > 0) { cam.position.x += (Math.random() - .5) * secousse * .12; cam.position.y += (Math.random() - .5) * secousse * .12; }
  cam.updateMatrix();
  for (const m of MAINS) {
    const A = ARMES[m.arme], h = m.cote ? mainD : mainG, s = m.cote ? 1 : -1; m.g.visible = h.visible = !!A && !bas && !menu.ouvert; if (!A) continue; const b = m.tRech > 0 ? Math.sin(Math.min(1, m.tRech / A.rech) * Math.PI) : 0, r = m.recul;
    v1.set(s * (.155 + A.pc[0] + Math.cos(bob * .5) * .005), -.165 + A.pc[1] - Math.abs(Math.sin(bob * .5)) * .008 - b * .12, -.36 + A.pc[2] + r * .03).applyMatrix4(cam.matrix); m.g.position.copy(v1); m.g.quaternion.copy(cam.quaternion).multiply(q1.setFromEuler(new THREE.Euler(.02 + r * .06 - b * .7, s * .05, 0))); h.position.copy(m.g.position); h.quaternion.copy(m.g.quaternion);
  }
  const M = MAINS[1]; if (MAINS[0].arme === 'vide' && ARMES[M.arme]?.fut && M.g.visible) { mainG.visible = true; poserFut(M, mainG); }
}
// ---------- vues des zombies ----------
const vues = new Map(), libres = [[], [], [], [], [], []], ANIM = { [C.SORTIE]: 'sortie', [C.MARCHE]: 'marche', [C.COURSE]: 'course', [C.ATTAQUE]: 'attaque', [C.TOUCHE]: 'touche', [C.MORT_AV]: 'mort_avant', [C.MORT_AR]: 'mort_arriere', [C.MORT_TETE]: 'mort_arriere', [C.ATTENTE]: 'attente', [C.TIR]: 'tir', [C.RUGIT]: 'rugit', [C.MORT_BOSS]: 'mort' };
function libererVue(v) { scene.remove(v.corps.racine); libres[v.type].push(v.corps); }
function vuesMaj(dt, L) {
  const vus = new Set(), k = net.role === 'invite' ? Math.min(1, dt * 11) : 1;
  for (const [id, type, x, z, rot, c, sn, vit, tl] of L) {
    vus.add(id); let v = vues.get(id); if (!v) { const corps = libres[type].pop() || new Corps(type); corps.init(tl); corps.racine.position.set(x, 0, z); corps.racine.rotation.y = rot; scene.add(corps.racine); v = { id, type, corps, c: -1, sn: -1, tm: 0 }; vues.set(id, v); }
    const o = v.corps.racine; o.position.x += (x - o.position.x) * k; o.position.z += (z - o.position.z) * k; let e = (rot - o.rotation.y) % (2 * Math.PI); if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; o.rotation.y += e * k;
    if (v.sn !== sn || v.c !== c) { v.sn = sn; v.c = c; const m = c === C.MARCHE, r = c === C.COURSE; v.corps.jouer(ANIM[c], v.corps.cours ? .16 : 0, type === 3 ? (m ? .9 : 1) : m ? vit / .97 : r ? vit / 3.2 : 1); if (c === C.MORT_TETE) v.corps.sansTete(); }
    if (mort(c) && type !== 3) { v.tm += dt; o.position.y = v.tm > 4 ? -(v.tm - 4) * .35 : 0; } else o.position.y = 0;
    o.visible = monde.pieces[monde.pieceDe(x, z)].grp.visible; if (o.visible) v.corps.mix.update(dt); else if (partie) v.corps.mix.update(dt);
  }
  fx.ombres(vues);
  for (const [id, v] of vues) if (!vus.has(id)) { libererVue(v); vues.delete(id); }
}
function alliesMaj(dt) {
  const k = Math.min(1, dt * 14); let l = null;
  for (const [id, a] of allies) {
    for (const [o, i] of [[a.tete, 0], [a.arme, 7], [a.g2, 14]]) { v1.fromArray(a.n, i); if (o.position.distanceTo(v1) > 2) o.position.copy(v1); else o.position.lerp(v1, k); o.quaternion.slerp(q1.fromArray(a.n, i + 3), k); }
    { if (!a.bulle) { a.bulle = new THREE.Mesh(new THREE.RingGeometry(.035, .05, 20), new THREE.MeshBasicMaterial({ color: 0x6ab8ff, fog: false, transparent: true, side: THREE.DoubleSide })); a.g.add(a.bulle); } const n = voix.liens.get(id)?.n ?? 0; a.bulle.visible = voix.parle(id) && !spec; if (a.bulle.visible) { a.bulle.position.copy(a.tete.position); a.bulle.position.y += .34; a.bulle.lookAt(camPos()); a.bulle.scale.setScalar(1 + Math.min(1.2, n * 9)); } } a.corps.position.copy(a.tete.position); a.corps.position.y -= .24; v1.copy(AV).applyQuaternion(a.tete.quaternion); a.corps.rotation.y = Math.atan2(-v1.x, -v1.z); const suivi = spec && !camSpec && a === allies.values().next().value; a.tete.visible = a.corps.visible = !suivi; if (a.f) l = a; if (partie) { const j = partie.j.get(id); if (j) { a.hp = j.hp; a.bas = j.bas; } }
  }
  const L = lampes[1]; L.visible = allies.size > 0; if (l) { const g = l.w[1] >= 0 ? l.arme : l.g2; L.position.set(0, .024, -.21).applyQuaternion(g.quaternion).add(g.position); L.target.position.set(0, 0, -5).applyQuaternion(g.quaternion).add(g.position); L.intensity = 10; } else L.intensity = 0;
  if (spec) { const a = allies.values().next().value; if (a) { rig.position.set(0, 0, 0); if (camSpec) { v1.set(.5, .5, 2.1).applyAxisAngle(new V3(0, 1, 0), a.corps.rotation.y).add(a.tete.position); const d = v2.subVectors(v1, a.tete.position), D = d.length(); d.normalize(); v1.copy(a.tete.position).addScaledVector(d, Math.max(.3, monde.rayon(a.tete.position, d, D) - .15)); cam.position.lerp(v1, k * .5); cam.lookAt(v2.copy(AV).applyQuaternion(a.tete.quaternion).multiplyScalar(4).add(a.tete.position)); } else { cam.position.lerp(a.tete.position, k); cam.quaternion.slerp(a.tete.quaternion, k * .6); } } }
}
// ---------- affichage ----------
let msgT = 0, msgA = ['', '']; function message(a, b = '', t = 3) { msgA = [a, b]; msgT = t; const m = $('msg'); m.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; m.append(s); } }
function hud(dt) {
  if (partie) { const j = partie.j.get(0); pv = j.hp; bas = j.bas; rel = j.rel; vue = partie.photo(); }
  const fin = vue.ph === 'gagne', N = NIVEAUX[vue.n]?.v || [], lob = vue.ph === 'lobby', nj = 1 + allies.size, titre = lob ? 'Salle d’attente' : `Niveau ${vue.n + 1} : ${NOMS[vue.n]}`, st = { lobby: 'Entre dans le portail bleu', vague: `Vague ${vue.v + 1} sur ${N.length} (reste ${vue.r})`, annonce: `Vague ${vue.v + 1} sur ${N.length}`, boss: 'Combat final', libre: 'Va dans la pièce suivante', gagne: `Victoire : ${vue.tu} zombies, ${vue.te} têtes`, perdu: 'Perdu', attente: 'Connexion…' }[vue.ph];
  msgT -= dt; touchT -= dt; rouge *= Math.exp(-dt * 2.6); if (touchT < 0) $('viseur').classList.remove('x'); balise.visible = vue.ph === 'libre'; if (balise.visible) { const p = monde.portes[vue.n]; balise.position.x = p.x; balise.position.z = p.z; }
  if (bas && rel > 0) message('On te relève…', Math.round(rel * 100) + ' %', .5); if (fin && msgT < 0 && !spec) message('Victoire !', net.role === 'invite' ? 'Ton ami peut relancer une partie' : vr ? 'Gâchette : retour à la station' : 'Clic : retour à la station', 1);
  if (lob) station.afficher(vue.c > .02 ? 'TRANSFERT EN COURS' : `NIVEAU ${vue.d + 1} : ${NOMS[vue.d].toUpperCase()}`, vue.c > .02 ? '█'.repeat(Math.ceil(vue.c * 16)).padEnd(16, '░') : 'Entre dans le portail pour commencer', net.role === 'solo' ? 'Partie solo' : `Joueurs : ${nj}   ·   Code ${net.code.toUpperCase()}`, false);
  if (!vr) {
    $('msg').style.opacity = msgT > 0 ? 1 : 0; $('msg').style.top = lob ? '64%' : ''; $('hNiv').textContent = titre; $('hVague').textContent = st; $('boss').hidden = vue.b < 0; $('boss').querySelector('u').style.width = Math.max(0, vue.b * 100) + '%'; $('vie').querySelector('u').style.width = pv + '%'; $('vie').querySelector('b').textContent = Math.ceil(pv); { const L = MAINS.filter(m => ARMES[m.arme]); $('arme').querySelector('b').textContent = L.map(m => m.tRech > 0 ? '…' : m.mun).join('  ·  '); $('arme').querySelector('span').textContent = L.map(m => ARMES[m.arme].nom).join(' et '); } $('degats').style.opacity = Math.max(rouge * .8, bas ? .85 : pv < 35 ? .35 : 0);
    const a = allies.values().next().value; $('ami').hidden = !a || spec; if (a) $('ami').querySelector('u').style.width = a.hp + '%'; $('ami').classList.toggle('parle', !!a && voix.parle(allies.keys().next().value));
    const e = net.role === 'solo' ? '' : { ouvert: 'Micro ouvert', coupe: 'Micro coupé', demande: 'Micro…' }[voix.etat] || 'Micro éteint'; $('micro').hidden = !e; $('micro').textContent = e + ' (V)'; $('micro').className = voix.etat === 'ouvert' ? (voix.niveauMoi > .012 ? 'on parle' : 'on') : '';
  }
  const u = voile.material.uniforms; if (!bouge) noir = Math.max(0, noir - dt * 5); u.n.value = vr ? noir : 0; u.r.value = vr ? Math.max(rouge * .8, pv < 35 ? .35 : 0) : 0; u.b.value = vr && bas ? .5 : 0; voile.visible = vr && (u.n.value + u.r.value + u.b.value > .01); eVie.m.visible = vr; { const g = MAINS[0].arme !== 'vide'; eVie.m.position.set(g ? -.075 : -.012, g ? .035 : .062, g ? .10 : .115); eVie.m.rotation.y = g ? -.5 : 0; } for (const m of MAINS) m.ecran.m.visible = vr;
  if (vr) {
    for (const m of MAINS) { const r = m.tRech > 0, n = m.mun, A = ARMES[m.arme]; if (A) m.ecran.dessin((r ? 'r' : '' + n) + m.arme, (c, w, h) => { c.fillStyle = r ? '#ffb347' : n <= A.max * .2 ? '#ff6a4d' : '#a9dcff'; c.font = '64px Georgia'; c.textAlign = 'center'; c.fillText(r ? '…' : n, w / 2, h * .82); }); }
    const mic = net.role === 'solo' ? '' : voix.etat !== 'ouvert' ? 'micro coupé' : voix.niveauMoi > .012 ? '● micro' : '○ micro';
    eVie.dessin(`${Math.ceil(pv)}|${st}|${vue.b}|${mic}`, (c, w, h) => { c.fillStyle = '#070a12d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1212'; c.fillRect(14, 14, w - 28, 34); c.fillStyle = pv < 35 ? '#ff4b33' : '#d8452f'; c.fillRect(14, 14, (w - 28) * pv / 100, 34); c.fillStyle = '#fff'; c.font = '26px Georgia'; c.fillText('Vie ' + Math.ceil(pv), 22, 40); c.font = '22px Georgia'; c.fillStyle = '#e6dfd0'; c.fillText(vue.ph === 'vague' ? `Vague ${vue.v + 1}/${N.length}` : lob ? 'Station' : `Niveau ${vue.n + 1}/5`, 14, 80); c.fillText(vue.ph === 'vague' ? `Reste ${vue.r}` : vue.b >= 0 ? `Comte ${Math.ceil(vue.b * 100)} %` : '', 14, 110); if (mic) { c.textAlign = 'right'; c.font = '20px Georgia'; c.fillStyle = voix.etat === 'ouvert' ? '#7fd0ff' : '#ff8a70'; c.fillText(mic, w - 14, 110); c.textAlign = 'left'; } });
    const M = eMsg.m; M.visible = msgT > 0; if (M.visible) { eMsg.dessin(msgA.join('|'), (c, w, h) => { c.textAlign = 'center'; c.shadowColor = '#000'; c.shadowBlur = 16; c.fillStyle = '#fff3df'; c.font = '104px Georgia'; c.fillText(msgA[0], w / 2, 170, w - 30); c.fillStyle = '#9fd0ff'; c.font = '50px Georgia'; c.fillText(msgA[1], w / 2, 260, w - 30); }); M.material.opacity = Math.min(1, msgT * 2.5); const p = camPos(); cam.getWorldDirection(v1); v1.y = 0; v1.normalize(); v2.copy(p).addScaledVector(v1, 2.1); v2.y = p.y + .3; if (M.position.distanceTo(v2) > 3) M.position.copy(v2); else M.position.lerp(v2, Math.min(1, dt * 4)); M.lookAt(p); }
  }
}
// ---------- boucle ----------
const cacher = () => { mainD.visible = mainG.visible = false; for (const m of MAINS) m.g.visible = false; };
let avant = 0, perf = { n: 0, t: 0, ips: 0 };
function image(ms) {
  const dt = Math.min(.05, Math.max(.001, (ms - avant) / 1000)); perf.n++; perf.t += (ms - avant) / 1000; if (perf.t > 1) { perf.ips = perf.n / perf.t; perf.n = perf.t = 0; } avant = ms; pas(dt); R.render(scene, cam);
}
function pas(dt) {
  T += dt; for (const m of MAINS) m.recul *= Math.exp(-dt * 16); secousse = Math.max(0, secousse - dt);
  if (etat === 'menu') { rig.position.set(51.2, 0, 3.6); cam.position.set(Math.sin(T * .12) * .7, 1.75, 0); cam.rotation.set(.03, .10 + Math.sin(T * .1) * .10, 0); cacher(); }
  else {
    const gele = etat === 'pause' && net.role === 'solo'; if (!gele) {
      if (etat === 'jeu' && !spec) { if (vr) entreesVR(dt); else entreesPC(dt); } if (spec) cacher(); rig.updateMatrixWorld(true); gachettes(dt); const dj = menu.ouvert && net.role === 'solo' ? 0 : dt; // seul, le temps s'arrete pendant le choix
      if (partie) { const j = partie.j.get(0), p = camPos(); j.x = p.x; j.y = p.y; j.z = p.z; partie.tick(dj); vue = partie.photo(); } vuesMaj(dj, vue.z); alliesMaj(dt); fx.animer(dj, testBalle); reseau(dt);
    } hud(dt);
  }
  cam.updateWorldMatrix(true, false); const p = camPos(); monde.animer(dt, T, p.x, p.z); station.animer(dt, vue.ph === 'lobby' ? vue.c || 0 : 0); sons.oreille(cam.matrixWorld); { const ici = monde.courante; voix.animer(dt, T, p, i => allies.get(i)?.tete.position || null, q => { if (monde.pieceDe(q.x, q.z) === ici) return false; const d = v4.subVectors(q, p), L = d.length(); return monde.rayon(p, d.normalize(), L) < L - .3; }); }
  const L = lampes[0]; if (torche && etat !== 'menu' && !spec) { const g = MAINS[1].g.visible ? MAINS[1].g : MAINS[0].g.visible ? MAINS[0].g : cam; g.updateWorldMatrix(true, false); L.position.set(0, .024, -.21).applyMatrix4(g.matrixWorld); L.target.position.set(0, .024, -5).applyMatrix4(g.matrixWorld); L.intensity = menu.ouvert ? 1 : 11; } else L.intensity = 0;
}
if (P.has('test')) window.__jeu = { THREE, scene, cam, rig, R, monde, vues, net, allies, sons, voix, perf, fx: () => fx, partie: () => partie, vue: () => vue, pas, arme, MAINS, equiper, basculerMenu, menuArmes: () => menu, regler: (a, b) => { lacet = a; tangage = b; }, tir: (v, c = 1) => { MAINS[c].feu = v; }, stats: () => ({ etat, vr, spec, pv, bas, mun: MAINS[1].mun, munG: MAINS[0].mun, armes: MAINS.map(m => m.arme).join('+'), moiId, msg: msgA, lacet }), entrer };
charger();
