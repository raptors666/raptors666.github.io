// Petites fonctions partagées, sans dépendance au navigateur (sauf alea).
export const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const deux = n => String(n).padStart(2, '0');
export const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/œ/g, 'oe').replace(/[’'`-]/g, ' ').replace(/[?!;"«»]/g, ' ').replace(/\s+/g, ' ').trim();
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function alea(n = 10) {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(b, x => abc[x % abc.length]).join('');
}
export const jourCle = (d = new Date()) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
export const heure = (d = new Date()) => `${deux(d.getHours())}:${deux(d.getMinutes())}`;
export const copie = o => JSON.parse(JSON.stringify(o));
export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const ajouteJours = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
export const duree = s => {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  return h ? `${h}:${deux(m)}:${deux(x)}` : `${m}:${deux(x)}`;
};
export const dureeMots = s => {
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60, r = [];
  if (h) r.push(`${h} heure${h > 1 ? 's' : ''}`);
  if (m) r.push(`${m} minute${m > 1 ? 's' : ''}`);
  if (x && !h) r.push(`${x} seconde${x > 1 ? 's' : ''}`);
  return r.join(' et ') || '0 seconde';
};
export const quand = t => {
  const d = new Date(t), j = jourCle(d), h = heure(d).replace(':', ' h ');
  if (j === jourCle()) return `aujourd'hui à ${h}`;
  if (j === jourCle(ajouteJours(new Date(), 1))) return `demain à ${h}`;
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} à ${h}`;
};
export const urlSure = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
