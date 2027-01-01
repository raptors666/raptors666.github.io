// Transforme une phrase en français en une ou plusieurs intentions. Aucun réseau ici.
import { norm, JOURS, ajouteJours } from './outils.js';

const UN = { zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100 };
const NBMOT = Object.keys(UN).join('|');
// « vingt et un » → 21, « soixante dix » → 70, « quatre vingt dix » → 90
export function chiffres(s) {
  return s.replace(new RegExp(`\\b(?:${NBMOT}|vingts|cents)\\b(?: (?:et (?=un\\b|une\\b|onze\\b))?(?:${NBMOT}|vingts|cents)\\b)*`, 'g'), (m, pos) => {
    const mots = m.split(' ').filter(x => x !== 'et');
    // « un » / « une » seuls restent des articles, sauf devant une unité.
    if (mots.length === 1 && /^une?$/.test(mots[0]) && !/^ (minute|heure|seconde|degre|fois|plus|moins)/.test(s.slice(pos + m.length))) return m;
    let t = 0;
    for (const w of mots) {
      const v = w === 'vingts' ? 20 : w === 'cents' ? 100 : UN[w];
      if (v === 20 && t === 4) t = 80; else if (v === 100 && t > 0) t *= 100; else t += v;
    }
    return String(t);
  });
}
const COULEURS = { rouge: '#ff3b30', vert: '#34c759', verte: '#34c759', bleu: '#2f6bff', bleue: '#2f6bff', violet: '#9b4dff', violette: '#9b4dff', rose: '#ff5fa2', orange: '#ff8a1f', jaune: '#ffd02f', turquoise: '#22d3c5' };
const TYPES_MOTS = [
  ['lumiere', /\b(lumieres?|lampes?|eclairages?|plafonniers?|spots?)\b/], ['volet', /\b(volets?|stores?|rideaux?|portail|garage)\b/],
  ['thermostat', /\b(chauffages?|thermostats?|clim|climatisation|temperature|radiateurs?)\b/], ['serrure', /\b(portes?|serrures?|verrous?)\b/],
  ['tele', /\b(teles?|televisions?|televiseurs?|tv)\b/], ['media', /\b(enceintes?|haut parleurs?|musique|son|volume)\b/],
  ['aspirateur', /\b(aspirateurs?|robots?|aspire)\b/], ['camera', /\bcameras?\b/], ['prise', /\bprises?\b/],
];
const VIDES = new Set('le la les l un une des du de d a au aux dans sur et en mon ma mes the s il te plait stp svp'.split(' '));
const mots = s => norm(s).split(' ').filter(w => w && !VIDES.has(w));
const racine = w => w.replace(/(s|x)$/, '');
const contient = (phrase, nom) => { const p = new Set(mots(phrase).map(racine)), n = mots(nom).map(racine); return n.length > 0 && n.every(w => p.has(w)); };

export const trouvePiece = (etat, t) => [...etat.pieces].filter(p => contient(t, p.nom)).sort((a, b) => b.nom.length - a.nom.length)[0] || null;
export function trouveAppareils(etat, t, types) {
  const ok = d => !types || types.includes(d.type), piece = trouvePiece(etat, t);
  let parNom = etat.appareils.filter(d => ok(d) && contient(t, d.nom));
  if (parNom.length) {
    const max = Math.max(...parNom.map(d => mots(d.nom).length));
    parNom = parNom.filter(d => mots(d.nom).length === max);
    // « les lumières » avec une lampe nommée « Lumière » : on garde le sens large.
    if (piece && parNom.some(d => d.piece === piece.id)) parNom = parNom.filter(d => d.piece === piece.id);
    if (!(max === 1 && TYPES_MOTS.some(([, re]) => re.test(mots(parNom[0].nom).join(' '))) && /\b(les|toutes|tous|tout)\b/.test(t))) return parNom;
  }
  const voulu = TYPES_MOTS.filter(([k, re]) => re.test(t) && (!types || types.includes(k))).map(([k]) => k);
  if (!voulu.length) return [];
  return etat.appareils.filter(d => voulu.includes(d.type) && (!piece || d.piece === piece.id));
}

