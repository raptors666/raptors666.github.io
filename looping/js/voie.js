// La voie : noeuds de controle -> courbe echantillonnee avec un "haut" (devers, loopings), et les pieces toutes faites.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HAUT = V(0, 1, 0);
export const GARE = { y: 3, z: 48, x0: -10, x1: 10, depart: 7 }, PAS = 5, LIMITE = 84, PLAFOND = 75;
const PI = Math.PI, lerp = THREE.MathUtils.lerp, borne = THREE.MathUtils.clamp;

// ---------- pieces : points locaux [avant, haut, droite, (haut du rail : avant, haut, droite)] ----------
const cercle = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export const PIECES = {
  montee: { nom: 'Montée', k: 'c', pts: () => cercle(8, a => [5 + a * 38, 19 * a * a * (3 - 2 * a), 0]) },
  chute: { nom: 'Chute', pts: c => { const h = c.h - 2; return h < 6 ? 'Monte d\'abord plus haut !' : cercle(Math.max(4, Math.round(h / 4)), a => [3 + a * Math.max(14, h * .8), -h * a * a * (3 - 2 * a), 0]).concat([[9 + Math.max(14, h * .8), -h, 0]]); } },
  bosse: { nom: 'Bosse', pts: () => cercle(9, a => [4 + a * 44, 10 * Math.sin(PI * a) ** 2, 0]) },
  looping: { nom: 'Looping', pts: () => [...cercle(12, a => { const t = a * 2 * PI; return [7 + 8.2 * Math.sin(t), 9.5 * (1 - Math.cos(t)), 4.6 * a, -Math.sin(t), Math.cos(t), 0]; }), [14, 0, 4.6]] },
  vrille: { nom: 'Vrille', pts: () => [...cercle(8, a => { const t = a * 2 * PI, u = [Math.cos(t), Math.sin(t)]; return [5 + 30 * a, 1.2 - 1.2 * u[0] + 2 * Math.sin(PI * a), -1.2 * u[1], 0, u[0], u[1]]; }), [41, 0, 0]] },
  tirebouchon: { nom: 'Tire-bouchon', pts: () => [...cercle(10, a => { const t = a * 2 * PI; return [6 + 48 * a, 5.5 * (1 - Math.cos(t)), 5.5 * Math.sin(t), 0, Math.cos(t), -Math.sin(t)]; }), [60, 0, 0]] },
  gauche: { nom: 'Virage gauche', pts: () => cercle(5, a => [4 + 17 * Math.sin(a * PI / 2), 0, -17 * (1 - Math.cos(a * PI / 2))]) },
  droite: { nom: 'Virage droite', pts: () => cercle(5, a => [4 + 17 * Math.sin(a * PI / 2), 0, 17 * (1 - Math.cos(a * PI / 2))]) },
  helice: { nom: 'Hélice', pts: c => { const d = c.h > 12 ? -8 : 8; return cercle(16, a => [4 + 14 * Math.sin(a * 2 * PI), d * a, 14 * (1 - Math.cos(a * 2 * PI))]); } },
  turbo: { nom: 'Turbo', k: 'b', pts: () => [[6, 0, 0], [12, 0, 0], [18, 0, 0], [24, 0, 0]] },
  saut: { nom: 'Saut', pts: null }
};

// ---------- chemin de Dubins (retour automatique a la gare) ----------
function dubins(x0, z0, a0, x1, z1, a1, R) {
  const m = a => ((a % (2 * PI)) + 2 * PI) % (2 * PI), dx = (x1 - x0) / R, dz = (z1 - z0) / R, D = Math.hypot(dx, dz), th = Math.atan2(dz, dx), a = m(a0 - th), b = m(a1 - th);
  const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), cab = Math.cos(a - b), c = [];
  let p2 = 2 + D * D - 2 * cab + 2 * D * (sa - sb), t; if (p2 >= 0) { t = Math.atan2(cb - ca, D + sa - sb); c.push([1, m(t - a), Math.sqrt(p2), 1, m(b - t)]); }
  p2 = 2 + D * D - 2 * cab + 2 * D * (sb - sa); if (p2 >= 0) { t = Math.atan2(ca - cb, D - sa + sb); c.push([-1, m(a - t), Math.sqrt(p2), -1, m(t - b)]); }
  p2 = D * D - 2 + 2 * cab + 2 * D * (sa + sb); if (p2 >= 0) { const p = Math.sqrt(p2); t = Math.atan2(-ca - cb, D + sa + sb) - Math.atan2(-2, p); c.push([1, m(t - a), p, -1, m(t - b)]); }
  p2 = D * D - 2 + 2 * cab - 2 * D * (sa + sb); if (p2 >= 0) { const p = Math.sqrt(p2); t = Math.atan2(ca + cb, D - sa - sb) - Math.atan2(2, p); c.push([-1, m(a - t), p, 1, m(b - t)]); }
  c.sort((u, v) => u[1] + u[2] + u[4] - v[1] - v[2] - v[4]); const [s1, l1, l2, s3, l3] = c[0], L = (l1 + l2 + l3) * R;
  const en = d => { d /= R; let x = 0, z = 0, g = a0; const arc = (s, l) => { x += s * (Math.sin(g + s * l) - Math.sin(g)); z += -s * (Math.cos(g + s * l) - Math.cos(g)); g += s * l; }; arc(s1, Math.min(d, l1)); d -= l1; if (d > 0) { const l = Math.min(d, l2); x += Math.cos(g) * l; z += Math.sin(g) * l; d -= l2; } if (d > 0) arc(s3, Math.min(d, l3)); return [x0 + x * R, z0 + z * R]; };
  return { L, en };
}

