// Logique commune au programme PC (Node) et à la démo en ligne (navigateur) :
// appareils, ambiances, programmes horaires. Les pilotes (marques) sont fournis de l'extérieur.

const id = () => Math.random().toString(36).slice(2, 10);
const texte = (v, max = 40) => String(v ?? '').trim().slice(0, max);

export function nettoyer(c = {}) {
  const r = {};
  if (typeof c.on === 'boolean') r.on = c.on;
  if (Number.isFinite(c.lum)) r.lum = Math.min(100, Math.max(1, Math.round(c.lum)));
  if (/^#[0-9a-f]{6}$/i.test(c.couleur)) r.couleur = c.couleur.toLowerCase();
  else if (Number.isFinite(c.temp)) r.temp = Math.min(6500, Math.max(2200, Math.round(c.temp)));
  // Régler la luminosité ou la couleur d'une lampe éteinte l'allume.
  if (r.on === undefined && Object.keys(r).length) r.on = true;
  return r;
}

function fusionner(etat, c) {
  const e = { ...etat, ...c };
  if (c.couleur) delete e.temp;
  if (c.temp) delete e.couleur;
  return e;
}

// Appareils virtuels : servent à essayer l'application sans matériel.
export const piloteVirtuel = {
  lire: async (d) => d.etat ?? { on: false },
  regler: async () => {},
};

export const appareilsVirtuels = () => [
  ['Lampe du salon', 'Salon', 'lumiere', { lum: true, couleur: true, temp: true }, { on: true, lum: 70, temp: 2700 }],
  ['Spots', 'Salon', 'lumiere', { lum: true, couleur: true, temp: true }, { on: true, lum: 45, couleur: '#7a5cff' }],
  ['Prise télé', 'Salon', 'prise', {}, { on: true }],
  ['Lampe de chevet', 'Chambre', 'lumiere', { lum: true, temp: true }, { on: false, lum: 30, temp: 2400 }],
  ['Prise PC', 'Chambre', 'prise', {}, { on: false }],
  ['Cafetière', 'Cuisine', 'prise', {}, { on: false }],
].map(([nom, piece, genre, caps, etat]) => ({ id: id(), type: 'virtuel', nom, piece, genre, caps, etat }));

export class Maison {
  constructor({ config = {}, pilotes = {}, sauver = () => {} } = {}) {
    this.config = { appareils: [], ambiances: [], programmes: [], ...config };
    this.pilotes = { virtuel: piloteVirtuel, ...pilotes };
    this.sauver = () => sauver(this.config);
    this.vivant = new Map(); // id -> { etat, enLigne, rev }
    this.derniereMinute = null;
    this.derniereLecture = 0;
    for (const d of this.config.appareils) this.#vie(d);
  }

  #vie(d) {
    if (!this.vivant.has(d.id)) this.vivant.set(d.id, { etat: d.etat ?? {}, enLigne: d.type === 'virtuel', rev: 0 });
    return this.vivant.get(d.id);
  }

  #trouver(liste, x, quoi) {
    const r = this.config[liste].find((e) => e.id === x);
    if (!r) throw new Error(`${quoi} introuvable`);
    return r;
  }

  etat() {
    return {
      appareils: this.config.appareils.map((d) => {
        const v = this.#vie(d);
        return { id: d.id, type: d.type, nom: d.nom, piece: d.piece, genre: d.genre, caps: d.caps ?? {}, ip: d.ip, etat: v.etat, enLigne: v.enLigne };
      }),
      ambiances: this.config.ambiances.map(({ id, nom, reglages }) => ({ id, nom, nombre: reglages.length })),
      programmes: this.config.programmes,
    };
  }

  // Relit l'état réel des appareils (au plus une fois toutes les 4 s).
  async actualiser(force = false) {
    if (!force && Date.now() - this.derniereLecture < 4000) return;
    this.derniereLecture = Date.now();
    await Promise.all(this.config.appareils.map(async (d) => {
      const v = this.#vie(d);
      const rev = v.rev;
      try {
        const etat = await this.pilotes[d.type].lire(d);
        if (v.rev !== rev) return; // réglé entre-temps : cette lecture est périmée
        v.etat = etat;
        v.enLigne = true;
      } catch {
        if (v.rev === rev) v.enLigne = false;
      }
    }));
  }

  async regler({ id: x, changements }) {
    const d = this.#trouver('appareils', x, 'Appareil');
    const c = nettoyer(changements);
    if (!d.caps?.lum) delete c.lum;
    if (!d.caps?.couleur) delete c.couleur;
    if (!d.caps?.temp) delete c.temp;
    if (!Object.keys(c).length) return;
    const v = this.#vie(d);
    v.rev++;
    try {
      await this.pilotes[d.type].regler(d, c, v.etat);
    } catch (e) {
      v.enLigne = false;
      throw new Error(`${d.nom} ne répond pas (${e.message})`);
    }
    v.rev++;
    v.etat = fusionner(v.etat, c);
    v.enLigne = true;
    if (d.type === 'virtuel') { d.etat = v.etat; this.sauver(); }
  }

  async #plusieurs(reglages) {
    const r = await Promise.allSettled(reglages.map((x) => this.regler(x)));
    const rates = r.filter((x) => x.status === 'rejected').map((x) => x.reason.message);
    if (rates.length) throw new Error(rates.join(' · '));
  }

  tout({ on, piece }) {
    return this.#plusieurs(this.config.appareils
      .filter((d) => piece === undefined || d.piece === piece)
      .map((d) => ({ id: d.id, changements: { on: !!on } })));
  }

  // Ajoute des appareils ; ceux déjà présents (même type + adresse + voie) sont ignorés.
  ajouter(liste) {
    const cle = (d) => [d.type, d.ip, d.voie ?? ''].join('|');
    const connus = new Set(this.config.appareils.filter((d) => d.type !== 'virtuel').map(cle));
    const nouveaux = liste.filter((d) => d.type === 'virtuel' || !connus.has(cle(d)))
      .map((d) => ({ ...d, id: id(), nom: texte(d.nom) || 'Appareil', piece: texte(d.piece) || 'Sans pièce' }));
    this.config.appareils.push(...nouveaux);
    nouveaux.forEach((d) => this.#vie(d));
    this.sauver();
    return nouveaux.length;
  }

  ajouterVirtuels() { return this.ajouter(appareilsVirtuels()); }

  modifier({ id: x, nom, piece, genre }) {
    const d = this.#trouver('appareils', x, 'Appareil');
    d.nom = texte(nom) || d.nom;
    d.piece = texte(piece) || 'Sans pièce';
    if (genre === 'prise' || genre === 'lumiere') d.genre = genre;
    this.sauver();
  }

  supprimer({ id: x }) {
    this.config.appareils = this.config.appareils.filter((d) => d.id !== x);
    this.vivant.delete(x);
    for (const a of this.config.ambiances) a.reglages = a.reglages.filter((r) => r.id !== x);
    this.config.ambiances = this.config.ambiances.filter((a) => a.reglages.length);
    const ambiances = new Set(this.config.ambiances.map((a) => a.id));
    this.config.programmes = this.config.programmes.filter((p) => (p.cible.type === 'ambiance' ? ambiances.has(p.cible.id) : p.cible.id !== x));
    this.sauver();
  }

  // Une ambiance = photo de l'état actuel des appareils choisis.
  ambianceCreer({ nom, appareils }) {
    const reglages = this.config.appareils.filter((d) => appareils?.includes(d.id)).map((d) => {
      const e = this.#vie(d).etat;
      return { id: d.id, changements: e.on ? nettoyer(e) : { on: false } };
    });
    if (!texte(nom)) throw new Error('Donne un nom à l’ambiance');
    if (!reglages.length) throw new Error('Choisis au moins un appareil');
    this.config.ambiances.push({ id: id(), nom: texte(nom), reglages });
    this.sauver();
  }

  ambianceLancer({ id: x }) { return this.#plusieurs(this.#trouver('ambiances', x, 'Ambiance').reglages); }

  ambianceSupprimer({ id: x }) {
    this.config.ambiances = this.config.ambiances.filter((a) => a.id !== x);
    this.config.programmes = this.config.programmes.filter((p) => p.cible.id !== x);
    this.sauver();
  }

  programmeCreer({ heure, jours, cible }) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(heure)) throw new Error('Heure invalide');
    const j = [...new Set(jours ?? [])].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
    if (!j.length) throw new Error('Choisis au moins un jour');
    const ambiance = cible?.type === 'ambiance';
    this.#trouver(ambiance ? 'ambiances' : 'appareils', cible?.id, ambiance ? 'Ambiance' : 'Appareil');
    const c = ambiance ? { type: 'ambiance', id: cible.id } : { type: 'appareil', id: cible.id, on: !!cible.on };
    this.config.programmes.push({ id: id(), heure, jours: j, cible: c, actif: true });
    this.sauver();
  }

  programmeActiver({ id: x, actif }) { this.#trouver('programmes', x, 'Programme').actif = !!actif; this.sauver(); }

  programmeSupprimer({ id: x }) {
    this.config.programmes = this.config.programmes.filter((p) => p.id !== x);
    this.sauver();
  }

  // À appeler plusieurs fois par minute : chaque programme ne part qu'une fois.
  async horloge(d = new Date()) {
    const minute = Math.floor(d.getTime() / 60000);
    if (minute === this.derniereMinute) return;
    this.derniereMinute = minute;
    const heure = [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':');
    await Promise.allSettled(this.config.programmes
      .filter((p) => p.actif && p.heure === heure && p.jours.includes(d.getDay()))
      .map(async (p) => (p.cible.type === 'ambiance'
        ? this.ambianceLancer(p.cible)
        : this.regler({ id: p.cible.id, changements: { on: p.cible.on } }))));
  }
}

// Actions que l'interface peut demander (partagées par le serveur et la démo).
export const ACTIONS = ['regler', 'tout', 'ajouterVirtuels', 'modifier', 'supprimer', 'ambianceCreer', 'ambianceLancer',
  'ambianceSupprimer', 'programmeCreer', 'programmeActiver', 'programmeSupprimer'];