/* ---------- dates et durées ---------- */
export function lisDuree(t) {
  let s = 0, vu = false;
  const u = { h: 3600, heure: 3600, heures: 3600, min: 60, minute: 60, minutes: 60, mn: 60, s: 1, sec: 1, seconde: 1, secondes: 1 };
  if (/\bdemi heure\b/.test(t) && !/\d+ heures? et demie?/.test(t)) return 1800;
  if (/\bquart d heure\b/.test(t)) return (/\b(3|trois) quarts? d heure/.test(t) ? 3 : 1) * 900;
  if (/\bquarts d heure\b/.test(t)) return 2700;
  for (const m of t.matchAll(/(\d+(?:[.,]\d+)?) ?(heures?|h|minutes?|min|mn|secondes?|sec|s)\b(?: et (demie?)\b)?(?: (\d+)\b(?! ?(?:h|m|s)))?/g)) {
    vu = true; const k = u[m[2]]; s += +m[1].replace(',', '.') * k; if (m[3]) s += k / 2; if (m[4]) s += +m[4] * k / 60;
  }
  return vu ? s : null;
}
export function lisHeure(t) {
  let m = t.match(/(?:\b(?:a|pour|vers|de) |^)(?:(\d{1,2}) ?(?:h|heures?|:) ?(\d{2}|et demie?|et quart|moins le quart|moins \d+)?|midi(?: et demie?)?|minuit)(?: (du matin|de l apres midi|du soir))?/);
  if (!m) m = t.match(/\b(\d{1,2}) ?(?:h|heures|:) ?(\d{2}|et demie?|et quart|moins le quart|moins \d+)?(?: (du matin|de l apres midi|du soir))?/);
  if (!m) return null;
  let h, mn = 0;
  if (/midi|minuit/.test(m[0]) && m[1] === undefined) { h = /minuit/.test(m[0]) ? 0 : 12; if (/demi/.test(m[0])) mn = 30; }
  else {
    h = +m[1]; const x = m[2] || '';
    if (/^\d+$/.test(x)) mn = +x; else if (/demi/.test(x)) mn = 30; else if (x === 'et quart') mn = 15;
    else if (/^moins/.test(x)) { mn = 60 - (x.includes('quart') ? 15 : +x.match(/\d+/)[0]); h -= 1; }
    if (/soir|apres midi/.test(m[3] || '') && h < 12) h += 12;
  }
  return h >= 0 && h < 24 && mn < 60 ? { h, mn, brut: m[0].trim() } : null;
}
export function lisMoment(t, now = new Date()) {
  const rel = t.match(/\bdans (.+)/);
  if (rel) { const s = lisDuree(rel[1]); if (s) return +now + s * 1000; }
  const h = lisHeure(t);
  let d = new Date(now), jour = false;
  if (/\bapres demain\b/.test(t)) { d = ajouteJours(d, 2); jour = true; } else if (/\bdemain\b/.test(t)) { d = ajouteJours(d, 1); jour = true; }
  else if (/\b(aujourd hui|ce soir|ce matin|cet apres midi)\b/.test(t)) jour = true;
  else { const i = JOURS.findIndex(j => new RegExp(`\\b${j}\\b`).test(t)); if (i >= 0) { d = ajouteJours(d, (i - d.getDay() + 7) % 7 || 7); jour = true; } }
  if (!h && !jour) return null;
  let hh = h?.h ?? (/soir/.test(t) ? 19 : 9);
  if (h && /\bce soir|demain soir\b/.test(t) && hh < 12) hh += 12;
  d.setHours(hh, h?.mn ?? 0, 0, 0);
  if (!jour && d <= now) d = ajouteJours(d, 1);
  return +d;
}
// Retire d'une phrase tout ce qui parle de date, pour garder l'objet du rappel.
const MOMENT = /\b(?:dans (?:une? )?(?:\d+ ?)?(?:demi heure|quart d heure|heures?|h|minutes?|min|secondes?)(?: et demie?)?(?: \d+(?: minutes?)?)?|apres demain|demain(?: matin| soir| apres midi)?|aujourd hui|ce soir|ce matin|cet apres midi|(?:a|vers|pour) (?:\d{1,2} ?(?:h|heures?|:) ?(?:\d{2}|et demie?|et quart|moins le quart)?|midi(?: et demie?)?|minuit)(?: du matin| du soir)?|(?:le |ce )?(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)?)(?= |$)/g;
const sansMoment = t => t.replace(MOMENT, ' ').replace(/\s+/g, ' ').trim();

