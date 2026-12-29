import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Monde, NOMS, HQ, QUEST, gltf, matDyn } from './monde.js';
import { chargerCreatures, Corps } from './creatures.js';
import { Effets } from './effets.js';
import { Partie, C, mort, NIVEAUX, DEPARTS } from './partie.js';
import { sons } from './sons.js';
import { Station } from './station.js';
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
const TOTAL = 10 + 6 + 4 + 30 + 1; let fait = 0; const maj = () => { fait++; $('chargeBar').value = fait / TOTAL; };
async function charger() {
  try {
    const [g] = await Promise.all([gltf.loadAsync('assets/props.glb'), monde.charger(maj), chargerCreatures(maj), sons.charger(maj)]); maj();
    for (const n of ['blaster', 'gant', 'allie_tete', 'allie_corps', 'porte', 'sphere']) { const e = new THREE.Group(); e.add(g.scene.getObjectByName(n)); props[n] = e; } // le noeud garde l'echelle de la compression
    const pm = new THREE.PMREMGenerator(R); envPiece = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose();
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .75, roughness: .36, envMap: envPiece, envMapIntensity: .55 }), cuir = matDyn({ vertexColors: true }, .8);
    for (const n in props) if (n !== 'porte') props[n].traverse(o => { if (o.isMesh) o.material = o.material.name.startsWith('lueur') ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) : n === 'blaster' ? metal : cuir; });
    monde.poserPortes(props.porte); fx = new Effets(scene); station = new Station(monde); station.preparer(R); station.afficher('STATION ORBITALE 7', 'Aucun survivant détecté', '', true); construire(); $('charge').hidden = true; $('accueil').hidden = false; vrPossible(); menuNiveaux(); R.setAnimationLoop(image); window.__pret = true;
  } catch (e) { console.error(e); $('chargeTxt').textContent = 'Le chargement a échoué. Recharge la page. (' + e.message + ')'; }
}
// ---------- mains, blaster, affichages VR ----------
const arme = new THREE.Group(), mainD = new THREE.Group(), mainG = new THREE.Group(); let droite = true; // main qui tient le blaster
class Ecran { // petit panneau dessine
  constructor(w, h, l) { this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.m = new THREE.Mesh(new THREE.PlaneGeometry(l, l * h / w), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); this.m.renderOrder = 20; this.k = ''; }
  dessin(k, f) { if (k === this.k) return; this.k = k; this.x.clearRect(0, 0, this.c.width, this.c.height); f(this.x, this.c.width, this.c.height); this.t.needsUpdate = true; }
}
let eMun, eVie, eMsg, voile, balise, arc, cible;
function construire() {
  arme.add(props.blaster.clone()); mainD.add(props.gant.clone()); const g = props.gant.clone(); const k = new THREE.Group(); k.scale.x = -1; k.add(g); mainG.add(k); rig.add(arme, mainD, mainG);
  eMun = new Ecran(128, 72, .046); eMun.m.position.set(0, .118, .055); eMun.m.rotation.x = -.35; arme.add(eMun.m);
  eVie = new Ecran(256, 128, .10); eVie.m.position.set(-.012, .062, .115); eVie.m.rotation.set(-Math.PI / 2 + .75, 0, 0); mainG.add(eVie.m);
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
      cam.rotation.set(0, 0, 0); arme.scale.setScalar(1);
    } catch (e) { vr = sons.vr = false; $('codeBloc').hidden = false; $('codeBloc').textContent = "La VR n'a pas pu démarrer : " + e.message; return; }
  } else if (!spec) { try { await $('c').requestPointerLock?.(); } catch { /* refuse : le clic suivant reessaiera */ } }
  $('menu').hidden = true; $('hud').hidden = vr; const reprise = etat === 'pause'; etat = 'jeu'; await son; if (reprise) return; if (net.role !== 'solo') { voix.demarrer(); if (net.role === 'hote') listeVoix(); else net.envoyer({ k: 'vp' }); }
  $('codeHud').textContent = net.role === 'solo' ? '' : 'Code ' + net.code.toUpperCase(); $('viseur').hidden = $('arme').hidden = $('vie').hidden = spec;
  if (net.role !== 'invite') { moiId = 0; partie = new Partie(monde, emettre, $('diff').value, QUEST ? 15 : 18); partie.joueur(0); for (const [id, s] of attente) partie.joueur(id, s); partie.lobby(+$('niv').value); } else { placer(vue.n || 0); net.envoyer({ k: 'pret' }); if (spec) message('Mode spectateur', 'Touche C : changer de caméra', 5); }
}
function reprendre() { etat = 'jeu'; $('menu').hidden = true; $('hud').hidden = false; try { $('c').requestPointerLock?.()?.catch?.(() => {}); } catch { /* rien */ } }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && etat === 'jeu' && !vr && !spec && !P.has('test')) { etat = 'pause'; $('menu').hidden = false; pret(net.role === 'hote' ? net.code : ''); $('bEcran').textContent = 'Reprendre'; touches.clear(); feu = false; } });
// ---------- evenements de jeu (hote -> tous) ----------
const attente = new Map(), vuA = new Map(), allies = new Map(); let vue = { z: [], n: 0, v: 0, ph: 'attente', r: 0, b: -1, tu: 0, te: 0 }, pv = 100, bas = false, rel = 0;
function emettre(e) { appliquer(e); if (net.role === 'hote') net.envoyer({ k: 'e', e }); }
function placer(n) { const [x, z, a] = DEPARTS[n], d = moiId ? .7 * (moiId % 2 ? 1 : -1) : 0, c = Math.cos(a), s = Math.sin(a); lacet = a; tangage = 0; rig.rotation.y = 0; rig.position.set(0, 0, 0); if (vr) { cam.getWorldDirection(v1); rig.rotation.y = a - Math.atan2(-v1.x, -v1.z); rig.updateMatrixWorld(true); cam.getWorldPosition(v1); } else v1.set(0, 0, 0); rig.position.set(x + d * c - v1.x, 0, z - d * s - v1.z); rig.updateMatrixWorld(true); }
const vec = p => p.length === 2 ? new V3(p[0], .1, p[1]) : new V3(...p);
function appliquer(e) {
  const p = e.p && vec(e.p);
  switch (e.e) {
    case 'place': placer(e.n); mun = 40; for (const v of vues.values()) libererVue(v); vues.clear(); if (e.n === 5) { sons.musique('station'); } else sons.jouer('porte', null, .5); break;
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
    case 'tir': if (e.id !== moiId) { const o = vec(e.o), d = vec(e.d); fx.tirer(o, d, false, e.id); if (e.r) sons.jouer(e.r === 2 ? 'rafale' : 'tir', o, .42, .03); } break;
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
    else if (d.k === 'p') { vuA.set(id, T); if (partie && attente.has(id) && !partie.j.has(id)) { partie.joueur(id); message('Ton ami est de retour', '', 2); } const j = partie?.j.get(id); if (j && !j.spec) { j.x = d.p[0]; j.y = d.p[1]; j.z = d.p[2]; allie(id, d.p, d.f); } }
    else if (d.k === 'vp') { voixPrets.add(id); listeVoix(); }
    else if (d.k === 'h') partie?.touche(d.id, d.z, id); else if (d.k === 'x') partie?.detruireBoule(d.id);
    else if (d.k === 'tir') { const e = { e: 'tir', id, o: d.o, d: d.d, r: d.r }; appliquer(e); for (const c of net.cons.keys()) if (c !== id) net.envoyer({ k: 'e', e }, c); }
    return;
  }
  if (d.k === 'moi') moiId = d.id; else if (d.k === 'v') voix.maj(d.l, moiId); else if (d.k === 'e') { if (etat !== 'menu') appliquer(d.e); }
  else if (d.k === 'parti') { const a = allies.get(d.id); if (a) { scene.remove(a.g); allies.delete(d.id); } }
  else if (d.k === 's') { vue = d; vuA.set(0, T); d.po.forEach((v, i) => monde.ouvrir(i, !!v)); for (const j of d.j) { if (j[0] === moiId) { pv = j[1]; bas = !!j[2]; rel = j[3]; } else if (j[4]) allie(j[0], j[4], j[5], j[1], !!j[2]); } }
};
function allie(id, p, f, hp, b) {
  let a = allies.get(id);
  if (!a) { a = { g: new THREE.Group(), tete: props.allie_tete.clone(), corps: props.allie_corps.clone(), arme: new THREE.Group(), g2: new THREE.Group(), n: p, hp: 100 }; a.arme.add(props.blaster.clone(), props.gant.clone()); const k = props.gant.clone(); k.scale.x = -1; a.g2.add(k); a.g.add(a.tete, a.corps, a.arme, a.g2); a.g.traverse(o => { o.castShadow = HQ; }); scene.add(a.g); allies.set(id, a); for (const [o, i] of [[a.tete, 0], [a.arme, 7], [a.g2, 14]]) { o.position.fromArray(p, i); o.quaternion.fromArray(p, i + 3); } }
  a.n = p; a.f = f; if (hp !== undefined) { a.hp = hp; a.bas = b; }
}
const arr = (o, q) => [...o.toArray(), ...q.toArray()].map(v => Math.round(v * 1000) / 1000);
function maPose() { cam.getWorldPosition(v1); cam.getWorldQuaternion(q1); const r = arr(v1, q1); arme.getWorldPosition(v1); arme.getWorldQuaternion(q1); r.push(...arr(v1, q1)); const o = droite ? mainG : mainD; if (vr) { o.getWorldPosition(v1); o.getWorldQuaternion(q1); } else { cam.getWorldDirection(v2); v2.y = 0; v2.normalize(); cam.getWorldPosition(v1); v1.addScaledVector(v2, .28); v1.y -= .55; v1.x += v2.z * .2; v1.z -= v2.x * .2; } r.push(...arr(v1, q1)); return r; }
let tNet = 0;
function reseau(dt) {
  for (const [id, t] of vuA) if (T - t > 6) { if (net.role === 'hote') { absent(id); message('Ton ami ne répond plus', '', 3); } else if (msgT < .3) message('Partie en pause', 'L’autre joueur a quitté l’écran de jeu', 1); }
  if (net.role === 'solo' || (tNet += dt) < 1 / 18) return; tNet = 0;
  if (net.role === 'hote' && partie) { const s = partie.photo(); s.k = 's'; s.j = [...partie.j.values()].filter(j => !j.spec).map(j => [j.id, Math.round(j.hp), +j.bas, Math.round(j.rel * 100) / 100, j.id === 0 ? maPose() : allies.get(j.id)?.n, j.id === 0 ? +torche : allies.get(j.id)?.f]); net.envoyer(s); }
  else if (net.role === 'invite' && !spec) net.envoyer({ k: 'p', p: maPose(), f: +torche });
}
// ---------- entrees PC ----------
const touches = new Set(); let lacet = 0, tangage = 0, feu = false, clic = false, torche = true, camSpec = 0;
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || etat !== 'jeu') return; touches.add(e.code); if (e.code === 'KeyR') recharger(); if (e.code === 'KeyF') torche = !torche; if (e.code === 'KeyV' && !e.repeat) micro(); if (e.code === 'KeyC' && spec) camSpec ^= 1; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', e => touches.delete(e.code)); addEventListener('blur', () => { touches.clear(); feu = false; });
addEventListener('mousemove', e => { if (etat !== 'jeu' || vr || !document.pointerLockElement) return; lacet -= e.movementX * .0021; tangage = Math.max(-1.45, Math.min(1.45, tangage - e.movementY * .0021)); });
$('c').addEventListener('mousedown', e => { if (etat !== 'jeu' || vr || spec) return; if (!document.pointerLockElement && !P.has('test')) { $('c').requestPointerLock?.(); return; } if (e.button === 0) feu = clic = true; }); addEventListener('mouseup', () => { feu = false; });
// ---------- tir : un clic = 1 balle ; gachette maintenue = rafales de 4 ----------
const MAINTIEN = .2, PAS_RAFALE = .0875; // cale sur les impulsions du son de rafale
const v1 = new V3(), v2 = new V3(), v3 = new V3(), v4 = new V3(), q1 = new Q4(), q2 = new Q4(), AV = new V3(0, 0, -1), camPos = () => cam.getWorldPosition(new V3());
let mun = 40, rafale = 0, tBalle = 0, tRafale = 0, tTenu = 0, appui = false, premier = 0, tRech = 0, recul = 0, rouge = 0, secousse = 0;
function vibrer(cote, f, ms) { if (!vr) return; for (const s of R.xr.getSession()?.inputSources || []) if (s.handedness === (cote ? 'right' : 'left')) { const g = s.gamepad; (g?.hapticActuators?.[0])?.pulse?.(f, ms); } }
function recharger() { if (tRech > 0 || mun === 40 || rafale) return; tRech = 1.25; sons.jouer('recharge', null, .6, 0); vibrer(+droite, .3, 60); }
function detente(n) { if (bas || spec || rafale || tRech > 0) return; if (mun < 1) { sons.jouer('vide', null, .6); recharger(); return; } rafale = Math.min(n, mun); premier = n > 1 ? 2 : 1; tBalle = 0; tRafale = n > 1 ? .5 : .12; }
function gachettes(dt) {
  if (etat !== 'jeu') feu = clic = false;
  if (clic && partie?.phase === 'gagne' && partie.t > 6) { clic = false; appui = feu; partie.lobby(0); return; }
  tRafale -= dt; if (tRech > 0 && (tRech -= dt) <= 0) { mun = 40; vibrer(+droite, .6, 40); } if (bas) rafale = 0;
  if (clic || (feu && !appui)) { clic = false; tTenu = 0; if (!rafale) detente(1); } else if (feu) { tTenu += dt; if (tTenu >= MAINTIEN && tRafale <= 0) detente(4); } appui = feu;
  if (rafale && (tBalle -= dt) <= 0) {
    rafale--; mun--; tBalle += PAS_RAFALE; recul = 1; arme.updateWorldMatrix(true, false); const o = v1.set(0, .062, -.27).applyMatrix4(arme.matrixWorld).clone(), d = AV.clone().applyQuaternion(arme.getWorldQuaternion(q1));
    if (!vr) { cam.getWorldDirection(d); const p = camPos(); let L = monde.rayon(p, d, 40); for (const v of vues.values()) { if (mort(v.c)) continue; const h = v.corps.toucher(p, d, L); if (h) L = Math.min(L, h.t); } d.multiplyScalar(Math.max(L, 1)).add(p).sub(o).normalize(); }
    fx.tirer(o, d, true, moiId); const son = premier; premier = 0; if (son) sons.jouer(son === 2 ? 'rafale' : 'tir', vr ? o : null, vr ? .6 : .35, .02); vibrer(+droite, .75, 35); if (net.role === 'hote') net.envoyer({ k: 'e', e: { e: 'tir', id: 0, o: arrondi(o), d: arrondi(d), r: son } }); else if (net.role === 'invite') net.envoyer({ k: 'tir', o: arrondi(o), d: arrondi(d), r: son });
    if (!rafale && mun < 1) setTimeout(recharger, 160);
  }
}
const arrondi = v => v.toArray().map(q => Math.round(q * 1000) / 1000);
function testBalle(r, L) {
  let t = monde.rayon(r.o, r.d, L), h = null, b = null; for (const v of vues.values()) { if (mort(v.c)) continue; const k = v.corps.toucher(r.o, r.d, t); if (k) { h = k; t = k.t; b = v; } }
  for (const [id, q] of fx.boules) { v2.subVectors(q.m.position, r.o); const u = Math.max(0, Math.min(t, v2.dot(r.d))); if (v2.addScaledVector(r.d, -u).lengthSq() < .13) { if (r.moi) { if (partie) partie.detruireBoule(id); else net.envoyer({ k: 'x', id }); } return true; } }
  if (!h && t >= L) return false; v1.copy(r.o).addScaledVector(r.d, t);
  if (h) { const tete = h.zone === 'tete'; fx.gerbe(v1, tete ? 9 : 5, b.type === 3 ? 0x1f7a33 : 0x5a0709, 1.3, .022, .5); fx.eclair(v1, 5); sons.jouer('impact', v1, .7); if (r.moi) { touchT = .12; $('viseur').classList.toggle('x', tete); if (partie) partie.touche(b.id, h.zone, 0); else net.envoyer({ k: 'h', id: b.id, z: h.zone }); } }
  else { fx.gerbe(v1.addScaledVector(r.d, -.03), 6, 0x7fc2ff, 1.4, .013, .28); fx.eclair(v1, 5); }
  return true;
}
let touchT = 0;
// ---------- VR (manettes Touch Plus) ----------
let tourne = false, vise = false, baisse = false, sprint = false; const prec = {};
function entreesVR(dt) {
  feu = false; const s = R.xr.getSession(); if (!s) return; const cs = {}; s.inputSources.forEach((src) => { if (src.gamepad && src.handedness !== 'none') cs[src.handedness] = src; });
  const f = R.xr.getFrame(), ref = R.xr.getReferenceSpace(); if (!f || !ref) return; let mx = 0, my = 0;
  for (const h of ['left', 'right']) {
    const src = cs[h], m = h === 'right' ? mainD : mainG; if (!src) { m.visible = false; continue; }
    const g = src.gripSpace && f.getPose(src.gripSpace, ref), r = f.getPose(src.targetRaySpace, ref); if (g && r) { m.visible = true; const p = g.transform.position, o = r.transform.orientation; m.position.set(p.x, p.y, p.z); m.quaternion.set(o.x, o.y, o.z, o.w); }
    const G = src.gamepad, B = i => (G.buttons[i]?.value ?? 0) > .5, front = (i) => { const k = h + i, v = B(i), a = prec[k]; prec[k] = v; return v && !a; }, tient = (h === 'right') === droite;
    if (front(0)) { if (tient) clic = true; else droite = h === 'right'; } if (tient) feu = B(0) && etat === 'jeu';
    if (front(1)) recharger(); const b4 = front(4), b5 = front(5); if (b4 || b5) { if (h === 'right') recharger(); else if (b5 && net.role !== 'solo') micro(); else torche = !torche; }
    const ax = G.axes[2] ?? 0, ay = G.axes[3] ?? 0;
    if (h === 'left') { if (front(3)) sprint = !sprint; mx = Math.abs(ax) > .15 ? ax : 0; my = Math.abs(ay) > .15 ? ay : 0; if (!mx && !my) sprint = false; }
    else {
      if (Math.abs(ax) > .7 && Math.abs(ax) > Math.abs(ay)) { if (!tourne) { tourne = true; const p = camPos(), a = -Math.sign(ax) * Math.PI / 6; rig.position.sub(p).applyAxisAngle(new V3(0, 1, 0), a).add(p); rig.rotation.y += a; } } else if (Math.abs(ax) < .4) tourne = false;
      if (ay < -.7 && !tourne && !bas) vise = true; if (vise) { const ok = viser(m); if (ay > -.3) { vise = false; arc.visible = cible.visible = false; if (ok) { const p = camPos(); rig.position.x += ok.x - p.x; rig.position.z += ok.z - p.z; noir = 1; sons.jouer('pas1', null, .5); } } }
    }
  }
  const m = droite ? mainD : mainG; arme.position.copy(m.position); arme.quaternion.copy(m.quaternion); arme.visible = m.visible; if (recul > .02) { arme.translateZ(.018 * recul); arme.rotateX(.05 * recul); m.position.copy(arme.position); m.quaternion.copy(arme.quaternion); }
  if ((mx || my) && !bas) { cam.getWorldDirection(v1); v1.y = 0; v1.normalize(); const v = sprint ? 3.4 : 2.2, x = (-v1.x * my - v1.z * mx) * v * dt, z = (-v1.z * my + v1.x * mx) * v * dt, p = camPos(), c = { x: p.x, z: p.z }; const l = monde.libre(p.x, p.z, .22); if (l) monde.glisser(c, x, z, .22); else { /* tete dans un meuble ou un mur : on laisse ressortir */ c.x += x; c.z += z; if (dedans(p) && !dedans(c)) { c.x = p.x; c.z = p.z; } } rig.position.x += c.x - p.x; rig.position.z += c.z - p.z; marche(Math.hypot(x, z)); noir = Math.max(noir, Math.min(1, noir + dt * 6)); if (noir > .8) noir = .8; bouge = true; } else bouge = false;
}
const dedans = c => { const q = monde.pieces[monde.pieceDe(c.x, c.z)].r; return c.x > q.x0 + .2 && c.x < q.x1 - .2 && c.z > q.z0 + .2 && c.z < q.z1 - .2; };
let noir = 0, bouge = false, pasD = 0, pied = 0; function marche(d) { if ((pasD += d) > 1.15) { pasD = 0; pied ^= 1; sons.jouer(pied ? 'pas1' : 'pas2', null, .22); } }
function viser(m) { m.getWorldPosition(v1); v2.copy(AV).applyQuaternion(m.getWorldQuaternion(q1)).multiplyScalar(6.5); const a = arc.geometry.attributes.position; let ok = null, n = 0; for (; n < 30; n++) { a.setXYZ(n, v1.x, v1.y, v1.z); v3.copy(v2).multiplyScalar(.045); v2.y -= 9.8 * .045; const L = v3.length(), t = monde.rayon(v1, v3.normalize(), L); v1.addScaledVector(v3, t); if (t < L - 1e-4) { if (v1.y < .06 && monde.libre(v1.x, v1.z, .28)) ok = { x: v1.x, z: v1.z }; n++; break; } } for (let k = n; k < 30; k++) a.setXYZ(k, v1.x, v1.y, v1.z); a.needsUpdate = true; arc.visible = true; cible.visible = !!ok; if (ok) cible.position.set(ok.x, .03, ok.z); arc.material.color.set(ok ? 0x6ab8ff : 0xff5a3c); return ok; }
// ---------- PC ----------
let hauteur = 1.68, bob = 0;
function entreesPC(dt) {
  const t = c => touches.has(c); let x = (t('KeyD') || t('ArrowRight')) - (t('KeyA') || t('ArrowLeft')), z = (t('KeyS') || t('ArrowDown')) - (t('KeyW') || t('ArrowUp')); const n = Math.hypot(x, z);
  if (n && !bas) { const v = (t('ShiftLeft') || t('ShiftRight') ? 4 : 2.6) * dt / n, c = Math.cos(lacet), s = Math.sin(lacet); monde.glisser(rig.position, (x * c + z * s) * v, (z * c - x * s) * v, .25); marche(v * n / n); bob += v * 5.2; }
  hauteur += ((bas ? .45 : 1.68) - hauteur) * Math.min(1, dt * 6); cam.position.set(0, hauteur + Math.sin(bob) * .022, 0); cam.rotation.set(tangage, lacet, 0); if (secousse > 0) { cam.position.x += (Math.random() - .5) * secousse * .12; cam.position.y += (Math.random() - .5) * secousse * .12; }
  cam.updateMatrix(); const b = tRech > 0 ? Math.sin(Math.min(1, tRech / 1.25) * Math.PI) : 0;
  v1.set(.155 + Math.cos(bob * .5) * .005, -.165 - Math.abs(Math.sin(bob * .5)) * .008 - b * .12, -.36 + recul * .035).applyMatrix4(cam.matrix); arme.position.copy(v1); arme.quaternion.copy(cam.quaternion).multiply(q1.setFromEuler(new THREE.Euler(.02 + recul * .07 - b * .7, .05, 0))); mainD.position.copy(arme.position); mainD.quaternion.copy(arme.quaternion); mainD.visible = arme.visible = !bas; mainG.visible = false;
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
  const L = lampes[1]; L.visible = allies.size > 0; if (l) { L.position.set(0, .024, -.21).applyQuaternion(l.arme.quaternion).add(l.arme.position); L.target.position.set(0, 0, -5).applyQuaternion(l.arme.quaternion).add(l.arme.position); L.intensity = 10; } else L.intensity = 0;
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
    $('msg').style.opacity = msgT > 0 ? 1 : 0; $('msg').style.top = lob ? '64%' : ''; $('hNiv').textContent = titre; $('hVague').textContent = st; $('boss').hidden = vue.b < 0; $('boss').querySelector('u').style.width = Math.max(0, vue.b * 100) + '%'; $('vie').querySelector('u').style.width = pv + '%'; $('vie').querySelector('b').textContent = Math.ceil(pv); $('arme').querySelector('b').textContent = tRech > 0 ? '…' : mun; $('degats').style.opacity = Math.max(rouge * .8, bas ? .85 : pv < 35 ? .35 : 0);
    const a = allies.values().next().value; $('ami').hidden = !a || spec; if (a) $('ami').querySelector('u').style.width = a.hp + '%'; $('ami').classList.toggle('parle', !!a && voix.parle(allies.keys().next().value));
    const e = net.role === 'solo' ? '' : { ouvert: 'Micro ouvert', coupe: 'Micro coupé', demande: 'Micro…' }[voix.etat] || 'Micro éteint'; $('micro').hidden = !e; $('micro').textContent = e + ' (V)'; $('micro').className = voix.etat === 'ouvert' ? (voix.niveauMoi > .012 ? 'on parle' : 'on') : '';
  }
  const u = voile.material.uniforms; if (!bouge) noir = Math.max(0, noir - dt * 5); u.n.value = vr ? noir : 0; u.r.value = vr ? Math.max(rouge * .8, pv < 35 ? .35 : 0) : 0; u.b.value = vr && bas ? .5 : 0; voile.visible = vr && (u.n.value + u.r.value + u.b.value > .01); eMun.m.visible = eVie.m.visible = vr;
  if (vr) {
    eMun.dessin(tRech > 0 ? 'r' : '' + mun, (c, w, h) => { c.fillStyle = tRech > 0 ? '#ffb347' : mun < 9 ? '#ff6a4d' : '#a9dcff'; c.font = '64px Georgia'; c.textAlign = 'center'; c.fillText(tRech > 0 ? '…' : mun, w / 2, h * .82); });
    const mic = net.role === 'solo' ? '' : voix.etat !== 'ouvert' ? 'micro coupé' : voix.niveauMoi > .012 ? '● micro' : '○ micro';
    eVie.dessin(`${Math.ceil(pv)}|${st}|${vue.b}|${mic}`, (c, w, h) => { c.fillStyle = '#070a12d8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1212'; c.fillRect(14, 14, w - 28, 34); c.fillStyle = pv < 35 ? '#ff4b33' : '#d8452f'; c.fillRect(14, 14, (w - 28) * pv / 100, 34); c.fillStyle = '#fff'; c.font = '26px Georgia'; c.fillText('Vie ' + Math.ceil(pv), 22, 40); c.font = '22px Georgia'; c.fillStyle = '#e6dfd0'; c.fillText(vue.ph === 'vague' ? `Vague ${vue.v + 1}/${N.length}` : lob ? 'Station' : `Niveau ${vue.n + 1}/5`, 14, 80); c.fillText(vue.ph === 'vague' ? `Reste ${vue.r}` : vue.b >= 0 ? `Comte ${Math.ceil(vue.b * 100)} %` : '', 14, 110); if (mic) { c.textAlign = 'right'; c.font = '20px Georgia'; c.fillStyle = voix.etat === 'ouvert' ? '#7fd0ff' : '#ff8a70'; c.fillText(mic, w - 14, 110); c.textAlign = 'left'; } });
    const M = eMsg.m; M.visible = msgT > 0; if (M.visible) { eMsg.dessin(msgA.join('|'), (c, w, h) => { c.textAlign = 'center'; c.shadowColor = '#000'; c.shadowBlur = 16; c.fillStyle = '#fff3df'; c.font = '104px Georgia'; c.fillText(msgA[0], w / 2, 170, w - 30); c.fillStyle = '#9fd0ff'; c.font = '50px Georgia'; c.fillText(msgA[1], w / 2, 260, w - 30); }); M.material.opacity = Math.min(1, msgT * 2.5); const p = camPos(); cam.getWorldDirection(v1); v1.y = 0; v1.normalize(); v2.copy(p).addScaledVector(v1, 2.1); v2.y = p.y + .3; if (M.position.distanceTo(v2) > 3) M.position.copy(v2); else M.position.lerp(v2, Math.min(1, dt * 4)); M.lookAt(p); }
  }
}
// ---------- boucle ----------
let avant = 0, perf = { n: 0, t: 0, ips: 0 };
function image(ms) {
  const dt = Math.min(.05, Math.max(.001, (ms - avant) / 1000)); perf.n++; perf.t += (ms - avant) / 1000; if (perf.t > 1) { perf.ips = perf.n / perf.t; perf.n = perf.t = 0; } avant = ms; pas(dt); R.render(scene, cam);
}
function pas(dt) {
  T += dt; recul *= Math.exp(-dt * 18); secousse = Math.max(0, secousse - dt);
  if (etat === 'menu') { rig.position.set(51.2, 0, 3.6); cam.position.set(Math.sin(T * .12) * .7, 1.75, 0); cam.rotation.set(.03, .10 + Math.sin(T * .1) * .10, 0); arme.visible = mainD.visible = mainG.visible = false; }
  else {
    const gele = etat === 'pause' && net.role === 'solo'; if (!gele) {
      if (etat === 'jeu' && !spec) { if (vr) entreesVR(dt); else entreesPC(dt); } if (spec) arme.visible = mainD.visible = mainG.visible = false; rig.updateMatrixWorld(true); gachettes(dt);
      if (partie) { const j = partie.j.get(0), p = camPos(); j.x = p.x; j.y = p.y; j.z = p.z; partie.tick(dt); vue = partie.photo(); } vuesMaj(dt, vue.z); alliesMaj(dt); fx.animer(dt, testBalle); reseau(dt);
    } hud(dt);
  }
  cam.updateWorldMatrix(true, false); const p = camPos(); monde.animer(dt, T, p.x, p.z); station.animer(dt, vue.ph === 'lobby' ? vue.c || 0 : 0); sons.oreille(cam.matrixWorld); { const ici = monde.courante; voix.animer(dt, T, p, i => allies.get(i)?.tete.position || null, q => { if (monde.pieceDe(q.x, q.z) === ici) return false; const d = v4.subVectors(q, p), L = d.length(); return monde.rayon(p, d.normalize(), L) < L - .3; }); }
  const L = lampes[0]; if (torche && etat !== 'menu' && !spec && arme.visible) { arme.updateWorldMatrix(true, false); L.position.set(0, .024, -.21).applyMatrix4(arme.matrixWorld); L.target.position.set(0, .024, -5).applyMatrix4(arme.matrixWorld); L.intensity = 11; } else L.intensity = 0;
}
if (P.has('test')) window.__jeu = { THREE, scene, cam, rig, R, monde, vues, net, allies, sons, voix, perf, fx: () => fx, partie: () => partie, vue: () => vue, pas, arme, regler: (a, b) => { lacet = a; tangage = b; }, tir: v => { feu = v; }, stats: () => ({ etat, vr, spec, pv, bas, mun, droite, moiId, msg: msgA, lacet }), entrer };
charger();
