// Regles du jeu. Tourne chez l'hote (ou en solo) ; les invites ne font que recevoir l'etat.
import * as THREE from 'three';
import { PORTAIL } from './station.js';
export const C = { SORTIE: 0, MARCHE: 1, COURSE: 2, ATTAQUE: 3, TOUCHE: 4, MORT_AV: 5, MORT_AR: 6, MORT_TETE: 7, ATTENTE: 8, TIR: 9, RUGIT: 10, MORT_BOSS: 11 };
export const mort = c => (c >= 5 && c <= 7) || c === 11;
// PV : 4 au corps = 4 balles de blaster (une rafale) ; tete = 2 points = 2 balles. Les autres armes : voir deg dans armes.js
export const PV = 4, PV_BOSS = 420;
export const NIVEAUX = [
  { v: [6, 10], course: 0, vit: .95 }, { v: [10, 14, 18], course: .1, vit: 1.05 }, { v: [12, 18, 24], course: .2, vit: 1.1 }, { v: [16, 24, 32], course: .35, vit: 1.15 }, { v: [20, 'boss'], course: .3, vit: 1.15 }];
export const DEPARTS = [[0, -1.8, 0], [-10.3, -5, Math.PI / 2], [-17.5, -16.3, 0], [-6.7, -24, -Math.PI / 2], [10.4, -24, -Math.PI / 2], [52, 2.6, 0]];
const DIFF = { facile: { n: .75, d: .6, b: .7 }, normal: { n: 1, d: 1, b: 1 }, cauchemar: { n: 1.35, d: 1.5, b: 1.35 } };
const alea = (a, b) => a + Math.random() * (b - a), dir = {}, tmp = new THREE.Vector3();
export class Partie {
  constructor(monde, emettre, diff = 'normal', max = 16) { this.m = monde; this.em = emettre; this.D = DIFF[diff] || DIFF.normal; this.max = max; this.j = new Map(); this.z = new Map(); this.id = 1; this.phase = 'attente'; this.niveau = 0; this.vague = 0; this.reste = 0; this.t = 0; this.boss = null; this.tues = 0; this.tetes = 0; this.bouleT = new Map(); }
  joueur(id, spec = false) { this.j.set(id, { id, x: 0, y: 1.6, z: -1.8, hp: 100, bas: false, rel: 0, coup: 9, spec }); }
  retirer(id) { this.j.delete(id); }
  vivants() { return [...this.j.values()].filter(j => !j.spec && !j.bas); }
  actifs() { let n = 0; for (const z of this.z.values()) if (!mort(z.c)) n++; return n; }
  commencer(n, v = 0) { this.niveau = n; this.z.clear(); this.boss = null; for (const id of this.bouleT.keys()) this.em({ e: 'finboule', id }); this.bouleT.clear(); for (let i = 0; i < 4; i++) this.m.ouvrir(i, i < n); for (const j of this.j.values()) { j.hp = 100; j.bas = false; j.rel = 0; [j.x, j.z] = DEPARTS[n]; } this.em({ e: 'place', n }); this.annonce(v); }
  // salle d'attente : la partie demarre quand un joueur reste dans le portail
  lobby(depart) { this.depart = depart; this.niveau = 5; this.vague = 0; this.reste = 0; this.phase = 'lobby'; this.t = 0; this.z.clear(); this.boss = null; for (const id of this.bouleT.keys()) this.em({ e: 'finboule', id }); this.bouleT.clear(); for (const j of this.j.values()) { j.hp = 100; j.bas = false; [j.x, j.z] = DEPARTS[5]; } this.em({ e: 'place', n: 5 }); }
  annonce(v) { this.vague = v; this.phase = 'annonce'; this.t = v ? 3.5 : 4.5; this.em({ e: 'vague', n: this.niveau, v }); }
  coop() { return Math.max(1, [...this.j.values()].filter(j => !j.spec).length); }
  lancer() {
    const w = NIVEAUX[this.niveau].v[this.vague]; this.phase = 'vague'; this.cad = 0;
    if (w === 'boss') { this.reste = 0; this.phase = 'boss'; const hp = Math.round(PV_BOSS * this.D.b * (1 + .6 * (this.coop() - 1))); const b = this.creer(3, 26, -21.5); b.hp = b.hpm = hp; b.rot = -Math.PI / 2; this.etat(b, C.RUGIT); this.boss = b; b.pal = 0; b.prochain = 4; this.em({ e: 'son', n: 'boss_rugit', p: [26, 2.6, -21.5] }); }
    else this.reste = Math.round(w * this.D.n * (1 + .45 * (this.coop() - 1)));
  }
  creer(type, x, z) { const e = { id: this.id++, type, x, z, rot: 0, c: C.SORTIE, sn: 0, tc: 0, hp: PV, v: 1, cours: false, taille: type === 3 ? 1 : alea(.94, 1.07), bloc: 0, voix: alea(1, 6) }; this.z.set(e.id, e); return e; }
  etat(z, c) { z.c = c; z.sn = (z.sn + 1) % 100; z.tc = 0; z.fait = false; }
  apparaitre(n = 1, piece = this.niveau, pres = 4.5) {
    for (let i = 0; i < n; i++) {
      const V = this.vivants(), N = NIVEAUX[this.niveau], p = this.m.pointLibre(piece, V, pres, 13), z = this.creer(Math.random() * 3 | 0, p.x, p.z);
      z.cours = Math.random() < N.course; z.v = z.cours ? alea(2.1, 2.7) : N.vit * alea(.85, 1.25); const c = this.proche(z); if (c) z.rot = Math.atan2(c.x - z.x, c.z - z.z); this.em({ e: 'sortie', p: [p.x, p.z] });
    }
  }
  proche(z) { let b = null, d = 1e9; for (const j of this.vivants()) { const q = Math.hypot(j.x - z.x, j.z - z.z); if (q < d) { d = q; b = j; } } if (b) b.dq = d; return b; }
  touche(id, zone, pid, deg = 1) { // une balle a touche
    const z = this.z.get(id); if (!z || mort(z.c)) return;
    z.hp -= (zone === 'tete' ? 2 : 1) * deg;
    if (z.hp <= 0) {
      if (z === this.boss) return this.finBoss();
      this.tues++; if (zone === 'tete') this.tetes++; this.etat(z, zone === 'tete' ? C.MORT_TETE : Math.random() < .5 ? C.MORT_AV : C.MORT_AR); this.em({ e: 'mort', id, tete: zone === 'tete', par: pid, p: [z.x, z.z] });
    } else if (z !== this.boss && z.c !== C.ATTAQUE && z.c !== C.SORTIE) { if (z.c === C.TOUCHE) z.tc = Math.min(z.tc, .1); else this.etat(z, C.TOUCHE); }
  }
  finBoss() { const b = this.boss; this.etat(b, C.MORT_BOSS); this.phase = 'gagne'; this.t = 0; this.em({ e: 'son', n: 'boss_rugit', p: [b.x, 2, b.z] }); for (const z of this.z.values()) if (z !== b && !mort(z.c)) { this.etat(z, C.MORT_AR); } for (const id of this.bouleT.keys()) this.em({ e: 'finboule', id }); this.bouleT.clear(); this.em({ e: 'gagne' }); }
  blesser(j, d) { if (j.bas || !['vague', 'boss', 'annonce'].includes(this.phase)) return; j.hp -= d * this.D.d; j.coup = 0; this.em({ e: 'blesse', id: j.id }); if (j.hp <= 0) { j.hp = 0; j.bas = true; j.rel = 0; this.em({ e: 'bas', id: j.id }); if (!this.vivants().length) { this.phase = 'perdu'; this.t = 5; this.em({ e: 'perdu' }); } } }
  detruireBoule(id) { if (this.bouleT.delete(id)) this.em({ e: 'finboule', id }); }
  tick(dt) {
    for (const j of this.j.values()) {
      if (j.spec) continue; j.coup += dt; if (!j.bas && j.coup > 5 && j.hp < 100) j.hp = Math.min(100, j.hp + 14 * dt);
      if (j.bas && this.phase !== 'perdu') { const ami = this.vivants().some(a => Math.hypot(a.x - j.x, a.z - j.z) < 1.7); j.rel = ami ? j.rel + dt / 3 : Math.max(0, j.rel - dt); if (j.rel >= 1 || this.phase === 'libre' || this.phase === 'gagne') { j.bas = false; j.hp = 60; j.coup = 0; this.em({ e: 'releve', id: j.id }); } }
    }
    const V = this.vivants();
    switch (this.phase) {
      case 'lobby': { const d = this.coop() > 1 ? 3 : 1.5; if (V.some(j => Math.hypot(j.x - PORTAIL.x, j.z - PORTAIL.z) < .95)) { if ((this.t += dt) >= d) this.commencer(this.depart); } else this.t = Math.max(0, this.t - dt * 2); this.charge = this.t / d; break; }
      case 'annonce': if ((this.t -= dt) <= 0) this.lancer(); break;
      case 'vague': {
        const cap = Math.min(this.max, 7 + this.niveau * 2 + 3 * (this.coop() - 1)); this.cad -= dt;
        if (this.reste > 0 && this.cad <= 0 && this.actifs() < cap) { this.apparaitre(); this.reste--; this.cad = alea(.35, 1.3) * (1 - .1 * this.niveau); }
        if (!this.reste && !this.actifs()) { if (this.vague + 1 < NIVEAUX[this.niveau].v.length) this.annonce(this.vague + 1); else { this.phase = 'libre'; this.m.ouvrir(this.niveau, true); this.em({ e: 'porte', i: this.niveau }); } } break; }
      case 'libre': { const q = this.m.pieces[this.niveau + 1].r; if (V.some(j => j.x > q.x0 + .8 && j.x < q.x1 - .8 && j.z > q.z0 + .8 && j.z < q.z1 - .8)) { this.niveau++; this.em({ e: 'niveau', n: this.niveau }); this.annonce(0); } break; }
      case 'perdu': if ((this.t -= dt) <= 0) this.commencer(this.niveau, NIVEAUX[this.niveau].v[this.vague] === 'boss' ? this.vague : 0); break;
      case 'gagne': this.t += dt; break;
    }
    this.F ??= new Map(); this.tf = (this.tf || 0) - dt; if (this.tf <= 0) { this.tf = .25; for (const j of V) this.F.set(j.id, this.m.champ(j.x, j.z, this.F.get(j.id))); }
    const L = [...this.z.values()];
    for (const z of L) { z.tc += dt; if (mort(z.c)) { if (z.tc > (z.type === 3 ? 60 : 5.5)) this.z.delete(z.id); continue; } if (z.type === 3) this.tickBoss(z, dt, V); else this.tickZombie(z, dt, L); }
    for (const [id, b] of this.bouleT) {
      b.t += dt; b.p.addScaledVector(b.v, dt); let fin = b.t > 6 || b.p.y < .1 || this.m.rayon(b.p, tmp.copy(b.v).normalize(), .5) < .25;
      for (const j of V) if (Math.hypot(j.x - b.p.x, j.z - b.p.z) < .5 && b.p.y < j.y + .3 && b.p.y > .1) { this.blesser(j, 18); fin = true; }
      if (fin) this.detruireBoule(id);
    }
  }
  avancer(z, c, v, dt, r = .3) {
    const d = Math.hypot(c.x - z.x, c.z - z.z); z.vue = (z.vue ?? 0) - dt; if (z.vue <= 0) { z.vue = .3 + Math.random() * .2; z.direct = d < 9 && this.m.voie(z.x, z.z, c.x, c.z); }
    if (z.direct) { dir.x = (c.x - z.x) / d; dir.z = (c.z - z.z) / d; } else { const F = this.F.get(c.id); if (!F || !this.m.direction(F, z.x, z.z, dir)) { dir.x = (c.x - z.x) / d; dir.z = (c.z - z.z) / d; } }
    z.dx = (z.dx ?? dir.x) + (dir.x - (z.dx ?? dir.x)) * Math.min(1, dt * 7); z.dz = (z.dz ?? dir.z) + (dir.z - (z.dz ?? dir.z)) * Math.min(1, dt * 7);
    if (!this.m.libre(z.x, z.z, r)) { z.x += dir.x * v * dt; z.z += dir.z * v * dt; } else if (!this.m.glisser(z, z.dx * v * dt, z.dz * v * dt, r)) { z.dx = dir.x; z.dz = dir.z; this.m.glisser(z, dir.x * v * dt, dir.z * v * dt, r - .05); }
    this.tourner(z, Math.atan2(z.dx, z.dz), dt * 6);
  }
  tourner(z, a, k) { let e = (a - z.rot) % (2 * Math.PI); if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; z.rot += e * Math.min(1, k); }
  tickZombie(z, dt, L) {
    const c = this.proche(z); if ((z.voix -= dt) < 0) { z.voix = alea(3, 9); this.em({ e: 'son', n: z.type === 1 ? 'grogne5' : 'grogne' + (1 + (Math.random() * 4 | 0)), p: [z.x, 1.6, z.z] }); }
    const va = () => this.etat(z, z.cours ? C.COURSE : C.MARCHE);
    if (z.c === C.SORTIE) { if (z.tc > 1.9) va(); return; } if (z.c === C.TOUCHE) { if (z.tc > .32) va(); return; }
    if (!c) { if (z.c !== C.ATTENTE) this.etat(z, C.ATTENTE); return; } const d = Math.hypot(c.x - z.x, c.z - z.z), a = Math.atan2(c.x - z.x, c.z - z.z);
    if (z.c === C.ATTAQUE) { this.tourner(z, a, dt * 4); if (!z.fait && z.tc > .5) { z.fait = true; if (d < 1.55) this.blesser(c, 11); } if (z.tc > 1.05) va(); return; }
    if (z.c === C.ATTENTE) va();
    if (d < 1.15) { this.etat(z, C.ATTAQUE); this.em({ e: 'son', n: 'attaque', p: [z.x, 1.6, z.z] }); return; }
    this.avancer(z, c, z.v, dt);
    for (const o of L) if (o !== z && !mort(o.c)) { const x = z.x - o.x, y = z.z - o.z, q = Math.hypot(x, y), m = o.type === 3 ? 1.1 : .62; if (q < m && q > .001) this.m.glisser(z, x / q * (m - q) * .25, y / q * (m - q) * .25, .28); }
  }
  tickBoss(b, dt, V) {
    const c = this.proche(b); b.prochain -= dt; const part = b.hp / b.hpm, pal = part < .33 ? 2 : part < .66 ? 1 : 0; const va = () => this.etat(b, b.charge > 0 ? C.COURSE : C.MARCHE); b.charge = (b.charge || 0) - dt;
    if (pal > b.pal && b.c !== C.ATTAQUE && b.c !== C.TIR) { b.pal = pal; this.etat(b, C.RUGIT); b.appel = 4 + pal * 2 + 2 * (this.coop() - 1); this.em({ e: 'son', n: 'boss_rugit', p: [b.x, 2.6, b.z] }); return; }
    if (b.c === C.RUGIT) { if (!b.fait && b.tc > 1) { b.fait = true; if (b.appel) { this.apparaitre(Math.min(b.appel, this.max - this.actifs()), 4, 3.5); b.appel = 0; } } if (b.tc > 2.6) va(); return; }
    if (!c) { if (b.c !== C.ATTENTE) this.etat(b, C.ATTENTE); return; } const d = Math.hypot(c.x - b.x, c.z - b.z), a = Math.atan2(c.x - b.x, c.z - b.z);
    if (b.c === C.ATTAQUE) { if (b.tc < .75) this.tourner(b, a, dt * 3); if (!b.fait && b.tc > .95) { b.fait = true; const x = b.x + Math.sin(b.rot) * 1.7, z = b.z + Math.cos(b.rot) * 1.7; this.em({ e: 'choc', p: [x, z] }); for (const j of V) if (Math.hypot(j.x - x, j.z - z) < 1.9) this.blesser(j, 32); } if (b.tc > 1.9) va(); return; }
    if (b.c === C.TIR) {
      this.tourner(b, a, dt * 5);
      if (!b.fait && b.tc > .78) { b.fait = true; for (const e of b.pal === 0 ? [0] : b.pal === 1 ? [-.16, .16] : [-.24, 0, .24]) { const o = new THREE.Vector3(b.x + Math.sin(b.rot) * 1.1 + Math.cos(b.rot) * .3, 2.2, b.z + Math.cos(b.rot) * 1.1 - Math.sin(b.rot) * .3), v = new THREE.Vector3(c.x, c.y - .25, c.z).sub(o).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), e).multiplyScalar(6.5 + b.pal), id = this.id++; this.bouleT.set(id, { p: o, v, t: 0 }); this.em({ e: 'boule', id, o: o.toArray(), v: v.toArray() }); } }
      if (b.tc > 1.5) va(); return;
    }
    if (b.c === C.ATTENTE) va();
    if (b.pal === 2 && b.charge < -9) { b.charge = 3.2; va(); this.em({ e: 'son', n: 'attaque', p: [b.x, 2.5, b.z] }); }
    if (d < 2.5) { this.etat(b, C.ATTAQUE); return; }
    if (b.prochain <= 0 && d > 3.5 && b.charge <= 0) { b.prochain = alea(3.2, 5) - b.pal * .6; this.etat(b, C.TIR); return; }
    if (b.charge <= 0 && b.c === C.COURSE) va(); this.avancer(b, c, b.charge > 0 ? 3.5 : 1.35 + b.pal * .2, dt, .55);
  }
  photo() { const r = q => Math.round(q * 100) / 100; return { z: [...this.z.values()].map(z => [z.id, z.type, r(z.x), r(z.z), r(z.rot), z.c, z.sn, r(z.v), r(z.taille)]), n: this.niveau, v: this.vague, ph: this.phase, r: this.reste + (this.phase === 'vague' ? this.actifs() : 0), po: this.m.ouvertes.map(Number), b: this.boss && !mort(this.boss.c) ? r(this.boss.hp / this.boss.hpm) : -1, tu: this.tues, te: this.tetes, ...(this.phase === 'lobby' && { d: this.depart, c: r(this.charge || 0) }) }; }
}
