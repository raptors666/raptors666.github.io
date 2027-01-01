// Un pilote par marque. Tout se passe sur le réseau local, sans cloud.
//   lire(d)               -> { on, lum?, couleur?, temp?, watts? }
//   regler(d, c, avant)   -> applique c = { on?, lum?, couleur?, temp? }
//   identifier(ip, ctx)   -> liste d'appareils trouvés à cette adresse, ou null
import net from 'node:net';
import dgram from 'node:dgram';
import http from 'node:http';
import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/* ---------- outils ---------- */
export function requete(ip, chemin, { port = 80, methode = 'GET', corps, entetes = {}, delai = 3000 } = {}) {
  return new Promise((ok, non) => {
    const donnees = corps === undefined ? null : Buffer.isBuffer(corps) ? corps : Buffer.from(JSON.stringify(corps));
    const r = http.request({
      host: ip, port, path: chemin, method: methode, agent: false, signal: AbortSignal.timeout(delai),
      headers: { ...(donnees && { 'Content-Length': donnees.length, 'Content-Type': Buffer.isBuffer(corps) ? 'application/octet-stream' : 'application/json' }), ...entetes },
    }, (rep) => {
      const bouts = [];
      let taille = 0;
      rep.on('data', (b) => { taille += b.length; if (taille > 2e6) r.destroy(new Error('réponse trop grosse')); else bouts.push(b); });
      rep.on('end', () => ok({ code: rep.statusCode, entetes: rep.headers, corps: Buffer.concat(bouts) }));
      rep.on('error', non);
    });
    r.on('error', (e) => non(e.name === 'AbortError' || e.name === 'TimeoutError' ? new Error('pas de réponse') : e));
    r.end(donnees);
  });
}

async function json(ip, chemin, options) {
  const r = await requete(ip, chemin, options);
  if (r.code === 401) throw new Error('protégé par un mot de passe');
  if (r.code >= 400) throw new Error(`erreur ${r.code}`);
  return JSON.parse(r.corps);
}

export function versHsv(hex) {
  const [r, g, b] = versRgb(hex).map((n) => n / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round(h * 60) % 360, s: max ? Math.round((d / max) * 100) : 0 };
}
export const versRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const rgbHex = (r, g, b) => '#' + [r, g, b].map((n) => Math.round(n || 0).toString(16).padStart(2, '0')).join('');
export function hsvHex(h, s) {
  const f = (n) => { const k = (n + h / 60) % 6; return 255 * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1))); };
  return rgbHex(f(5), f(3), f(1));
}
const mired = (k) => Math.round(1e6 / k);
const pct = (n, max) => Math.max(1, Math.round((n / max) * 100));
const LAMPE = { lum: true, couleur: true, temp: true };

