'use strict';
const $ = id => document.getElementById(id);
const cfg = window.CLOUD_CONFIG || {};
const BUCKET = 'cloud', MAX_SIZE = 50 * 1024 * 1024, KEEP = '.dossier';
const MIN_PASS = 8;
const url = (cfg.url || '').trim().replace(/\/+$/, ''), key = (cfg.key || '').trim();
const configured = Boolean(url && key);

let sb, store, user = null, path = [], items = [], loadId = 0, recovery = false;

/* ---------- Petits outils ---------- */
function el(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);   // textContent partout : un nom de fichier n'est jamais du HTML
  n.append(...children);
  return n;
}
const fmtSize = b => b < 1024 ? b + ' o' : b < 1048576 ? (b / 1024).toFixed(0) + ' Ko' : (b / 1048576).toFixed(1).replace('.', ',') + ' Mo';
let toastTimer;
function toast(text) {
  $('toast').textContent = text; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}
const MESSAGES = [[/invalid login credentials/i, 'invalid_credentials'], [/email not confirmed/i, 'email_not_confirmed'], [/already (been )?registered/i, 'user_already_exists'],
  [/different from the old/i, 'same_password'], [/password (should|is known)/i, 'weak_password'], [/signups? not allowed|signups are disabled/i, 'signup_disabled'],
  [/email address .*(invalid|not authorized)/i, 'email_address_invalid'], [/rate limit|for security purposes/i, 'over_limit']];
function explain(e) {
  const m = String(e?.message || e || '');
  // Le code d'erreur n'est pas toujours lisible par le navigateur : dans ce cas on le déduit du message.
  const code = e?.code || (MESSAGES.find(([re]) => re.test(m)) || [])[1] || '';
  if (code === 'invalid_credentials') return 'E-mail ou mot de passe incorrect.';
  if (code === 'email_not_confirmed') return 'Confirme d\'abord ton adresse avec le lien reçu par e-mail.';
  if (code === 'user_already_exists' || code === 'email_exists') return 'Un compte existe déjà avec cet e-mail.';
  if (code === 'weak_password') return 'Mot de passe trop faible : choisis-en un plus long.';
  if (code === 'same_password') return 'C\'est déjà ton mot de passe actuel.';
  if (code === 'signup_disabled') return 'Les inscriptions sont fermées.';
  if (code === 'email_address_invalid' || code === 'email_address_not_authorized') return 'Cette adresse e-mail n\'est pas acceptée.';
  if (code.startsWith('over_')) return 'Trop d\'essais : réessaie dans quelques minutes.';
  if (/row-level security/i.test(m)) return 'Refusé : ton espace est plein.';
  if (/maximum allowed size/i.test(m)) return 'Fichier trop gros (50 Mo maximum).';
  if (/bucket not found/i.test(m)) return 'L\'espace de stockage n\'existe pas encore : lance setup.sql dans Supabase.';
  if (/fetch|network|réseau/i.test(m)) return 'Connexion au serveur impossible. Vérifie ta connexion internet.';
  return 'Erreur : ' + (m || 'inconnue');
}
function ok({ data, error }) { if (error) throw error; return data; }

/* Le stockage refuse les accents et beaucoup de symboles : on encode les noms (é devient =C3=A9) et on les décode à l'affichage. */
const enc = name => [...new TextEncoder().encode(name.normalize('NFC'))]
  .map((b, i) => { const c = String.fromCharCode(b); return /[A-Za-z0-9_-]/.test(c) || (c === '.' && i > 0) ? c : '=' + b.toString(16).toUpperCase().padStart(2, '0'); }).join('');
function dec(s) {
  try { return decodeURIComponent(s.replace(/%/g, '%25').replace(/=([0-9A-F]{2})/g, '%$1')); } catch { return s; }
}
const dirKey = (p = path) => [user.id, ...p.map(enc)].join('/');
const keyOf = (name, p = path) => dirKey(p) + '/' + enc(name);
function nameError(name) {
  if (!name) return 'Donne un nom.';
  if (name.includes('/')) return 'Le caractère « / » est interdit.';
  if (enc(name).length > 240) return 'Ce nom est trop long.';
  if (keyOf(name).length > 900) return 'Trop de dossiers imbriqués.';
  return '';
}

