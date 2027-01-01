// Ma Maison — petit serveur qui tourne sur le PC et parle aux prises et lampes du réseau local.
// Aucune dépendance : il suffit de Node.js. Accessible uniquement depuis ce PC.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Maison, ACTIONS } from '../coeur.js';
import { pilotes, definirCompteTapo } from './pilotes.js';
import { chercher, identifier, ipLocale } from './recherche.js';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.MAISON_PORT) || 8787;
const ADRESSE = `http://localhost:${PORT}/`;
// Réglages et mots de passe hors du dossier du site, pour ne jamais être publiés sur GitHub.
const DOSSIER = process.env.MAISON_DONNEES || path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'MaMaison');
const FICHIER = path.join(DOSSIER, 'maison.json');

function charger() {
  let t;
  try { t = fs.readFileSync(FICHIER, 'utf8'); } catch { return {}; }
  try { return JSON.parse(t); } catch {
    fs.renameSync(FICHIER, `${FICHIER}.abime-${Date.now()}`); // on garde l'ancien fichier au lieu de l'écraser
    return {};
  }
}
function sauver(config) {
  fs.mkdirSync(DOSSIER, { recursive: true });
  fs.writeFileSync(`${FICHIER}.tmp`, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(`${FICHIER}.tmp`, FICHIER);
}

const maison = new Maison({ config: charger(), pilotes, sauver });
const comptes = (maison.config.comptes ??= { tapo: null, hue: {} });
definirCompteTapo(comptes.tapo);

let trouves = [];
let rechercheEnCours = null;
const resume = () => trouves.map((d, n) => ({
  n, type: d.type, ip: d.ip, nom: d.nom, genre: d.genre, besoin: d.besoin, bloque: d.bloque, message: d.message,
  deja: maison.config.appareils.some((x) => x.type === d.type && x.ip === d.ip && x.voie === d.voie),
}));
// Remplace les appareils « à débloquer » d'une adresse par ce qu'on y voit maintenant.
async function reidentifier(type) {
  const ips = [...new Set(trouves.filter((d) => d.type === type && d.besoin).map((d) => d.ip))];
  const neufs = (await Promise.all(ips.map((ip) => pilotes[type].identifier(ip, { comptes }).catch(() => [])))).flat();
  trouves = [...trouves.filter((d) => !(d.type === type && d.besoin)), ...neufs.filter(Boolean)];
  return resume();
}

const actions = {
  async chercher() {
    rechercheEnCours ??= chercher(comptes).finally(() => { rechercheEnCours = null; });
    trouves = await rechercheEnCours;
    return resume();
  },
  async chercherAdresse({ ip }) {
    if (!ipLocale(ip)) throw new Error('Adresse invalide : elle ressemble à 192.168.1.42');
    const r = await identifier(ip, comptes);
    if (!r.length) throw new Error('Aucun appareil reconnu à cette adresse');
    trouves = [...trouves.filter((d) => d.ip !== ip), ...r];
    return resume();
  },
  async ajouterTrouves({ numeros, piece }) {
    const choisis = trouves.filter((d, n) => numeros?.includes(n) && !d.besoin && !d.bloque);
    const n = maison.ajouter(choisis.map((d) => ({ ...d, piece })));
    await maison.actualiser(true);
    return n;
  },
  async compteTapo({ email, motdepasse }) {
    if (!email || !motdepasse) throw new Error('Il faut l’e-mail et le mot de passe');
    comptes.tapo = { email: String(email).trim(), motdepasse: String(motdepasse) };
    definirCompteTapo(comptes.tapo);
    const r = await reidentifier('tapo');
    const rate = r.find((d) => d.type === 'tapo' && d.besoin);
    if (rate) { comptes.tapo = null; definirCompteTapo(null); maison.sauver(); throw new Error(rate.message ?? 'Connexion refusée'); }
    maison.sauver();
    return r;
  },
  async lierHue({ n }) {
    const pont = trouves[n];
    if (pont?.besoin !== 'hue') throw new Error('Pont introuvable, relance la recherche');
    comptes.hue[pont.pont] = await pilotes.hue.lier(pont.ip, pont.port);
    maison.sauver();
    return reidentifier('hue');
  },
};
for (const a of ACTIONS) actions[a] = (x) => maison[a](x);

const FICHIERS = { '/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/coeur.js': ['coeur.js', 'text/javascript'] };
const HOTES = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);

function lireCorps(req) {
  return new Promise((ok, non) => {
    let t = '';
    req.setEncoding('utf8');
    req.on('data', (b) => { t += b; if (t.length > 1e5) { non(new Error('Demande trop grosse')); req.destroy(); } });
    req.on('end', () => { try { ok(JSON.parse(t || '{}') ?? {}); } catch { non(new Error('Demande illisible')); } });
    req.on('error', non);
  });
}

const serveur = http.createServer(async (req, rep) => {
  const envoyer = (code, v) => { rep.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); rep.end(JSON.stringify(v)); };
  // Empêche un site web quelconque de commander la maison à travers le navigateur.
  const origine = req.headers.origin;
  if (!HOTES.has(req.headers.host) || (origine && !HOTES.has(origine.replace(/^http:\/\//, '')))) return envoyer(403, { erreur: 'Interdit' });
  const url = req.url.split('?')[0];
  try {
    if (req.method === 'GET' && Object.hasOwn(FICHIERS, url)) {
      const [f, mime] = FICHIERS[url];
      const contenu = fs.readFileSync(path.join(RACINE, f));
      rep.writeHead(200, { 'Content-Type': `${mime}; charset=utf-8`, 'Cache-Control': 'no-cache', 'X-Frame-Options': 'DENY' });
      return rep.end(contenu);
    }
    if (req.method === 'GET' && url === '/api/etat') {
      maison.actualiser(); // en arrière-plan : la prochaine demande aura le résultat
      return envoyer(200, { maMaison: true, ...maison.etat() });
    }
    const nom = url.startsWith('/api/') && url.slice(5);
    if (req.method === 'POST' && nom && Object.hasOwn(actions, nom)) {
      if (!/^application\/json/.test(req.headers['content-type'] ?? '')) return envoyer(415, { erreur: 'JSON attendu' });
      const resultat = await actions[nom](await lireCorps(req));
      return envoyer(200, { resultat: resultat ?? null, etat: maison.etat() });
    }
    envoyer(404, { erreur: 'Introuvable' });
  } catch (e) {
    envoyer(400, { erreur: e.message, etat: maison.etat() });
  }
});

function ouvrir() {
  if (process.platform !== 'win32' || process.env.MAISON_SANS_NAVIGATEUR) return;
  spawn('explorer.exe', [ADRESSE], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
}

serveur.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  const deja = await fetch(`${ADRESSE}api/etat`).then((r) => r.json()).then((j) => j.maMaison, () => false);
  if (deja) { console.log('Ma Maison est déjà lancée, je rouvre la page.'); ouvrir(); process.exit(0); }
  console.error(`Le port ${PORT} est déjà pris par un autre programme.`);
  process.exit(1);
});
serveur.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Ma Maison est lancée : ${ADRESSE}\n  Laisse cette fenêtre ouverte (elle peut être réduite). Ferme-la pour tout arrêter.\n`);
  maison.actualiser(true);
  setInterval(() => maison.horloge(), 5000);
  ouvrir();
});