/* ---------- Shelly ---------- */
const COMPOSANTS = { switch: 'Switch', light: 'Light', rgb: 'RGB', rgbw: 'RGBW' };
const shelly = {
  async identifier(ip, { port } = {}) {
    const i = await json(ip, '/shelly', { port });
    if (!i.gen && !i.type) return null;
    const nom = i.name || `Shelly ${i.app || i.type}`;
    if (i.auth || i.auth_en) return [{ type: 'shelly', ip, port, nom, genre: 'prise', bloque: 'Protégé par un mot de passe : enlève-le dans l’appli Shelly.' }];
    const base = { type: 'shelly', ip, port, gen: i.gen >= 2 ? 2 : 1 };
    const liste = [];
    if (base.gen === 2) {
      for (const cle of Object.keys(await json(ip, '/rpc/Shelly.GetStatus', { port }))) {
        const [comp, n] = cle.split(':');
        if (!COMPOSANTS[comp]) continue;
        liste.push({ ...base, voie: cle, genre: comp === 'switch' ? 'prise' : 'lumiere',
          caps: comp === 'switch' ? {} : { lum: true, couleur: comp !== 'light' }, n: +n });
      }
    } else {
      const s = await json(ip, '/status', { port });
      const lampes = s.lights ?? [];
      const ampoule = /^SH(BLB|CB)/.test(i.type);
      lampes.forEach((l, n) => {
        const chemin = i.type === 'SHRGBW2' ? (l.mode === 'color' ? 'color' : 'white') : 'light';
        liste.push({ ...base, voie: `${chemin}/${n}`, n, genre: 'lumiere', caps: { lum: true, couleur: ampoule || chemin === 'color', temp: ampoule } });
      });
      if (!lampes.length) (s.relays ?? []).forEach((_, n) => liste.push({ ...base, voie: `relay/${n}`, n, genre: 'prise', caps: {} }));
    }
    return liste.map(({ n, ...d }) => ({ ...d, nom: liste.length > 1 ? `${nom} ${n + 1}` : nom }));
  },
  async lire(d) {
    if (d.gen === 2) {
      const [comp, n] = d.voie.split(':');
      const s = await json(d.ip, `/rpc/${COMPOSANTS[comp]}.GetStatus?id=${n}`, d);
      return { on: s.output, lum: s.brightness, couleur: s.rgb && rgbHex(...s.rgb), watts: s.apower };
    }
    const [genre, n] = d.voie.split('/');
    const s = await json(d.ip, '/status', d);
    const x = (genre === 'relay' ? s.relays : s.lights)[n];
    const e = { on: x.ison, watts: s.meters?.[n]?.power };
    if (genre !== 'relay') {
      const enCouleur = x.mode === 'color';
      e.lum = enCouleur ? x.gain : x.brightness;
      if (enCouleur) e.couleur = rgbHex(x.red, x.green, x.blue); else if (x.temp) e.temp = x.temp;
    }
    return e;
  },
  async regler(d, c, avant = {}) {
    const q = new URLSearchParams();
    if (d.gen === 2) {
      const [comp, n] = d.voie.split(':');
      q.set('id', n);
      if (c.on !== undefined) q.set('on', c.on);
      if (c.lum) q.set('brightness', c.lum);
      if (c.couleur) q.set('rgb', JSON.stringify(versRgb(c.couleur)));
      return json(d.ip, `/rpc/${COMPOSANTS[comp]}.Set?${q}`, d);
    }
    if (c.on !== undefined) q.set('turn', c.on ? 'on' : 'off');
    const enCouleur = c.couleur || (avant.couleur && !c.temp);
    if (c.lum) q.set(enCouleur ? 'gain' : 'brightness', c.lum);
    if (c.couleur) {
      const [r, g, b] = versRgb(c.couleur);
      if (d.voie.startsWith('light')) q.set('mode', 'color');
      q.set('red', r); q.set('green', g); q.set('blue', b);
    } else if (c.temp) { q.set('mode', 'white'); q.set('temp', c.temp); }
    return json(d.ip, `/${d.voie}?${q}`, d);
  },
};

/* ---------- Tasmota ---------- */
const tasmotaCmd = (d, cmd) => json(d.ip, `/cm?cmnd=${encodeURIComponent(cmd)}`, d);
const tasmota = {
  async identifier(ip, { port } = {}) {
    const d = { type: 'tasmota', ip, port };
    const s = (await tasmotaCmd(d, 'Status')).Status;
    if (!s) return null;
    const e = await tasmotaCmd(d, 'State');
    const voies = Object.keys(e).filter((k) => /^POWER\d*$/.test(k));
    const lampe = e.Dimmer !== undefined;
    return voies.map((voie, n) => ({
      ...d, voie, nom: s.FriendlyName?.[n] || s.DeviceName || 'Tasmota', genre: lampe ? 'lumiere' : 'prise',
      caps: lampe ? { lum: true, couleur: e.HSBColor !== undefined, temp: e.CT !== undefined } : {},
    }));
  },
  async lire(d) {
    const e = await tasmotaCmd(d, 'State');
    const r = { on: e[d.voie] === 'ON' };
    if (d.caps.lum) r.lum = e.Dimmer;
    if (d.caps.couleur && e.HSBColor) { const [h, s] = e.HSBColor.split(',').map(Number); if (s > 0) r.couleur = hsvHex(h, s); }
    if (!r.couleur && d.caps.temp && e.CT) r.temp = Math.round(1e6 / e.CT);
    return r;
  },
  regler(d, c) {
    const l = [];
    if (c.couleur) { const { h, s } = versHsv(c.couleur); l.push(`HsbColor1 ${h}`, `HsbColor2 ${s}`); }
    if (c.temp) l.push(`CT ${Math.max(153, Math.min(500, mired(c.temp)))}`);
    if (c.lum) l.push(`Dimmer ${c.lum}`);
    if (c.on !== undefined) l.push(`${d.voie} ${c.on ? 'ON' : 'OFF'}`);
    return tasmotaCmd(d, l.length > 1 ? `Backlog ${l.join('; ')}` : l[0]);
  },
};

