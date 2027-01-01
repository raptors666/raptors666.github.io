// Passerelle Home Assistant (API WebSocket officielle) : c'est elle qui parle aux vrais appareils
// Nest, Matter, Hue, Netatmo, Somfy… Les fonctions de traduction sont pures et testées.
import { borne } from './outils.js';

const VERS_TYPE = { light: 'lumiere', switch: 'prise', input_boolean: 'prise', climate: 'thermostat', cover: 'volet', lock: 'serrure', camera: 'camera', vacuum: 'aspirateur', media_player: 'media', sensor: 'capteur', binary_sensor: 'capteur', event: 'sonnette' };
const SORTES = { temperature: 'temp', humidity: 'hum', motion: 'mouvement', occupancy: 'mouvement', presence: 'mouvement', door: 'porte', window: 'porte', opening: 'porte', garage_door: 'porte', smoke: 'fumee', gas: 'fumee', carbon_monoxide: 'fumee', moisture: 'eau', power: 'watts', energy: 'kwh', carbon_dioxide: 'co2', battery: null };
const MODE_HA = { heat: 'chauffe', cool: 'clim', auto: 'auto', heat_cool: 'auto', off: 'off' };
const hex = ([r, g, b]) => '#' + [r, g, b].map(x => borne(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
const num = v => Number.isFinite(parseFloat(v)) ? Math.round(parseFloat(v) * 10) / 10 : null;

export function depuisHA(x, base = '') {
  const dom = x.entity_id.split('.')[0], a = x.attributes || {}, on = x.state === 'on';
  let type = VERS_TYPE[dom]; if (!type) return null;
  const dispo = x.state !== 'unavailable';
  let s, caps;
  switch (dom) {
    case 'light': {
      const m = a.supported_color_modes || [], coul = m.some(c => ['hs', 'rgb', 'xy', 'rgbw', 'rgbww'].includes(c)), ct = m.includes('color_temp');
      caps = [...(m.some(c => c !== 'onoff') ? ['bri'] : []), ...(ct ? ['ct'] : []), ...(coul ? ['couleur'] : [])];
      s = { on, bri: a.brightness != null ? Math.max(1, Math.round(a.brightness / 2.55)) : 100, ct: a.color_temp_kelvin || 2700, couleur: on && a.color_mode !== 'color_temp' && a.rgb_color && coul ? hex(a.rgb_color) : null };
      break;
    }
    case 'switch': case 'input_boolean': s = { on }; break;
    case 'climate': s = { temp: num(a.current_temperature), cible: num(a.temperature), mode: MODE_HA[x.state] || 'auto' }; caps = (a.hvac_modes || []).map(m => MODE_HA[m]).filter(Boolean); break;
    case 'cover': s = { pos: a.current_position ?? (x.state === 'closed' ? 0 : 100) }; caps = a.current_position != null ? ['pos'] : []; break;
    case 'lock': s = { ferme: x.state === 'locked' }; break;
    case 'camera': s = { on: x.state !== 'off', image: a.entity_picture ? base + a.entity_picture : '' }; break;
    case 'vacuum': s = { on: ['cleaning', 'on'].includes(x.state) }; break;
    case 'event': if (a.device_class !== 'doorbell') return null; s = { appui: Date.parse(x.state) || 0 }; break;
    case 'media_player':
      if (a.device_class === 'tv') type = 'tele';
      s = { on: !['off', 'standby', 'unavailable'].includes(x.state), lecture: x.state === 'playing', vol: a.volume_level != null ? Math.round(a.volume_level * 100) : 30, titre: [a.media_title, a.media_artist].filter(Boolean).join(' · ') };
      break;
    default: {
      const sorte = SORTES[a.device_class]; if (!sorte) return null;
      s = { val: dom === 'binary_sensor' ? on : num(x.state), unite: a.unit_of_measurement || '', sorte };
    }
  }
  return { id: x.entity_id, type, nom: a.friendly_name || x.entity_id, source: 'ha', dispo, caps, s };
}

// Une commande → les appels de service Home Assistant correspondants.
export function versHA(d, p) {
  const dom = d.id.split('.')[0], r = [], A = (service, data = {}, domaine = dom) => r.push({ domain: domaine, service, service_data: data, target: { entity_id: d.id } });
  switch (d.type) {
    case 'lumiere':
      if (p.on === false) A('turn_off');
      else { const x = {}; if (p.bri != null) x.brightness_pct = Math.round(p.bri); if (p.couleur) x.rgb_color = [1, 3, 5].map(i => parseInt(p.couleur.slice(i, i + 2), 16)); else if (p.ct != null) x.color_temp_kelvin = Math.round(p.ct); A('turn_on', x); }
      break;
    case 'prise': case 'camera': A(p.on ? 'turn_on' : 'turn_off'); break;
    case 'thermostat':
      if (p.mode) A('set_hvac_mode', { hvac_mode: { chauffe: 'heat', clim: 'cool', off: 'off', auto: d.autoHA || 'auto' }[p.mode] });
      if (p.cible != null) A('set_temperature', { temperature: p.cible });
      break;
    case 'volet': if (p.pos === 0) A('close_cover'); else if (p.pos === 100) A('open_cover'); else if (d.caps?.includes('pos')) A('set_cover_position', { position: Math.round(p.pos) }); else A(p.pos < 50 ? 'close_cover' : 'open_cover'); break;
    case 'serrure': A(p.ferme ? 'lock' : 'unlock'); break;
    case 'aspirateur': A(p.on ? 'start' : 'return_to_base'); break;
    case 'media': case 'tele':
      if ('on' in p) A(p.on ? 'turn_on' : 'turn_off');
      if ('lecture' in p) A(p.lecture ? 'media_play' : 'media_pause');
      if (p.vol != null) A('volume_set', { volume_level: p.vol / 100 });
  }
  return r;
}

export function adresseWS(url) {
  const u = new URL(/^https?:\/\//.test(url) ? url : 'http://' + url);
  return { base: u.origin, ws: u.origin.replace(/^http/, 'ws') + '/api/websocket' };
}

export class PontHA {
  constructor({ url, jeton, surAppareils, surAppareil, surStatut }) {
    Object.assign(this, { jeton, surAppareils, surAppareil, surStatut, n: 1, attente: new Map(), essais: 0, fini: false, auth: false });
    Object.assign(this, adresseWS(url));
  }
  ouvre() {
    this.surStatut('connexion');
    let ws;
    try { ws = this.sock = new WebSocket(this.ws); } catch { this.fini = true; return this.surStatut('bloque'); }
    ws.onmessage = e => { let l; try { l = JSON.parse(e.data); } catch { return; } [].concat(l).forEach(m => this.recoit(m)); };
    ws.onclose = () => {
      this.auth = false;
      this.attente.forEach(([, non]) => non(new Error('Connexion à Home Assistant perdue.'))); this.attente.clear();
      if (this.fini) return;
      this.surStatut('coupe');
      this.minuterie = setTimeout(() => this.ouvre(), Math.min(60000, 2000 * 2 ** this.essais++));
    };
  }
  ferme() { this.fini = true; clearTimeout(this.minuterie); this.sock?.close(); }
  async recoit(m) {
    if (m.type === 'auth_required') return this.sock.send(JSON.stringify({ type: 'auth', access_token: this.jeton }));
    if (m.type === 'auth_invalid') { this.fini = true; this.sock.close(); return this.surStatut('refuse'); }
    if (m.type === 'auth_ok') {
      this.essais = 0; this.auth = true;
      try { await this.charge(); this.surStatut('ok'); } catch (e) { this.surStatut('coupe'); this.sock.close(); }
      return;
    }
    if (m.type === 'result') { const a = this.attente.get(m.id); this.attente.delete(m.id); if (a) m.success ? a[0](m.result) : a[1](new Error(m.error?.message || 'Home Assistant a refusé la commande.')); return; }
    if (m.type === 'event' && m.event?.event_type === 'state_changed') {
      const x = m.event.data.new_state; if (!x || !this.connus?.has(x.entity_id)) return;
      const d = depuisHA(x, this.base); if (d) this.surAppareil(d);
    }
  }
  envoie(type, data = {}) {
    if (!this.auth) return Promise.reject(new Error('Home Assistant n’est pas connecté.'));
    const id = this.n++;
    return new Promise((oui, non) => {
      const t = setTimeout(() => { this.attente.delete(id); non(new Error('Home Assistant ne répond pas.')); }, 15000);
      this.attente.set(id, [v => { clearTimeout(t); oui(v); }, e => { clearTimeout(t); non(e); }]);
      this.sock.send(JSON.stringify({ id, type, ...data }));
    });
  }
  async charge() {
    const vide = () => [];
    const [etats, zones, entites, materiel] = await Promise.all([this.envoie('get_states'),
      this.envoie('config/area_registry/list').catch(vide), this.envoie('config/entity_registry/list').catch(vide), this.envoie('config/device_registry/list').catch(vide)]);
    const ent = new Map(entites.map(e => [e.entity_id, e])), mat = new Map(materiel.map(d => [d.id, d]));
    const liste = [];
    for (const x of etats) {
      if (x.entity_id.startsWith('tts.')) this.tts = x.entity_id;
      const r = ent.get(x.entity_id); if (r && (r.hidden_by || r.disabled_by || r.entity_category)) continue;
      const d = depuisHA(x, this.base); if (!d) continue;
      if (x.attributes?.hvac_modes?.includes('heat_cool')) d.autoHA = 'heat_cool';
      d.zone = r?.area_id || mat.get(r?.device_id)?.area_id || null;
      liste.push(d);
    }
    this.connus = new Set(liste.map(d => d.id));
    this.surAppareils(liste, zones.map(z => ({ id: z.area_id, nom: z.name })));
    await this.envoie('subscribe_events', { event_type: 'state_changed' });
  }
  commande(d, patch) { return Promise.all(versHA(d, patch).map(c => this.envoie('call_service', c))); }
  joue(ids, m) { return this.envoie('call_service', { domain: 'media_player', service: 'play_media', service_data: { media_content_id: m.url, media_content_type: m.genre === 'video' ? 'video' : 'music', extra: { title: m.titre, ...(m.image ? { thumb: m.image } : {}) } }, target: { entity_id: ids } }); }
  dit(ids, texte) {
    if (!this.tts || !ids.length) return Promise.resolve(false);
    return Promise.all(ids.map(id => this.envoie('call_service', { domain: 'tts', service: 'speak', service_data: { media_player_entity_id: id, message: texte }, target: { entity_id: this.tts } }))).then(() => true);
  }
}