export function calcule(t) {
  const x = t.replace(/\b(combien (font|fait)|calcule|ca fait combien|egale?|=)\b/g, ' ').replace(/\bdivise par\b/g, '/').replace(/\b(multiplie par|fois|x)\b/g, '*')
    .replace(/\bplus\b/g, '+').replace(/\bmoins\b/g, '-').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d+(?:\.\d+)?) ?(?:%|pour ?cent) de (\d)/g, '$1/100*$2').replace(/=/g, '').trim();
  if (!/^[\d\s.+\-*/()]+$/.test(x) || !/\d\s*[+\-*/]\s*[\d(]/.test(x)) return null;
  const j = x.match(/\d+(?:\.\d+)?|[+\-*/()]/g); let i = 0;
  const fact = () => { if (j[i] === '(') { i++; const v = expr(); i++; return v; } if (j[i] === '-') { i++; return -fact(); } return parseFloat(j[i++]); };
  const terme = () => { let v = fact(); while (j[i] === '*' || j[i] === '/') v = j[i++] === '*' ? v * fact() : v / fact(); return v; };
  const expr = () => { let v = terme(); while (j[i] === '+' || j[i] === '-') v = j[i++] === '+' ? v + terme() : v - terme(); return v; };
  const r = expr();
  return Number.isFinite(r) && i >= j.length ? Math.round(r * 1e6) / 1e6 : null;
}