/* ---------- WLED (rubans LED) ---------- */
const wled = {
  async identifier(ip, { port } = {}) {
    const i = await json(ip, '/json/info', { port });
    return i.brand === 'WLED' ? [{ type: 'wled', ip, port, nom: i.name || 'Ruban LED', genre: 'lumiere', caps: { lum: true, couleur: true } }] : null;
  },
  async lire(d) {
    const s = await json(d.ip, '/json/state', d);
    return { on: s.on, lum: pct(s.bri, 255), couleur: rgbHex(...(s.seg?.[0]?.col?.[0] ?? [255, 255, 255]).slice(0, 3)) };
  },
  regler(d, c) {
    const corps = {};
    if (c.on !== undefined) corps.on = c.on;
    if (c.lum) corps.bri = Math.round(c.lum * 2.55);
    if (c.couleur) corps.seg = [{ col: [versRgb(c.couleur)] }];
    return json(d.ip, '/json/state', { port: d.port, methode: 'POST', corps });
  },
};

/* ---------- Philips Hue (pont) ---------- */
function hueVerifier(r) {
  const e = Array.isArray(r) && r.find((x) => x.error)?.error;
  if (e) throw new Error(e.type === 101 ? 'Appuie d’abord sur le bouton rond du pont Hue, puis réessaie dans les 30 secondes.' : e.description);
  return r;
}
const hue = {
  async identifier(ip, { port, comptes = {} } = {}) {
    const c = await json(ip, '/api/0/config', { port });
    if (!c.bridgeid) return null;
    const cle = comptes.hue?.[c.bridgeid];
    if (!cle) return [{ type: 'hue', ip, port, pont: c.bridgeid, nom: c.name || 'Pont Hue', genre: 'lumiere', besoin: 'hue' }];
    const lampes = hueVerifier(await json(ip, `/api/${cle}/lights`, { port }));
    return Object.entries(lampes).map(([voie, l]) => {
      const prise = /plug|on\/off/i.test(l.type);
      return { type: 'hue', ip, port, cle, voie, nom: l.name, genre: prise ? 'prise' : 'lumiere',
        caps: prise ? {} : { lum: l.state.bri !== undefined, couleur: l.state.hue !== undefined, temp: l.state.ct !== undefined } };
    });
  },
  async lier(ip, port) {
    const r = hueVerifier(await json(ip, '/api', { port, methode: 'POST', corps: { devicetype: 'ma_maison#pc' } }));
    return r[0].success.username;
  },
  async lire(d) {
    const { state: s } = hueVerifier(await json(d.ip, `/api/${d.cle}/lights/${d.voie}`, d));
    if (s.reachable === false) throw new Error('lampe coupée');
    const e = { on: s.on };
    if (s.bri !== undefined) e.lum = pct(s.bri, 254);
    if (s.colormode === 'ct') e.temp = Math.round(1e6 / s.ct);
    else if (s.hue !== undefined) e.couleur = hsvHex((s.hue / 65535) * 360, (s.sat / 254) * 100);
    return e;
  },
  async regler(d, c) {
    const corps = {};
    if (c.on !== undefined) corps.on = c.on;
    if (c.lum) corps.bri = Math.max(1, Math.round(c.lum * 2.54));
    if (c.couleur) { const { h, s } = versHsv(c.couleur); corps.hue = Math.round((h / 360) * 65535); corps.sat = Math.round(s * 2.54); }
    if (c.temp) corps.ct = Math.max(153, Math.min(454, mired(c.temp)));
    hueVerifier(await json(d.ip, `/api/${d.cle}/lights/${d.voie}/state`, { port: d.port, methode: 'PUT', corps }));
  },
};

