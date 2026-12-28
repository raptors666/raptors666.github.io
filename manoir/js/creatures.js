// Zombies et boss : modeles animes (Blender), zones de tir
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { gltf, texture, matDyn, HQ } from './monde.js';
export const TYPES = ['majordome', 'servante', 'jardinier', 'comte', 'errant', 'creature']; // les deux derniers : modeles Sketchfab adaptes, sans carte normale pour errant
const M = {}; const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();
export async function chargerCreatures(maj) {
  await Promise.all(TYPES.map(async (n, i) => {
    const [g, c, no] = await Promise.all([gltf.loadAsync(`assets/${n}.glb`), texture(`assets/tex/${n}_couleur.jpg`), n === 'errant' ? null : texture(`assets/tex/${n}_normal.jpg`, false)]);
    const mat = matDyn(no ? { map: c, normalMap: no, normalScale: new THREE.Vector2(1, i > 3 ? 1 : -1) } : { map: c }, i === 3 ? .55 : .7), yeux = new THREE.MeshBasicMaterial({ color: i === 3 ? 0x59ff7a : 0xff8a1c, fog: false });
    g.scene.updateMatrixWorld(true);
    g.scene.traverse(o => { if (o.isMesh) { const y = o.material.name.startsWith('yeux'); o.material = y ? yeux : mat; o.castShadow = HQ && !y; o.receiveShadow = HQ; o.computeBoundingSphere?.(); if (o.boundingSphere) o.boundingSphere.radius *= 1.7; } });
    for (const a of g.animations) a.tracks = a.tracks.filter(t => t.name.endsWith('.quaternion') || t.name === 'hips.position');
    const pt = (b, x, y, z) => { const o = g.scene.getObjectByName(b); return new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld.clone().invert()); };
    M[n] = { scene: g.scene, clips: g.animations, tete: pt('head', 0, 1.68, .02), coeur: pt('chest', 0, 1.27, .08), cou: pt('chest', 0, 1.42, 0) }; maj();
  }));
  M.servante.clips = M.jardinier.clips = M.errant.clips = M.creature.clips = M.majordome.clips;
}
const UNE = new Set(['attaque', 'touche', 'mort_arriere', 'mort_avant', 'mort', 'sortie', 'tir', 'rugit']);
export class Corps {
  constructor(type) {
    const n = TYPES[type], m = this.m = M[n]; this.type = type; this.boss = type === 3; this.k = this.boss ? 1.65 : 1;
    this.racine = new THREE.Group(); this.racine.add(clone(m.scene)); this.racine.scale.setScalar(this.k);
    this.mix = new THREE.AnimationMixer(this.racine); this.act = {}; for (const c of m.clips) { const a = this.act[c.name] = this.mix.clipAction(c); if (UNE.has(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    this.b = {}; this.racine.traverse(o => { if (o.isBone) this.b[o.name] = o; }); this.cours = null; this.tete = new THREE.Vector3();
  }
  init(taille = 1) { this.mix.stopAllAction(); this.cours = null; this.b.head.scale.setScalar(1); this.racine.scale.setScalar(this.k * taille); this.t = taille; }
  jouer(n, fondu = .18, vit = 1) {
    const a = this.act[n]; if (!a) return; if (this.cours === a && !UNE.has(n)) { a.timeScale = vit; return; }
    a.reset(); a.timeScale = vit; a.setEffectiveWeight(1).play(); if (this.cours && this.cours !== a) a.crossFadeFrom(this.cours, fondu, false); this.cours = a;
  }
  sansTete() { this.b.head.scale.setScalar(.001); }
  posTete(o = this.tete) { return o.copy(this.m.tete).applyMatrix4(this.b.head.matrixWorld); }
  // segment a->b : renvoie {t, zone} ('tete' compte double)
  toucher(a, d, L) {
    const p = this.racine.position, K = this.k; let best = null;
    // rejet rapide
    const s = Math.max(0, Math.min(L, (p.x - a.x) * d.x + (p.z - a.z) * d.z + (1 * K - a.y) * d.y)); if (Math.hypot(a.x + d.x * s - p.x, a.y + d.y * s - K, a.z + d.z * s - p.z) > 1.75 * K) return null;
    const boule = (c, r, z) => { v3.subVectors(c, a); const u = Math.max(0, Math.min(L, v3.dot(d))); if (v3.addScaledVector(d, -u).lengthSq() < r * r && (!best || u < best.t + (z === 'tete' ? .35 : 0))) best = { t: u, zone: z }; };
    const caps = (p1, p2, r) => { for (let i = 0; i <= 3; i++) boule(v4.lerpVectors(p1, p2, i / 3), r, 'corps'); }, B = this.b, P = (n, o) => o.setFromMatrixPosition(B[n].matrixWorld);
    const F = this.type === 2 ? 1.25 : 1; caps(P('hips', v1), v2.copy(this.m.cou).applyMatrix4(B.chest.matrixWorld), .2 * K * F);
    for (const c of ['L', 'R']) { caps(P('thigh' + c, v1), P('shin' + c, v2), .105 * K); caps(P('shin' + c, v1), P('foot' + c, v2), .085 * K); caps(P('upperarm' + c, v1), P('forearm' + c, v2), .07 * K); caps(P('forearm' + c, v1), P('hand' + c, v2), .07 * K); }
    if (this.boss) boule(v1.copy(this.m.coeur).applyMatrix4(B.chest.matrixWorld), .13 * K, 'tete');
    if (B.head.scale.x > .5) boule(this.posTete(), .15 * K, 'tete');
    return best;
  }
}
