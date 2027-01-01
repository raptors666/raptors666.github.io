// Recherche des appareils sur le réseau local.
import os from 'node:os';
import net from 'node:net';
import dgram from 'node:dgram';
import { pilotes } from './pilotes.js';

export const ipLocale = (ip) => net.isIPv4(ip) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

function mesReseaux() {
  const mes = Object.values(os.networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal && ipLocale(i.address));
  return { miens: new Set(mes.map((i) => i.address)), prefixes: [...new Set(mes.map((i) => i.address.replace(/\d+$/, '')))] };
}

const portOuvert = (ip, port) => new Promise((ok) => {
  const s = net.connect(port, ip);
  const fin = (r) => { s.destroy(); ok(r); };
  s.setTimeout(900, () => fin(false));
  s.on('connect', () => fin(true));
  s.on('error', () => fin(false));
});

function trouverWiz(prefixes) {
  return new Promise((ok) => {
    const ips = new Set();
    const s = dgram.createSocket('udp4');
    const m = Buffer.from('{"method":"getPilot","params":{}}');
    const fin = () => { clearInterval(t); try { s.close(); } catch {} ok([...ips]); };
    const envoyer = () => prefixes.forEach((p) => s.send(m, 38899, `${p}255`, () => {}));
    let t;
    s.on('message', (_, r) => ipLocale(r.address) && ips.add(r.address));
    s.on('error', fin);
    s.bind(() => { s.setBroadcast(true); envoyer(); t = setInterval(envoyer, 700); setTimeout(fin, 2500); });
  });
}

async function identifierHttp(ip, comptes) {
  for (const m of ['shelly', 'hue', 'wled', 'tasmota', 'tapo']) {
    const r = await pilotes[m].identifier(ip, { comptes }).catch(() => null);
    if (r?.length) return r;
  }
  return [];
}
const essayer = (m, ip) => pilotes[m].identifier(ip).then((r) => r ?? [], () => []);

// Identifie ce qui répond à une adresse donnée.
export async function identifier(ip, comptes) {
  const [web, k] = await Promise.all([portOuvert(ip, 80), portOuvert(ip, 9999)]);
  const r = [...(k ? await essayer('kasa', ip) : []), ...(web ? await identifierHttp(ip, comptes) : [])];
  return r.length ? r : essayer('wiz', ip);
}

export async function chercher(comptes) {
  const { miens, prefixes } = mesReseaux();
  const ips = prefixes.flatMap((p) => Array.from({ length: 254 }, (_, i) => `${p}${i + 1}`)).filter((ip) => !miens.has(ip));
  const trouves = [];
  const ouvriers = Array.from({ length: 64 }, async () => {
    for (let ip; (ip = ips.shift());) {
      const [web, k] = await Promise.all([portOuvert(ip, 80), portOuvert(ip, 9999)]);
      if (k) trouves.push(...await essayer('kasa', ip));
      if (web) trouves.push(...await identifierHttp(ip, comptes));
    }
  });
  const [wizs] = await Promise.all([trouverWiz(prefixes), ...ouvriers]);
  trouves.push(...(await Promise.all(wizs.map((ip) => essayer('wiz', ip)))).flat());
  return trouves;
}
