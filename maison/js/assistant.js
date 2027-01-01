// Exécute les intentions et formule la réponse. « app » est fourni par main.js.
import { comprendre } from './comprendre.js';
import { meteo, trajet, lienTrajet, encyclopedie, RADIOS, chercheRadios, cherchePodcasts, episodes, CIEL } from './services.js';
import { norm, JOURS, MOIS, quand, dureeMots, heure, jourCle, ajouteJours } from './outils.js';
import { MODES, decris } from './modele.js';

const ET = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l.at(-1);
const nb = v => String(v).replace('.', ',');
export function phraseEtat(d) {
  const s = d.s;
  if (!d.dispo) return `${d.nom} ne répond pas`;
  switch (d.type) {
    case 'volet': return `${d.nom} : ${s.pos === 0 ? 'fermé' : s.pos === 100 ? 'ouvert' : `ouvert à ${s.pos} %`}`;
    case 'serrure': return `${d.nom} : ${s.ferme ? 'verrouillée' : 'déverrouillée'}`;
    case 'thermostat': return `${d.nom} : ${s.temp != null ? nb(s.temp) + ' °C, ' : ''}${s.mode === 'off' ? 'arrêté' : `réglé sur ${nb(s.cible)} °C (${MODES[s.mode].toLowerCase()})`}`;
    case 'capteur': return `${d.nom} : ${typeof s.val === 'boolean' ? (s.val ? ({ porte: 'ouvert' }[s.sorte] || 'détection') : ({ porte: 'fermé' }[s.sorte] || 'rien à signaler')) : nb(s.val) + ' ' + s.unite}`;
    case 'lumiere': return `${d.nom} : ${s.on ? `allumée${d.caps && !d.caps.includes('bri') ? '' : ` à ${s.bri} %`}` : 'éteinte'}`;
    case 'media': return `${d.nom} : ${s.lecture ? `lit ${s.titre || 'un média'}` : s.titre ? 'en pause' : 'rien en lecture'}`;
    default: return `${d.nom} : ${s.on ? 'en marche' : 'à l’arrêt'}`;
  }
}
export function resumeMeteo(m, decal = 0, ville = '') {
  const j = m.jours[decal]; if (!j) return 'Pas de prévision pour ce jour.';
  const p = j.pluie >= 30 ? ` Risque de pluie : ${j.pluie} %.` : '';
  return decal ? `Demain${ville ? ' à ' + ville : ''} : ${CIEL(j.code)[1]}, de ${Math.round(j.min)} à ${Math.round(j.max)} °C.${p}`
    : `À ${ville || 'la maison'}, il fait ${Math.round(m.ici.temp)} °C, ${CIEL(m.ici.code)[1]}. Entre ${Math.round(j.min)} et ${Math.round(j.max)} °C aujourd’hui.${p}`;
}

export async function repondre(app, phrase) {
  const rep = [];
  for (const i of comprendre(app.etat, phrase)) {
    try { rep.push(await faire(app, i)); } catch (e) { rep.push({ texte: e.message, echec: true }); }
  }
  if (!rep.length) return { texte: 'Je n’ai rien entendu.' };
  return { texte: rep.map(r => r.texte).join(' '), lien: rep.find(r => r.lien)?.lien, confirme: rep.find(r => r.confirme)?.confirme };
}