/* ---------- TP-Link Kasa (ancien protocole, port 9999) ---------- */
export function kasaChiffrer(t) {
  let k = 171;
  return Buffer.from(Buffer.from(t).map((b) => (k ^= b)));
}
export function kasaDechiffrer(b) {
  let k = 171;
  return Buffer.from(b.map((x) => { const r = k ^ x; k = x; return r; })).toString();
}
function kasaCmd(d, cmd, delai = 3000) {
  return new Promise((ok, non) => {
    const charge = kasaChiffrer(JSON.stringify(d.voie ? { context: { child_ids: [d.voie] }, ...cmd } : cmd));
    const tete = Buffer.alloc(4);
    tete.writeUInt32BE(charge.length);
    let recu = Buffer.alloc(0);
    const s = net.connect(d.port ?? 9999, d.ip, () => s.write(Buffer.concat([tete, charge])));
    s.setTimeout(delai, () => s.destroy(new Error('pas de réponse')));
    s.on('data', (b) => {
      recu = Buffer.concat([recu, b]);
      if (recu.length < 4 || recu.length < 4 + recu.readUInt32BE()) return;
      s.end();
      try { ok(JSON.parse(kasaDechiffrer(recu.subarray(4, 4 + recu.readUInt32BE())))); } catch (e) { non(e); }
    });
    s.on('error', non);
    s.on('close', () => non(new Error('connexion fermée')));
  });
}
const KASA_LAMPE = 'smartlife.iot.smartbulb.lightingservice';
const kasaInfo = async (d, delai) => (await kasaCmd({ ip: d.ip, port: d.port }, { system: { get_sysinfo: {} } }, delai)).system.get_sysinfo;
const kasa = {
  async identifier(ip, { port } = {}) {
    const i = await kasaInfo({ ip, port }, 1500);
    const d = { type: 'kasa', ip, port };
    if (i.light_state) return [{ ...d, nom: i.alias, genre: 'lumiere', ampoule: true, caps: { lum: !!i.is_dimmable, couleur: !!i.is_color, temp: !!i.is_variable_color_temp } }];
    if (i.children) return i.children.map((e) => ({ ...d, nom: e.alias, genre: 'prise', caps: {}, voie: e.id.length > 2 ? e.id : i.deviceId + e.id }));
    return i.relay_state === undefined ? null : [{ ...d, nom: i.alias, genre: 'prise', caps: {} }];
  },
  async lire(d) {
    const i = await kasaInfo(d);
    if (d.voie) return { on: !!i.children.find((e) => d.voie.endsWith(e.id)).state };
    if (!d.ampoule) return { on: !!i.relay_state };
    const s = { ...i.light_state.dft_on_state, ...i.light_state };
    const e = { on: !!s.on_off, lum: s.brightness };
    if (s.color_temp) e.temp = s.color_temp; else if (d.caps.couleur) e.couleur = hsvHex(s.hue, s.saturation);
    return e;
  },
  async regler(d, c) {
    let cmd = { system: { set_relay_state: { state: c.on ? 1 : 0 } } };
    if (d.ampoule) {
      const s = { ignore_default: 1 };
      if (c.on !== undefined) s.on_off = c.on ? 1 : 0;
      if (c.lum) s.brightness = c.lum;
      if (c.couleur) { const { h, s: sat } = versHsv(c.couleur); Object.assign(s, { hue: h, saturation: sat, color_temp: 0 }); }
      if (c.temp) s.color_temp = c.temp;
      cmd = { [KASA_LAMPE]: { transition_light_state: s } };
    }
    const r = await kasaCmd(d, cmd);
    const code = Object.values(Object.values(r)[0])[0].err_code;
    if (code) throw new Error(`refusé (${code})`);
  },
};

