// Les 4 mondes : relief, ciel, decors. Tout est fabrique ici, sans fichier exterieur.
import * as THREE from 'three';
import { GARE } from './voie.js';
const PI = Math.PI, C = c => new THREE.Color(c), lisse = THREE.MathUtils.smoothstep;
export function hasard(g) { return () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hs = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const bruit = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v; };

// ---------- fusion de formes simples en une seule geometrie coloree ----------
export function fondre(L) {
  const P = [], N = [], K = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), v = new THREE.Vector3();
  for (const [g0, coul, p = [0, 0, 0], r = [0, 0, 0], s = 1] of L) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); m.compose(new THREE.Vector3(...p), q.setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)); g.applyMatrix4(m); if (!g0.userData.lisse) g.computeVertexNormals();
    c.set(coul); const a = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); P.push(v.x, v.y, v.z); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(c.r, c.g, c.b); } g.dispose();
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); return o;
}
export const F = { b: (x, y, z) => new THREE.BoxGeometry(x, y, z), c: (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), k: (r, h, n = 7) => new THREE.ConeGeometry(r, h, n), s: (r, d = 1) => new THREE.IcosahedronGeometry(r, d), t: (R, r, a = 2 * PI, n = 14) => new THREE.TorusGeometry(R, r, 5, n, a), h: (r, n = 10) => new THREE.SphereGeometry(r, n, 6, 0, 2 * PI, 0, PI / 2) };
const { b, c, k, s, t, h } = F, rep = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n * 2 * PI)).flat(1);

