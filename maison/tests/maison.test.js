// Faux appareils sur 127.0.0.1 : vérifie les vrais échanges réseau de chaque pilote.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import dgram from 'node:dgram';
import { createHash, randomBytes } from 'node:crypto';
import { Maison } from '../coeur.js';
import { pilotes, definirCompteTapo, tapoAuth, TapoChiffre, kasaChiffrer, kasaDechiffrer, versHsv, hsvHex } from '../serveur/pilotes.js';
import { ipLocale } from '../serveur/recherche.js';

const IP = '127.0.0.1';
async function web(t, f) {
  const s = http.createServer(async (req, rep) => {
    const b = []; for await (const x of req) b.push(x);
    const r = await f(req, Buffer.concat(b), rep);
    if (r === undefined) { rep.statusCode = 404; rep.end(); } else rep.end(Buffer.isBuffer(r) ? r : JSON.stringify(r));
  });
  await new Promise((ok) => s.listen(0, IP, ok));
  t.after(() => s.close());
  return s.address().port;
}

test('couleurs', () => {
  for (const c of ['#ff0000', '#00ff00', '#0000ff', '#ffffff', '#ff8000']) {
    const { h, s } = versHsv(c);
    const r = hsvHex(h, s);
    for (const i of [1, 3, 5]) assert.ok(Math.abs(parseInt(r.slice(i, i + 2), 16) - parseInt(c.slice(i, i + 2), 16)) < 3, `${c} ${r}`);
  }
});

test('adresses locales seulement', () => {
  for (const ip of ['192.168.1.4', '10.0.0.2', '172.16.1.1']) assert.ok(ipLocale(ip));
  for (const ip of ['8.8.8.8', '127.0.0.1', '172.32.0.1', '192.168.1.4/x', 'a.fr', undefined]) assert.ok(!ipLocale(ip));
});

test('Shelly Plus (gen 2)', async (t) => {
  let on = false;
  const port = await web(t, (q) => {
    const u = new URL(q.url, 'http://x');
    if (u.pathname === '/shelly') return { gen: 2, app: 'Plus2PM', name: 'Double' };
    if (u.pathname === '/rpc/Shelly.GetStatus') return { 'switch:0': {}, 'switch:1': {}, sys: {} };
    if (u.pathname === '/rpc/Switch.Set') { assert.equal(u.searchParams.get('id'), '1'); on = u.searchParams.get('on') === 'true'; return { was_on: false }; }
    if (u.pathname === '/rpc/Switch.GetStatus') return { output: on, apower: 12.5 };
  });
  const l = await pilotes.shelly.identifier(IP, { port });
  assert.deepEqual(l.map((d) => d.nom), ['Double 1', 'Double 2']);
  await pilotes.shelly.regler(l[1], { on: true });
  const e = await pilotes.shelly.lire(l[1]);
  assert.equal(e.on, true); assert.equal(e.watts, 12.5);
});

test('Shelly gen 1, prise', async (t) => {
  let on = false;
  const port = await web(t, (q) => {
    if (q.url === '/shelly') return { type: 'SHPLG-S', auth: false };
    if (q.url === '/status') return { relays: [{ ison: on }], meters: [{ power: 3 }] };
    if (q.url === '/relay/0?turn=on') { on = true; return { ison: true }; }
  });
  const [d] = await pilotes.shelly.identifier(IP, { port });
  await pilotes.shelly.regler(d, { on: true });
  assert.equal((await pilotes.shelly.lire(d)).on, true);
});

test('Tasmota', async (t) => {
  const cmds = [];
  const port = await web(t, (q) => {
    const c = new URL(q.url, 'http://x').searchParams.get('cmnd');
    cmds.push(c);
    if (c === 'Status') return { Status: { FriendlyName: ['Spot'] } };
    return { POWER: 'ON', Dimmer: 40, HSBColor: '240,100,40', CT: 300 };
  });
  const [d] = await pilotes.tasmota.identifier(IP, { port });
  assert.deepEqual(d.caps, { lum: true, couleur: true, temp: true });
  assert.deepEqual(await pilotes.tasmota.lire(d), { on: true, lum: 40, couleur: '#0000ff' });
  await pilotes.tasmota.regler(d, { on: true, lum: 20 });
  assert.equal(cmds.at(-1), 'Backlog Dimmer 20; POWER ON');
});

