// Physique du train : energie sur les rails, vol libre dans les trous, atterrissage ou explosion.
import * as THREE from 'three';
import { GARE } from './voie.js';
const V = () => new THREE.Vector3(), G = 9.81; export const ECART = 3.1, WAGONS = 4, H = 1 / 120;
export class Train {
  constructor(voie, anneaux = [], ev = () => {}) {
    this.voie = voie; this.ev = ev; this.anneaux = anneaux.map(p => ({ p, ok: false })); this.f = { p: V(), t: V(), u: V(), i: 0 }; this.etat = 'rail'; this.s0 = GARE.depart - GARE.x0; this.s = this.s0; this.v = 0; this.T = 0; this.mieux = 0; this.mieuxT = 0;
    this.tour = false; this.cale = 0; this.recul = 0; this.g = 1; this.dec = V(); this.vel = V(); this.air = 0; this.inverse = false;
    this.st = { vmax: 0, haut: 0, inv: 0, sauts: 0, portails: 0, gmax: 1, airtime: 0, chute: 0 }; this.pic = GARE.y; this.trace = [];
    for (let d = -12.8; d <= 0; d += .4) { const x = GARE.depart + d; this.trace.push({ p: new THREE.Vector3(x, GARE.y, GARE.z), t: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 1, 0), d }); } this.d = 0; voie.cadre(this.s, this.f);
  }
  avancer(dt, max = 12) { dt = Math.min(dt, max * H); const n = Math.ceil(dt / H); for (let i = 0; i < n && this.etat !== 'fin'; i++) this.pas(dt / n); } // sous-pas a la taille de l'image : pas de saccades dans le casque
  finir(r) { this.etat = 'fin'; this.resultat = r; this.ev(r, this); }
  noter() { // memorise le chemin de tete : les wagons suivent, meme dans un portail
    const T = this.trace, f = this.f; while (T.length > 2 && T[T.length - 1].d >= this.d - .01) T.pop();
    if (this.d - T[T.length - 1].d > .35) { T.push({ p: V().copy(f.p).add(this.dec), t: f.t.clone(), u: f.u.clone(), d: this.d, saut: this.passe }); this.passe = false; if (T.length > 60) T.splice(0, 20); }
  }
  wagon(n, o) { // cadre du wagon n (0 = tete)
    if (!n) { o.p.copy(this.f.p).add(this.dec); o.t.copy(this.f.t); o.u.copy(this.f.u); return o; }
    const T = this.trace, d = this.d - n * ECART; let i = T.length - 1; while (i > 0 && T[i].d > d) i--; const a = T[i], b = T[i + 1] || { p: this.f.p, t: this.f.t, u: this.f.u, d: this.d, saut: this.passe };
    if (b.saut) { o.p.copy(a.p); o.t.copy(a.t); o.u.copy(a.u); return o; } const x = Math.min(1, Math.max(0, (d - a.d) / Math.max(1e-6, b.d - a.d))); o.p.lerpVectors(a.p, b.p, x); o.t.lerpVectors(a.t, b.t, x).normalize(); o.u.lerpVectors(a.u, b.u, x).normalize(); return o;
  }
  pas(h) {
    this.T += h; const w = this.voie, f = this.f, st = this.st, e = w.e; if (this.T > 400) return this.finir('lent');
    if (this.etat === 'rail') {
      const q = e[Math.min(f.i + 1, e.length - 1)], dernier = this.s >= w.L - .02; let pente = f.t.y; for (let n = 1; n < WAGONS; n++) { const d = this.d - n * ECART, T = this.trace; let i = T.length - 1; while (i > 0 && T[i].d > d) i--; pente += T[i].t.y; } pente /= WAGONS;
      let a = -G * pente - Math.sign(this.v) * .07 - .00045 * this.v * Math.abs(this.v); const fin = w.ferme && w.L - this.s < 38 && !this.tour, k = q.k;
      this.chaine = false; if (q.gare && !this.tour) { a = this.v < 6 ? 4 : 0; } else if (q.c && this.v < 7) { a = this.v < 6.5 ? 14 : 0; this.chaine = true; }
      if (k === 'b' && this.v < 34) a += 19; if (k === 'f' && this.v > 7) a -= 15; if (fin) { if (this.v > 9) a -= 13; else if (this.v < 5) a = 6; }
      this.turbo = k === 'b'; this.v += a * h;
      if (this.tour) { const r = this.s0 - this.s; if (r < .15) { this.v = 0; return this.finir('gagne'); } this.v = Math.max(.6, Math.min(this.v, Math.sqrt(9 * r + .2))); }
      const av = this.s, ia = f.i; this.s += this.v * h; this.d += this.v * h;
      if (this.v > 0) {
        if (this.s >= w.L) { if (w.ferme) { this.s -= w.L; this.tour = true; } else return this.decoller(); }
        const j = w.indice(this.s); for (let m = ia + 1; m <= j; m++) if (e[m].coupe) { if (e[m].coupe === 'g') { this.s = av; return this.decoller(); } this.passe = true; st.portails++; this.s = e[m].s; this.ev('portail', this); }
      } else if (this.v < 0) { if (this.s < this.s0) return this.finir('lent'); const j = w.indice(this.s); if (j < ia && e[ia].coupe) { if (e[ia].coupe === 'g') return this.finir('lent'); this.passe = true; } }
      w.cadre(this.s, f); if (this.s > this.mieux || this.tour) { this.mieux = this.s; this.mieuxT = this.T; } this.cale = Math.abs(this.v) < .6 && !q.gare ? this.cale + h : 0; this.recul = this.v < -.2 ? this.recul + h : Math.max(0, this.recul - h); if (this.cale > 1.5 || this.recul > 3.5 || this.T - this.mieuxT > 9) return this.finir('lent');
      const c0 = e[Math.max(0, f.i - 2)], c1 = e[Math.min(e.length - 1, f.i + 3)], ds = Math.max(.5, c1.s - c0.s), g = f.u.y + (c1.s > c0.s + .5 ? this.v * this.v * ((c1.t.x - c0.t.x) * f.u.x + (c1.t.y - c0.t.y) * f.u.y + (c1.t.z - c0.t.z) * f.u.z) / ds / G : 0); this.g += (Math.max(-3, Math.min(8, g)) - this.g) * h * 7;
      this.dec.multiplyScalar(Math.exp(-h * 7));
    } else if (this.etat === 'air') {
      this.air += h; this.vel.y -= G * h; const p0 = w.choc && f.p.clone(); f.p.addScaledVector(this.vel, h); this.v = this.vel.length(); this.d += this.v * h; const t0 = f.t.clone(); f.t.copy(this.vel).normalize(); const ax = V().crossVectors(t0, f.t), sn = ax.length(); if (sn > 1e-6) f.u.applyAxisAngle(ax.divideScalar(sn), Math.asin(Math.min(1, sn))); this.g += (0 - this.g) * h * 7;
      if (this.air > .3) { let m = 6.3, b = null; for (let i = 0; i < e.length; i += 1) { const q = e[i], d = q.p.distanceToSquared(f.p); if (d < m && q.t.dot(f.t) > .6 && !(e[i + 1]?.coupe === 'g' || i > e.length - 3 && !w.ferme)) { m = d; b = q; } }
        if (b) { this.etat = 'rail'; this.s = this.mieux = b.s; if (b.gare) this.tour = true; this.v = this.vel.dot(b.t); this.dec.add(f.p); w.cadre(this.s, f); this.dec.sub(f.p); st.sauts++; this.ev('atterri', this); } }
      if (this.etat === 'air') { if (p0 && w.choc(p0, f.p)) { f.p.copy(p0); return this.finir('boum'); } const y = Math.hypot(f.p.x, f.p.z) < w.limite + 4 || w.choc ? w.sol(f.p.x, f.p.z) : -70; if (f.p.y < y + .4) { f.p.y = Math.max(f.p.y, y + .5); return this.finir('boum'); } }
    }
    this.noter(); st.vmax = Math.max(st.vmax, this.v); st.haut = Math.max(st.haut, f.p.y); st.gmax = Math.max(st.gmax, this.g); if (this.g < .25) st.airtime += h; this.pic = Math.max(this.pic, f.p.y); st.chute = Math.max(st.chute, this.pic - f.p.y); if (f.t.y > .1) this.pic = f.p.y;
    const inv = f.u.y < -.35; if (inv && !this.inverse) st.inv++; this.inverse = inv || (this.inverse && f.u.y < .3);
    for (const r of this.anneaux) if (!r.ok && r.p.distanceToSquared(f.p) < 27) { r.ok = true; this.ev('anneau', this); }
  }
  decoller() { this.etat = 'air'; this.air = 0; this.vel.copy(this.f.t).multiplyScalar(this.v).addScaledVector(this.dec, 0); this.ev('vol', this); }
}
export function simuler(voie, anneaux) { const t = new Train(voie, anneaux); let n = 0; while (t.etat !== 'fin' && n++ < 50000) { t.pas(H); } return t; }
export function vitesseBout(voie) { const t = new Train(voie); let n = 0; while (t.etat !== 'fin' && n++ < 50000) { t.pas(H); if (t.etat === 'rail' && t.s >= voie.L - .4) return t.v; } return 0; }
export function sensations(st, L) { return Math.min(10, st.vmax * .1 + st.chute * .035 + st.inv * .55 + st.airtime * .22 + st.sauts * .7 + st.portails * .3 + Math.min(2, L / 600)); }