// ---------- decors (dimensions en metres) ----------
export const DECORS = {
  sapin: ['Sapin', () => [[c(.35, .5, 2), '#7a4a2c', [0, 1, 0]], [k(2.6, 3.6), '#2f7d4a', [0, 3.2, 0]], [k(2.1, 3.2), '#38915a', [0, 5, 0]], [k(1.4, 2.8), '#4aa96a', [0, 6.8, 0]]]],
  chene: ['Chêne', () => [[c(.45, .7, 3.2), '#80502f', [0, 1.6, 0]], [s(2.4), '#5fae3e', [0, 4.8, 0]], [s(1.8), '#74c04a', [1.6, 4.1, .6]], [s(1.7), '#4f9c38', [-1.5, 4.3, -.7]]]],
  tour: ['Tour', () => [[c(2.8, 3.3, 11, 10), '#b9b2a6', [0, 5.5, 0]], [c(3.6, 3, 1.6, 10), '#a59d90', [0, 11.6, 0]], ...rep(8, (i, a) => [[b(1.1, 1.3, .8), '#b9b2a6', [Math.cos(a) * 3.2, 13, Math.sin(a) * 3.2], [0, -a + PI / 2, 0]]]), [k(2.7, 5, 10), '#c8443c', [0, 15.5, 0]], [b(1.3, 2.6, .5), '#5c3a24', [0, 1.3, 3.1]], [b(.6, 1.5, .4), '#33303c', [0, 7, 3]], [c(.08, .08, 2.4, 4), '#6b5236', [0, 19, 0]], [b(1.8, .9, .08), '#ffc53d', [.9, 19.7, 0]]]],
  maison: ['Chaumière', () => [[b(6, 3.6, 5), '#f0dfbe', [0, 1.8, 0]], [c(.01, 4.3, 3.2, 4), '#b8763a', [0, 5.2, 0], [0, PI / 4, 0], [1.15, 1, 1]], ...[-2.9, 0, 2.9].map(x => [b(.35, 3.6, 5.15), '#7a4a2c', [x, 1.8, 0]]), [b(1.2, 2.2, .3), '#5c3a24', [-1.4, 1.1, 2.5]], [b(1.2, 1.1, .3), '#ffd98a', [1.5, 2, 2.5]], [b(.9, 2.4, .9), '#a59d90', [1.8, 6, -.8]]]],
  moulin: ['Moulin', () => [[c(2.1, 3.1, 9, 8), '#f2e6cf', [0, 4.5, 0]], [k(2.7, 2.8, 8), '#b04a3a', [0, 10.3, 0]], [c(.3, .3, 1.6, 6), '#5c3a24', [0, 8.6, 2.6], [PI / 2, 0, 0]], ...rep(4, (i, a) => [[b(.25, 5.6, .15), '#5c3a24', [Math.sin(a + .4) * 2.8, 8.6 + Math.cos(a + .4) * 2.8, 3.3], [0, 0, -a - .4]], [b(1.3, 4.2, .08), '#fff7e6', [Math.sin(a + .4) * 3.3 + Math.cos(a + .4) * .7, 8.6 + Math.cos(a + .4) * 3.3 - Math.sin(a + .4) * .7, 3.25], [0, 0, -a - .4]]]), [b(1.3, 2.3, .4), '#5c3a24', [0, 1.15, 2.9]]]],
  banniere: ['Bannières', () => [-3, 0, 3].flatMap((x, i) => [[c(.12, .16, 7, 6), '#7a4a2c', [x, 3.5, 0]], [b(1.6, 3.4, .1), ['#d8453c', '#ffc53d', '#3b6fd4'][i], [x + .85, 5.1, 0]], [s(.28, 0), '#ffd766', [x, 7.1, 0]]])],
  rocher: ['Rocher', () => [[s(1.9, 0), '#8f8a86', [0, .9, 0], [.3, .6, 0], [1.2, .8, 1]], [s(1.1, 0), '#a39d97', [1.7, .5, .7], [1, 0, .4]]]],
  cactus: ['Cactus', () => [[c(.6, .7, 5.4, 9), '#4f9a56', [0, 2.7, 0]], [h(.6), '#5dab63', [0, 5.4, 0]], [c(.38, .38, 1.5, 8), '#4f9a56', [1, 2.6, 0], [0, 0, PI / 2]], [c(.38, .38, 2, 8), '#5dab63', [1.6, 3.5, 0]], [h(.38), '#5dab63', [1.6, 4.5, 0]], [c(.36, .36, 1.3, 8), '#4f9a56', [-.9, 3.4, 0], [0, 0, PI / 2]], [c(.36, .36, 1.5, 8), '#5dab63', [-1.4, 4.1, 0]], [s(.35, 0), '#ff6f91', [0, 6.1, 0]]]],
  mesa: ['Mesa', () => [[c(5, 7, 7, 9), '#c0623a', [0, 3.5, 0]], [c(4.5, 5.1, 2, 9), '#e08a52', [0, 8, 0], [0, .3, 0]], [c(4.1, 4.4, 5, 9), '#cf7142', [0, 11.5, 0], [0, .5, 0]], [c(3.6, 4.3, 1.4, 9), '#eba067', [0, 14.6, 0]]]],
  arche: ['Arche', () => [[new THREE.TorusGeometry(9, 2.2, 6, 12, PI), '#cf7142', [0, -.5, 0], [0, 0, 0], [1, 1.25, 1]], [s(3.2, 0), '#c0623a', [-9, .8, 0]], [s(3.5, 0), '#b85a34', [9, .9, .4]]]],
  saloon: ['Saloon', () => [[b(9, 5, 7), '#b9774a', [0, 2.5, 0]], [b(9.6, 3.2, .5), '#d99a5b', [0, 6.2, 3.5]], [b(5.4, 1.2, .6), '#8c3b2e', [0, 6.3, 3.6]], [b(3.6, .3, .7), '#ffd98a', [0, 6.3, 3.65]], [b(9.6, .3, 3), '#7a4a2c', [0, 3.6, 4.9]], ...[-4.4, -1.5, 1.5, 4.4].map(x => [c(.16, .16, 3.6, 6), '#7a4a2c', [x, 1.8, 6.2]]), [b(1.7, 2.6, .2), '#5c3324', [0, 1.3, 3.55]], ...[-3, 3].map(x => [b(1.5, 1.4, .2), '#ffdf9c', [x, 2, 3.55]])]],
  chateaudeau: ['Château d\'eau', () => [...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [c(.2, .25, 8, 5), '#6d452b', [x * 1.9, 4, z * 1.9]]), [b(4.8, .3, 4.8), '#80502f', [0, 8, 0]], [c(2.5, 2.5, 4, 12), '#b9774a', [0, 10.2, 0]], ...[8.9, 11.4].map(y => [c(2.58, 2.58, .25, 12), '#5a5560', [0, y, 0]]), [k(3, 2, 12), '#8c3b2e', [0, 13.2, 0]]]],
  tonneaux: ['Tonneaux', () => [[-.9, 0], [.9, .1], [0, 1.6, 1]].flatMap(([x, z, y]) => [[c(.8, .8, 1.6, 10), '#a9683c', [x, y ? 2.4 : .8, y ? .1 : z]], ...[-.45, .45].map(d => [c(.86, .86, .16, 10), '#5a5560', [x, (y ? 2.4 : .8) + d, y ? .1 : z]])])],
  corail: ['Corail', () => rep(6, (i, a) => [[c(.22, .5, 3.4 + i % 3, 6), '#ff6f7d', [Math.cos(a) * .9, 1.6, Math.sin(a) * .9], [Math.sin(a) * .45, 0, -Math.cos(a) * .45]], [s(.55), '#ff9aa3', [Math.cos(a) * 1.75, 3.4 + i % 3 * .5, Math.sin(a) * 1.75]]])],
  eventail: ['Corail éventail', () => rep(9, i => { const a = (i - 4) * .27; return [[c(.14, .3, 4.6, 5), i % 2 ? '#a05be0' : '#c07bf2', [Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0], [0, 0, -a]], [s(.42, 0), '#e6b5ff', [Math.sin(a) * 4.5, Math.cos(a) * 4.5, 0]]]; })],
  temple: ['Temple englouti', () => [[b(12, .8, 8), '#cfe0d6', [0, .4, 0]], [b(11, .6, 7), '#dbeae0', [0, 1.1, 0]], ...[-4.4, -1.5, 1.5, 4.4].flatMap(x => [-2.8, 2.8].flatMap(z => x === 4.4 && z > 0 ? [[c(.55, .62, 2.4, 9), '#e8f3ea', [x, 2.6, z]]] : [[c(.55, .62, 6, 9), '#e8f3ea', [x, 4.4, z]], [b(1.5, .4, 1.5), '#cfe0d6', [x, 7.5, z]]])), [b(11, .8, 1.6), '#dbeae0', [0, 8.1, -2.8]], [b(7.6, .8, 1.6), '#dbeae0', [-1.6, 8.1, 2.8]], [s(1.2), '#ffcf5a', [0, 2.6, 0]]]],
  trident: ['Trident', () => [[c(1.6, 2, 1.6, 8), '#bfd3cb', [0, .8, 0]], [c(.28, .28, 9, 7), '#ffc53d', [0, 6, 0]], [b(4, .5, .5), '#ffc53d', [0, 10.3, 0]], ...[-1.8, 0, 1.8].flatMap(x => [[c(.22, .22, 2.6, 6), '#ffc53d', [x, 11.5, 0]], [k(.55, 1.3, 5), '#ffdf7e', [x, 13.2, 0]]])]],
  algues: ['Algues', () => rep(6, (i, a) => [0, 1, 2, 3].map(j => [b(.7 - j * .12, 1.8, .14), j % 2 ? '#3fbf7f' : '#2e9e6b', [Math.cos(a) * 1.1 + (j % 2 ? .22 : -.22), .9 + j * 1.6, Math.sin(a) * 1.1], [0, a, j % 2 ? .3 : -.3]]))],
  coquillage: ['Coquillage', () => [...rep(9, i => { const a = (i - 4) * .3; return [[c(.12, .5, 3.4, 5), i % 2 ? '#ffd9c2' : '#ffb99c', [Math.sin(a) * 1.7, .5 + Math.cos(a) * 1.7, -.6], [-.25, 0, -a]]]; }), [c(2.2, 1.6, .5, 10), '#ffb99c', [0, .3, .6]], [s(.75, 2), '#fffaf2', [0, 1.1, .7]]]],
  cristal: ['Cristaux', () => rep(5, (i, a) => [[s(1, 0), ['#7cf5ff', '#58c8ff', '#b48cff'][i % 3], [Math.cos(a) * (i ? 1.1 : 0), 1.5 + (i ? 0 : 1), Math.sin(a) * (i ? 1.1 : 0)], [Math.sin(a) * .35, a, -Math.cos(a) * .35], [.6, i ? 2 : 3.4, .6]]])],
  dome: ['Dôme', () => [[c(4.6, 5, 1.4, 14), '#dfe6f2', [0, .7, 0]], [h(4.4, 14), '#7fc4f0', [0, 1.4, 0]], [t(4.45, .22, 2 * PI, 18), '#ff8a3c', [0, 1.45, 0], [PI / 2, 0, 0]], [b(2.4, 2.2, 2.6), '#c3cde0', [0, 1.1, 4.8]], [b(1.4, 1.6, .2), '#ff8a3c', [0, .9, 6.15]], [c(.1, .1, 2, 5), '#dfe6f2', [0, 6.5, 0]], [s(.35, 0), '#ff4d6d', [0, 7.6, 0]]]],
  fusee: ['Fusée', () => [[c(1.7, 1.9, 9, 12), '#f3f5fb', [0, 6.5, 0]], [k(1.7, 3.8, 12), '#ff4d6d', [0, 12.9, 0]], [c(1.94, 1.94, .7, 12), '#ff4d6d', [0, 4, 0]], [s(.8, 1), '#58c8ff', [0, 8.6, 1.3]], [c(1.1, 1.7, 1.3, 10), '#545c74', [0, 1.4, 0]], ...rep(3, (i, a) => [[b(.35, 4, 2.4), '#ff4d6d', [Math.sin(a) * 2.4, 2.2, Math.cos(a) * 2.4], [-.0, a, 0]]])]],
  antenne: ['Antenne', () => [[c(.9, 1.5, 1.4, 8), '#8d97b0', [0, .7, 0]], [c(.3, .4, 6, 7), '#dfe6f2', [0, 4, 0]], [k(3.4, 1.8, 14), '#eef2fa', [0, 8, .8], [-2.3, 0, 0]], [c(.1, .1, 2.6, 5), '#8d97b0', [0, 8.7, 1.6], [.85, 0, 0]], [s(.35, 0), '#ff4d6d', [0, 9.6, 2.7]]]],
  solaire: ['Panneaux solaires', () => [-3.4, 0, 3.4].flatMap(x => [[c(.16, .2, 2.6, 6), '#8d97b0', [x, 1.3, 0]], [b(3, .2, 2.4), '#2c53c9', [x, 2.8, 0], [.5, 0, 0]], [b(3.1, .1, .15), '#a9c4ff', [x, 2.95, 0], [.5, 0, 0]], [b(.12, .1, 2.4), '#a9c4ff', [x, 2.95, 0], [.5, 0, 0]]])],
  neon: ['Lampadaire', () => [[c(.16, .3, 6, 7), '#545c74', [0, 3, 0]], [t(1.1, .2), '#7cf5ff', [0, 7, 0]], [t(.55, .16), '#ff7ae0', [0, 7, 0]]]],
  caillou: ['Roche lunaire', () => [[s(1.8, 0), '#6f6a92', [0, .8, 0], [.5, .2, 0], [1.3, .8, 1]], [s(.9, 0), '#847eab', [-1.7, .4, .5]]]]
};