test('WLED', async (t) => {
  const s = { on: false, bri: 128, seg: [{ col: [[255, 0, 0, 0]] }] };
  const port = await web(t, (q, b) => {
    if (q.url === '/json/info') return { brand: 'WLED', name: 'Ruban' };
    if (q.method === 'POST') Object.assign(s, JSON.parse(b));
    return s;
  });
  const [d] = await pilotes.wled.identifier(IP, { port });
  await pilotes.wled.regler(d, { on: true, lum: 100, couleur: '#00ff00' });
  assert.deepEqual(await pilotes.wled.lire(d), { on: true, lum: 100, couleur: '#00ff00' });
});

test('Philips Hue : bouton puis lampe', async (t) => {
  let bouton = false, recu;
  const s = { on: true, bri: 127, hue: 0, sat: 254, ct: 370, colormode: 'ct', reachable: true };
  const port = await web(t, (q, b) => {
    if (q.url === '/api/0/config') return { bridgeid: 'AB', name: 'Pont' };
    if (q.url === '/api') return bouton ? [{ success: { username: 'cle' } }] : [{ error: { type: 101 } }];
    if (q.url === '/api/cle/lights') return { 7: { name: 'Plafond', type: 'Extended color light', state: s } };
    if (q.url === '/api/cle/lights/7') return { state: s };
    if (q.method === 'PUT') { recu = JSON.parse(b); return [{ success: {} }]; }
  });
  assert.equal((await pilotes.hue.identifier(IP, { port }))[0].besoin, 'hue');
  await assert.rejects(pilotes.hue.lier(IP, port), /bouton/);
  bouton = true;
  const cle = await pilotes.hue.lier(IP, port);
  const [d] = await pilotes.hue.identifier(IP, { port, comptes: { hue: { AB: cle } } });
  assert.equal(d.nom, 'Plafond');
  assert.deepEqual(await pilotes.hue.lire(d), { on: true, lum: 50, temp: 2703 });
  await pilotes.hue.regler(d, { on: true, lum: 100, temp: 2700 });
  assert.deepEqual(recu, { on: true, bri: 254, ct: 370 });
});

test('Kasa', async (t) => {
  let on = 0;
  const s = net.createServer((c) => c.on('data', (b) => {
    const q = JSON.parse(kasaDechiffrer(b.subarray(4)));
    if (q.system.set_relay_state) on = q.system.set_relay_state.state;
    const r = kasaChiffrer(JSON.stringify({ system: q.system.get_sysinfo ? { get_sysinfo: { alias: 'Box', relay_state: on } } : { set_relay_state: { err_code: 0 } } }));
    const n = Buffer.alloc(4); n.writeUInt32BE(r.length);
    c.write(n); setTimeout(() => c.write(r), 10); // réponse en deux morceaux
  }));
  await new Promise((ok) => s.listen(0, IP, ok));
  t.after(() => s.close());
  // Début connu du vrai protocole Kasa pour '{"system"'.
  assert.equal(kasaChiffrer('{"system"').toString('hex'), 'd0f281f88bff9af7d5');
  const [d] = await pilotes.kasa.identifier(IP, { port: s.address().port });
  await pilotes.kasa.regler(d, { on: true });
  assert.equal((await pilotes.kasa.lire(d)).on, true);
});

