// Partage du foyer : liaison directe et chiffrée (WebRTC) entre la centrale et les autres appareils.
// Le serveur public de PeerJS ne sert qu'à la mise en relation.
const CONFIG = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
const idDe = hub => 'maisonnee-v1-' + hub;

export class Centrale {
  constructor({ hub, verifie, surOp, surChange }) { Object.assign(this, { hub, verifie, surOp, surChange, conns: new Map(), fini: false, essais: 0 }); }
  ouvre() {
    if (this.fini || !window.Peer) return;
    const p = this.peer = new Peer(idDe(this.hub), CONFIG);
    p.on('open', () => { this.essais = 0; this.enLigne = true; this.surChange(); });
    p.on('connection', c => this.accueille(c));
    p.on('disconnected', () => { this.enLigne = false; this.surChange(); if (!this.fini && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch { /* relancé par error */ } }, 3000); });
    p.on('error', e => {
      if (['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type) && !this.fini) {
        this.enLigne = false; this.surChange(); p.destroy();
        clearTimeout(this.re); this.re = setTimeout(() => this.ouvre(), Math.min(60000, 4000 * 2 ** this.essais++));
      }
    });
  }
  accueille(c) {
    const refus = setTimeout(() => c.close(), 10000);
    c.on('data', async m => {
      if (!m || typeof m !== 'object') return;
      const moi = this.conns.get(c.peer);
      if (m.t === 'bonjour' && !moi) {
        const inv = this.verifie(String(m.secret || ''));
        clearTimeout(refus);
        if (!inv) { c.send({ t: 'refus' }); return setTimeout(() => c.close(), 500); }
        this.conns.set(c.peer, { c, inv: inv.id, nom: inv.nom, role: inv.role, appareil: String(m.appareil || 'Écran').slice(0, 40) });
        c.send({ t: 'ok', role: inv.role, nom: inv.nom }); this.surChange();
      } else if (m.t === 'op' && moi) {
        let r; try { r = { ok: true, retour: await this.surOp(moi, String(m.op), m.args || {}) ?? null }; } catch (e) { r = { ok: false, err: e.message }; }
        if (c.open) c.send({ t: 'res', n: m.n, ...r });
      }
    });
    const parti = () => { clearTimeout(refus); if (this.conns.delete(c.peer)) this.surChange(); };
    c.on('close', parti); c.on('error', parti);
  }
  liste() { return [...this.conns].map(([id, x]) => ({ id, nom: x.nom, role: x.role, appareil: x.appareil })); }
  envoie(id, m) { const x = this.conns.get(id); if (x?.c.open) x.c.send(m); }
  tous(f) { for (const [id, x] of this.conns) { const m = f(x); if (m) this.envoie(id, m); } }
  exclure(inv) { for (const [id, x] of this.conns) if (x.inv === inv) { this.envoie(id, { t: 'refus' }); this.conns.delete(id); setTimeout(() => x.c.close(), 500); } this.surChange(); }
  ferme() { this.fini = true; clearTimeout(this.re); this.peer?.destroy(); }
}

export class Membre {
  constructor({ hub, secret, appareil, recoit, surStatut }) { Object.assign(this, { hub, secret, appareil, recoit, surStatut, n: 0, attente: new Map(), fini: false }); }
  ouvre() {
    if (this.fini) return;
    this.peer?.destroy(); this.surStatut('connexion');
    const p = this.peer = new Peer(CONFIG);
    const perdu = () => { if (this.fini || this.peer !== p) return; this.lie = false; this.surStatut('coupe'); this.attente.forEach(([, non]) => non(new Error('Centrale injoignable.'))); this.attente.clear(); clearTimeout(this.re); this.re = setTimeout(() => this.ouvre(), 6000); };
    p.on('error', perdu);
    p.on('open', () => {
      const c = this.c = p.connect(idDe(this.hub), { reliable: true });
      const t = setTimeout(perdu, 15000);
      c.on('open', () => c.send({ t: 'bonjour', secret: this.secret, appareil: this.appareil }));
      c.on('data', m => {
        if (m?.t === 'ok') { clearTimeout(t); this.lie = true; this.surStatut('ok', m); }
        else if (m?.t === 'refus') { clearTimeout(t); this.fini = true; this.surStatut('refuse'); p.destroy(); }
        else if (m?.t === 'res') { const a = this.attente.get(m.n); this.attente.delete(m.n); if (a) m.ok ? a[0](m.retour) : a[1](new Error(m.err)); }
        else if (m) this.recoit(m);
      });
      c.on('close', () => { clearTimeout(t); perdu(); });
    });
  }
  agit(op, args) {
    if (!this.lie) return Promise.reject(new Error('Centrale injoignable. Vérifie qu’elle est allumée.'));
    const n = ++this.n;
    return new Promise((oui, non) => {
      const t = setTimeout(() => { this.attente.delete(n); non(new Error('La centrale ne répond pas.')); }, 12000);
      this.attente.set(n, [v => { clearTimeout(t); oui(v); }, e => { clearTimeout(t); non(e); }]);
      this.c.send({ t: 'op', n, op, args });
    });
  }
  ferme() { this.fini = true; clearTimeout(this.re); this.peer?.destroy(); }
}