export const MONDES = {
  royaume: { nom: 'Royaume', decors: ['chene', 'sapin', 'tour', 'maison', 'moulin', 'banniere', 'rocher'], seme: [['chene', 46], ['sapin', 60], ['rocher', 16]], pose: [['tour', -34, 8], ['tour', 20, 26, 1], ['maison', -8, 24, .4], ['maison', -20, 34, -.5], ['moulin', 46, -20, .5], ['banniere', 0, 58, 0]],
    ciel: ['#2f86d6', '#a8dcf5', '#fff0cf', '#7fb6de'], soleil: '#fff1cf', dir: [.5, .75, .45], hemi: ['#cfeaff', '#7d8a55'], nuages: .55, etoiles: 0, brume: ['#bfe3f2', 160, 620], sol: ['#6dbb45', '#86cc52', '#4f9f3f', '#9a8468'], roche: ['#8a6a4c', '#6b4f3a'], eau: '#3aa7d8', rail: '#d8453c', poutre: '#f4ead6', pilier: '#8a5a36', train: ['#d8453c', '#ffc53d', '#3b6fd4', '#5fae3e'],
    h: (x, z) => 13 * lisse(bruit(x * .028 + 3, z * .028 + 7), .5, .95) + 1.6 * bruit(x * .07, z * .07) - 7 * lisse(1 - Math.hypot(x - 8, (z + 4) * 1.3) / 20, 0, .8) - .4 },
  farwest: { nom: 'Far West', decors: ['cactus', 'mesa', 'arche', 'saloon', 'chateaudeau', 'tonneaux'], seme: [['cactus', 60], ['tonneaux', 5]], pose: [['mesa', -50, -30], ['mesa', 38, -52, 1], ['arche', -8, -12, .5], ['saloon', -14, 26, 0], ['chateaudeau', 24, 26], ['tonneaux', 6, 58]],
    ciel: ['#d9663f', '#ffb45e', '#ffe3a8', '#e08a5a'], soleil: '#ffdca0', dir: [-.6, .5, .4], hemi: ['#ffdcb0', '#b8623a'], nuages: .3, etoiles: 0, brume: ['#ffcf90', 150, 560], sol: ['#e2a05c', '#eab36d', '#d18c4b', '#b85f38'], roche: ['#b85f38', '#8f4529'], eau: null, rail: '#6b3f2a', poutre: '#c98a52', pilier: '#7a4a2c', train: ['#6b3f2a', '#e0a83c', '#8c3b2e', '#4d7a6a'],
    h: (x, z) => { const n = bruit(x * .03 + 11, z * .03 + 2); return 11 * lisse(n, .62, .72) + 5 * lisse(n, .8, .86) + 1.3 * bruit(x * .08, z * .08) - .4; } },
  atlantide: { nom: 'Atlantide', decors: ['corail', 'eventail', 'algues', 'temple', 'trident', 'coquillage'], seme: [['corail', 40], ['eventail', 24], ['algues', 50], ['coquillage', 10]], pose: [['temple', -20, 4, .3], ['temple', 40, -40, -.7], ['trident', 4, 16], ['trident', -52, 26]],
    ciel: ['#0b5f9c', '#1597b8', '#4fd1c9', '#08395f'], soleil: '#c9fff2', dir: [.2, .95, .25], hemi: ['#6fcfd6', '#2b6d86'], nuages: .25, etoiles: 0, brume: ['#1a8fb0', 60, 330], sol: ['#d9b86c', '#c9a25a', '#7fae86', '#4f8f92'], roche: ['#4a7f8c', '#2f5c70'], eau: null, bulles: 1, rail: '#ffc53d', poutre: '#e8f3ea', pilier: '#7fb8b0', train: ['#1f8fb5', '#ffc53d', '#ff6f7d', '#8a5be0'],
    h: (x, z) => 9 * lisse(bruit(x * .032 + 21, z * .032 + 9), .45, .95) + 1.5 * Math.sin(x * .16 + z * .05 + 3 * bruit(x * .05, z * .05)) * .4 + .3 },
  espace: { nom: 'Base spatiale', decors: ['cristal', 'dome', 'fusee', 'antenne', 'solaire', 'neon', 'caillou'], seme: [['cristal', 34], ['caillou', 44]], pose: [['dome', -22, 12, 0], ['dome', -40, 0, .8], ['fusee', 26, 14], ['antenne', 50, -14, 2], ['solaire', -4, 22], ['neon', -12, 56], ['neon', 12, 56]],
    ciel: ['#070a24', '#1c1a52', '#5a2f86', '#05071a'], soleil: '#dfe4ff', dir: [-.5, .6, .5], hemi: ['#9fa4ff', '#4a3a78'], nuages: 0, etoiles: 1, brume: ['#2a2260', 160, 620], sol: ['#8d8aa6', '#a5a1ba', '#6f7a9e', '#565078'], roche: ['#5c5588', '#3d3766'], eau: null, rail: '#3fe0f0', poutre: '#eef2fa', pilier: '#7d86a4', train: ['#eef2fa', '#ff7a3c', '#3fe0f0', '#ff5fc4'],
    h: (x, z) => { let y = 4 * lisse(bruit(x * .03 + 5, z * .03 + 31), .4, .95) + bruit(x * .1, z * .1); for (const [a, e, r] of [[30, -28, 17], [-46, -36, 13], [-8, -44, 9], [56, 20, 10]]) { const d = Math.hypot(x - a, z - e) / r; if (d < 1.5) y += d < 1 ? -4 * (1 - d * d) + 2.6 * lisse(d, .6, 1) : 2.6 * (1 - lisse(d, 1, 1.5)); } return y; } }
};
export const RAYON = 88;
export function hauteur(m) { const f = MONDES[m].h; return (x, z) => { const r = Math.hypot(x, z), d = Math.max(Math.abs(x) - 24, 0) / 14 + Math.max(Math.abs(z - GARE.z) - 9, 0) / 12, p = lisse(d, 0, 1), y = f(x, z) * p; return y * (1 - lisse(r, 74, 87)) - .2 * lisse(r, 74, 87); }; }