async function faire(app, i) {
  const e = app.etat, T = (texte, x) => ({ texte, ...x });
  switch (i.k) {
    case 'appareils': {
      const l = i.ids.map(id => e.appareils.find(d => d.id === id));
      if (i.patch.ferme === false) return T(`Confirme à l’écran pour déverrouiller ${l[0].nom}.`, { confirme: { texte: `Déverrouiller ${l[0].nom} ?`, op: 'appareil.regler', args: { id: l[0].id, patch: i.patch } } });
      const ok = [], rate = [];
      for (const d of l) {
        const patch = i.delta ? { [i.delta.prop]: Math.max(1, d.s[i.delta.prop] + i.delta.v) } : i.patch;
        try { await app.agir('appareil.regler', { id: d.id, patch }, true); ok.push([d, patch]); } catch (x) { rate.push(x.message); }
      }
      if (!ok.length) throw new Error(rate[0]);
      const t = ok.length <= 2 ? ET(ok.map(([d, p]) => decris(d, p))) : `C’est fait pour ${ok.length} appareils`;
      return T(t + '.' + (rate.length ? ' ' + rate.join(' ') : ''));
    }
    case 'introuvable': return T('Je ne trouve pas cet appareil. Vérifie son nom dans l’onglet Maison.');
    case 'ambiance': await app.agir('ambiance.lancer', { id: i.id }, true); return T(`${i.nom}, c’est lancé.`);
    case 'routine': await app.agir('routine.lancer', { id: i.id }, true); return T(`Routine ${i.nom} lancée.`);
    case 'temp': {
      const l = e.appareils.filter(d => (!i.piece || d.piece === i.piece) && ((d.type === 'thermostat' && d.s.temp != null) || (d.type === 'capteur' && d.s.sorte === 'temp')));
      if (!l.length) return T(`Aucun capteur de température ${i.nom ? 'dans cette pièce : ' + i.nom : 'dans la maison'}.`);
      const v = l.map(d => d.s.temp ?? d.s.val); return T(`${i.nom || 'Dans la maison'} : ${nb(Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10)} °C.`);
    }
    case 'etat': {
      const l = i.ids.map(id => e.appareils.find(d => d.id === id));
      if (i.allumees) { const a = l.filter(d => d.s.on); return T(a.length ? `Allumées : ${ET(a.map(d => d.nom))}.` : 'Toutes les lumières sont éteintes.'); }
      return T(l.slice(0, 5).map(phraseEtat).join('. ') + '.');
    }
    case 'minuteur': await app.agir('minuteur.ajouter', i, true); return T(`Minuteur de ${dureeMots(i.s)}${i.nom ? ` « ${i.nom} »` : ''}, c’est parti.`);
    case 'minuteur-stop': { const n = e.minuteurs.length; await app.agir('minuteur.suppr', {}, true); return T(n ? 'Minuteur annulé.' : 'Aucun minuteur en cours.'); }
    case 'minuteur-reste': return T(e.minuteurs.length ? e.minuteurs.map(m => `${m.nom || 'Minuteur'} : encore ${dureeMots((m.fin - Date.now()) / 1000)}`).join('. ') + '.' : 'Aucun minuteur en cours.');
    case 'reveil': await app.agir('reveil.garder', i, true); return T(`Réveil réglé à ${i.at.replace(':', ' h ')}${i.jours.length === 7 ? ', tous les jours' : i.jours.length ? `, ${ET(i.jours.map(j => JOURS[j]))}` : ''}.`);
    case 'reveil-stop': for (const r of [...e.reveils]) if (r.actif) await app.agir('reveil.garder', { ...r, actif: false }, true); return T('Les réveils sont désactivés.');
    case 'reveil-liste': { const l = e.reveils.filter(r => r.actif); return T(l.length ? `Réveils actifs : ${ET(l.map(r => r.at.replace(':', ' h ')))}.` : 'Aucun réveil actif. Dis par exemple « réveille-moi à 7 h ».'); }
    case 'rappel': await app.agir('rappel.ajouter', { ...i, texte: i.texte[0].toUpperCase() + i.texte.slice(1) }, true); return T(`C’est noté : ${i.texte}, ${quand(i.t)}.`);
    case 'rappel-liste': return T(e.rappels.length ? e.rappels.slice(0, 5).map(r => `${r.texte}, ${quand(r.t)}`).join('. ') + '.' : 'Aucun rappel prévu.');
    case 'liste-ajout': await app.agir('item.ajouter', { liste: i.liste, t: i.items }, true); return T(`Ajouté à ${e.listes.find(l => l.id === i.liste)?.nom || 'la liste'} : ${ET(i.items)}.`);
    case 'liste-lire': { const l = e.listes.find(x => x.id === i.liste), r = l?.items.filter(x => !x.ok) || []; return T(!l ? 'Aucune liste pour l’instant.' : r.length ? `${l.nom} : ${ET(r.map(x => x.t))}.` : `La liste ${l.nom} est vide.`); }
    case 'agenda-ajout': await app.agir('agenda.ajouter', { ...i, titre: i.titre[0].toUpperCase() + i.titre.slice(1) }, true); return T(`Ajouté à l’agenda : ${i.titre}, ${quand(i.t)}.`);
    case 'agenda-lire': { const j = jourCle(ajouteJours(new Date(), i.decal)), l = e.agenda.filter(x => jourCle(new Date(x.t)) === j), n = ['aujourd’hui', 'demain', 'après-demain'][i.decal]; return T(l.length ? `${n[0].toUpperCase() + n.slice(1)} : ${ET(l.map(x => x.titre + (x.jour ? '' : ` à ${heure(new Date(x.t)).replace(':', ' h ')}`)))}.` : `Rien de prévu ${n}.`); }
    case 'diffuser': await app.agir('diffuser', i, true); return T('Message diffusé.');
    case 'meteo': { const m = await app.meteo(); if (i.pluie) { const p = m.jours[i.decal].pluie; return T(`Risque de pluie ou de neige ${i.decal ? 'demain' : 'aujourd’hui'} : ${p} %.${p >= 50 ? ' Prends un parapluie.' : ''}`); } return T(resumeMeteo(m, i.decal, e.maison.ville)); }
    case 'trafic': {
      if (!i.lieu) return T(e.maison.lieux.length ? `Vers où ? Je connais ${ET(e.maison.lieux.map(l => l.nom))}.` : 'Ajoute d’abord une destination (Travail, École…) dans l’onglet Quotidien.');
      const r = await trajet(e.maison, i.lieu, app.local.tomtom);
      return T(`${i.lieu.nom} : ${dureeMots(Math.round(r.s / 60) * 60)} en voiture${r.reel ? (r.retard > 60 ? `, dont ${dureeMots(Math.round(r.retard / 60) * 60)} de bouchons` : ', circulation fluide') : ' hors trafic'}.`, { lien: { url: lienTrajet(e.maison, i.lieu), texte: 'Trafic en direct dans Google Maps' } });
    }
    case 'heure': return T(`Il est ${heure().replace(':', ' h ')}.`);
    case 'date': { const d = new Date(); return T(`Nous sommes ${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}.`); }
    case 'calcul': return T(`Ça fait ${nb(i.r)}.`);
    case 'lecture': await app.lectureGlobale(i.lecture); return T(i.lecture ? 'Lecture.' : 'En pause.');
    case 'volume': return T(await app.volumeGlobal(i));
    case 'jouer': {
      const q = norm(i.quoi), connus = [...e.radios, ...RADIOS]; let m;
      if (!i.podcast) m = /^(musique|de la musique|radio|la radio|son)$/.test(q) ? connus.find(r => r.titre === 'FIP') : connus.find(r => norm(r.titre) === q || norm(r.titre).replace(/ /g, '') === q.replace(/ /g, ''));
      if (!m && i.podcast) { const p = (await cherchePodcasts(i.quoi))[0]; m = p && (await episodes(p.id))[0]; }
      if (!m && !i.podcast) m = (await chercheRadios(i.quoi))[0];
      if (!m) return T(`Je ne trouve pas « ${i.quoi} ».`);
      await app.jouer(m, i.ids.length ? i.ids : null); return T(`Voici ${m.titre}.`);
    }
    case 'preciser': return T(i.texte);
    case 'aide': return T('Demande-moi par exemple : « éteins le salon », « chauffage à 20 degrés », « minuteur 10 minutes », « rappelle-moi d’appeler Paul demain à 18 h », « mets FIP dans la cuisine » ou « quel temps demain ? ».');
    default: {
      const q = String(i.texte || '').trim(), chercher = { url: 'https://www.google.com/search?q=' + encodeURIComponent(q), texte: 'Chercher sur le web' };
      // Seules les vraies questions partent vers Wikipédia.
      if (/^(qui|que|qu|quoi|quel|quelle|quels|quelles|ou|quand|pourquoi|comment|combien|c est quoi|definition|parle moi|est ce)\b/.test(norm(q))) {
        const r = await encyclopedie(q).catch(() => null);
        if (r) return T(`D’après Wikipédia (${r.titre}) : ${r.texte}`, { lien: { url: r.lien, texte: 'Lire l’article' } });
        return T('Je n’ai pas la réponse.', { lien: chercher });
      }
      return T('Je n’ai pas compris. Dis « aide » pour voir des exemples.', { lien: chercher });
    }
  }
}