function ask({ title, text = '', value = null, okLabel = 'OK', danger = false, type = 'text' }) {
  $('askTitle').textContent = title; $('askText').textContent = text; $('askOk').textContent = okLabel;
  $('askOk').classList.toggle('danger', danger);
  const input = $('askInput'), dlg = $('ask');
  input.hidden = value === null; input.type = type; input.value = value ?? ''; input.setAttribute('aria-label', title);
  dlg.returnValue = ''; dlg.showModal();
  if (value !== null) { input.focus(); const dot = value.lastIndexOf('.'); input.setSelectionRange(0, dot > 0 ? dot : value.length); }
  return new Promise(res => dlg.addEventListener('close', () => {
    const v = input.value; input.value = '';
    res(dlg.returnValue !== 'ok' ? null : value === null ? true : v);
  }, { once: true }));
}
$('askOk').value = 'ok';
$('askCancel').onclick = () => $('ask').close('');

/* ---------- Connexion / inscription ---------- */
const MODES = {
  login:  { intro: 'Connecte-toi pour retrouver tes fichiers.', btn: 'Se connecter', links: ['signup', 'forgot'] },
  signup: { intro: 'Crée ton compte. Tes fichiers ne seront visibles que par toi.', btn: 'Créer mon compte', links: ['login'] },
  forgot: { intro: 'Entre ton e-mail pour recevoir un lien de réinitialisation.', btn: 'Envoyer le lien', links: ['login'] },
  reset:  { intro: 'Choisis ton nouveau mot de passe.', btn: 'Enregistrer', links: [] },
};
let mode = 'login';
function authMsg(text, good = false) { $('authMsg').textContent = text; $('authMsg').className = good ? 'ok' : ''; }
function setMode(m) {
  mode = m; authMsg('');
  const newPass = m === 'signup' || m === 'reset';
  $('authIntro').textContent = MODES[m].intro; $('authSubmit').textContent = MODES[m].btn;
  $('emailRow').hidden = m === 'reset'; $('email').required = m !== 'reset';
  $('passRow').hidden = m === 'forgot'; $('pass').required = m !== 'forgot';
  $('pass2Row').hidden = !newPass; $('pass2').required = newPass;
  $('pass').autocomplete = newPass ? 'new-password' : 'current-password';
  $('pass').minLength = newPass ? MIN_PASS : 0;
  $('pass').value = $('pass2').value = '';
  document.querySelectorAll('[data-mode]').forEach(b => { b.hidden = !MODES[m].links.includes(b.dataset.mode); });
}
document.querySelectorAll('[data-mode]').forEach(b => { b.onclick = () => setMode(b.dataset.mode); });

$('authForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('email').value.trim(), password = $('pass').value;
  if ((mode === 'signup' || mode === 'reset') && password !== $('pass2').value) return authMsg('Les deux mots de passe sont différents.');
  authMsg(''); $('authSubmit').disabled = true;
  const here = location.origin + location.pathname;
  try {
    if (mode === 'login') ok(await sb.auth.signInWithPassword({ email, password }));
    else if (mode === 'signup') {
      const { session } = ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: here } }));
      if (!session) { setMode('login'); authMsg('Compte créé. Ouvre le lien reçu par e-mail, puis connecte-toi.', true); }
    } else if (mode === 'forgot') {
      ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: here }));
      authMsg('Si un compte existe, un e-mail vient d\'être envoyé.', true);
    } else {
      ok(await sb.auth.updateUser({ password }));
      recovery = false; show((await sb.auth.getSession()).data.session); toast('Mot de passe changé.');
    }
  } catch (err) { authMsg(explain(err)); }
  $('authSubmit').disabled = false;
};
$('logout').onclick = async () => {
  if (uploading && !await ask({ title: 'Des envois sont en cours', text: 'Ils seront annulés si tu te déconnectes.', okLabel: 'Se déconnecter' })) return;
  await sb.auth.signOut({ scope: 'local' });   // ne déconnecte que cet appareil
};
$('changePass').onclick = async () => {
  const password = await ask({ title: 'Nouveau mot de passe', text: MIN_PASS + ' caractères minimum.', value: '', type: 'password', okLabel: 'Changer' });
  if (password === null) return;
  if (password.length < MIN_PASS) return toast('Mot de passe trop court : ' + MIN_PASS + ' caractères minimum.');
  try { ok(await sb.auth.updateUser({ password })); toast('Mot de passe changé.'); } catch (e) { toast(explain(e)); }
};

