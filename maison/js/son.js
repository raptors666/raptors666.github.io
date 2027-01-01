// Voix (écoute et synthèse), sonneries et lecteur audio de cet appareil.
import { norm } from './outils.js';

const Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
export const voixDispo = !!Reco;
let parle = 0, reveil = null, session = null;

export function dire(texte) {
  if (!window.speechSynthesis || !texte) return Promise.resolve();
  return new Promise(ok => {
    const u = new SpeechSynthesisUtterance(texte); u.lang = 'fr-FR';
    const v = speechSynthesis.getVoices().filter(x => /^fr/i.test(x.lang)); u.voice = v.find(x => /fr[-_]FR/i.test(x.lang) && /google|natural|premium|enhanced/i.test(x.name)) || v.find(x => /fr[-_]FR/i.test(x.lang)) || v[0] || null;
    let fait = false; const fin = () => { if (!fait) { fait = true; parle--; lecteur.attenue(false); relance(); ok(); } };
    parle++; pauseReveil(); lecteur.attenue(true); u.onend = u.onerror = fin; setTimeout(fin, 2500 + texte.length * 110);
    speechSynthesis.speak(u);
  });
}
export const tais = () => window.speechSynthesis?.cancel();

// Une question, une réponse. surTexte reçoit le texte provisoire pendant qu'on parle.
export function ecoute(surTexte) {
  return new Promise((ok, non) => {
    if (!Reco) return non(new Error('La dictée n’existe pas dans ce navigateur. Écris ta demande, ou ouvre Maisonnée dans Chrome, Edge ou Safari.'));
    pauseReveil(); tais();
    const r = session = new Reco(); let t = '';
    Object.assign(r, { lang: 'fr-FR', interimResults: true, maxAlternatives: 1 });
    r.onresult = e => { t = Array.from(e.results, x => x[0].transcript).join(' '); surTexte?.(t); };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') non(new Error('Le micro est bloqué. Autorise-le pour ce site dans les réglages du navigateur.')); else if (e.error === 'network') non(new Error('La reconnaissance vocale a besoin d’internet.')); };
    r.onend = () => { session = null; relance(); ok(t.trim()); };
    try { r.start(); } catch (e) { non(e); }
  });
}
export const arreteEcoute = () => session?.stop();

// Mot-clé « OK Maison » : écoute continue, uniquement si l'utilisateur l'a activée.
let mot = null;
export const MOTCLE = /\b(?:ok|okay|dis|he|hey) maison(?:nee)?\b ?(.*)$/;
export function motCle(actif, surCommande) { mot = actif && Reco ? surCommande : null; mot ? relance() : pauseReveil(); }
function pauseReveil() { const r = reveil; reveil = null; try { r?.abort(); } catch { /* déjà arrêté */ } }
function relance() {
  if (!mot || reveil || session || parle > 0 || document.hidden) return;
  const r = reveil = new Reco(); Object.assign(r, { lang: 'fr-FR', continuous: true, interimResults: false });
  r.onresult = e => { const m = norm(e.results[e.results.length - 1][0].transcript).match(MOTCLE); if (m) { pauseReveil(); mot?.(m[1].trim()); } };
  r.onerror = e => { if (e.error === 'not-allowed') mot = null; };
  r.onend = () => { if (reveil === r) { reveil = null; setTimeout(relance, 800); } };
  try { r.start(); } catch { reveil = null; }
}
document.addEventListener('visibilitychange', () => document.hidden ? pauseReveil() : relance());

/* ---------- sonneries ---------- */
let ctx;
export function deverrouilleSon() { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); }
export function carillon(notes = [659, 523], vol = 0.25) {
  try { deverrouilleSon(); } catch { return; }
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * 0.28, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 1);
  });
}
let boucle;
export function sonnerie(genre) {
  const notes = { alerte: [988, 740, 988, 740], reveil: [523, 659, 784, 1047], minuteur: [784, 784, 1047] }[genre];
  if (boucle?.genre === genre || (!notes && !boucle)) return;
  clearInterval(boucle?.i); boucle = null;
  if (notes) { carillon(notes, 0.35); boucle = { genre, i: setInterval(() => carillon(notes, 0.35), 2200) }; }
}

/* ---------- lecteur local ---------- */
const audio = new Audio(); audio.preload = 'none';
export const lecteur = {
  media: null, pour: [], erreur: '', vol: 60, surChange: () => {},
  joue(media, pour = ['ici']) {
    this.media = media; this.pour = pour; this.erreur = '';
    if (media.genre === 'youtube' || media.genre === 'video') { audio.pause(); return this.surChange(); }
    audio.src = media.url; audio.volume = this.vol / 100;
    audio.play().catch(e => { if (e.name === 'AbortError') return; this.erreur = e.name === 'NotAllowedError' ? 'Le navigateur attend un geste : appuie sur lecture.' : 'Ce flux ne répond pas. Essaie une autre source.'; this.surChange(); });
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: media.titre, artist: media.sous || 'Maisonnée' });
      navigator.mediaSession.setActionHandler('play', () => this.bascule(true)); navigator.mediaSession.setActionHandler('pause', () => this.bascule(false));
    }
    this.surChange();
  },
  enLecture() { return !audio.paused || (this.media?.genre !== 'audio' && !!this.media); },
  bascule(v = audio.paused) { if (!this.media) return; if (this.media.genre !== 'audio') { if (!v) this.stop(); return; } v ? audio.play().catch(() => {}) : audio.pause(); },
  stop() { audio.pause(); audio.removeAttribute('src'); this.media = null; this.pour = []; this.erreur = ''; this.surChange(); },
  volume(v) { this.vol = v; audio.volume = v / 100; },
  attenue(oui) { audio.volume = this.vol / 100 * (oui ? 0.2 : 1); },
  position() { return { t: audio.currentTime || 0, d: Number.isFinite(audio.duration) ? audio.duration : 0 }; },
  va(t) { audio.currentTime = t; },
};
for (const ev of ['play', 'pause', 'ended', 'loadedmetadata']) audio.addEventListener(ev, () => lecteur.surChange());
audio.addEventListener('error', () => { if (lecteur.media && audio.getAttribute('src')) { lecteur.erreur = 'Ce flux ne répond pas. Essaie une autre source.'; lecteur.surChange(); } });

export async function enregistre(maxS = 20) {
  const flux = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => { throw new Error('Le micro est bloqué ou absent.'); });
  const r = new MediaRecorder(flux, { audioBitsPerSecond: 32000 }), morceaux = [];
  r.ondataavailable = e => morceaux.push(e.data);
  const fini = new Promise(ok => r.onstop = () => { flux.getTracks().forEach(t => t.stop()); const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(new Blob(morceaux, { type: r.mimeType })); });
  r.start(); setTimeout(() => r.state === 'recording' && r.stop(), maxS * 1000);
  return { stop: () => r.state === 'recording' && r.stop(), fini };
}
export function joueMessage(url) { return new Promise(ok => { const a = new Audio(url); lecteur.attenue(true); const fin = () => { lecteur.attenue(false); ok(); }; a.onended = a.onerror = fin; a.play().catch(fin); }); }
