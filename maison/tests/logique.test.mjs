import test from 'node:test';
import assert from 'node:assert/strict';
import { etatDemo, executer, vuePour, nettoie } from '../js/modele.js';
import { comprendre, chiffres, calcule } from '../js/comprendre.js';
import { soleil, franchie, duesEtat, duesHeure, habitudes } from '../js/routines.js';
import { depuisHA, versHA, adresseWS } from '../js/ha.js';
import { lisICS, ecrisICS } from '../js/services.js';

const E = etatDemo(), now = new Date(2027, 0, 1, 15, 0); // vendredi
const I = p => comprendre(E, p, now);
const ids = (p, attendu, patch) => { const [i] = I(p); assert.equal(i.k, 'appareils', `${p} → ${JSON.stringify(i)}`); assert.deepEqual([...i.ids].sort(), [...attendu].sort(), p); if (patch) assert.deepEqual(i.patch, patch, p); };

test('nombres en lettres', () => {
  assert.equal(chiffres('dix neuf'), '19'); assert.equal(chiffres('quatre vingt dix'), '90'); assert.equal(chiffres('vingt et un'), '21');
  assert.equal(chiffres('soixante dix'), '70'); assert.equal(chiffres('une lampe'), 'une lampe'); assert.equal(chiffres('deux cents'), '200');
});
test('commandes d’appareils', () => {
  ids('Allume la lumière du salon', ['plafonnier', 'lampadaire'], { on: true });
  ids('éteins le salon', ['plafonnier', 'lampadaire'], { on: false });
  ids('Éteins la guirlande', ['guirlande'], { on: false });
  ids('mets le lampadaire à 40 %', ['lampadaire'], { on: true, bri: 40 });
  ids('mets le lampadaire en bleu', ['lampadaire'], { on: true, couleur: '#2f6bff' });
  ids('ferme les volets', ['voletsalon', 'voletchambre'], { pos: 0 });
  ids('ouvre le volet de la chambre à moitié', ['voletchambre'], { pos: 50 });
  ids('règle le chauffage à dix-neuf degrés et demi', ['thermo'], { cible: 19.5 });
  ids('verrouille la porte', ['porte'], { ferme: true });
  ids("déverrouille la porte d'entrée", ['porte'], { ferme: false });
  ids('allume la cafetière', ['cafetiere'], { on: true });
  ids('allume la veilleuse', ['lenfants'], { on: true });
  ids('éteins la télé', ['tele'], { on: false });
  assert.deepEqual(I("j'ai froid")[0].delta, { prop: 'cible', v: 1 });
  assert.deepEqual(I('baisse le chauffage de 2 degrés')[0].delta, { prop: 'cible', v: -2 });
  assert.equal(I('allume le sauna')[0].k, 'introuvable');
});
test('deux commandes dans une phrase', () => {
  const r = I('Éteins le salon et ferme les volets'); assert.equal(r.length, 2);
  assert.deepEqual(r[0].patch, { on: false }); assert.deepEqual(r[1].patch, { pos: 0 });
});
test('quotidien', () => {
  assert.deepEqual(I('mets un minuteur de 10 minutes pour les pâtes')[0], { k: 'minuteur', s: 600, nom: 'pâtes' });
  assert.equal(I("minuteur d'une heure et demie")[0].s, 5400);
  assert.equal(I('minuteur de une minute trente')[0].s, 90);
  assert.deepEqual(I('réveille-moi à 7h30 en semaine')[0], { k: 'reveil', at: '07:30', jours: [1, 2, 3, 4, 5] });
  const r = I("rappelle-moi de sortir les poubelles demain à 20 h")[0];
  assert.equal(r.texte, 'sortir les poubelles'); assert.equal(r.t, +new Date(2027, 0, 2, 20, 0));
  assert.equal(I('rappelle-moi d’appeler Paul dans 20 minutes')[0].t, +now + 1200e3);
  assert.equal(I('rappelle-moi d’appeler Paul dans 20 minutes')[0].texte, 'appeler Paul');
  assert.deepEqual(I('ajoute du beurre et des œufs à la liste de courses')[0], { k: 'liste-ajout', liste: 'courses', items: ['beurre', 'œufs'] });
  const a = I('ajoute un rendez-vous chez le dentiste mardi à 14h')[0]; assert.equal(a.titre, 'dentiste'); assert.equal(a.t, +new Date(2027, 0, 5, 14));
  assert.equal(I("Qu'est-ce que j'ai de prévu demain ?")[0].decal, 1);
  assert.equal(I('Quel temps fera-t-il demain ?')[0].k, 'meteo'); assert.equal(I('à table')[0].k, 'inconnu');
  assert.deepEqual(I('diffuse à table')[0], { k: 'diffuser', texte: 'à table' });
  assert.equal(I('combien font 12 fois 7')[0].r, 84); assert.equal(calcule('15 % de 80'), 12); assert.equal(calcule('alert(1)'), null);
  assert.equal(I('Qui est Marie Curie ?')[0].k, 'inconnu');
});
test('musique, états, ambiances', () => {
  assert.deepEqual(I('mets France Inter dans la cuisine')[0], { k: 'jouer', quoi: 'france inter', podcast: false, ids: ['encuisine'] });
  assert.equal(I('mets fip partout')[0].ids.length, 2);
  assert.equal(I('pause')[0].k, 'lecture'); assert.equal(I('monte le son')[0].delta, 15); assert.equal(I('volume à 30')[0].vol, 30);
  assert.equal(I('Quelle est la température dans la chambre ?')[0].piece, 'chambre');
  assert.equal(I('température dans la chambre')[0].k, 'temp');
  assert.equal(I("rappelle-moi d'acheter l'écran à 18h")[0].texte, "acheter l'écran");
  assert.deepEqual(I('est-ce que la porte est fermée ?')[0].ids, ['porte']);
  assert.equal(I('bonne nuit')[0].id, 'nuit'); assert.equal(I('lance soirée film')[0].id, 'film');
});
test('droits et nettoyage', () => {
  const e = etatDemo(), inv = { role: 'invite', qui: 'X' };
  assert.throws(() => executer(e, 'appareil.regler', { id: 'porte', patch: { ferme: false } }, inv));
  assert.throws(() => executer(e, 'ambiance.lancer', { id: 'nuit' }, inv));
  assert.throws(() => executer(e, 'invitation.creer', { role: 'admin' }, { role: 'membre' }));
  assert.throws(() => executer(e, 'constructor', {}));
  executer(e, 'appareil.regler', { id: 'plafonnier', patch: { on: false, pirate: 1, bri: 9999 } }, inv);
  assert.equal(e.appareils[0].s.on, false); assert.equal(e.appareils[0].s.bri, 100); assert.equal(e.appareils[0].s.pirate, undefined);
  const v = vuePour(e, 'invite'); assert.ok(!v.appareils.some(d => d.type === 'camera')); assert.deepEqual(v.listes, []);
  assert.deepEqual(nettoie('lumiere', { couleur: 'red;background:url(x)' }), {});
  assert.throws(() => executer(e, 'routine.garder', { declencheurs: [{ k: 'heure', at: '08:00' }], actions: [{ k: 'appareil', id: 'porte', patch: { ferme: false } }] }), /déverrouiller/);
  assert.throws(() => executer(e, 'media.jouer', { cibles: ['ici'], media: { url: 'javascript:alert(1)' } }));
});
test('soleil à Paris le 21 juin et le 21 décembre', () => {
  const min = d => d.getUTCHours() * 60 + d.getUTCMinutes();
  const ete = soleil(new Date(2026, 5, 21), 48.8566, 2.3522), hiv = soleil(new Date(2026, 11, 21), 48.8566, 2.3522);
  assert.ok(Math.abs(min(ete.lever) - (3 * 60 + 47)) < 4); assert.ok(Math.abs(min(ete.coucher) - (19 * 60 + 58)) < 4);
  assert.ok(Math.abs(min(hiv.lever) - (7 * 60 + 41)) < 4); assert.ok(Math.abs(min(hiv.coucher) - (15 * 60 + 56)) < 4);
});
test('déclenchements', () => {
  const d = (h, m, s = 0, j = 1) => new Date(2027, 0, j, h, m, s);
  assert.ok(franchie('07:00', [], d(6, 59, 59), d(7, 0))); assert.ok(!franchie('07:00', [], d(7, 0), d(7, 0, 1)));
  assert.ok(franchie('00:00', [6], d(23, 59, 50), d(0, 0, 5, 2))); assert.ok(!franchie('07:00', [1], d(6, 59), d(7, 1)));
  const e = etatDemo(); e.routines[1].active = true;
  assert.deepEqual(duesHeure(e, d(6, 59, 59), d(7, 0)).map(r => r.id), ['rmatin']);
  assert.equal(duesEtat(e, 'mouvement', { val: false }, { val: true }, d(22, 0)).length, 1);
  assert.equal(duesEtat(e, 'mouvement', { val: false }, { val: true }, d(12, 0)).length, 0);
  assert.equal(duesEtat(e, 'mouvement', { val: true }, { val: true }, d(22, 0)).length, 0);
});
test('habitudes', () => {
  const e = etatDemo(); e.journal = [4, 5, 6].map(j => ({ t: +new Date(2027, 0, j, 18, 30 + j), id: 'plafonnier', patch: { on: true } }));
  const [h] = habitudes(e); assert.equal(h.at, '18:35'); assert.deepEqual(h.jours, [1, 2, 3, 4, 5]);
});
test('traduction Home Assistant', () => {
  const l = depuisHA({ entity_id: 'light.a', state: 'on', attributes: { brightness: 128, supported_color_modes: ['color_temp', 'hs'], color_mode: 'hs', rgb_color: [255, 0, 16], friendly_name: 'L' } });
  assert.equal(l.s.bri, 50); assert.equal(l.s.couleur, '#ff0010');
  assert.deepEqual(versHA(l, { on: true, bri: 30 })[0], { domain: 'light', service: 'turn_on', service_data: { brightness_pct: 30 }, target: { entity_id: 'light.a' } });
  const c = depuisHA({ entity_id: 'climate.nest', state: 'heat', attributes: { current_temperature: 19.3, temperature: 20, hvac_modes: ['heat', 'off'] } });
  assert.equal(c.s.mode, 'chauffe'); assert.equal(versHA(c, { cible: 21 })[0].service, 'set_temperature');
  assert.equal(versHA({ id: 'lock.p', type: 'serrure' }, { ferme: true })[0].service, 'lock');
  assert.equal(depuisHA({ entity_id: 'sensor.x', state: '3', attributes: {} }), null);
  assert.equal(adresseWS('homeassistant.local:8123').ws, 'ws://homeassistant.local:8123/api/websocket');
});
test('agenda ics aller-retour', () => {
  const ev = { id: 'x', titre: 'Dentiste, rue A; B', t: +new Date(2027, 0, 5, 14), lieu: 'Lyon' };
  const [r] = lisICS(ecrisICS([ev])); assert.equal(r.titre, ev.titre); assert.equal(r.t, ev.t); assert.equal(r.lieu, 'Lyon');
});