function show(session) {
  const next = recovery ? null : session?.user || null;
  if (next && user?.id === next.id) return;       // simple renouvellement de session
  user = next; path = []; items = []; loadId++;
  cancelUploads(); closeViewer(); if ($('ask').open) $('ask').close('');
  $('list').replaceChildren(); $('search').value = '';
  $('auth').hidden = Boolean(user); $('app').hidden = !user;
  if (user) { $('who').textContent = user.email; load(); }
  else setMode(recovery ? 'reset' : 'login');
}

/* ---------- Liste des fichiers ---------- */
async function listAll(dir) {
  const out = [];
  for (let offset = 0; ; offset += 1000) {
    const page = ok(await store.list(dir, { limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }));
    out.push(...page);
    if (page.length < 1000) return out;
  }
}
async function load() {
  const id = ++loadId;
  renderCrumbs(); $('listMsg').textContent = 'Chargement…';
  try {
    const rows = await listAll(dirKey());
    if (id !== loadId) return;                     // l'utilisateur est déjà parti ailleurs
    items = rows.filter(r => r.name !== KEEP_KEY).map(r => ({ name: dec(r.name), folder: r.id === null, size: r.metadata?.size || 0, date: r.updated_at, type: r.metadata?.mimetype || '' }))
      .sort((a, b) => b.folder - a.folder || a.name.localeCompare(b.name, 'fr', { numeric: true }));
    render();
  } catch (e) {
    if (id !== loadId) return;
    items = []; render(); $('listMsg').textContent = explain(e);
  }
}
const KEEP_KEY = enc(KEEP);
function go(p) { path = p; $('search').value = ''; items = []; $('list').replaceChildren(); load(); }
function renderCrumbs() {
  $('crumbs').replaceChildren(...['Mes fichiers', ...path].flatMap((name, i) => {
    const b = el('button', { textContent: name, onclick: () => go(path.slice(0, i)) });
    if (i === path.length) b.setAttribute('aria-current', 'page');
    return i ? ['›', b] : [b];
  }));
}
const ext = n => n.slice(n.lastIndexOf('.') + 1).toLowerCase();
const KINDS = { image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg'], video: ['mp4', 'webm', 'mov', 'm4v'], audio: ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'],
  pdf: ['pdf'], text: ['txt', 'md', 'csv', 'json', 'js', 'ts', 'css', 'html', 'xml', 'py', 'lua', 'luau', 'bat', 'log', 'ini', 'yml', 'yaml', 'c', 'cpp', 'java', 'sql'] };
const kind = n => Object.keys(KINDS).find(k => KINDS[k].includes(ext(n))) || '';
const ICONS = { image: '🖼️', video: '🎬', audio: '🎵', pdf: '📕', text: '📄', '': '📦' };

function render() {
  const q = $('search').value.trim().toLowerCase();
  const shown = items.filter(i => i.name.toLowerCase().includes(q));
  $('listMsg').textContent = shown.length ? '' : q ? 'Aucun résultat dans ce dossier.' : 'Ce dossier est vide.';
  $('list').replaceChildren(...shown.map(i => {
    const act = (icon, label, fn) => { const b = el('button', { textContent: icon, title: label, onclick: fn }); b.setAttribute('aria-label', label + ' ' + i.name); return b; };
    const icon = el('span', { textContent: i.folder ? '📁' : ICONS[kind(i.name)] }); icon.setAttribute('aria-hidden', 'true');
    const li = el('li', {}, el('button', { className: 'name', onclick: () => i.folder ? go([...path, i.name]) : open(i) }, icon, el('span', { textContent: i.name })));
    if (!i.folder) li.append(el('span', { className: 'meta date', textContent: new Date(i.date).toLocaleDateString('fr-FR') }), el('span', { className: 'meta size', textContent: fmtSize(i.size) }), act('⬇', 'Télécharger', () => download(i)));
    li.append(act('✏️', 'Renommer', () => rename(i)), act('🗑️', 'Supprimer', () => remove(i)));
    return li;
  }));
}
$('search').oninput = render;

