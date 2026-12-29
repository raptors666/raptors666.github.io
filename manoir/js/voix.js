// Chat vocal de proximite : voix en direct entre joueurs (WebRTC), placee dans l'espace et attenuee par la distance
import { net } from './reseau.js';
import { sons } from './sons.js';
const PLEIN = 2, MUET = 18; // metres : plein volume jusqu'a 2 m, plus rien au-dela de 18 m
export const voix = {
  etat: 'absent', // absent | demande | refuse | ouvert | coupe
  liens: new Map(), liste: [], attente: [], essai: new Map(), pret: false, moi: 0, niveauMoi: 0,
  // demande le micro (a faire sur un clic, avant d'entrer en VR)
  async activer() {
    if (this.flux) { this.couper(false); return true; }
    if (!navigator.mediaDevices?.getUserMedia) { this.etat = 'refuse'; return false; }
    this.etat = 'demande';
    try { this.flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { this.etat = 'refuse'; return false; }
    this.flux.getAudioTracks()[0].addEventListener('ended', () => { this.flux = null; this.src?.disconnect(); this.src = null; this.etat = 'absent'; });
    this.couper(false); this.brancher(); return true;
  },
  couper(v) { this.etat = v ? 'coupe' : 'ouvert'; for (const p of this.flux?.getAudioTracks() || []) p.enabled = !v; },
  async basculer() { if (this.etat === 'ouvert') this.couper(true); else if (this.etat === 'coupe') this.couper(false); else if (this.etat !== 'demande') await this.activer(); return this.etat; },
  brancher() { if (!this.flux || !this.sortie || this.src) return; const c = sons.ctx; this.src = c.createMediaStreamSource(this.flux); this.ana = c.createAnalyser(); this.ana.fftSize = 512; this.src.connect(this.ana); this.src.connect(this.sortie); },
  // le son est lance : on peut appeler et repondre. Sans micro, on envoie du silence et on entend quand meme les autres
  demarrer() {
    if (this.pret || !sons.ctx || !net.pair) return; this.pret = true; this.sortie = sons.ctx.createMediaStreamDestination(); this.brancher();
    net.pair.on('call', a => { this.attente.push(a); this.repondre(); });
  },
  // liste envoyee par l'hote : [numero, identifiant, spectateur]
  maj(l, moi) { this.liste = l; this.moi = moi; for (const id of this.liens.keys()) if (!l.some(e => e[0] === id)) this.fermer(id); this.repondre(); this.appeler(0); },
  repondre() { this.attente = this.attente.filter(a => { const e = this.liste.find(q => q[1] === a.peer && q[0] !== this.moi); if (!e) return true; a.answer(this.sortie.stream); this.lier(e[0], a); return false; }).slice(-4); },
  appeler(t) { // le plus grand numero appelle le plus petit
    if (!this.pret) return;
    for (const [id, pair] of this.liste) { if (id >= this.moi || this.liens.has(id) || t - (this.essai.get(id) ?? -9) < 3) continue; this.essai.set(id, t); const a = net.pair.call(pair, this.sortie.stream); if (a) this.lier(id, a); }
  },
  lier(id, a) {
    this.fermer(id); const L = { a, n: 0 }; this.liens.set(id, L); const fin = () => { if (this.liens.get(id) === L) this.fermer(id); }; a.on('close', fin); a.on('error', fin);
    a.on('stream', f => {
      if (L.src || this.liens.get(id) !== L) return; const c = sons.ctx; L.el = new Audio(); L.el.srcObject = f; L.el.muted = true; L.el.play().catch(() => {}); // Chrome ne decode le flux que s'il est relie a un lecteur
      L.src = c.createMediaStreamSource(f); L.ana = c.createAnalyser(); L.ana.fftSize = 512; L.mur = c.createBiquadFilter(); L.mur.type = 'lowpass'; L.mur.frequency.value = 9000; L.g = c.createGain(); L.g.gain.value = 0; L.pan = c.createPanner(); L.pan.panningModel = 'HRTF'; L.pan.rolloffFactor = 0;
      L.src.connect(L.ana); L.src.connect(L.mur).connect(L.g).connect(L.pan).connect(sons.sortie);
    });
  },
  fermer(id) { const L = this.liens.get(id); if (!L) return; this.liens.delete(id); try { L.a.close(); } catch { /* deja ferme */ } for (const k of ['src', 'mur', 'g', 'pan']) L[k]?.disconnect(); if (L.el) L.el.srcObject = null; },
  niveau(a) { const b = this.b ??= new Float32Array(512); a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; return Math.sqrt(s / 512); },
  gain: d => Math.pow(Math.max(0, Math.min(1, (MUET - d) / (MUET - PLEIN))), 1.7),
  // pos(id) -> position de la tete du joueur, ou null ; mur(p) -> true si une cloison nous separe
  animer(dt, t, oreille, pos, mur) {
    if (!this.pret) return; this.appeler(t); const k = sons.ctx.currentTime; this.niveauMoi = this.ana && this.etat === 'ouvert' ? this.niveau(this.ana) : 0;
    for (const [id, spec] of this.liste.map(e => [e[0], e[2]])) {
      const L = this.liens.get(id); if (!L?.src) continue; const p = pos(id); let g = 0;
      if (spec) { g = .8; for (const [q, v] of [['positionX', oreille.x], ['positionY', oreille.y], ['positionZ', oreille.z - .01]]) L.pan[q].value = v; } // un spectateur n'a pas de corps : voix centree
      else if (p) { const c = mur(p); g = this.gain(p.distanceTo(oreille)) * (c ? .5 : 1); L.mur.frequency.setTargetAtTime(c ? 700 : 9000, k, .15); L.pan.positionX.setTargetAtTime(p.x, k, .04); L.pan.positionY.setTargetAtTime(p.y, k, .04); L.pan.positionZ.setTargetAtTime(p.z, k, .04); }
      L.g.gain.setTargetAtTime(g * 1.25, k, .08); L.n += (this.niveau(L.ana) - L.n) * Math.min(1, dt * 12);
    }
  },
  parle(id) { return (this.liens.get(id)?.n ?? 0) > .012; }
};
