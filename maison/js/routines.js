// Moteur de routines : aucune dépendance à l'interface, tout est testable.
import { deux, jourCle } from './outils.js';

// Lever et coucher du soleil (équation du lever, précision de l'ordre de la minute).
export function soleil(date, lat, lon) {
  const rad = Math.PI / 180, j0 = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12) / 864e5 + 2440587.5;
  const n = Math.round(j0 - 2451545 + 0.0008), jm = n - lon / 360;
  const M = (357.5291 + 0.98560028 * jm) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const midi = 2451545 + jm + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const sd = Math.sin(L * rad) * Math.sin(23.44 * rad), cd = Math.cos(Math.asin(sd));
  const cw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * sd) / (Math.cos(lat * rad) * cd);
  if (cw > 1 || cw < -1) return { lever: null, coucher: null, jour: cw < -1 };
  const w = Math.acos(cw) / rad, versDate = jd => new Date((jd - 2440587.5) * 864e5);
  return { lever: versDate(midi - w / 360), coucher: versDate(midi + w / 360), jour: null };
}

const jourOk = (jours, d) => !jours?.length || jours.includes(d.getDay());
// Vrai si l'heure « HH:MM » a été franchie entre deux passages (avant exclu, apres inclus).
export function franchie(at, jours, avant, apres) {
  const [h, m] = at.split(':').map(Number);
  for (const base of [avant, apres]) {
    const d = new Date(base); d.setHours(h, m, 0, 0);
    if (d > avant && d <= apres && jourOk(jours, d)) return true;
  }
  return false;
}
export const compare = (v, cmp, ref) => cmp === '<' ? v < ref : cmp === '>' ? v > ref : v === ref;

export function conditionsOk(etat, conds, d = new Date()) {
  const h = `${deux(d.getHours())}:${deux(d.getMinutes())}`;
  return (conds || []).every(c => {
    if (c.k === 'entre') return c.de <= c.a ? h >= c.de && h < c.a : h >= c.de || h < c.a;
    const s = etat.appareils.find(x => x.id === c.id)?.s;
    return !!s && compare(s[c.prop], c.cmp, c.val);
  });
}
// Routines à lancer parce que le temps a passé.
export function duesHeure(etat, avant, apres) {
  return etat.routines.filter(r => r.active && r.declencheurs.some(d => {
    if (d.k === 'heure') return franchie(d.at, d.jours, avant, apres);
    if (d.k === 'soleil') {
      const t = soleil(apres, etat.maison.lat, etat.maison.lon)[d.ev];
      if (!t) return false;
      const x = new Date(+t + d.decal * 60000);
      return x > avant && x <= apres && jourOk(d.jours, x);
    }
    return false;
  }) && conditionsOk(etat, r.conditions, apres));
}
// Routines à lancer parce qu'un appareil vient de changer (front montant seulement).
export function duesEtat(etat, id, avant, apres, d = new Date()) {
  return etat.routines.filter(r => r.active && r.declencheurs.some(x =>
    x.k === 'etat' && x.id === id && avant[x.prop] !== apres[x.prop] && (x.prop === 'appui' || compare(apres[x.prop], x.cmp, x.val) && !compare(avant[x.prop], x.cmp, x.val))
  ) && conditionsOk(etat, r.conditions, d));
}

// Garde-fou : deux routines qui se relancent l'une l'autre sont coupées.
const passages = new Map();
export function emballee(id, t = Date.now()) {
  const p = (passages.get(id) || []).filter(x => t - x < 20000); p.push(t); passages.set(id, p);
  return p.length > 6;
}

// Habitudes : même commande, même quart d'heure (±20 min), au moins 3 jours différents.
export function habitudes(etat) {
  const par = new Map();
  for (const j of etat.journal) {
    if (!j.id || !j.patch || j.auto || j.patch.ferme === false) continue;
    const k = 'on' in j.patch ? { on: j.patch.on } : j.patch.pos === 0 || j.patch.pos === 100 ? { pos: j.patch.pos } : 'ferme' in j.patch ? { ferme: true } : null;
    if (!k) continue;
    const cle = j.id + JSON.stringify(k), d = new Date(j.t);
    if (!par.has(cle)) par.set(cle, { id: j.id, patch: k, l: [] });
    par.get(cle).l.push({ m: d.getHours() * 60 + d.getMinutes(), j: jourCle(d), dow: d.getDay() });
  }
  const res = [];
  for (const g of par.values()) {
    const app = etat.appareils.find(d => d.id === g.id);
    if (!app) continue;
    let mieux = null;
    for (const c of g.l) {
      const proches = g.l.filter(x => Math.abs(x.m - c.m) <= 20), n = new Set(proches.map(x => x.j)).size;
      if (n >= 3 && (!mieux || n > mieux.n)) mieux = { n, m: Math.round(proches.reduce((s, x) => s + x.m, 0) / proches.length / 5) * 5 % 1440, dows: new Set(proches.map(x => x.dow)) };
    }
    if (!mieux) continue;
    const deja = etat.routines.some(r => r.actions.some(a => a.id === g.id && Object.entries(g.patch).every(([k, v]) => a.patch?.[k] === v)) && r.declencheurs.some(d => d.k === 'heure'));
    if (deja) continue;
    const semaine = [...mieux.dows].every(d => d >= 1 && d <= 5);
    res.push({ id: g.id, patch: g.patch, n: mieux.n, at: `${deux(Math.floor(mieux.m / 60))}:${deux(mieux.m % 60)}`, jours: semaine ? [1, 2, 3, 4, 5] : [] });
  }
  return res.slice(0, 3);
}