/* ---------- Ouvrir / télécharger ---------- */
const link = async (i, opts) => ok(await store.createSignedUrl(keyOf(i.name), 3600, opts)).signedUrl;
async function download(i) {
  try { const a = el('a', { href: await link(i, { download: i.name }) }); document.body.append(a); a.click(); a.remove(); }
  catch (e) { toast(explain(e)); }
}
function closeViewer() { if ($('viewer').open) $('viewer').close(); }
$('viewClose').onclick = closeViewer;
$('viewer').onclose = () => $('viewBody').replaceChildren();   // coupe aussi le son et la vidéo
async function open(i) {
  const k = kind(i.name);
  if (!k || (k === 'text' && i.size > 1048576)) return download(i);
  const uid = user.id;
  try {
    const src = await link(i);
    let view;
    if (k === 'image') view = el('img', { src, alt: i.name });
    else if (k === 'video' || k === 'audio') view = el(k, { src, controls: true });
    else if (k === 'pdf') view = el('iframe', { src, title: i.name });
    else { const r = await fetch(src); if (!r.ok) throw new Error('fichier illisible'); view = el('pre', { textContent: await r.text() }); }
    if (user?.id !== uid || $('viewer').open) return;
    $('viewName').textContent = i.name; $('viewBody').replaceChildren(view); $('viewer').showModal();
  } catch (e) { toast(explain(e)); }
}

/* ---------- Dossiers, renommer, supprimer ---------- */
const exists = name => items.some(i => i.name.toLowerCase() === name.toLowerCase());
$('newFolder').onclick = async () => {
  const p = path, raw = await ask({ title: 'Nouveau dossier', value: '', okLabel: 'Créer' });
  if (raw === null) return;
  const name = raw.trim(), err = nameError(name) || (exists(name) ? 'Ce nom est déjà pris.' : '');
  if (err) return toast(err);
  // Le stockage ne connaît pas les dossiers vides : un petit fichier caché le fait exister.
  try { ok(await store.upload(dirKey([...p, name]) + '/' + KEEP_KEY, new Blob(['-'], { type: 'text/plain' }))); } catch (e) { toast(explain(e)); }
  if (user) load();
};
async function walk(dir) {
  const out = [];
  for (const r of await listAll(dir)) {
    if (r.id === null) out.push(...await walk(dir + '/' + r.name)); else out.push(dir + '/' + r.name);
  }
  return out;
}
/* Empêche un dossier de disparaître quand on retire son dernier fichier. */
async function keepFolder(dir) {
  if (dir.includes('/')) await store.upload(dir + '/' + KEEP_KEY, new Blob(['-'], { type: 'text/plain' }));   // « existe déjà » est normal
}
async function rename(i) {
  const raw = await ask({ title: 'Renommer', value: i.name, okLabel: 'Renommer' });
  if (raw === null) return;
  const name = raw.trim();
  if (name === i.name) return;
  const err = nameError(name) || (name.toLowerCase() !== i.name.toLowerCase() && exists(name) ? 'Ce nom est déjà pris.' : '');
  if (err) return toast(err);
  const from = keyOf(i.name), to = keyOf(name);
  try {
    if (i.folder) {
      toast('Renommage en cours…');
      for (const f of await walk(from)) ok(await store.move(f, to + f.slice(from.length)));
      toast('Dossier renommé.');
    } else ok(await store.move(from, to));
  } catch (e) { toast(explain(e)); }
  if (user) load();
}
async function remove(i) {
  const k = keyOf(i.name), dir = dirKey();
  if (!await ask({ title: 'Supprimer ' + (i.folder ? 'ce dossier' : 'ce fichier') + ' ?', text: '« ' + i.name + ' »' + (i.folder ? ' et tout son contenu seront supprimés' : ' sera supprimé') + ' définitivement.', okLabel: 'Supprimer', danger: true })) return;
  try {
    const all = i.folder ? await walk(k) : [k];
    await keepFolder(dir);
    for (let n = 0; n < all.length; n += 500) ok(await store.remove(all.slice(n, n + 500)));
    toast('Supprimé.');
  } catch (e) { toast(explain(e)); }
  if (user) load();
}

