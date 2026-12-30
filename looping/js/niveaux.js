// Les 12 defis. Chaque defi est decrit par une solution : les anneaux sont poses dessus, donc il est toujours faisable.
import * as THREE from 'three';
import { Voie } from './voie.js';
import { vitesseBout } from './train.js';
import { hauteur } from './monde.js';
const v = (x, y, z) => new THREE.Vector3(x, y, z);
// etapes : [x,y,z,(type)] = dessiner jusque-la ; 'piece' ; ['portail',x,y,z,dx,dz]
export const NIVEAUX = [
  { m: 'royaume', nom: 'Premier tour', aide: 'Attrape la boule jaune au bout du rail et tire. Passe dans les anneaux, puis reviens à la gare.', sol: ['montee', [58, 20, 22], [48, 5, -8], [30, 6, -30], [0, 9, -38]], a: [.24, .5], but: ['v', 55, 'Atteindre 55 km/h'] },
  { m: 'royaume', nom: 'Bosses du roi', aide: 'La première montée a une chaîne automatique. Ensuite, le train n\'a que son élan !', sol: ['montee', [62, 27, 24, 'c'], [66, 25, 6], [58, 4, -16], [44, 4, -30], 'bosse', [-38, 7, -26], [-54, 5, 0]], a: [.3, .55, .78], but: ['air', .5, 'Décoller de son siège (bosse)'] },
  { m: 'royaume', nom: 'Tête en bas', aide: 'Onglet Pièces : ajoute un looping après une grande descente.', sol: ['montee', [60, 27, 22, 'c'], [62, 22, 5], [48, 4, -22], [30, 5, -34], 'looping', [-20, 6, -40]], a: [.3, .57, .68], but: ['inv', 1, 'Faire 1 tête en bas'] },
  { m: 'farwest', nom: 'Le canyon', aide: 'Plus tu montes haut, plus tu vas vite.', sol: ['montee', [62, 30, 22, 'c'], [66, 30, 0, 'c'], [50, 6, -26], [20, 5, -34], [-20, 12, -44], [-54, 6, -10]], a: [.28, .5, .75], but: ['v', 75, 'Atteindre 75 km/h'] },
  { m: 'farwest', nom: 'Saut du bandit', aide: 'La pièce Saut coupe la voie : le train vole et retombe sur le rail. Il faut de la vitesse !', sol: ['montee', [62, 26, 22, 'c'], [64, 22, 6], [54, 5, -18], [40, 6, -30], 'saut', [-44, 8, -20]], a: [.35, .57, .82], but: ['sauts', 1, 'Réussir 1 saut'] },
  { m: 'farwest', nom: 'Turbo express', aide: 'Le Turbo (rail orange) relance le train sans descente.', sol: ['turbo', [52, 5, 34], [58, 8, 12], [48, 14, -16], [30, 14, -36], 'turbo', [-30, 8, -44], [-56, 6, -8]], a: [.2, .45, .8], but: ['v', 100, 'Atteindre 100 km/h'] },
  { m: 'atlantide', nom: 'Courant marin', aide: 'L\'Hélice fait un tour complet en spirale.', sol: ['montee', [60, 24, 22, 'c'], [58, 23, 4], 'helice', [44, 6, -30], [0, 9, -44], [-44, 6, -20]], a: [.3, .47, .78], but: ['long', 380, 'Un circuit de 380 m ou plus'] },
  { m: 'atlantide', nom: 'Tire-bouchon', aide: 'Enchaîne le tire-bouchon et la vrille.', sol: ['montee', [62, 30, 22, 'c'], [66, 28, 4], [52, 6, -24], [42, 6, -34], 'tirebouchon', [-44, 9, -20]], a: [.33, .6, .8], but: ['inv', 1, 'Faire 1 tête en bas'] },
  { m: 'atlantide', nom: 'Le grand plongeon', aide: 'Monte très haut, puis laisse-toi tomber.', sol: ['montee', [64, 36, 20, 'c'], [66, 44, 0, 'c'], 'chute', [20, 8, -52], [-24, 22, -44], [-54, 8, -10]], a: [.3, .52, .74], but: ['chute', 35, 'Une chute de 35 m'] },
  { m: 'espace', nom: 'Portail', aide: 'Outil Portail : tire la boule jaune où tu veux et lâche. Le train s\'y téléporte.', sol: ['montee', [58, 24, 22, 'c'], [60, 16, 4], ['portail', -40, 16, -40, 1, .2], [-10, 6, -34], [14, 6, -12], [-10, 10, 8], [-50, 6, 0]], a: [.3, .52, .74], but: ['portails', 1, 'Passer 1 portail'] },
  { m: 'espace', nom: 'Double looping', aide: 'Garde assez de vitesse pour deux loopings de suite.', sol: ['montee', [62, 32, 22, 'c'], [66, 32, 2, 'c'], [54, 5, -26], [42, 5, -36], 'looping', 'looping', [-40, 10, -26]], a: [.33, .56, .82], but: ['inv', 2, 'Faire 2 têtes en bas'] },
  { m: 'espace', nom: 'Le monstre', aide: 'Tout ensemble : looping, saut et vitesse folle !', sol: ['montee', [62, 38, 22, 'c'], [66, 42, 2, 'c'], [54, 6, -28], [42, 5, -38], 'looping', [2, 9, -44], [-34, 12, -38], [-56, 9, -16], [-46, 6, 4], [-30, 5, 8], 'saut', [44, 6, 16]], a: [.27, .42, .6, .8], but: ['v', 90, 'Atteindre 90 km/h'] }
];
export function dessiner(w, x, y, z, k = 'n') { const c = v(x, y, z); let n = 0, d = 1e9; while (n++ < 80) { const e = w.fin.p.distanceTo(c); if (e < 5.3 || e > d + 4) break; d = Math.min(d, e); if (!w.etendre(c, k)) break; } }
export function construire(w, etapes) { const err = []; for (const q of etapes) { if (typeof q === 'string') { const r = w.poserPiece(q, q === 'saut' ? vitesseBout(w) : 0); if (r) err.push(q + ' : ' + r); } else if (q[0] === 'portail') w.poserPortail(v(q[1], q[2], q[3]), v(q[4], 0, q[5])); else dessiner(w, ...q); } const r = w.fermer(); if (r) err.push(r); return err; }
const cache = {};
export function defi(i) { if (cache[i]) return cache[i]; const N = NIVEAUX[i], w = new Voie(hauteur(N.m)), err = construire(w, N.sol); const o = { p: v(0, 0, 0), t: v(0, 0, 0), u: v(0, 0, 0) }; return cache[i] = { ...N, err, solution: w, max: Math.ceil(w.L * 1.2 / 10) * 10, anneaux: N.a.map(a => { w.cadre(a * w.L, o); return { p: o.p.clone().addScaledVector(o.u, .8), t: o.t.clone() }; }) }; }
export function valeur(st, L, k) { return { v: st.vmax * 3.6, air: st.airtime, inv: st.inv, sauts: st.sauts, portails: st.portails, chute: st.chute, long: L }[k]; }
// circuits de demonstration, un par monde
export const DEMOS = {
  chambre: ['montee', [62, 30, 24, 'c'], [66, 28, 4], [56, 6, -20], [44, 6, -34], 'looping', [-20, 12, -44], [-56, 10, -30], [-62, 6, 0]],
  royaume: ['montee', [62, 26, 24, 'c'], [66, 24, 6], [56, 5, -18], [44, 5, -32], 'looping', 'gauche', [-20, 7, -14], [-42, 10, -26], [-60, 6, 4]],
  farwest: ['montee', [62, 30, 22, 'c'], [66, 26, 4], [54, 5, -22], [42, 6, -34], 'saut', [-46, 12, -24], [-60, 6, 6]],
  atlantide: ['montee', [62, 32, 22, 'c'], [66, 30, 2], [52, 6, -26], [40, 6, -38], 'tirebouchon', [-50, 10, -14], [-40, 6, 14], [-20, 7, 22]],
  espace: ['montee', [62, 34, 22, 'c'], [66, 36, 2, 'c'], [54, 5, -28], [42, 5, -38], 'looping', 'vrille', [-56, 9, -10], ['portail', 34, 16, 8, -1, 0], [0, 8, 6], [-24, 6, 18]]
};
