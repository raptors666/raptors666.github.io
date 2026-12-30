// Sons positionnels (casque VR : HRTF) et musique
const LISTE = ['tir', 'rafale', 'impact', 'tete', 'recharge', 'vide', 'tir_ak', 'tir_mitraillette', 'tir_revolver', 'tir_pompe', 'pompe', 'chargeur', 'grogne1', 'grogne2', 'grogne3', 'grogne4', 'grogne5', 'attaque', 'mort1', 'mort2', 'porte', 'boss_rugit', 'boss_frappe', 'boule', 'explosion', 'blesse', 'pas1', 'pas2', 'vague', 'victoire', 'defaite', 'ambiance', 'combat', 'boss', 'station', 'vitre'];
export const sons = {
  buf: {}, mus: {}, vol: 1, n: 0,
  async charger(maj) { this.brut = {}; await Promise.all(LISTE.map(async n => { this.brut[n] = await (await fetch(`assets/sons/${n}.mp3`)).arrayBuffer(); maj(); })); },
  async demarrer() { // doit partir d'un clic
    if (this.ctx) return this.ctx.resume();
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.sortie = c.createDynamicsCompressor(); this.sortie.connect(c.destination); this.fx = c.createGain(); this.fx.connect(this.sortie);
    await Promise.all(LISTE.map(async n => { this.buf[n] = await c.decodeAudioData(this.brut[n].slice(0)); }));
    for (const n of ['ambiance', 'combat', 'boss', 'station']) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.sortie); s.start(); this.mus[n] = g; }
    this.musique(this.voulu || 'ambiance');
  },
  musique(n) { this.voulu = n; if (!this.ctx) return; const v = { ambiance: { ambiance: .55 }, combat: { ambiance: .25, combat: .26 }, boss: { boss: .38 }, station: { station: .5 }, rien: {} }[n]; for (const k in this.mus) this.mus[k].gain.setTargetAtTime(v[k] || 0, this.ctx.currentTime, .8); },
  jouer(n, p, vol = 1, pitch = .08) {
    if (!this.ctx || !this.buf[n] || this.n > 26) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitch; g.gain.value = vol; s.connect(g); this.n++; s.onended = () => { this.n--; g.disconnect(); };
    if (p) { const q = c.createPanner(); q.panningModel = this.vr ? 'HRTF' : 'equalpower'; q.refDistance = 2; q.rolloffFactor = 1.1; q.positionX.value = p.x; q.positionY.value = p.y ?? 1.4; q.positionZ.value = p.z; g.connect(q).connect(this.fx); } else g.connect(this.fx);
    s.start();
  },
  oreille(m) { const l = this.ctx?.listener; if (!l) return; const e = m.elements; if (l.positionX) { l.positionX.value = e[12]; l.positionY.value = e[13]; l.positionZ.value = e[14]; l.forwardX.value = -e[8]; l.forwardY.value = -e[9]; l.forwardZ.value = -e[10]; l.upX.value = e[4]; l.upY.value = e[5]; l.upZ.value = e[6]; } else { l.setPosition(e[12], e[13], e[14]); l.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]); } }
};