/* ---------- intentions ---------- */
const VERBE = /^(allume|eteins|eteindre|allumer|ouvre|ferme|verrouille|deverrouille|mets|met|regle|baisse|monte|augmente|diminue|tamise|lance|demarre|arrete|coupe|active|desactive|ajoute|rappelle|reveille|diffuse|annonce|joue|passe)\b/;
// Rend aux mots libres (noms, rappels, messages) leurs accents et majuscules d'origine.
function accentue(frag, phrase) {
  const orig = String(phrase).replace(/[’'`]/g, "' ").split(/[\s,;!?"«»]+/).map(w => w.replace(/\.$/, '')).filter(Boolean), cles = orig.map(norm);
  const r = []; let i = 0;
  for (const w of frag.split(' ')) { let k = cles.indexOf(w, i); if (k < 0) k = cles.indexOf(w); if (k < 0) { r.push(w); continue; } r.push(orig[k]); i = k + 1; }
  return r.join(' ').replace(/' /g, "'");
}
export function comprendre(etat, phrase, now = new Date()) {
  return comprendreBrut(etat, phrase, now).map(i => {
    for (const k of ['nom', 'texte', 'titre']) if (['minuteur', 'rappel', 'agenda-ajout', 'diffuser'].includes(i.k) && i[k]) i[k] = accentue(i[k], phrase);
    if (i.items) i.items = i.items.map(x => accentue(x, phrase));
    return i;
  });
}
function comprendreBrut(etat, phrase, now) {
  const brut = chiffres(norm(phrase).replace(/^(?:(?:ok|dis|he|hey) )?maison(?:nee)?\b[ ,]*/, '').replace(/[.,]+( |$)/g, ' ').replace(/\b(s il (te|vous) plait|stp|svp|merci)\b/g, '').replace(/^(est ce que tu peux|peux tu|tu peux|je veux|je voudrais|j aimerais)\s+/, '').replace(/\s+/g, ' ').trim());
  if (!brut) return [];
  const direct = une(etat, brut, now, phrase);
  if (direct && direct.k !== 'appareils' && direct.k !== 'inconnu') return [direct];
  // « éteins le salon et ferme les volets » : chaque morceau commence par un verbe.
  const bouts = brut.split(/ (?:et puis|puis|et) (?=\w)/).reduce((l, b) => { VERBE.test(b) || !l.length ? l.push(b) : l[l.length - 1] += ' et ' + b; return l; }, []);
  if (bouts.length > 1) return bouts.map(b => une(etat, b, now, b));
  return [direct];
}

function une(etat, t, now, original) {
  const pour = (nomme, l) => l.find(x => contient(t, x.nom) && nomme);
  // Phrases choisies par le foyer : elles passent avant tout.
  for (const r of etat.routines) for (const d of r.declencheurs) if (r.active && d.k === 'phrase' && chiffres(norm(d.texte)) === t) return { k: 'routine', id: r.id, nom: r.nom };
  const amb = [...etat.ambiances].find(a => norm(a.nom) === t || (/\b(ambiance|scene|lance|active|mets|mode)\b/.test(t) && pour(true, [a])));
  if (amb) return { k: 'ambiance', id: amb.id, nom: amb.nom };
  const rout = /\b(routine|lance|demarre)\b/.test(t) && etat.routines.find(r => contient(t, r.nom));
  if (rout) return { k: 'routine', id: rout.id, nom: rout.nom };

  let m;
  if (/\b(minuteurs?|timer|compte a rebours)\b/.test(t) || (/^(mets|lance) (\d+) (minutes?|secondes?|heures?)$/.test(t))) {
    if (/\b(annule|arrete|supprime|stoppe?|enleve|coupe)\b/.test(t)) return { k: 'minuteur-stop' };
    const s = lisDuree(t);
    if (s) { const n = t.match(/\b(?:heures?|minutes?|secondes?|min|demie?) (?:pour|nomme|appele) (?:les? |la |l |mes |mon |ma )?(.+)$/); return { k: 'minuteur', s, nom: n ? n[1] : '' }; }
    return /\b(combien|reste|ou en est)\b/.test(t) ? { k: 'minuteur-reste' } : { k: 'preciser', texte: 'Pour combien de temps ? Dis par exemple « minuteur de 10 minutes ».' };
  }
  if (/\b(reveille|reveils?|alarme)\b/.test(t) && !/\b(ma liste)\b/.test(t)) {
    if (/\b(annule|supprime|enleve|desactive)\b/.test(t)) return { k: 'reveil-stop' };
    const h = lisHeure(t);
    if (!h) { const ts = /\bdans\b/.test(t) && lisMoment(t, now); return ts ? { k: 'rappel', texte: 'Réveil', t: ts } : { k: 'reveil-liste' }; }
    let js = [];
    if (/\b(en semaine|jours? de semaine|du lundi au vendredi)\b/.test(t)) js = [1, 2, 3, 4, 5]; else if (/\bweek ?end\b/.test(t)) js = [0, 6]; else if (/\btous les (jours|matins)\b/.test(t)) js = [0, 1, 2, 3, 4, 5, 6];
    else if (/\btous les\b/.test(t)) js = JOURS.flatMap((j, i) => new RegExp(`\\b${j}s?\\b`).test(t) ? [i] : []);
    // Une date précise (« demain », « samedi ») : réveil unique, rangé comme un rappel.
    if (!js.length && /\b(demain|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/.test(t)) return { k: 'rappel', texte: 'Réveil', t: lisMoment(t, now) };
    return { k: 'reveil', at: `${String(h.h).padStart(2, '0')}:${String(h.mn).padStart(2, '0')}`, jours: js };
  }
  if ((m = t.match(/\brappelle moi (?:de |d |que |qu )?(.*)/)) || (m = t.match(/\b(?:ajoute|cree|mets) un rappel (?:pour |de |d )?(.*)/))) {
    const quoi = sansMoment(m[1]).replace(/^(?:de |d |que |qu )/, ''), ts = lisMoment(t, now);
    if (!quoi) return { k: 'preciser', texte: 'Que dois-je te rappeler ?' };
    return ts ? { k: 'rappel', texte: quoi, t: ts } : { k: 'preciser', texte: `Quand ? Redis « rappelle-moi de ${quoi} » avec une heure, par exemple « à 18 h ».` };
  }
  if (/\bmes rappels\b/.test(t)) return { k: 'rappel-liste' };
  if ((m = t.match(/^(?:ajoute|mets|rajoute|note|inscris)r? (.+?) (?:a|sur|dans) (?:la |ma |notre )?liste(?: (?:de |des |du |d )?(.+))?$/))) {
    const l = m[2] && etat.listes.find(x => contient(m[2], x.nom));
    return { k: 'liste-ajout', liste: l?.id || etat.listes[0]?.id, items: m[1].split(/ et | , |, /).map(x => x.replace(/^(?:du |de la |de l |des |de |d |un |une |le |la |les |l )/, '').trim()).filter(Boolean) };
  }
  if (/\bliste\b/.test(t)) return { k: 'liste-lire', liste: (etat.listes.find(x => contient(t, x.nom)) || etat.listes[0])?.id };
  if ((m = t.match(/^(?:ajoute|mets|cree|note|prends?)r? (?:un |une |le |la )?(?:(?:rendez vous|rdv|evenement|reunion)\b ?)(.*)$/)) || (m = t.match(/^(?:ajoute|note) (.+) (?:a|dans|sur) (?:l |mon |notre )(?:agenda|calendrier).*$/))) {
    const ts = lisMoment(t, now), titre = sansMoment(m[1]).replace(/\b(?:dans|a|sur) (?:l |mon |notre )?(?:agenda|calendrier)\b/, '').replace(/^(?:chez |avec |pour |de |d )?(?:le |la |l )?/, '').trim();
    return ts ? { k: 'agenda-ajout', titre: titre || 'Rendez-vous', t: ts } : { k: 'preciser', texte: 'Quel jour et à quelle heure ?' };
  }
  if (/\b(agenda|calendrier|de prevu|rendez vous|mon programme|ma journee)\b/.test(t)) return { k: 'agenda-lire', decal: /\bapres demain\b/.test(t) ? 2 : /\bdemain\b/.test(t) ? 1 : 0 };
  if ((m = t.match(/^(?:diffuse|annonce|dis a tout le monde|previens tout le monde)(?: que| qu| a tous| a tout le monde)*(?: |$)(.*)/))) return m[1] ? { k: 'diffuser', texte: m[1] } : { k: 'preciser', texte: 'Quel message dois-je diffuser ?' };
  if (/\b(trafic|circulation|bouchons?|combien de temps (?:pour|il faut|faut il|je mets)|temps de trajet|trajet|itineraire)\b/.test(t)) {
    const l = etat.maison.lieux.find(x => contient(t, x.nom)); return { k: 'trafic', lieu: l || (etat.maison.lieux.length === 1 ? etat.maison.lieux[0] : null) };
  }
  if (/\b(meteo|quel temps|pleut|pleuvoir|pluie|parapluie|neige|neiger|temperature (?:dehors|exterieure)|fait il (?:chaud|froid|beau)|il fait combien dehors)\b/.test(t)) return { k: 'meteo', decal: /\bdemain\b/.test(t) ? 1 : 0, pluie: /pl(eu|ui)|neige/.test(t) };
  if (/\bquelle heure\b/.test(t)) return { k: 'heure' };
  if (/\b(quel jour|quelle date|on est le combien)\b/.test(t)) return { k: 'date' };
  const c = calcule(t); if (c !== null) return { k: 'calcul', r: c };
  if (/^(aide|que (sais|peux) tu faire|qu est ce que tu (sais|peux) faire)/.test(t)) return { k: 'aide' };

  /* musique */
  if (/^(pause|stop|arrete|coupe la musique|arrete la musique|mets (?:la musique )?en pause|silence|tais toi)$/.test(t) || /\b(arrete|coupe|pause)\b.*\b(musique|radio|lecture|podcast|son)\b/.test(t)) return { k: 'lecture', lecture: false };
  if (/^(reprends?|lecture|continue|remets? la musique)( la (lecture|musique))?$/.test(t)) return { k: 'lecture', lecture: true };
  if (/\b(volume|le son)\b/.test(t) && !/\btele\b/.test(t)) {
    const n = t.match(/(\d+)/), types = ['media', 'tele'];
    return { k: 'volume', ids: trouvePiece(etat, t) ? trouveAppareils(etat, t, types).map(d => d.id) : [], vol: n ? +n[1] : null, delta: n ? 0 : /\b(baisse|diminue|moins)\b/.test(t) ? -15 : 15 };
  }
  /* appareils */
  const q = interroge(etat, t); if (q) return q;
  const cmd = commande(etat, t); if (cmd) return cmd;
  if ((m = t.match(/^(?:mets|met|lance|joue|ecoute|passe)(?: moi)? (?:de |du |la |le |les )?(?:radio |podcast )?(.+)$/))) {
    const piece = trouvePiece(etat, m[1]), g = etat.groupes.find(x => contient(m[1], x.nom)), nomLieu = (g || piece)?.nom;
    let quoi = m[1];
    if (nomLieu) quoi = quoi.replace(new RegExp(` (?:dans |sur |a |en )?(?:le |la |les |l |toute la )?${norm(nomLieu)}$`), '').trim();
    const ids = g ? g.ids : piece ? etat.appareils.filter(d => d.type === 'media' && d.piece === piece.id).map(d => d.id) : [];
    return { k: 'jouer', quoi, podcast: /\bpodcast\b/.test(t), ids };
  }
  return { k: 'inconnu', texte: original };
}

function interroge(etat, t) {
  const question = /^(temperature|humidite|quelle?|il fait combien|combien|est ce que|est elle|y a t il|qu est ce|les? .* (est|sont) )|\b(est elle|est il|sont elles|sont ils|fait il)\b/.test(t) || /\?$/.test(t);
  if (!question) return null;
  const piece = trouvePiece(etat, t);
  if (/\b(temperature|fait il|il fait|degres)\b/.test(t) && (piece || /\b(maison|interieur|ici|dedans)\b/.test(t))) return { k: 'temp', piece: piece?.id || null, nom: piece?.nom };
  if (/\b(quelles?|y a t il|reste t il)\b.*\b(lumieres?|lampes?)\b/.test(t)) return { k: 'etat', ids: etat.appareils.filter(d => d.type === 'lumiere' && (!piece || d.piece === piece.id)).map(d => d.id), allumees: true };
  const l = trouveAppareils(etat, t);
  return l.length ? { k: 'etat', ids: l.map(d => d.id) } : null;
}

function commande(etat, t) {
  const A = (l, patch, extra) => l.length ? { k: 'appareils', ids: l.map(d => d.id), patch, ...extra } : { k: 'introuvable' };
  const piece = trouvePiece(etat, t), pct = t.match(/(\d+) ?(?:%|pour ?cent)/), deg = t.match(/(\d+(?:[.,]\d+)?)(?: ?(?:degres?|°c?))?(?: et (demie?))?/);
  const moitie = /\bmoitie\b/.test(t);
  if (/\bdeverrouille/.test(t)) return A(trouveAppareils(etat, t, ['serrure']).concat(/porte|serrure|verrou/.test(t) ? [] : etat.appareils.filter(d => d.type === 'serrure')), { ferme: false });
  if (/\bverrouille/.test(t)) return A(trouveAppareils(etat, t + ' porte', ['serrure']), { ferme: true });
  if (/^(ouvre|ferme|ouvrir|fermer|baisse|monte|leve|descends|mets|regle)/.test(t) && (trouveAppareils(etat, t, ['volet']).length || /\b(volets?|stores?)\b/.test(t))) {
    const l = trouveAppareils(etat, t, ['volet']);
    return A(l, { pos: pct ? +pct[1] : moitie ? 50 : /^(ferme|baisse|descends)/.test(t) ? 0 : 100 });
  }
  if (/^(ferme|ouvre)/.test(t) && /\b(portes?|serrures?)\b/.test(t)) return A(trouveAppareils(etat, t, ['serrure']), { ferme: /^ferme/.test(t) });
  if (/\b(chauffages?|thermostats?|clim|climatisation|temperature|radiateurs?|degres?)\b/.test(t) || /\b(chaud|froid)\b/.test(t)) {
    let l = trouveAppareils(etat, t, ['thermostat']); if (!l.length) l = etat.appareils.filter(d => d.type === 'thermostat');
    if (/^(eteins|coupe|arrete|desactive)/.test(t)) return A(l, { mode: 'off' });
    if (/^(allume|active|lance|demarre)/.test(t) && !deg) return A(l, { mode: /clim/.test(t) ? 'clim' : 'chauffe' });
    const d = /\b(baisse|diminue|moins|trop chaud|j ai chaud)\b/.test(t) ? -1 : /\b(augmente|monte|plus|froid)\b/.test(t) ? 1 : 0;
    if (deg && (!d || /\ba \d/.test(t))) return A(l, { cible: +deg[1].replace(',', '.') + (deg[2] ? 0.5 : 0) });
    if (d) return A(l, {}, { delta: { prop: 'cible', v: d * (deg ? +deg[1] : 1) } });
  }
  const coul = Object.keys(COULEURS).find(c => new RegExp(`\\b${c}s?\\b`).test(t));
  const lum = () => { const l = trouveAppareils(etat, t, ['lumiere']); return l.length ? l : piece ? etat.appareils.filter(d => d.type === 'lumiere' && d.piece === piece.id) : []; };
  if (/^(mets|regle|allume|passe|change|baisse|augmente|monte|diminue|tamise)/.test(t)) {
    const l = lum();
    if (l.length) {
      if (coul) return A(l, { on: true, couleur: COULEURS[coul] });
      if (/\bblanc chaud|lumiere chaude\b/.test(t)) return A(l, { on: true, ct: 2700, couleur: null });
      if (/\bblanc( froid)?\b/.test(t)) return A(l, { on: true, ct: /froid/.test(t) ? 6000 : 4000, couleur: null });
      if (pct || moitie || (deg && /\ba \d/.test(t))) return A(l, { on: true, bri: moitie ? 50 : +(pct || deg)[1] });
      if (/^tamise/.test(t)) return A(l, { on: true, bri: 20 });
      if (/^(baisse|diminue)/.test(t)) return A(l, {}, { delta: { prop: 'bri', v: -25 } });
      if (/^(augmente|monte)/.test(t)) return A(l, {}, { delta: { prop: 'bri', v: 25 } });
    }
  }
  const marche = /^(allume|active|demarre|lance|branche|passe l aspirateur)/.test(t), arret = /^(eteins|eteindre|coupe|arrete|desactive|debranche)/.test(t);
  if (marche || arret) {
    const on = !!marche, types = ['lumiere', 'prise', 'tele', 'aspirateur', 'camera'];
    if (/\b(tout|toute la maison)\b/.test(t) && !TYPES_MOTS.some(([, re]) => re.test(t))) return A(etat.appareils.filter(d => ['lumiere', ...(on ? [] : ['prise', 'tele'])].includes(d.type) && (!piece || d.piece === piece.id)), { on });
    const l = trouveAppareils(etat, t, types);
    if (l.length) return A(l, { on });
    if (piece) return A(etat.appareils.filter(d => d.type === 'lumiere' && d.piece === piece.id), { on });
    return /^(allume|eteins|eteindre)/.test(t) ? { k: 'introuvable' } : null;
  }
  return null;
}
