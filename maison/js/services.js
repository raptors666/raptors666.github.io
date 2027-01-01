// Services en ligne gratuits, sans clé (sauf TomTom, facultatif, pour le vrai trafic).
const json = async (u, ms = 9000) => {
  const r = await fetch(u, { signal: AbortSignal.timeout(ms), referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error('Le service a répondu ' + r.status);
  return r.json();
};
export const CIEL = c => c === 0 ? ['soleil', 'ciel dégagé'] : c <= 2 ? ['voile', 'éclaircies'] : c === 3 ? ['nuage', 'ciel couvert'] : c <= 48 ? ['nuage', 'brouillard'] : c <= 57 ? ['pluie', 'bruine']
  : c <= 67 ? ['pluie', 'pluie'] : c <= 77 ? ['neige', 'neige'] : c <= 82 ? ['pluie', 'averses'] : c <= 86 ? ['neige', 'averses de neige'] : ['orage', 'orage'];
export async function meteo({ lat, lon }) {
  const d = await json(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`);
  return { t: Date.now(), ici: { temp: d.current.temperature_2m, ressenti: d.current.apparent_temperature, code: d.current.weather_code, vent: d.current.wind_speed_10m },
    jours: d.daily.time.map((j, i) => ({ j, code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i], pluie: d.daily.precipitation_probability_max[i] ?? 0 })) };
}
export const villes = async q => ((await json(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=fr`)).results || [])
  .map(v => ({ ville: v.name, detail: [v.admin1, v.country].filter(Boolean).join(', '), lat: v.latitude, lon: v.longitude }));
export const adresses = async q => ((await json(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5&lang=fr`)).features || [])
  .map(f => ({ adresse: [[f.properties.housenumber, f.properties.street].filter(Boolean).join(' ') || f.properties.name, f.properties.postcode, f.properties.city].filter(Boolean).join(', '), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }));

export async function trajet(a, b, cle) {
  if (cle) {
    const s = (await json(`https://api.tomtom.com/routing/1/calculateRoute/${a.lat},${a.lon}:${b.lat},${b.lon}/json?traffic=true&computeTravelTimeFor=all&key=${encodeURIComponent(cle)}`)).routes[0].summary;
    return { s: s.travelTimeInSeconds, retard: Math.max(0, s.travelTimeInSeconds - (s.noTrafficTravelTimeInSeconds ?? s.travelTimeInSeconds)), km: s.lengthInMeters / 1000, reel: true };
  }
  const r = (await json(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`)).routes[0];
  return { s: r.duration, km: r.distance / 1000, reel: false };
}
export const lienTrajet = (a, b) => `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lon}&destination=${b.lat},${b.lon}&travelmode=driving`;

export const RADIOS = [
  ['France Inter', 'franceinter'], ['franceinfo', 'franceinfo'], ['France Culture', 'franceculture'], ['France Musique', 'francemusique'], ['FIP', 'fip'], ['Mouv’', 'mouv'],
].map(([titre, c]) => ({ titre, sous: 'Radio France', url: `https://icecast.radiofrance.fr/${c}-midfi.mp3`, genre: 'audio', image: '' }));
export async function chercheRadios(q) {
  const u = h => `https://${h}.api.radio-browser.info/json/stations/search?name=${encodeURIComponent(q)}&limit=12&hidebroken=true&order=clickcount&reverse=true&is_https=true`;
  const l = await json(u('de1')).catch(() => json(u('fi1')));
  return l.filter(s => /^https:/.test(s.url_resolved)).map(s => ({ titre: s.name.trim(), sous: s.country || 'Radio', url: s.url_resolved, genre: 'audio', image: /^https:/.test(s.favicon) ? s.favicon : '' }));
}
export const cherchePodcasts = async q => (await json(`https://itunes.apple.com/search?media=podcast&country=FR&limit=8&term=${encodeURIComponent(q)}`)).results
  .map(p => ({ id: p.collectionId, titre: p.collectionName, sous: p.artistName, image: p.artworkUrl100 || '' }));
export const episodes = async id => (await json(`https://itunes.apple.com/lookup?id=${+id}&country=FR&media=podcast&entity=podcastEpisode&limit=12`)).results
  .filter(e => e.episodeUrl).map(e => ({ titre: e.trackName, sous: e.collectionName, url: e.episodeUrl.replace(/^http:/, 'https:'), genre: /^video/.test(e.episodeContentType) ? 'video' : 'audio', image: e.artworkUrl160 || '', date: e.releaseDate }));
export async function encyclopedie(q) {
  const sujet = q.replace(/^\s*(qui (est|était|etait|sont)|qu['’ ]est[- ]ce que? (?:c['’]est (?:que )?|qu['’])?|c['’]est quoi|parle[- ]moi d[e']|que signifie|où (?:est|se trouve)|définition de?)\s*/i, '').replace(/^(?:une?|les?|la|des|du|l['’])\s*/i, '').replace(/\?/g, '').trim();
  const r = await json(`https://fr.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&gsrsearch=${encodeURIComponent(sujet || q)}&prop=extracts&exintro=1&explaintext=1&exsentences=2`);
  const p = Object.values(r.query?.pages || {})[0];
  return p?.extract ? { texte: p.extract.trim(), titre: p.title, lien: `https://fr.wikipedia.org/?curid=${p.pageid}` } : null;
}
export function youtubeId(u) { return u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/)?.[1] || null; }

/* Agenda : import / export au format .ics (Google Agenda, Apple, Outlook). Les répétitions ne sont pas dépliées. */
export function lisICS(txt) {
  const evs = []; let e = null;
  for (const l of txt.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
    if (l === 'BEGIN:VEVENT') e = {}; else if (l === 'END:VEVENT') { if (e?.t) evs.push(e); e = null; } else if (e) {
      const i = l.indexOf(':'), cle = l.slice(0, i), v = l.slice(i + 1), c = cle.split(';')[0], t = v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
      if (c === 'SUMMARY') e.titre = t; if (c === 'LOCATION') e.lieu = t; if (c === 'RRULE') e.repete = true;
      if (c === 'DTSTART') { const m = v.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/); if (m) { const a = [+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)]; e.t = m[7] ? Date.UTC(...a) : +new Date(...a); e.jour = !m[4]; } }
    }
  }
  return evs;
}
export function ecrisICS(evs) {
  const f = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), q = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const j = t => { const d = new Date(t); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Maisonnee//FR', ...evs.flatMap(e => ['BEGIN:VEVENT', `UID:${e.id}@maisonnee`, `DTSTAMP:${f(Date.now())}`, e.jour ? `DTSTART;VALUE=DATE:${j(e.t)}` : `DTSTART:${f(e.t)}`, `SUMMARY:${q(e.titre)}`, ...(e.lieu ? [`LOCATION:${q(e.lieu)}`] : []), 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}