/* ---------- TP-Link Tapo (protocole KLAP, compte Tapo nécessaire) ---------- */
const sha = (algo, ...b) => createHash(algo).update(Buffer.concat(b.map((x) => Buffer.from(x)))).digest();
export const tapoAuth = ({ email, motdepasse }) => sha('sha256', sha('sha1', email), sha('sha1', motdepasse));
export class TapoChiffre {
  constructor(local, distant, auth) {
    this.cle = sha('sha256', 'lsk', local, distant, auth).subarray(0, 16);
    const iv = sha('sha256', 'iv', local, distant, auth);
    this.iv = iv.subarray(0, 12);
    this.seq = iv.readInt32BE(28);
    this.sig = sha('sha256', 'ldk', local, distant, auth).subarray(0, 28);
  }
  #n(seq) { const b = Buffer.alloc(4); b.writeInt32BE(seq); return b; }
  chiffrer(t, seq = (this.seq = (this.seq + 1) | 0)) {
    const a = createCipheriv('aes-128-cbc', this.cle, Buffer.concat([this.iv, this.#n(seq)]));
    const x = Buffer.concat([a.update(t), a.final()]);
    return { seq, corps: Buffer.concat([sha('sha256', this.sig, this.#n(seq), x), x]) };
  }
  dechiffrer(b, seq) {
    const a = createDecipheriv('aes-128-cbc', this.cle, Buffer.concat([this.iv, this.#n(seq)]));
    return Buffer.concat([a.update(b.subarray(32)), a.final()]).toString();
  }
}
const tapoSessions = new Map();
const tapoFiles = new Map();
let compteTapo = null;
export function definirCompteTapo(c) { compteTapo = c?.email ? c : null; tapoSessions.clear(); }

async function tapoSession(d) {
  const local = randomBytes(16);
  const r1 = await requete(d.ip, '/app/handshake1', { port: d.port, methode: 'POST', corps: local });
  if (r1.code !== 200 || r1.corps.length !== 48) throw new Error('protocole Tapo non reconnu : active « Compatibilité tierce » dans l’appli Tapo');
  const distant = r1.corps.subarray(0, 16);
  const auth = tapoAuth(compteTapo);
  if (!sha('sha256', local, distant, auth).equals(r1.corps.subarray(16))) throw new Error('e-mail ou mot de passe Tapo incorrect');
  const cookie = (r1.entetes['set-cookie'] ?? []).map((x) => x.split(';')[0]).join('; ');
  const r2 = await requete(d.ip, '/app/handshake2', { port: d.port, methode: 'POST', corps: sha('sha256', distant, local, auth), entetes: { Cookie: cookie } });
  if (r2.code !== 200) throw new Error('connexion Tapo refusée');
  return { cookie, chiffre: new TapoChiffre(local, distant, auth) };
}
async function tapoEnvoyer(d, method, params) {
  if (!compteTapo) throw new Error('compte Tapo à renseigner');
  const hote = `${d.ip}:${d.port ?? 80}`;
  for (let essai = 0; ; essai++) {
    let s = tapoSessions.get(hote);
    if (!s) tapoSessions.set(hote, (s = await tapoSession(d)));
    try {
      const { seq, corps } = s.chiffre.chiffrer(JSON.stringify({ method, ...(params && { params }), requestTimeMils: Date.now() }));
      const r = await requete(d.ip, `/app/request?seq=${seq}`, { port: d.port, methode: 'POST', corps, entetes: { Cookie: s.cookie } });
      if (r.code !== 200) throw new Error(`session expirée (${r.code})`);
      const j = JSON.parse(s.chiffre.dechiffrer(r.corps, seq));
      if (j.error_code) throw new Error(`refusé (${j.error_code})`);
      return j.result;
    } catch (e) {
      tapoSessions.delete(hote);
      if (essai) throw e;
    }
  }
}
// Une seule requête à la fois par appareil : les numéros de séquence doivent se suivre.
function tapoCmd(d, ...a) {
  const p = (tapoFiles.get(d.ip) ?? Promise.resolve()).then(() => tapoEnvoyer(d, ...a));
  tapoFiles.set(d.ip, p.catch(() => {}));
  return p;
}
const tapo = {
  async identifier(ip, { port } = {}) {
    const r = await requete(ip, '/app/handshake1', { port, methode: 'POST', corps: randomBytes(16) });
    if (r.code !== 200 || r.corps.length !== 48) return null;
    const d = { type: 'tapo', ip, port };
    if (!compteTapo) return [{ ...d, nom: 'Appareil Tapo', genre: 'prise', besoin: 'tapo' }];
    let i;
    try { i = await tapoCmd(d, 'get_device_info'); } catch (e) { return [{ ...d, nom: 'Appareil Tapo', genre: 'prise', besoin: 'tapo', message: e.message }]; }
    const lampe = /BULB/i.test(i.type);
    return [{ ...d, modele: i.model, nom: Buffer.from(i.nickname ?? '', 'base64').toString() || `Tapo ${i.model}`, genre: lampe ? 'lumiere' : 'prise',
      caps: lampe ? { lum: i.brightness !== undefined, couleur: i.hue !== undefined, temp: i.color_temp !== undefined } : {} }];
  },
  async lire(d) {
    const i = await tapoCmd(d, 'get_device_info');
    const e = { on: i.device_on };
    if (d.caps.lum) e.lum = i.brightness;
    if (d.caps.temp && i.color_temp) e.temp = i.color_temp;
    else if (d.caps.couleur && i.hue !== undefined) e.couleur = hsvHex(i.hue, i.saturation ?? 100);
    if (/^P11[05]/.test(d.modele)) e.watts = await tapoCmd(d, 'get_energy_usage').then((r) => r.current_power / 1000, () => undefined);
    return e;
  },
  async regler(d, c) {
    const p = {};
    if (c.on !== undefined) p.device_on = c.on;
    if (c.lum) p.brightness = c.lum;
    if (c.couleur) { const { h, s } = versHsv(c.couleur); Object.assign(p, { hue: h, saturation: Math.max(1, s), color_temp: 0 }); }
    if (c.temp) p.color_temp = Math.max(2500, c.temp);
    await tapoCmd(d, 'set_device_info', p);
  },
};

/* ---------- Philips WiZ (UDP 38899) ---------- */
function wizCmd(d, method, params = {}) {
  return new Promise((ok, non) => {
    const s = dgram.createSocket('udp4');
    const m = Buffer.from(JSON.stringify({ method, params }));
    const envoyer = () => s.send(m, d.port ?? 38899, d.ip, () => {});
    const fin = (f, v) => { clearInterval(t); clearTimeout(z); s.close(); f(v); };
    const t = setInterval(envoyer, 600); // l'UDP peut se perdre : on répète
    const z = setTimeout(() => fin(non, new Error('pas de réponse')), 2200);
    s.on('error', (e) => fin(non, e));
    s.on('message', (b) => {
      let r;
      try { r = JSON.parse(b); } catch { return; }
      if (r.method !== method) return;
      if (r.error) fin(non, new Error(r.error.message)); else fin(ok, r.result);
    });
    envoyer();
  });
}
const wiz = {
  async identifier(ip, { port } = {}) {
    const i = await wizCmd({ ip, port }, 'getSystemConfig');
    const m = i.moduleName ?? '';
    const prise = /SOCKET/.test(m);
    return [{ type: 'wiz', ip, port, nom: `${prise ? 'Prise' : 'Lampe'} WiZ ${(i.mac ?? '').slice(-4)}`.trim(), genre: prise ? 'prise' : 'lumiere',
      caps: prise ? {} : m.includes('RGB') ? LAMPE : { lum: true, temp: m.includes('TW') } }];
  },
  async lire(d) {
    const s = await wizCmd(d, 'getPilot');
    const e = { on: s.state };
    if (d.caps.lum) e.lum = s.dimming;
    if (s.temp) e.temp = s.temp; else if (d.caps.couleur && s.r !== undefined) e.couleur = rgbHex(s.r, s.g, s.b);
    return e;
  },
  async regler(d, c) {
    const p = {};
    if (c.on !== undefined) p.state = c.on;
    if (c.lum) p.dimming = Math.max(10, c.lum);
    if (c.couleur) [p.r, p.g, p.b] = versRgb(c.couleur);
    if (c.temp) p.temp = c.temp;
    await wizCmd(d, 'setPilot', p);
  },
};

export const pilotes = { shelly, tasmota, wled, hue, kasa, tapo, wiz };