test('Tapo : connexion chiffrée, mauvais mot de passe, session expirée', async (t) => {
  const sha = (...b) => createHash('sha256').update(Buffer.concat(b)).digest();
  const auth = tapoAuth({ email: 'a@b.fr', motdepasse: 'secret' });
  const info = { device_on: false, type: 'SMART.TAPOPLUG', model: 'P100', nickname: Buffer.from('Lampe été').toString('base64') };
  let local, distant, chiffre, expirer = false;
  const port = await web(t, (q, b, rep) => {
    if (q.url === '/app/handshake1') { local = b; distant = randomBytes(16); rep.setHeader('Set-Cookie', 'TP_SESSIONID=x;TIMEOUT=86400'); return Buffer.concat([distant, sha(local, distant, auth)]); }
    assert.equal(q.headers.cookie, 'TP_SESSIONID=x');
    if (q.url === '/app/handshake2') { assert.deepEqual(b, sha(distant, local, auth)); chiffre = new TapoChiffre(local, distant, auth); return Buffer.alloc(0); }
    if (expirer) { expirer = false; rep.statusCode = 403; return Buffer.alloc(0); }
    const seq = +new URL(q.url, 'http://x').searchParams.get('seq');
    const m = JSON.parse(chiffre.dechiffrer(b, seq));
    if (m.method === 'set_device_info') Object.assign(info, m.params);
    return chiffre.chiffrer(JSON.stringify({ error_code: 0, result: m.method === 'get_device_info' ? info : {} }), seq).corps;
  });
  t.after(() => definirCompteTapo(null));
  assert.equal((await pilotes.tapo.identifier(IP, { port }))[0].besoin, 'tapo');
  definirCompteTapo({ email: 'a@b.fr', motdepasse: 'faux' });
  assert.match((await pilotes.tapo.identifier(IP, { port }))[0].message, /incorrect/);
  definirCompteTapo({ email: 'a@b.fr', motdepasse: 'secret' });
  const [d] = await pilotes.tapo.identifier(IP, { port });
  assert.equal(d.nom, 'Lampe été');
  expirer = true;
  await Promise.all([pilotes.tapo.regler(d, { on: true }), pilotes.tapo.lire(d)]);
  assert.equal((await pilotes.tapo.lire(d)).on, true);
});

test('WiZ', async (t) => {
  const s = dgram.createSocket('udp4');
  const p = { state: false, dimming: 50, temp: 2700 };
  s.on('message', (b, r) => {
    const q = JSON.parse(b);
    if (q.method === 'setPilot') Object.assign(p, q.params);
    s.send(JSON.stringify({ method: q.method, result: q.method === 'getSystemConfig' ? { moduleName: 'ESP01_SHTW1C_31', mac: 'a8bb50aabbcc' } : q.method === 'getPilot' ? p : { success: true } }), r.port, r.address);
  });
  await new Promise((ok) => s.bind(0, IP, ok));
  t.after(() => s.close());
  const [d] = await pilotes.wiz.identifier(IP, { port: s.address().port });
  await pilotes.wiz.regler(d, { on: true, lum: 5 });
  assert.deepEqual(await pilotes.wiz.lire(d), { on: true, lum: 10, temp: 2700 });
});

test('ambiances, programmes et suppression', async () => {
  const m = new Maison();
  m.ajouterVirtuels();
  const [a, b] = m.config.appareils;
  await m.regler({ id: a.id, changements: { lum: 30 } });
  m.ambianceCreer({ nom: 'Film', appareils: [a.id, b.id] });
  await m.tout({ on: false });
  assert.ok(m.etat().appareils.every((d) => !d.etat.on));
  const ambiance = m.config.ambiances[0].id;
  m.programmeCreer({ heure: '19:05', jours: [5], cible: { type: 'ambiance', id: ambiance } });
  const vendredi = (min, s = 0) => new Date(2027, 0, 1, 19, min, s);
  await m.horloge(vendredi(4));
  assert.equal(a.etat.on, false);
  await m.horloge(vendredi(5));
  assert.equal(a.etat.on, true); assert.equal(a.etat.lum, 30);
  await m.tout({ on: false });
  await m.horloge(vendredi(5, 30));
  assert.equal(a.etat.on, false, 'un programme ne part qu’une fois');
  assert.throws(() => m.programmeCreer({ heure: '25:00', jours: [1], cible: { type: 'ambiance', id: ambiance } }));
  m.supprimer({ id: a.id }); m.supprimer({ id: b.id });
  assert.equal(m.config.ambiances.length, 0); assert.equal(m.config.programmes.length, 0);
});