// ---------- ciel ----------
export const ciel = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
  uniforms: { a: { value: C(0) }, m: { value: C(0) }, z: { value: C(0) }, bas: { value: C(0) }, sol: { value: C(0) }, dir: { value: new THREE.Vector3(0, 1, 0) }, nu: { value: 0 }, et: { value: 0 }, T: { value: 0 } },
  vertexShader: 'varying vec3 v; void main(){ v=position; vec4 q=projectionMatrix*vec4(normalize(mat3(viewMatrix)*position)*10.,1.); gl_Position=q.xyww; }',
  fragmentShader: `varying vec3 v; uniform vec3 a,m,z,bas,sol,dir; uniform float nu,et,T;
  float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec3 d=normalize(v); float y=d.y; vec3 c=y>0.?mix(z,mix(m,a,smoothstep(.18,.85,y)),smoothstep(0.,.2,y)):mix(z,bas,smoothstep(0.,.35,-y));
  float s=max(dot(d,dir),0.); c+=sol*(pow(s,900.)*1.4+pow(s,14.)*.22);
  if(nu>0.){ vec2 p=d.xz/(abs(y)+.14)*1.5+T*.006; float q=n(p)*.55+n(p*2.1)*.3+n(p*4.3)*.15; float w=smoothstep(.56,.72,q+(y<0.?.1:0.))*smoothstep(.0,.16,abs(y)); c=mix(c,mix(vec3(1.),z,.35),w*nu); }
  if(et>0.){ vec3 g=d*90.,i=floor(g),f=fract(g)-.5; float r=h(i.xy+i.z*7.3); c+=step(.985,r)*smoothstep(.32,.0,length(f))*(.6+.4*sin(T*2.+r*900.));
    vec3 pd=normalize(vec3(-.55,.33,-.8)); float e=acos(clamp(dot(d,pd),-1.,1.)); if(e<.2){ vec3 l=normalize(d-pd*dot(d,pd)+1e-5); float x=e/.2; vec3 nn=normalize(l*x-pd*sqrt(1.-x*x)); float b=.5+.5*sin(d.y*62.+n(d.xy*22.)*3.); c=mix(vec3(.98,.55,.35),vec3(.75,.3,.6),b)*(.12+.95*max(dot(nn,normalize(vec3(-.6,.7,.45))),0.)); } else c+=vec3(.9,.45,.5)*.25*exp(-(e-.2)*16.); }
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }` })); ciel.frustumCulled = false; ciel.renderOrder = -10;

