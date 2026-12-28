// Multijoueur par code (PeerJS / WebRTC) : l'hote simule la partie, les autres suivent
const PREFIXE = 'manoir-vr-', LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const q = new URLSearchParams(location.search);
const OPT = q.get('pairs') ? { host: 'localhost', port: +q.get('pairs'), path: '/', secure: false, debug: 0 } : { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } };
export const net = {
  role: 'solo', code: '', cons: new Map(), recu() {}, arrivee() {}, depart() {},
  heberger(essai = 0) {
    return new Promise((ok, ko) => {
      if (!window.Peer) return ko(new Error('Module réseau non chargé.'));
      const code = Array.from({ length: 4 }, () => LETTRES[Math.random() * LETTRES.length | 0]).join(''), p = this.pair = new Peer(PREFIXE + code, OPT);
      const fin = setTimeout(() => { p.destroy(); ko(new Error('Le serveur de mise en relation ne répond pas. Vérifie ta connexion.')); }, 15000);
      p.on('open', () => { clearTimeout(fin); this.role = 'hote'; this.code = code; ok(code); });
      p.on('error', e => { if (e.type === 'unavailable-id' && essai < 4) { clearTimeout(fin); p.destroy(); this.heberger(essai + 1).then(ok, ko); } else if (this.role !== 'hote') { clearTimeout(fin); ko(new Error('Connexion impossible (' + e.type + ').')); } });
      p.on('disconnected', () => { if (!p.destroyed) setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 2000); });
      let n = 1;
      p.on('connection', c => { const id = n++; c.on('open', () => { this.cons.set(id, c); this.arrivee(id); }); c.on('data', d => this.recu(d, id)); const f = () => { if (this.cons.delete(id)) this.depart(id); }; c.on('close', f); c.on('error', f); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') f(); }); });
    });
  },
  rejoindre(code) {
    return new Promise((ok, ko) => {
      if (!window.Peer) return ko(new Error('Module réseau non chargé.'));
      const p = this.pair = new Peer(undefined, OPT), fin = setTimeout(() => { p.destroy(); ko(new Error('Pas de réponse. Vérifie le code, et que la partie est bien ouverte.')); }, 15000);
      p.on('error', e => { clearTimeout(fin); if (this.role !== 'invite') { p.destroy(); ko(new Error(e.type === 'peer-unavailable' ? 'Aucune partie avec ce code.' : 'Connexion impossible (' + e.type + ').')); } });
      p.on('open', () => {
        const c = p.connect(PREFIXE + code.toUpperCase().trim(), { reliable: true, serialization: 'json' });
        c.on('open', () => { clearTimeout(fin); this.role = 'invite'; this.code = code; this.cons.set(0, c); ok(); }); c.on('data', d => this.recu(d, 0));
        const f = () => { if (this.cons.delete(0)) this.depart(0); }; c.on('close', f); c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') f(); });
      });
    });
  },
  envoyer(d, id) { if (id !== undefined) { const c = this.cons.get(id); if (c?.open) c.send(d); return; } for (const c of this.cons.values()) if (c.open && !(d.k === 's' && (c.dataChannel?.bufferedAmount ?? 0) > 60000)) c.send(d); }
};