/* ---------- Envoi de fichiers (un par un, avec progression) ---------- */
let queue = [], uploading = false, currentXhr = null;
function cancelUploads() { queue = []; currentXhr?.abort(); $('upList').replaceChildren(); $('uploads').hidden = true; }
function put(k, file, onProgress) {
  return new Promise((resolve, reject) => {
    sb.auth.getSession().then(({ data }) => {
      if (!data.session) throw new Error('session expirée');
      const x = currentXhr = new XMLHttpRequest();
      x.open('POST', `${url}/storage/v1/object/${BUCKET}/${k.split('/').map(encodeURIComponent).join('/')}`);
      x.setRequestHeader('Authorization', 'Bearer ' + data.session.access_token);
      x.setRequestHeader('apikey', key);
      x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      x.setRequestHeader('x-upsert', 'false');
      x.upload.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
      x.onerror = () => reject(new Error('réseau'));
      x.onabort = () => reject(new Error('annulé'));
      x.onload = () => {
        if (x.status < 300) return resolve();
        let body = {}; try { body = JSON.parse(x.responseText); } catch {}
        reject(Object.assign(new Error(body.message || 'code ' + x.status), { duplicate: body.error === 'Duplicate' || body.statusCode === '409' || x.status === 409 }));
      };
      x.send(file);
    }).catch(reject);
  });
}
function addFiles(files) {
  for (const file of files) {
    const bar = el('progress', { max: 1, value: 0 }), state = el('span', { textContent: 'en attente' });
    bar.setAttribute('aria-label', 'Envoi de ' + file.name);
    const li = el('li', {}, file.name + ' — ', state, bar);
    $('upList').append(li); $('uploads').hidden = false;
    const fail = text => { state.textContent = text; state.className = 'bad'; bar.remove(); };
    const err = file.size > MAX_SIZE ? 'Trop gros (50 Mo maximum).' : nameError(file.name);
    if (err) fail(err); else queue.push({ file, path, uid: user.id, bar, state, fail });
  }
  pump();
}
async function pump() {
  if (uploading) return;
  uploading = true;
  for (let job; (job = queue.shift());) {
    const { file, bar, state, fail } = job, dot = file.name.lastIndexOf('.');
    const base = dot > 0 ? file.name.slice(0, dot) : file.name, suffix = dot > 0 ? file.name.slice(dot) : '';
    state.textContent = 'envoi…';
    try {
      for (let n = 0; ; n++) {                      // déjà pris ? « photo (1).jpg », jamais d'écrasement
        const name = n ? `${base} (${n})${suffix}` : file.name;
        try { await put([job.uid, ...job.path.map(enc), enc(name)].join('/'), file, v => { bar.value = v; }); break; }
        catch (e) { if (!e.duplicate || n >= 50) throw e; }
      }
      state.textContent = 'envoyé ✓'; state.className = 'good'; bar.remove();
    } catch (e) { fail(explain(e)); }
    currentXhr = null;
    if (user?.id === job.uid && path.join('/') === job.path.join('/')) load();
  }
  uploading = false;
}
$('uploadBtn').onclick = () => $('picker').click();
$('picker').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
$('closeUploads').onclick = () => { $('uploads').hidden = true; };
window.addEventListener('beforeunload', e => { if (uploading) e.preventDefault(); });

let dragDepth = 0;
const hasFiles = e => user && e.dataTransfer?.types.includes('Files');
document.addEventListener('dragenter', e => { if (hasFiles(e)) { dragDepth++; $('drop').hidden = false; } });
document.addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) { dragDepth = 0; $('drop').hidden = true; } });
document.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
document.addEventListener('drop', e => {
  if (!e.dataTransfer?.types.includes('Files')) return;
  e.preventDefault(); dragDepth = 0; $('drop').hidden = true;
  if (!user || $('ask').open || $('viewer').open) return;
  const entries = [...e.dataTransfer.items].filter(i => i.kind === 'file').map(i => ({ file: i.getAsFile(), dir: i.webkitGetAsEntry?.()?.isDirectory }));
  if (entries.some(x => x.dir)) toast('Les dossiers ne peuvent pas être déposés : crée le dossier ici, puis dépose les fichiers dedans.');
  addFiles(entries.filter(x => !x.dir && x.file).map(x => x.file));
});

/* ---------- Démarrage ---------- */
if (!configured) $('setup').hidden = false;
else {
  sb = supabase.createClient(url, key);
  store = sb.storage.from(BUCKET);
  // setTimeout : Supabase déconseille d'appeler ses fonctions directement dans ce rappel.
  sb.auth.onAuthStateChange((event, session) => setTimeout(() => {
    if (event === 'PASSWORD_RECOVERY') recovery = true;
    if (event === 'SIGNED_OUT') recovery = false;
    show(session);
  }, 0));
}