export class Voie {
  constructor(sol = () => 0) { this.sol = sol; this.limite = LIMITE; this.choc = null; this.mur = null; this.auMur = null; this.plafond = PLAFOND; this.vider(); }
  vider() { const g = x => ({ p: V(x, GARE.y, GARE.z), k: 'n', u: V(0, 1, 0) }); this.n = [g(GARE.x0), g(0), g(GARE.x1)]; this.ferme = false; this.calculer(); }
  get fin() { return this.n[this.n.length - 1]; }
  get finDir() { return this.tg[this.n.length - 1]; }
  // ----- edition -----
  brider(p, large = 0) { const r = Math.hypot(p.x, p.z), m = this.limite + large; if (r > m) { p.x *= m / r; p.z *= m / r; } p.y = borne(p.y, this.sol(p.x, p.z) + 1.6, this.plafond); return p; }
  bloque(pts) { if (!this.mur) return false; for (let i = 1; i < pts.length; i++) if (this.mur(pts[i - 1], pts[i])) return true; return false; } // un mur coupe-t-il ce chemin ?
  etendre(cible, k = 'n') { // un pas de dessin vers la main ; vrai si un noeud est ajoute
    if (this.ferme) return false; const a = this.fin.p, d = V().subVectors(cible, a), l = d.length(); if (l < PAS * 1.05) return false; d.divideScalar(l);
    const t = this.finDir, ang = t.angleTo(d); if (ang > 2.2) return false;
    const max = .62; if (ang > max) { const ax = V().crossVectors(t, d); if (ax.lengthSq() < 1e-6) ax.copy(HAUT); d.copy(t).applyAxisAngle(ax.normalize(), max); }
    const p = this.brider(V().copy(a).addScaledVector(d, PAS)); if (p.distanceTo(a) < 2.5) return false; this.auMur = null;
    if (this.mur) { const v = V().subVectors(p, a).normalize(), h = this.mur(a, V().copy(p).addScaledVector(v, 1.4)); // le rail s'arrete au mur
      if (h) { this.auMur = h; const r = h.p.distanceTo(a) - .5; if (r > 2) { p.copy(a).addScaledVector(v, r); this.n.push({ p, k }); this.calculer(); return true; } return false; }
      const q = this.meuble?.(a, p); if (q) { const y = this.dessus(p.x, p.z) + 1.8; if (y - a.y > PAS * 1.3) return false; p.y = Math.max(p.y, y); } }
    this.n.push({ p, k }); this.calculer(); return true;
  }
  repere() { const t = this.finDir, f = V(t.x, 0, t.z); if (f.lengthSq() < .01) { const u = this.e[this.e.length - 1].u; f.set(-u.x * Math.sign(t.y), 0, -u.z * Math.sign(t.y)); } f.normalize(); return { f, d: V(-f.z, 0, f.x), o: this.fin.p.clone() }; }
  hauteurFin() { const p = this.fin.p; return p.y - Math.max(0, this.sol(p.x, p.z)); }
  poserPiece(nom, vitesse) { // renvoie un message d'erreur ou ''
    if (this.ferme) return 'Le circuit est déjà fermé'; if (nom === 'saut') return this.poserSaut(vitesse);
    const P = PIECES[nom], pts = P.pts({ h: this.hauteurFin() }); if (typeof pts === 'string') return pts;
    const { f, d, o } = this.repere(), dir = (a, h, r) => V().addScaledVector(f, a).addScaledVector(d, r).addScaledVector(HAUT, h), nv = [];
    let releve = 0; // si le terrain monte, toute la piece se souleve en douceur
    for (const q of pts) { const p = dir(q[0], q[1], q[2]).add(o); releve = Math.max(releve, this.sol(p.x, p.z) + 1.6 - p.y); if (Math.hypot(p.x, p.z) > this.limite + 12) return 'Pas assez de place ici, tourne d\'abord'; if (p.y > this.plafond + 5) return 'C\'est déjà trop haut !'; nv.push({ p, k: P.k || 'n', ...(q.length > 3 && { u: dir(q[3], q[4], q[5]).normalize() }) }); }
    nv.forEach((n, i) => { n.p.y += releve * Math.min(1, (i + 1) / 3); }); if (this.bloque([o, ...nv.map(n => n.p)])) return 'Un mur bloque cette pièce : tourne, ou pose un portail'; this.n.push(...nv.filter(n => n.p.distanceTo(o) > 2)); this.calculer(); return '';
  }
  poserSaut(v) {
    if (!(v > 10)) return 'Il faut plus de vitesse pour sauter'; const { f, o } = this.repere(), nx = (a, h) => V().copy(o).addScaledVector(f, a).addScaledVector(HAUT, h);
    const av = this.n.length; this.n.push({ p: nx(6, .5), k: 'n' }, { p: nx(11.5, 2.4), k: 'n' }, { p: nx(16, 4.6), k: 'n' }); this.calculer();
    const t = this.finDir.clone(), vs = Math.sqrt(Math.max(30, v * v - 2 * 9.81 * 4.8)), vel = t.multiplyScalar(vs), p = this.fin.p.clone(), y = p.y; let T = 0;
    do { p.addScaledVector(vel, .01); vel.y -= 9.81 * .01; T += .01; } while ((p.y > y - .8 || vel.y > 0) && p.y > this.sol(p.x, p.z) + 4 && T < 6);
    const q = vel.clone().normalize(), a = p.clone().addScaledVector(q, 5), h = V(q.x, 0, q.z).normalize();
    const b = a.clone().addScaledVector(h, 6).add(V(0, -1.2, 0)), c = b.clone().addScaledVector(h, 6);
    if (Math.hypot(c.x, c.z) > this.limite + 12 || T < .5 || this.bloque([o, this.n[av + 2].p, p, a, b, c])) { this.n.length = av; this.calculer(); return 'Pas assez de place pour atterrir'; }
    for (const m of [a, b, c]) m.y = Math.max(m.y, this.sol(m.x, m.z) + 1.6);
    this.n.push({ p: p.clone().addScaledVector(q, -3), k: 'g', d: q }, { p: a, k: 'n' }, { p: b, k: 'n' }, { p: c, k: 'n' }); this.calculer(); return '';
  }
  poserPortail(p, dir) { const f = V(dir.x, 0, dir.z); if (f.lengthSq() < .01) f.copy(this.repere().f); f.normalize(); this.brider(p); const q = this.brider(p.clone().addScaledVector(f, 6), 10); this.n.push({ p, k: 'p', d: V().subVectors(q, p).normalize() }, { p: q, k: 'n' }); this.calculer(); }
  poserSortie(h, avant) { // portail vise a la manette ; h = {p, n, mur}
    const f = h.mur ? h.n.clone().setY(0).normalize() : V(avant.x, 0, avant.z).normalize(), p = h.p.clone().addScaledVector(f, h.mur ? .5 : 0); if (!h.mur) p.y += 2.5; this.brider(p); let l = 6.5; const m = this.mur?.(p, p.clone().addScaledVector(f, 9)); if (m) l = Math.max(3, m.p.distanceTo(p) - 2); this.auMur = null; this.n.push({ p, k: 'p', d: f.clone() }, { p: p.clone().addScaledVector(f, l), k: 'n' }); this.calculer(); }
  presGare() { if (this.ferme || this.n.length < 8) return false; const p = this.fin.p, t = this.finDir; return p.distanceTo(V(GARE.x0 - 6, GARE.y, GARE.z)) < 9 && t.x > .3; }
  fermer() { // rejoint la gare tout seul, avec des virages assez larges
    if (this.ferme) return ''; if (this.n.length < 5) return 'Dessine d\'abord un bout de rail'; const { f, o } = this.repere(), a = Math.atan2(f.z, f.x), xc = GARE.x0 - 7; let c;
    if (!(this.presGare() && xc - o.x < 6)) {
      for (const R of [13, 17, 22, 28]) { c = dubins(o.x, o.z, a, xc, GARE.z, 0, R); if (Math.abs(o.y - GARE.y) / c.L < .42) break; }
      const n = Math.max(2, Math.round(c.L / 5.5)), av = this.n.length;
      for (let i = 1; i <= n; i++) { const s = i / n, [x, z] = c.en(s * c.L), h = Math.min(1, s * 1.12); this.n.push({ p: V(x, Math.max(lerp(o.y, GARE.y, h * h * (3 - 2 * h)), this.sol(x, z) + 1.8), z), k: 'n' }); }
      this.fin.p.y = GARE.y;
      if (this.mur) { const pts = [o, ...this.n.slice(av).map(q => q.p)]; let m = this.bloque(pts); for (let i = 1; !m && i < pts.length; i++) m = !!this.meuble(pts[i - 1], pts[i]);
        if (m) { this.n.length = av; const g = V(GARE.x0, GARE.y, GARE.z), h = this.mur(g, V(GARE.x0 - 17, GARE.y, GARE.z)), l = h ? Math.max(5, h.p.distanceTo(g) - .5) : 15; this.n.push({ p: V(GARE.x0 - l, GARE.y, GARE.z), k: 'p', d: V(1, 0, 0) }); if (l > 9) this.n.push({ p: V(GARE.x0 - l / 2, GARE.y, GARE.z), k: 'n' }); this.parPortail = true; } } // un mur ou un meuble gene : retour par portail
    } else while (this.n.length > 6 && this.fin.p.x > GARE.x0 - 3.5) this.n.pop();
    this.ferme = true; this.calculer(); return '';
  }
  deplacer(i, delta, base) { // tire un noeud, les voisins suivent en douceur ; base = positions de depart
    const N = this.n.length; for (let j = 3; j < N; j++) { const w = Math.exp(-(((j - i) / 2.6) ** 2)); if (w < .02) continue; this.brider(this.n[j].p.copy(base[j]).addScaledVector(delta, w), 12); } this.calculer();
  }
  // ----- sauvegarde -----
  ecrire() { const r = v => [v.x, v.y, v.z].map(x => Math.round(x * 100) / 100); return { ferme: this.ferme, n: this.n.slice(3).map(q => ({ p: r(q.p), k: q.k, ...(q.u && { u: r(q.u) }), ...(q.d && { d: r(q.d) }) })) }; }
  lire(o) { this.n.length = 3; for (const q of o.n) this.n.push({ p: V(...q.p), k: q.k, ...(q.u && { u: V(...q.u).normalize() }), ...(q.d && { d: V(...q.d).normalize() }) }); this.ferme = !!o.ferme; this.calculer(); }
  // ----- courbe -----
  calculer() {
    const N = this.n, n = N.length, F = this.ferme, coupe = i => N[i].k === 'g' || N[i].k === 'p', dirs = [], tg = this.tg = [];
    for (let i = 0; i < (F ? n : n - 1); i++) dirs.push(V().subVectors(N[(i + 1) % n].p, N[i].p).normalize());
    for (let i = 0; i < n; i++) {
      const av = i > 0 ? (coupe(i) ? null : dirs[i - 1]) : F ? dirs[n - 1] : null, ap = i < n - 1 ? (coupe(i + 1) ? null : dirs[i]) : F ? dirs[i] : null;
      tg.push(N[i].d ? N[i].d.clone() : av && ap ? V().addVectors(av, ap).normalize() : null);
    }
    for (let i = 0; i < n; i++) if (!tg[i]) { const av = i > 0 && !coupe(i) ? dirs[i - 1] : null, a = av || dirs[i] || V(1, 0, 0), v = av ? tg[i - 1] : tg[i + 1]; tg[i] = v ? a.clone().multiplyScalar(2 * a.dot(v)).sub(v).normalize() : a.clone(); }
    const e = this.e = []; let s = 0;
    for (let i = 0; i < (F ? n : n - 1); i++) {
      const j = (i + 1) % n, A = N[i], B = N[j]; if (i === 0) e.push({ p: A.p.clone(), t: tg[0].clone(), u: V(0, 1, 0), k: 'n', s: 0, i: 0 });
      const k = j ? B.k : 'n'; if (k === 'g' || k === 'p') { s += .001; e.push({ p: B.p.clone(), t: tg[j].clone(), u: V(0, 1, 0), k: 'n', s, i: j, coupe: k }); continue; }
      const L = A.p.distanceTo(B.p), m = Math.max(2, Math.ceil(L / .8));
      for (let q = 1; q <= m; q++) {
        const x = q / m, x2 = x * x, x3 = x2 * x, h1 = (x3 - 2 * x2 + x) * L, h0 = 2 * x3 - 3 * x2 + 1, h2 = 3 * x2 - 2 * x3, h3 = (x3 - x2) * L;
        const p = V().addScaledVector(A.p, h0).addScaledVector(tg[i], h1).addScaledVector(B.p, h2).addScaledVector(tg[j], h3);
        const t = V().addScaledVector(A.p, (6 * x2 - 6 * x) / L).addScaledVector(tg[i], 3 * x2 - 4 * x + 1).addScaledVector(B.p, (6 * x - 6 * x2) / L).addScaledVector(tg[j], 3 * x2 - 2 * x).normalize();
        s += p.distanceTo(e[e.length - 1].p); e.push({ p, t, u: null, uh: A.u && B.u ? V().lerpVectors(A.u, B.u, x) : null, k, s, i: j || n, gare: j > 0 && j < 3 });
      }
    }
    this.L = s; this.hauts(); this.chaineAuto(); this.stats0();
  }
  hauts() {
    const e = this.e, n = e.length, ortho = (u, t) => u.addScaledVector(t, -u.dot(t)).normalize(), ax = V(), k = V(), c = V(), w = V(); e[0].u = ortho(V(0, 1, 0), e[0].t);
    for (let i = 1; i < n; i++) {
      const a = e[i - 1], b = e[i]; if (b.coupe) { b.u = Math.abs(b.t.y) > .95 ? ortho(a.u.clone(), b.t) : ortho(V(0, 1, 0), b.t); continue; }
      if (b.uh) { b.u = ortho(b.uh, b.t); continue; }
      const u = a.u.clone(); ax.crossVectors(a.t, b.t); const sn = ax.length(); if (sn > 1e-5) u.applyAxisAngle(ax.divideScalar(sn), Math.asin(Math.min(1, sn))); ortho(u, b.t);
      const ds = Math.max(.05, b.s - a.s), c0 = e[Math.max(0, i - 5)], c1 = e[Math.min(n - 1, i + 5)]; k.subVectors(c1.t, c0.t).divideScalar(Math.max(1, c1.s - c0.s));
      if (Math.abs(b.t.y) < .86 && !(u.y < .3 && k.dot(u) > .035)) { // hors looping : le rail se redresse et s'incline dans les virages
        k.y = 0; w.copy(HAUT).multiplyScalar(9.8).addScaledVector(k, 190); if (Math.hypot(w.x, w.z) > 17) { const r = 17 / Math.hypot(w.x, w.z); w.x *= r; w.z *= r; } ortho(w, b.t);
        const ang = Math.atan2(c.crossVectors(u, w).dot(b.t), u.dot(w)); u.applyAxisAngle(b.t, borne(ang * (1 - Math.exp(-ds / 5)), -.14 * ds, .14 * ds));
      } b.u = u;
    }
    if (this.ferme) { const z = e[n - 1]; w.copy(HAUT); const r = Math.atan2(c.crossVectors(z.u, ortho(w, z.t)).dot(z.t), z.u.dot(w)); for (let i = n - 1; i > 0 && this.L - e[i].s < 18 && !e[i].coupe; i--) e[i].u.applyAxisAngle(e[i].t, r * (1 - (this.L - e[i].s) / 18)); }
    for (let q = 0; q < 3; q++) for (let i = 1; i < n - 1; i++) if (!e[i].coupe && !e[i + 1].coupe) ortho(e[i].u.multiplyScalar(2).add(e[i - 1].u).add(e[i + 1].u), e[i].t);
  }
  chaineAuto() { // la premiere montee a toujours une chaine : le train peut partir
    let monte = false; for (const q of this.e) { q.c = q.k === 'c'; if (q.gare) continue; if (q.coupe) break; if (q.t.y > .04) { monte = true; if (q.k === 'n') q.c = true; } else if (monte && q.t.y < -.02) break; }
    for (const q of this.e) if (q.k === 'c') q.c = true;
  }
  stats0() { let h = 0; for (const q of this.e) h = Math.max(h, q.p.y); this.hMax = h; }
  indice(s) { const e = this.e; let a = 0, b = e.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (e[m].s <= s) a = m; else b = m; } return a; }
  cadre(s, o) { const e = this.e, i = this.indice(s), a = e[i], b = e[Math.min(i + 1, e.length - 1)], x = borne((s - a.s) / Math.max(1e-6, b.s - a.s), 0, 1); o.p.lerpVectors(a.p, b.p, x); o.t.lerpVectors(a.t, b.t, x).normalize(); o.u.lerpVectors(a.u, b.u, x); o.u.addScaledVector(o.t, -o.u.dot(o.t)).normalize(); o.i = i; return o; }
}