const matSol = new THREE.MeshLambertMaterial({ vertexColors: true }), matDecor = new THREE.MeshLambertMaterial({ vertexColors: true });
const geos = {}; export const geoDecor = n => geos[n] ||= fondre(DECORS[n][1]()); export { matDecor };
export class Monde {
  constructor(scene) { this.scene = scene; this.g = new THREE.Group(); scene.add(this.g, ciel); this.hemi = new THREE.HemisphereLight(); this.sol = new THREE.DirectionalLight('#fff', 2.6); const L = this.sol; L.castShadow = true; L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -96, right: 96, top: 96, bottom: -96, near: 10, far: 420 }); L.shadow.bias = -.0008; L.shadow.normalBias = .35; scene.add(this.hemi, L, L.target); scene.fog = new THREE.Fog('#fff', 100, 500); this.poses = []; }
  charger(nom) {
    this.nom = nom; const M = this.M = MONDES[nom], u = ciel.material.uniforms; this.h = hauteur(nom); this.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.isMesh && !o.userData.garde) o.geometry.dispose(); }); this.g.clear();
    u.a.value.set(M.ciel[0]); u.m.value.set(M.ciel[1]); u.z.value.set(M.ciel[2]); u.bas.value.set(M.ciel[3]); u.sol.value.set(M.soleil); u.dir.value.set(...M.dir).normalize(); u.nu.value = M.nuages; u.et.value = M.etoiles;
    this.sol.color.set(M.soleil); this.sol.position.set(...M.dir).normalize().multiplyScalar(200); this.hemi.color.set(M.hemi[0]); this.hemi.groundColor.set(M.hemi[1]); this.hemi.intensity = nom === 'espace' ? 1.5 : 1.7; this.sol.intensity = nom === 'espace' ? 2.1 : 2.6; this.scene.fog.color.set(M.brume[0]);
    this.g.add(this.relief(M), this.dessous(M)); if (M.eau) { const e = new THREE.Mesh(new THREE.CircleGeometry(30, 40).rotateX(-PI / 2), new THREE.MeshPhongMaterial({ color: M.eau, shininess: 120, specular: '#ffffff', transparent: true, opacity: .86 })); e.position.set(8, -1, -4); this.g.add(e); }
    this.lointain(M); this.meshes = {}; this.semis = []; const R = hasard(nom.length * 977 + 5);
    for (const [n, q] of M.seme) for (let i = 0, essais = 0; i < q && essais < 900; essais++) { const a = R() * 2 * PI, r = 80 * Math.sqrt(R()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x) < 22 && Math.abs(z - GARE.z) < 9 || this.h(x, z) < -.45 || M.pose.some(p => Math.hypot(p[1] - x, p[2] - z) < 11)) continue; this.semis.push({ n, x, z, r: R() * 6.3, e: .7 + R() * .6 }); i++; }
    this.poses = []; this.decorInitial = () => M.pose.map(([n, x, z, r = 0]) => ({ n, x, z, r, e: 1 }));
  }
  relief(M) {
    const A = 110, B = 44, P = [], K = [], c = new THREE.Color(), pal = M.sol.map(C), q = (i, j) => { const r = RAYON * (i / B) ** .92, a = (j % A) / A * 2 * PI + (i % 2) * PI / A, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, this.h(x, z), z]; };
    const tri = (a, b, d) => { const x = (a[0] + b[0] + d[0]) / 3, z = (a[2] + b[2] + d[2]) / 3, y = (a[1] + b[1] + d[1]) / 3, e = Math.max(a[1], b[1], d[1]) - Math.min(a[1], b[1], d[1]), l = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(a[0] - d[0], a[2] - d[2]), .1); c.copy(pal[0]).lerp(pal[1], bruit(x * .09, z * .09)); if (bruit(x * .05 + 40, z * .05) > .62) c.lerp(pal[2], .6); if (e / l > .55 || M.eau && y < -.9) c.lerp(pal[3], .8); c.offsetHSL(0, 0, (hs(x, z) - .5) * .022); for (const v of [a, b, d]) { P.push(...v); K.push(c.r, c.g, c.b); } };
    for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) { const a = q(i, j), b = q(i + 1, j), d = q(i + 1, j + 1), e = q(i, j + 1); if (i) tri(a, e, b); tri(e, d, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, matSol); m.receiveShadow = true; m.castShadow = true; return m;
  }
  dessous(M) {
    const A = 40, N = [[0, 1], [-5, .97], [-13, .8], [-24, .55], [-38, .28], [-52, .02]], P = [], K = [], a1 = C(M.roche[0]), a2 = C(M.roche[1]), c = new THREE.Color(), q = (i, j) => { j %= A; const a = j / A * 2 * PI, r = RAYON * N[i][1] * (i ? .86 + .28 * hs(j, i) : 1); return [Math.cos(a) * r, (i ? N[i][0] - 3 * hs(i, j) : -.2), Math.sin(a) * r]; };
    for (let i = 0; i < 5; i++) for (let j = 0; j < A; j++) { const a = q(i, j), b = q(i + 1, j), d = q(i + 1, j + 1), e = q(i, j + 1); for (const T of [[a, e, b], [e, d, b]]) { c.copy(a1).lerp(a2, i / 5 + hs(j, i) * .2); for (const v of T) { P.push(...v); K.push(c.r, c.g, c.b); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, matSol);
  }
  lointain(M) { // iles au loin, vues pendant le tour
    const R = hasard(77), L = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 2 * PI + R() * .4, r = 230 + R() * 170, y = -40 + R() * 70, e = 14 + R() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r; L.push([c(e, e * .9, 3, 11), M.sol[0], [x, y, z]], [c(e * .9, e * .1, e * 1.1, 9), M.roche[i % 2], [x, y - e * .55 - 1.5, z]], [s(e * .3, 0), M.sol[2], [x + e * .3, y + 2, z]], [k(e * .3, e * .7, 6), M.sol[3], [x - e * .3, y + e * .3, z + e * .2]]); }
    this.loin = new THREE.Mesh(fondre(L), matSol); this.g.add(this.loin);
  }
  planter(poses, voie) { // reconstruit les decors ; les arbres laissent passer le rail
    this.poses = poses; const par = {}, e = voie ? voie.e : [], libre = (x, z, y) => { for (let i = 0; i < e.length; i += 4) { const p = e[i].p; if ((p.x - x) ** 2 + (p.z - z) ** 2 < 14 && p.y < y + 9) return false; } return true; };
    for (const q of this.semis) if (libre(q.x, q.z, this.h(q.x, q.z)) && !poses.some(p => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 20 && !M_PETIT.has(p.n))) (par[q.n] ||= []).push(q); for (const q of poses) (par[q.n] ||= []).push(q);
    const m = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (const n in this.meshes) this.meshes[n].count = 0;
    for (const n in par) { let I = this.meshes[n]; if (!I || I.instanceMatrix.count < par[n].length) { if (I) { this.g.remove(I); I.dispose(); } I = this.meshes[n] = new THREE.InstancedMesh(geoDecor(n), matDecor, par[n].length + 24); I.userData.garde = true; I.castShadow = I.receiveShadow = true; I.frustumCulled = false; this.g.add(I); }
      I.count = par[n].length; par[n].forEach((q, i) => I.setMatrixAt(i, m.compose(new THREE.Vector3(q.x, this.h(q.x, q.z) - .15, q.z), Q.setFromAxisAngle(Y, q.r), new THREE.Vector3(q.e, q.e, q.e)))); I.instanceMatrix.needsUpdate = true; }
  }
}
const M_PETIT = new Set(['chene', 'sapin', 'cactus', 'rocher', 'caillou', 'corail', 'algues', 'eventail', 'coquillage', 'neon', 'tonneaux', 'cristal']);
