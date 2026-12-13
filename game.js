/* APEX RIVALS — simulateur de course arcade (three.js r149) */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const rand = (a, b) => a + Math.random() * (b - a);
const fmtTime = t => { if (!isFinite(t) || t < 0) return '--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); };

/* ======================================================= SETTINGS */
const settings = { track: 0, bots: 5, difficulty: 1, laps: 3, color: 0, volume: 0.8, quality: 'high', cam: 0 };
try { Object.assign(settings, JSON.parse(localStorage.getItem('apex_settings') || '{}')); } catch (e) {}
const saveSettings = () => { try { localStorage.setItem('apex_settings', JSON.stringify(settings)); } catch (e) {} };
const records = (() => { try { return JSON.parse(localStorage.getItem('apex_records') || '{}'); } catch (e) { return {}; } })();
const saveRecords = () => { try { localStorage.setItem('apex_records', JSON.stringify(records)); } catch (e) {} };

const CAR_COLORS = [0xd81e2c, 0x1565d8, 0xf2b705, 0x14a46c, 0xff6a00, 0x7d3cff, 0xf0f0f0, 0x1b1b1f];
const BOT_NAMES = ['Vasquez', 'Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Kowalski', 'Rossi', 'Haddad', 'Novak'];

/* ======================================================= TRACKS */
const TRACKS = [
  { name: 'Vallée Verte', desc: 'Collines, sapins, virages techniques', theme: 'green', width: 15,
    pts: [[0,0],[150,0],[260,10],[325,60],[335,140],[285,205],[200,215],[160,262],[185,330],[125,385],[20,375],[-60,322],[-80,250],[-150,220],[-232,242],[-292,190],[-282,100],[-200,48],[-100,8]] },
  { name: 'Canyon Rouge', desc: 'Désert au coucher du soleil, longue ligne droite', theme: 'canyon', width: 16,
    pts: [[0,0],[260,0],[390,-22],[450,-95],[410,-175],[305,-185],[240,-132],[170,-165],[122,-245],[20,-268],[-85,-225],[-125,-145],[-205,-122],[-268,-62],[-238,2],[-120,10]] },
];
const THEMES = {
  green: { skyTop: 0x3f7fd0, skyBot: 0xcfe3f2, fog: 0xc9dff0, sun: [0.55, 0.62, 0.35], sunColor: 0xfff2dc, sunI: 1.25, hemiSky: 0xbfdcff, hemiGround: 0x4a6a32, hemiI: 0.75,
           ground: ['#4f7d2f', '#5d8f37', '#3f6b25'], mount: 0x58745a, wall: ['#d42020', '#f4f4f4'], props: 'trees', exposure: 1.0 },
  canyon: { skyTop: 0x2c4a8c, skyBot: 0xf6ad6e, fog: 0xe9b38a, sun: [-0.7, 0.28, 0.45], sunColor: 0xffc58a, sunI: 1.45, hemiSky: 0xffd2a8, hemiGround: 0x7a4026, hemiI: 0.7,
            ground: ['#c48650', '#d2955c', '#b3743f'], mount: 0xa4502c, wall: ['#1f5fd0', '#f4f4f4'], props: 'desert', exposure: 1.05 },
};

/* ======================================================= RENDERER / SCENE */
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 6000);
function applyQuality() {
  renderer.setPixelRatio(settings.quality === 'high' ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1) * 0.85);
  renderer.shadowMap.enabled = settings.quality === 'high';
  scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  resize();
}
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.7); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);

/* ======================================================= CANVAS TEXTURES */
const maxAniso = renderer.capabilities.getMaxAnisotropy();
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = maxAniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function noise(g, w, h, colors, n, size) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(Math.random() * colors.length) | 0]; g.globalAlpha = Math.random() * 0.5 + 0.2;
    const s = Math.random() * size + 1; g.fillRect(Math.random() * w, Math.random() * h, s, s); }
  g.globalAlpha = 1;
}
const texAsphalt = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#3b3e44'; g.fillRect(0, 0, w, h);
  noise(g, w, h, ['#2c2e33', '#4a4d54', '#55585f', '#26282c'], 26000, 2.2);
  // traces de gomme sur la trajectoire
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.3, 'rgba(0,0,0,0.18)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.05)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#eeeeee'; g.fillRect(10, 0, 9, h); g.fillRect(w - 19, 0, 9, h);
}, true);
const texKerb = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#d61f1f'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#f2f2f2'; g.fillRect(0, h / 2, w, h / 2); noise(g, w, h, ['#0002'], 400, 2); }, true);
const texChecker = canvasTex(256, 64, (g, w, h) => { const s = 16; for (let x = 0; x < w / s; x++) for (let y = 0; y < h / s; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f5f5f5'; g.fillRect(x * s, y * s, s, s); } });
const texSmoke = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(0.5, 'rgba(230,230,230,0.35)'); r.addColorStop(1, 'rgba(220,220,220,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const texBlob = canvasTex(64, 64, (g, w, h) => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
const texCrowd = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#2a2d35'; g.fillRect(0, 0, w, h);
  const cols = ['#e53935', '#fdd835', '#1e88e5', '#ffffff', '#43a047', '#fb8c00', '#8e24aa', '#f4c7a1', '#6d4c41'];
  for (let y = 4; y < h; y += 8) for (let x = 2; x < w; x += 5) { g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.fillRect(x + Math.random() * 2, y + Math.random() * 2, 3, 5); }
}, true);
function makeBanner(text, sub) {
  return canvasTex(1024, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#111'); gr.addColorStop(0.5, '#222'); gr.addColorStop(1, '#111');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ff3b30'; g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, w, 6);
    g.font = 'italic 900 78px Segoe UI, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 + 2);
    if (sub) { g.font = 'bold 20px Segoe UI'; g.fillStyle = '#ffb300'; g.fillText(sub, w - 110, h / 2); g.fillText(sub, 110, h / 2); }
  });
}
function wallTex(c1, c2) {
  return canvasTex(512, 64, (g, w, h) => {
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(i * w / 4, 0, w / 4, h); }
    g.font = 'italic 900 34px Segoe UI'; g.textBaseline = 'middle'; g.textAlign = 'center';
    const words = ['APEX', 'TURBO', 'APEX', 'NITRO'];
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? c1 : c2; g.fillText(words[i], i * w / 4 + w / 8, h / 2 + 2); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, h - 6, w, 6);
  }, true);
}

/* ======================================================= SKY / ENV */
let skyMesh = null, envRT = null;
const pmrem = new THREE.PMREMGenerator(renderer);
function makeSky(theme) {
  const sunDir = new THREE.Vector3(...theme.sun).normalize();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(theme.skyTop) }, bot: { value: new THREE.Color(theme.skyBot) }, sunDir: { value: sunDir }, sunCol: { value: new THREE.Color(theme.sunColor) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vDir;
      void main(){ float h = clamp(vDir.y, -0.1, 1.0); vec3 c = mix(bot, top, pow(max(h,0.0), 0.55));
        float s = max(dot(normalize(vDir), sunDir), 0.0); c += sunCol * (pow(s, 900.0)*4.0 + pow(s, 12.0)*0.35);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

/* ======================================================= TRACK BUILD */
let track = null, world = new THREE.Group(); scene.add(world);
const SPACING = 2;
function disposeGroup(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); }); }

function buildTrack(idx) {
  if (track && track.idx === idx) return;
  scene.remove(world); disposeGroup(world); world = new THREE.Group(); scene.add(world);
  if (skyMesh) { scene.remove(skyMesh); skyMesh.geometry.dispose(); skyMesh.material.dispose(); }
  const def = TRACKS[idx], theme = THEMES[def.theme], W = def.width;
  const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
  const L = curve.getLength(); const N = Math.round(L / SPACING); const ds = L / N;
  const P = curve.getSpacedPoints(N).slice(0, N);
  const T = [], Nm = [], K = [];
  for (let i = 0; i < N; i++) { const a = P[(i - 1 + N) % N], b = P[(i + 1) % N]; const t = b.clone().sub(a).normalize(); T.push(t); Nm.push(new THREE.Vector3(-t.z, 0, t.x)); }
  for (let i = 0; i < N; i++) { const a = T[(i - 3 + N) % N], b = T[(i + 3) % N]; K.push(b.clone().sub(a).dot(Nm[i]) / (6 * ds)); }
  // courbure lissée (vue large) pour l'IA
  const Ks = K.map((_, i) => { let s = 0; for (let j = -6; j <= 6; j++) s += K[(i + j + N) % N]; return s / 13; });
  const wallD = W / 2 + 9;
  track = { idx, def, theme, W, N, L, ds, P, T, Nm, K, Ks, wallD };

  // ---- ciel, brouillard, lumières
  skyMesh = makeSky(theme); scene.add(skyMesh);
  scene.fog = new THREE.Fog(theme.fog, 250, 2700);
  hemi.color.set(theme.hemiSky); hemi.groundColor.set(theme.hemiGround); hemi.intensity = theme.hemiI;
  sun.color.set(theme.sunColor); sun.intensity = theme.sunI;
  track.sunDir = new THREE.Vector3(...theme.sun).normalize();
  renderer.toneMappingExposure = theme.exposure;
  const envScene = new THREE.Scene(); envScene.add(makeSky(theme));
  if (envRT) envRT.dispose(); envRT = pmrem.fromScene(envScene, 0.02, 1, 10000); scene.environment = envRT.texture;

  // ---- sol
  const gc = theme.ground;
  const texGround = canvasTex(512, 512, (g, w, h) => { g.fillStyle = gc[0]; g.fillRect(0, 0, w, h); noise(g, w, h, gc, 30000, 3); }, true);
  texGround.repeat.set(500, 500);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshStandardMaterial({ map: texGround, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);

  // ---- ruban générique le long de la piste
  function ribbon(dIn, dOut, y, mat, vScale, wall) {
    const pos = [], uv = [], idxs = [];
    for (let i = 0; i <= N; i++) {
      const j = i % N, p = P[j], n = Nm[j], s = i * ds;
      if (wall) {
        pos.push(p.x + n.x * dIn, 0, p.z + n.z * dIn, p.x + n.x * dIn, y, p.z + n.z * dIn);
      } else {
        pos.push(p.x + n.x * dIn, y, p.z + n.z * dIn, p.x + n.x * dOut, y, p.z + n.z * dOut);
      }
      uv.push(wall ? s / vScale : 0, wall ? 0 : s / vScale, wall ? s / vScale : 1, wall ? 1 : s / vScale);
      if (i < N) { const a = i * 2; idxs.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idxs); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; world.add(m); return m;
  }
  const road = ribbon(-W / 2, W / 2, 0.03, new THREE.MeshStandardMaterial({ map: texAsphalt, roughness: 0.82, metalness: 0.0 }), 12);
  const kerbMat = new THREE.MeshStandardMaterial({ map: texKerb, roughness: 0.6 });
  ribbon(W / 2, W / 2 + 1.6, 0.05, kerbMat, 4); ribbon(-W / 2 - 1.6, -W / 2, 0.05, kerbMat, 4);
  // bande de gravier / sable (dégagement)
  const runCol = theme.props === 'trees' ? '#9c9278' : '#d9a974';
  const texRun = canvasTex(256, 256, (g, w, h) => { g.fillStyle = runCol; g.fillRect(0, 0, w, h); noise(g, w, h, ['#7b735e', '#b5ab91', '#e8d2a8', '#8a6a4a'], 9000, 2); }, true);
  const runMat = new THREE.MeshStandardMaterial({ map: texRun, roughness: 1 });
  ribbon(W / 2 + 1.6, wallD, 0.02, runMat, 8); ribbon(-wallD, -W / 2 - 1.6, 0.02, runMat, 8);
  // murets
  const wt = wallTex(...theme.wall);
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.55, side: THREE.DoubleSide });
  const w1 = ribbon(wallD, 0, 1.1, wallMat, 16, true), w2 = ribbon(-wallD, 0, 1.1, wallMat, 16, true);
  w1.castShadow = w2.castShadow = true;
  // grillage de sécurité (fin, transparent)
  const fenceTex = canvasTex(64, 64, (g, w, h) => { g.strokeStyle = 'rgba(200,200,200,0.55)'; g.lineWidth = 2; g.beginPath(); for (let i = -64; i < 128; i += 12) { g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); } g.stroke(); }, true);
  fenceTex.repeat.set(1, 1);
  const fenceMat = new THREE.MeshStandardMaterial({ map: fenceTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 });
  for (const sd of [wallD + 0.3, -wallD - 0.3]) {
    const pos = [], uv = [], ix = [];
    for (let i = 0; i <= N; i++) { const j = i % N, p = P[j], n = Nm[j]; pos.push(p.x + n.x * sd, 1.1, p.z + n.z * sd, p.x + n.x * sd, 3.6, p.z + n.z * sd); uv.push(i * ds / 2.5, 0, i * ds / 2.5, 1); if (i < N) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); geo.computeVertexNormals();
    world.add(new THREE.Mesh(geo, fenceMat));
  }
  // poteaux
  const postGeo = new THREE.CylinderGeometry(0.07, 0.07, 3.6, 6); postGeo.translate(0, 1.8, 0);
  const postCount = Math.floor(N / 6) * 2; const posts = new THREE.InstancedMesh(postGeo, new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.7, roughness: 0.4 }), postCount);
  const dummy = new THREE.Object3D(); let pc = 0;
  for (let i = 0; i < N && pc < postCount - 1; i += 6) for (const sd of [wallD + 0.3, -wallD - 0.3]) { dummy.position.set(P[i].x + Nm[i].x * sd, 0, P[i].z + Nm[i].z * sd); dummy.updateMatrix(); posts.setMatrixAt(pc++, dummy.matrix); }
  posts.count = pc; world.add(posts);

  // ---- ligne d'arrivée + grille
  const t0 = T[0], h0 = Math.atan2(t0.x, t0.z);
  const finish = new THREE.Mesh(new THREE.PlaneGeometry(W, 2.5), new THREE.MeshStandardMaterial({ map: texChecker, roughness: 0.7 }));
  finish.rotation.x = -Math.PI / 2; finish.rotation.z = h0; finish.position.set(P[0].x, 0.045, P[0].z); finish.receiveShadow = true; world.add(finish);
  const gridMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
  for (let j = 0; j < 10; j++) {
    const g = gridSlot(j); const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.25), gridMat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = g.h;
    m.position.set(g.x + Math.sin(g.h) * 2.6, 0.045, g.z + Math.cos(g.h) * 2.6); world.add(m);
  }
  // portique + feux de départ
  const gantry = new THREE.Group(); const metal = new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.8, roughness: 0.35 });
  for (const sd of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), metal); post.position.set(sd * (W / 2 + 2.2), 4, 0); post.castShadow = true; gantry.add(post); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 5, 1.8, 0.8), metal); beam.position.y = 7.6; beam.castShadow = true; gantry.add(beam);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(W + 4.6, 1.5), new THREE.MeshStandardMaterial({ map: makeBanner('APEX RIVALS', 'FINISH'), roughness: 0.5 }));
  banner.position.set(0, 7.6, -0.42); banner.rotation.y = Math.PI; gantry.add(banner);
  const banner2 = banner.clone(); banner2.position.z = 0.42; banner2.rotation.y = 0; gantry.add(banner2);
  track.lights = [];
  for (let k = 0; k < 5; k++) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.38, 20), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0x000000, emissiveIntensity: 3 }));
    l.position.set((k - 2) * 1.05, 6.2, -0.42); l.rotation.y = Math.PI; gantry.add(l); track.lights.push(l);
  }
  const lb = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 0.5), metal); lb.position.set(0, 6.2, -0.1); gantry.add(lb);
  gantry.position.copy(P[0]); gantry.rotation.y = h0; world.add(gantry);

  // ---- tribunes le long de la ligne droite
  const standMat = new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: 0.8 });
  const crowdMat = new THREE.MeshStandardMaterial({ map: texCrowd, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.4, metalness: 0.3 });
  for (let k = -2; k <= 2; k++) {
    const i = (k * 22 + N) % N, side = k % 2 === 0 ? 1 : -1; const p = P[i], n = Nm[i], hh = Math.atan2(T[i].x, T[i].z);
    const st = new THREE.Group();
    for (let r = 0; r < 6; r++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(38, 0.9, 1.6), standMat); step.position.set(0, 0.45 + r * 0.9, r * 1.6); step.castShadow = step.receiveShadow = true; st.add(step);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(38, 0.9), crowdMat); face.position.set(0, 0.45 + r * 0.9 + 0.9, r * 1.6 - 0.8); face.rotation.y = Math.PI;
      face.material = crowdMat; st.add(face);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(38, 7, 0.4), standMat); back.position.set(0, 3.5, 9.8); st.add(back);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(40, 0.3, 11), roofMat); roof.position.set(0, 8.4, 4.6); roof.rotation.x = -0.08; roof.castShadow = true; st.add(roof);
    const dist = wallD + 4;
    st.position.set(p.x + n.x * dist * side, 0, p.z + n.z * dist * side);
    st.rotation.y = hh + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
    world.add(st);
  }

  // ---- décor : arbres / rochers / cactus
  const center = P.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / N);
  track.center = center;
  let rad = 0; for (const p of P) rad = Math.max(rad, p.distanceTo(center)); track.radius = rad;
  const coarse = P.filter((_, i) => i % 4 === 0);
  const nearTrack = (x, z, d) => { const d2 = d * d; for (const p of coarse) { const dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz < d2) return true; } return false; };
  const spots = [];
  for (let tries = 0; tries < 5000 && spots.length < 700; tries++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (rad + 380);
    const x = center.x + Math.cos(a) * r, z = center.z + Math.sin(a) * r;
    if (!nearTrack(x, z, wallD + 8)) spots.push([x, z]);
  }
  if (theme.props === 'trees') {
    const trunkG = new THREE.CylinderGeometry(0.25, 0.4, 3, 6); trunkG.translate(0, 1.5, 0);
    const leafG = new THREE.ConeGeometry(2.6, 7, 8); leafG.translate(0, 6, 0);
    const leafG2 = new THREE.ConeGeometry(2.0, 5, 8); leafG2.translate(0, 8.5, 0);
    const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 1 }), spots.length);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f5d2a, roughness: 0.9, flatShading: true });
    const leaves = new THREE.InstancedMesh(leafG, leafMat, spots.length), leaves2 = new THREE.InstancedMesh(leafG2, leafMat, spots.length);
    const col = new THREE.Color();
    spots.forEach(([x, z], i) => {
      const s = rand(0.7, 1.6); dummy.position.set(x, 0, z); dummy.rotation.set(0, Math.random() * 6, 0); dummy.scale.set(s, s * rand(0.85, 1.25), s); dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix); leaves.setMatrixAt(i, dummy.matrix); leaves2.setMatrixAt(i, dummy.matrix);
      col.setHSL(rand(0.27, 0.36), rand(0.35, 0.55), rand(0.16, 0.28)); leaves.setColorAt(i, col); leaves2.setColorAt(i, col);
    });
    [trunks, leaves, leaves2].forEach(m => { m.castShadow = true; m.receiveShadow = true; world.add(m); });
  } else {
    const rockG = new THREE.DodecahedronGeometry(2, 0);
    const rocks = new THREE.InstancedMesh(rockG, new THREE.MeshStandardMaterial({ color: 0x9c5030, roughness: 1, flatShading: true }), spots.length);
    const cactusG = new THREE.CylinderGeometry(0.45, 0.5, 5, 8); cactusG.translate(0, 2.5, 0);
    const armG = new THREE.CylinderGeometry(0.3, 0.3, 2.2, 6); armG.translate(0, 1.1, 0);
    const cMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.8 });
    const cact = new THREE.InstancedMesh(cactusG, cMat, spots.length), armA = new THREE.InstancedMesh(armG, cMat, spots.length);
    let ri = 0, ci = 0;
    spots.forEach(([x, z]) => {
      if (Math.random() < 0.6) { const s = rand(0.5, 2.6); dummy.position.set(x, s * 0.5, z); dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); dummy.scale.set(s, s * rand(0.5, 1), s); dummy.updateMatrix(); rocks.setMatrixAt(ri++, dummy.matrix); }
      else { const s = rand(0.7, 1.3); dummy.position.set(x, 0, z); dummy.rotation.set(0, Math.random() * 6, 0); dummy.scale.set(s, s, s); dummy.updateMatrix(); cact.setMatrixAt(ci, dummy.matrix);
        const arm = new THREE.Object3D(); arm.position.set(0.5, 2.2, 0); arm.rotation.z = -0.3; dummy.add(arm); dummy.updateMatrixWorld(true); armA.setMatrixAt(ci, arm.matrixWorld); dummy.remove(arm); ci++; }
    });
    rocks.count = ri; cact.count = ci; armA.count = ci;
    [rocks, cact, armA].forEach(m => { m.castShadow = true; m.receiveShadow = true; world.add(m); });
  }
  // ---- montagnes / mesas lointaines
  const mMat = new THREE.MeshStandardMaterial({ color: theme.mount, roughness: 1, flatShading: true });
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + rand(-0.05, 0.05), r = rand(1500, 2300);
    let m;
    if (theme.props === 'trees') { const hgt = rand(180, 520); m = new THREE.Mesh(new THREE.ConeGeometry(rand(220, 420), hgt, 7), mMat); m.position.y = hgt / 2 - 5; }
    else { const hgt = rand(90, 300), rr = rand(120, 300); m = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.8, rr, hgt, 9), mMat); m.position.y = hgt / 2 - 3; }
    m.position.x = center.x + Math.cos(a) * r; m.position.z = center.z + Math.sin(a) * r; m.rotation.y = Math.random() * 3; world.add(m);
  }
  // neige sur les sommets (vallée)
  if (theme.props === 'trees') world.children.filter(o => o.geometry && o.geometry.type === 'ConeGeometry' && o.position.y > 120).forEach(o => {
    const h = o.geometry.parameters.height, r = o.geometry.parameters.radius, cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.28, h * 0.28, 7), new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.8, flatShading: true }));
    cap.position.set(o.position.x, o.position.y + h * 0.36 + 0.5, o.position.z); cap.rotation.y = o.rotation.y; world.add(cap);
  });
  buildMinimapPath();
}

function gridSlot(j) {
  const { P, T, Nm, N } = track;
  const back = 10 + j * 7.5; const i = (N - Math.round(back / track.ds)) % N;
  const lat = (j % 2 === 0 ? 1 : -1) * track.W * 0.22;
  return { i, x: P[i].x + Nm[i].x * lat, z: P[i].z + Nm[i].z * lat, h: Math.atan2(T[i].x, T[i].z), lat };
}

/* ======================================================= CAR MODEL */
const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b0f16, metalness: 0.9, roughness: 0.08, envMapIntensity: 1.5 });
const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d4da, metalness: 1, roughness: 0.25 });
const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xe0b23a, metalness: 1, roughness: 0.2 });
const carbonMat = new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0.4, roughness: 0.45 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 1.2 });
function profileShape(pts) { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); return s; }
function extrudeSide(pts, width, bevel) {
  const g = new THREE.ExtrudeGeometry(profileShape(pts), { depth: width, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 4 });
  g.rotateY(-Math.PI / 2); g.translate(width / 2, 0, 0); return g;
}
const BODY_PTS = [[-2.15, 0.22], [2.05, 0.22], [2.25, 0.34], [2.22, 0.5], [1.95, 0.62], [0.75, 0.76], [-1.7, 0.84], [-2.2, 0.86], [-2.25, 0.4]];
const GLASS_PTS = [[0.85, 0.74], [-0.05, 1.12], [-0.95, 1.13], [-1.85, 0.84], [-1.85, 0.7], [0.85, 0.66]];
const ROOF_PTS = [[-0.02, 1.1], [-0.98, 1.11], [-0.98, 1.17], [-0.06, 1.165]];
const bodyGeo = extrudeSide(BODY_PTS, 1.74, 0.09);
const glassGeo = extrudeSide(GLASS_PTS, 1.4, 0.07);
const roofGeo = extrudeSide(ROOF_PTS, 1.36, 0.06);
const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 22); wheelGeo.rotateZ(Math.PI / 2);
const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10); rimGeo.rotateZ(Math.PI / 2);

/* ---- catalogue de la boutique */
const CAR_MODELS = [
  { id: 'strada', name: 'Strada GT', price: 0, desc: 'La voiture de départ, équilibrée.', vmax: 1, acc: 1, grip: 1, look: { wing: 1 } },
  { id: 'vortex', name: 'Vortex RS', price: 1500, desc: 'Plus nerveuse en accélération.', vmax: 1.03, acc: 1.1, grip: 1.02, look: { wing: 0, stripe: 0xffffff } },
  { id: 'kaiju', name: 'Kaiju R', price: 3500, desc: 'Gros aileron, colle à la route.', vmax: 1.04, acc: 1.1, grip: 1.09, look: { wing: 2, stripe: 0x111111, sx: 1.06 } },
  { id: 'phantom', name: 'Phantom X', price: 6000, desc: 'Basse et rapide en ligne droite.', vmax: 1.09, acc: 1.13, grip: 1.07, look: { wing: 1, stripe: 0xff3b30, sy: 0.92, sz: 1.05 } },
  { id: 'hyper', name: 'Apex Hyper', price: 10000, desc: 'La bête : le top dans tous les domaines.', vmax: 1.13, acc: 1.2, grip: 1.11, look: { wing: 2, stripe: 0xffc400, sx: 1.08, sy: 0.9, sz: 1.08, goldRims: true } },
];
const PAINTS = [
  { id: 'gold', name: 'Or', price: 1200, css: 'linear-gradient(135deg,#fff3a6,#d4a017 45%,#7a5a00)', mat: { color: 0xd4a017, metalness: 1, roughness: 0.22, clearcoat: 1 } },
  { id: 'chrome', name: 'Chrome', price: 2000, css: 'linear-gradient(135deg,#ffffff,#9aa3ad 50%,#f4f6f8)', mat: { color: 0xeef1f4, metalness: 1, roughness: 0.04, clearcoat: 1 } },
  { id: 'matte', name: 'Noir mat', price: 800, css: '#1c1d20', mat: { color: 0x1a1b1e, metalness: 0.2, roughness: 0.85, clearcoat: 0 } },
  { id: 'neon', name: 'Néon', price: 2500, css: 'radial-gradient(#9dffcf,#19ff8c 60%,#0a7a3c)', mat: { color: 0x19ff8c, metalness: 0.3, roughness: 0.3, clearcoat: 1, emissive: 0x0bbf5a, emissiveIntensity: 0.55 } },
  { id: 'pearl', name: 'Nacré', price: 1600, css: 'linear-gradient(135deg,#fff,#e8dff5 40%,#d8f0ee)', mat: { color: 0xf4f1ea, metalness: 0.3, roughness: 0.18, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.6 } },
];
const modelById = id => CAR_MODELS.find(m => m.id === id) || CAR_MODELS[0];
const wallet = (() => { try { return Object.assign({ coins: 500, owned: ['strada'], car: 'strada', paints: [], paint: '' }, JSON.parse(localStorage.getItem('apex_wallet') || '{}')); } catch (e) { return { coins: 500, owned: ['strada'], car: 'strada', paints: [], paint: '' }; } })();
const saveWallet = () => { try { localStorage.setItem('apex_wallet', JSON.stringify(wallet)); } catch (e) {} };

function makeCarMesh(color, modelId, paintId) {
  const g = new THREE.Group(), M = modelById(modelId), look = M.look, P = PAINTS.find(p => p.id === paintId);
  const paint = new THREE.MeshPhysicalMaterial(Object.assign({ color, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }, P ? P.mat : {}));
  const body = new THREE.Mesh(bodyGeo, paint); body.castShadow = true; body.receiveShadow = true; g.add(body);
  const glass = new THREE.Mesh(glassGeo, glassMat); glass.castShadow = true; g.add(glass);
  const roof = new THREE.Mesh(roofGeo, paint); roof.castShadow = true; g.add(roof);
  // bas de caisse + prises d'air
  for (const sx of [-0.93, 0.93]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 2.2), carbonMat); sk.position.set(sx, 0.3, 0); g.add(sk); }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.05), carbonMat); grille.position.set(0, 0.36, 2.3); g.add(grille);
  // bande déco
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 4.3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2 }));
  stripe.position.set(0, 0.83, 0.05); g.add(stripe); stripe.visible = look.stripe !== undefined;
  if (stripe.visible) { stripe.material.color.set(look.stripe); const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.95), stripe.material); st2.position.set(0, 1.2, -0.5); g.add(st2); }
  // splitter + diffuseur + aileron
  const split = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 0.4), carbonMat); split.position.set(0, 0.2, 2.15); g.add(split);
  const diff = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 0.3), carbonMat); diff.position.set(0, 0.3, -2.25); g.add(diff);
  if (look.wing) {
    const big = look.wing === 2, wy = big ? 1.42 : 1.22;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(big ? 2.0 : 1.86, 0.06, big ? 0.55 : 0.42), carbonMat); wing.position.set(0, wy, -2.0); wing.rotation.x = 0.12; wing.castShadow = true; g.add(wing);
    for (const sx of [-0.55, 0.55]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, wy - 0.88, 0.2), carbonMat); st.position.set(sx, (wy + 0.84) / 2, -2.0); g.add(st); }
    for (const sx of [-1, 1]) { const ep = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, big ? 0.62 : 0.5), paint); ep.position.set(sx * (big ? 1.02 : 0.95), wy - 0.02, -2.0); g.add(ep); }
  } else { const lip = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.18), paint); lip.position.set(0, 0.9, -2.15); lip.rotation.x = -0.35; g.add(lip); }
  // rétros
  for (const sx of [-0.98, 0.98]) { const mr = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.16), paint); mr.position.set(sx, 0.86, 0.5); g.add(mr); }
  // phares / feux
  for (const sx of [-0.62, 0.62]) { const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.06), headMat); hl.position.set(sx, 0.55, 2.22); hl.rotation.x = -0.5; g.add(hl); }
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff1010, emissiveIntensity: 0.6 });
  for (const sx of [-0.6, 0.6]) { const tl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.05), tailMat); tl.position.set(sx, 0.76, -2.3); g.add(tl); }
  // roues
  const wheels = [], steerPivots = [];
  for (const [sx, sz] of [[-0.88, 1.38], [0.88, 1.38], [-0.88, -1.38], [0.88, -1.38]]) {
    const pivot = new THREE.Group(); pivot.position.set(sx, 0.36, sz); g.add(pivot);
    const wg = new THREE.Group(); pivot.add(wg);
    const t = new THREE.Mesh(wheelGeo, tireMat); t.castShadow = true; wg.add(t);
    const r = new THREE.Mesh(rimGeo, look.goldRims ? goldRimMat : rimMat); wg.add(r);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 8).rotateZ(Math.PI / 2), carbonMat); wg.add(hub);
    wheels.push(wg); if (sz > 0) steerPivots.push(pivot);
  }
  // ombre douce
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.2), new THREE.MeshBasicMaterial({ map: texBlob, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.06; g.add(blob);
  // proportions propres à chaque modèle (on étire la carrosserie, pas les roues)
  g.children.forEach(o => { if (o === blob || o.type === 'Group') return; o.scale.x *= look.sx || 1; o.scale.y *= look.sy || 1; o.scale.z *= look.sz || 1; o.position.x *= look.sx || 1; o.position.y *= look.sy || 1; o.position.z *= look.sz || 1; });
  g.userData = { wheels, steerPivots, tailMat, paint, stripe };
  return g;
}

/* ======================================================= AUDIO */
const AudioSys = {
  ctx: null, master: null, engineBus: null, sfx: null, buffers: {}, noiseBuf: null, ready: false, muted: false,
  init() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return this._p || (this._p = this._init()); },
  async _init() {
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(ctx.destination);
    this.master = ctx.createGain(); this.master.gain.value = settings.volume; this.master.connect(comp);
    this.engineBus = ctx.createGain(); this.engineBus.gain.value = 0; this.engineBus.connect(this.master);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    const nb = this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nb.getChannelData(0);
    let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = (b * 6 + w * 0.15); }
    const data = window.SOUND_DATA || {};
    await Promise.all(Object.entries(data).map(async ([k, b64]) => {
      try { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        this.buffers[k] = await ctx.decodeAudioData(u8.buffer); } catch (e) { console.warn('son', k, e); }
    }));
    this.ready = true;
    // bruits d'ambiance continus (vent, hors-piste)
    this.wind = this.loopNoise('bandpass', 900, 0.6); this.rumble = this.loopNoise('lowpass', 180, 1);
    this.skid = this.loopBuffer('skid');
    cars.forEach(c => c.attachAudio());
  },
  loopNoise(type, freq, q) { const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(this.engineBus); s.start(); return { s, f, g }; },
  loopBuffer(name) { const ctx = this.ctx, buf = this.buffers[name]; if (!buf) return null; const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(this.engineBus); s.start(); return { s, g }; },
  play(name, vol = 1, rate = 1) { if (!this.ready || !this.buffers[name]) return; const s = this.ctx.createBufferSource(); s.buffer = this.buffers[name]; s.playbackRate.value = rate; const g = this.ctx.createGain(); g.gain.value = vol; s.connect(g).connect(this.sfx); s.start(); },
  beep(freq, dur, vol = 0.35) { if (!this.ctx) return; const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = freq; const t = ctx.currentTime;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3000; o.connect(f).connect(g).connect(this.sfx); o.start(t); o.stop(t + dur); },
  crash(strength) { if (!this.ctx) return; const ctx = this.ctx, t = ctx.currentTime, v = clamp(strength / 18, 0.15, 1);
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 600 + Math.random() * 900; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.setValueAtTime(v * 1.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + v * 0.3);
    s.connect(f).connect(g).connect(this.sfx); s.start(t, Math.random()); s.stop(t + 0.8);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(v * 0.9, t); g2.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g2).connect(this.sfx); o.start(t); o.stop(t + 0.35);
    // tintement métallique
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 1800 + Math.random() * 1500; const g3 = ctx.createGain(); g3.gain.setValueAtTime(v * 0.12, t); g3.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o2.connect(g3).connect(this.sfx); o2.start(t); o2.stop(t + 0.3);
  },
  setEngineVolume(v, time = 0.6) { if (!this.ctx) return; const p = this.engineBus.gain; p.cancelScheduledValues(this.ctx.currentTime); p.setTargetAtTime(v, this.ctx.currentTime, time / 3); },
  setVolume(v) { settings.volume = v; if (this.master) this.master.gain.value = this.muted ? 0 : v; },
};
const LOOP_KEYS = ['idle', 'e1', 'e2', 'e3', 'e4', 'e5'], LOOP_F0 = [43.2, 60.2, 65.1, 69.8, 72.7, 76.4];

class EngineSound {
  constructor(isPlayer) {
    const ctx = AudioSys.ctx; this.isPlayer = isPlayer;
    this.out = ctx.createGain(); this.out.gain.value = isPlayer ? 0.55 : 0.9;
    this.filter = ctx.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 3000; this.filter.connect(this.out);
    if (isPlayer) this.out.connect(AudioSys.engineBus);
    else { this.panner = ctx.createPanner(); Object.assign(this.panner, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 7, rolloffFactor: 1.3, maxDistance: 1000 }); this.out.connect(this.panner).connect(AudioSys.engineBus); }
    const keys = isPlayer ? LOOP_KEYS : ['idle', 'e2', 'e5'];
    this.layers = keys.map(k => { const buf = AudioSys.buffers[k]; if (!buf) return null; const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(this.filter); s.start(ctx.currentTime + Math.random() * 0.3); return { s, g, f0: LOOP_F0[LOOP_KEYS.indexOf(k)] }; }).filter(Boolean);
  }
  update(rpm, throttle, pos) {
    const ctx = AudioSys.ctx, t = ctx.currentTime, n = this.layers.length; if (!n) return;
    const f = 36 + rpm * 70; // fréquence fondamentale voulue (Hz)
    const x = clamp(rpm, 0, 1) * (n - 1);
    this.layers.forEach((L, i) => {
      const w = Math.max(0, 1 - Math.abs(x - i)); L.g.gain.setTargetAtTime(w * (0.55 + 0.45 * throttle), t, 0.04);
      L.s.playbackRate.setTargetAtTime(clamp(f / L.f0, 0.4, 2.6), t, 0.03);
    });
    this.filter.frequency.setTargetAtTime(900 + throttle * 5000 + rpm * 2500, t, 0.05);
    if (this.panner && pos) { if (this.panner.positionX) { this.panner.positionX.value = pos.x; this.panner.positionY.value = 0.5; this.panner.positionZ.value = pos.z; } else this.panner.setPosition(pos.x, 0.5, pos.z); }
  }
  stop() { this.layers.forEach(L => { try { L.s.stop(); } catch (e) {} }); this.out.disconnect(); }
}

/* ======================================================= CAR (PHYSICS + AI) */
const VMAX = 74, ACCEL = 15, BRAKE = 30, GRIP_ACC = 21, WHEELBASE = 2.6;
const GEARS = [0, 0.17, 0.31, 0.46, 0.62, 0.8, 1.02];
let cars = [], player = null;

class Car {
  constructor(opts) {
    Object.assign(this, { name: 'Bot', color: 0xffffff, isPlayer: false, skill: 1, laneBase: 0, remote: false, netId: '', human: false, model: 'strada', paint: '' }, opts);
    const M = modelById(this.model); this.vmax = VMAX * M.vmax; this.acc = ACCEL * M.acc; this.grip = GRIP_ACC * M.grip;
    this.mesh = makeCarMesh(this.color, this.model, this.paint); scene.add(this.mesh);
    this.x = 0; this.z = 0; this.heading = 0; this.velAngle = 0; this.spd = 0; this.steerAngle = 0; this.wheelRot = 0;
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.idx = 0; this.lat = 0; this.laps = -1; this.offroad = false; this.slip = 0;
    this.lapStart = 0; this.lapTimes = []; this.best = Infinity; this.finished = false; this.finishTime = 0;
    this.gear = 1; this.rpm = 0.1; this.stuck = 0; this.laneOff = 0; this.lastCrash = 0; this.smokeT = 0;
    if (AudioSys.ready) this.attachAudio();
  }
  attachAudio() { if (!this.engine && AudioSys.ready) this.engine = new EngineSound(this.isPlayer); }
  dispose() { scene.remove(this.mesh); if (this.engine) this.engine.stop(); }
  placeAt(i, lat, back = 0) {
    const { P, T, Nm } = track; this.idx = i; this.x = P[i].x + Nm[i].x * lat - T[i].x * back; this.z = P[i].z + Nm[i].z * lat - T[i].z * back;
    this.heading = this.velAngle = Math.atan2(T[i].x, T[i].z); this.spd = 0; this.lat = lat; this.syncMesh();
  }
  get progress() { return this.laps * track.L + this.idx * track.ds; }
  findIndex(full) {
    const { P, N } = track; let best = this.idx, bd = Infinity;
    const lo = full ? 0 : this.idx - 25, hi = full ? N - 1 : this.idx + 25;
    for (let k = lo; k <= hi; k++) { const i = ((k % N) + N) % N, dx = P[i].x - this.x, dz = P[i].z - this.z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  aiInput(dt) {
    const { P, Nm, Ks, N, ds, W } = track, inp = this.input;
    const look = 7 + Math.abs(this.spd) * 0.42, ti = (this.idx + Math.round(look / ds)) % N;
    // trajectoire : corde vers l'intérieur des virages
    const kAhead = Ks[(this.idx + Math.round((look + 15) / ds)) % N];
    let racing = clamp(kAhead * 260, -1, 1) * (W / 2 - 2.3);
    // évitement des autres voitures
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading); let block = null;
    for (const o of cars) { if (o === this) continue; const dx = o.x - this.x, dz = o.z - this.z, fwd = dx * fx + dz * fz, side = dx * fz - dz * fx;
      if (fwd > 0 && fwd < 16 && Math.abs(side) < 2.8 && (!block || fwd < block.fwd)) block = { fwd, side, o }; }
    if (block) { this.laneOff = lerp(this.laneOff, block.side > 0 ? -3.6 : 3.6, dt * 2.5); } else this.laneOff = lerp(this.laneOff, 0, dt * 0.8);
    const targetLat = clamp(racing + this.laneBase + this.laneOff, -W / 2 + 1.3, W / 2 - 1.3);
    const tx = P[ti].x + Nm[ti].x * targetLat, tz = P[ti].z + Nm[ti].z * targetLat;
    const desired = Math.atan2(tx - this.x, tz - this.z);
    inp.steer = clamp(wrapAngle(desired - this.heading) * 2.8, -1, 1);
    // vitesse cible selon la courbure à venir
    let sk = this.skill;
    if (player && race.state === 'race' && !this.finished) { const gap = this.progress - player.progress; if (gap > 120) sk *= 0.96; else if (gap < -120) sk *= 1.04; }
    let vT = this.vmax * Math.min(1, sk + 0.02); const brakeD = BRAKE * 0.72, horizon = Math.min(260, this.spd * this.spd / (2 * brakeD) + 30);
    for (let d = 0; d < horizon; d += ds * 2) {
      const k = Math.abs(track.K[(this.idx + Math.round(d / ds)) % N]) + 1e-4;
      const vAllowed = Math.sqrt(this.grip * 0.93 * sk / k), vNow = Math.sqrt(vAllowed * vAllowed + 2 * brakeD * d);
      if (vNow < vT) vT = vNow;
    }
    if (block && block.fwd < 7 && Math.abs(block.side) < 2) vT = Math.min(vT, block.o.spd * 0.97);
    if (this.spd < vT - 1) { inp.throttle = 1; inp.brake = 0; } else if (this.spd > vT + 1.5) { inp.throttle = 0; inp.brake = clamp((this.spd - vT) / 6, 0.2, 1); } else { inp.throttle = 0.45; inp.brake = 0; }
    inp.handbrake = 0;
  }
  physics(dt, frozen) {
    const inp = this.input; const W = track.W;
    // direction
    const steerMax = 0.58 / (1 + Math.abs(this.spd) * 0.045);
    this.steerAngle = lerp(this.steerAngle, inp.steer * steerMax, Math.min(1, dt * 9));
    if (frozen) { this.spd = 0; this.updateRpm(dt); return; }
    // longitudinal
    const vmax = this.offroad ? this.vmax * 0.45 : this.vmax;
    if (inp.throttle > 0 && this.spd >= -0.5) {
      this.spd += inp.throttle * this.acc * Math.max(0, 1 - Math.pow(Math.max(this.spd, 0) / vmax, 2)) * dt;
    }
    if (inp.brake > 0) {
      if (this.spd > 0.5) this.spd -= inp.brake * BRAKE * dt;
      else if (inp.throttle === 0) this.spd = Math.max(this.spd - inp.brake * 7 * dt, -13);
    }
    if (inp.throttle > 0 && this.spd < -0.5) this.spd = Math.min(0, this.spd + BRAKE * dt);
    // frottements
    const drag = 0.9 + 0.00028 * this.spd * this.spd + (inp.throttle === 0 && inp.brake === 0 ? 1.6 : 0);
    if (this.spd > 0) this.spd = Math.max(0, this.spd - drag * dt); else if (this.spd < 0) this.spd = Math.min(0, this.spd + drag * dt);
    if (this.offroad && Math.abs(this.spd) > vmax) this.spd -= Math.sign(this.spd) * 9 * dt;
    if (inp.handbrake) this.spd -= Math.sign(this.spd) * 5 * dt;
    // lacet
    const grip = (this.offroad ? 0.6 : 1) * (inp.handbrake ? 0.75 : 1);
    let yaw = this.spd * Math.tan(this.steerAngle) / WHEELBASE;
    const maxYaw = this.grip * grip * (inp.handbrake ? 1.45 : 1.05) / Math.max(Math.abs(this.spd), 3);
    yaw = clamp(yaw, -maxYaw, maxYaw);
    this.heading = wrapAngle(this.heading + yaw * dt);
    // dérive : la direction de la vitesse rattrape le cap
    if (this.spd >= 0) {
      const align = inp.handbrake ? 1.1 : (this.offroad ? 3.2 : 6.5);
      let diff = wrapAngle(this.heading - this.velAngle);
      this.velAngle = wrapAngle(this.velAngle + diff * Math.min(1, align * dt));
      diff = wrapAngle(this.heading - this.velAngle); this.slip = diff;
      this.spd -= Math.abs(Math.sin(diff)) * this.spd * 1.1 * dt;
    } else { this.velAngle = this.heading; this.slip = 0; }
    this.x += Math.sin(this.velAngle) * this.spd * dt; this.z += Math.cos(this.velAngle) * this.spd * dt;
    this.updateTrack(dt);
    this.updateRpm(dt);
  }
  updateRpm(dt) {
    const s = Math.max(0, this.spd) / this.vmax; let g = 1; while (g < 6 && s > GEARS[g]) g++;
    if (g !== this.gear) { this.gear = g; this.shiftT = 0.12; }
    const lo = g === 1 ? 0 : GEARS[g - 1] * 0.82, hi = GEARS[g];
    let r = this.spd < -0.3 ? 0.25 + Math.abs(this.spd) / 13 * 0.4 : 0.18 + clamp((s - lo) / (hi - lo), 0, 1) * 0.8;
    if (this.input.throttle > 0 && this.spd < 0.5 && race.state === 'countdown') r = 0.2 + this.input.throttle * 0.75; // coups de gaz sur la grille
    if (this.offroad && this.input.throttle > 0 && Math.abs(this.slip) > 0.2) r += 0.1;
    this.shiftT = Math.max(0, (this.shiftT || 0) - dt);
    this.rpm = lerp(this.rpm, clamp(r - (this.shiftT > 0 ? 0.12 : 0), 0.1, 1), Math.min(1, dt * 10));
  }
  updateTrack(dt) {
    const { P, Nm, T, N, W, wallD } = track;
    const old = this.idx; this.idx = this.findIndex(false);
    const delta = this.idx - old;
    if (delta < -N / 2) this.onCross(1); else if (delta > N / 2) this.onCross(-1);
    const p = P[this.idx], n = Nm[this.idx];
    this.lat = (this.x - p.x) * n.x + (this.z - p.z) * n.z;
    this.offroad = Math.abs(this.lat) > W / 2 + 1.7;
    this.onKerb = !this.offroad && Math.abs(this.lat) > W / 2;
    const lim = wallD - 1.05;
    if (Math.abs(this.lat) > lim) {
      const sg = Math.sign(this.lat), push = Math.abs(this.lat) - lim;
      this.x -= n.x * sg * push; this.z -= n.z * sg * push; this.lat = sg * lim;
      let vx = Math.sin(this.velAngle) * this.spd, vz = Math.cos(this.velAngle) * this.spd;
      const vn = vx * n.x * sg + vz * n.z * sg;
      if (vn > 0) {
        vx -= n.x * sg * vn * 1.4; vz -= n.z * sg * vn * 1.4;
        this.setVel(vx * 0.93, vz * 0.93);
        const t = T[this.idx], th = Math.atan2(t.x * Math.sign(this.spd || 1), t.z * Math.sign(this.spd || 1));
        this.heading = wrapAngle(this.heading + wrapAngle(th - this.heading) * 0.25);
        this.impact(vn);
      }
    }
  }
  setVel(vx, vz) {
    const fx = Math.sin(this.heading), fz = Math.cos(this.heading), m = Math.hypot(vx, vz);
    if (vx * fx + vz * fz >= 0) { this.spd = m; this.velAngle = Math.atan2(vx, vz); } else { this.spd = -m; this.velAngle = this.heading; }
  }
  impact(v) {
    const now = performance.now();
    if (v > 3 && now - this.lastCrash > 250) { this.lastCrash = now;
      if (this.isPlayer) { AudioSys.crash(v); camShake = Math.min(1, v / 15); }
      else if (player && Math.hypot(player.x - this.x, player.z - this.z) < 60) AudioSys.crash(v * 0.4);
    }
  }
  onCross(dir) {
    this.laps += dir;
    if (dir > 0 && race.state === 'race' && this.laps >= 1 && !this.finished) {
      const lt = race.time - this.lapStart; this.lapStart = race.time; this.lapTimes.push(lt);
      const isBest = lt < this.best; if (isBest) this.best = lt;
      if (this.isPlayer) {
        const rk = 'track' + track.idx; let rec = '';
        if (!records[rk] || lt < records[rk]) { records[rk] = lt; saveRecords(); rec = ' — NOUVEAU RECORD !'; race.newRecord = true; }
        if (this.laps < race.laps) flash((this.laps === race.laps - 1 ? 'DERNIER TOUR' : 'TOUR ' + (this.laps + 1)) + '<br><small>' + fmtTime(lt) + rec + '</small>');
      }
      if (this.laps >= race.laps) { this.finished = true; this.finishTime = race.time; race.order.push(this); if (this.isPlayer) finishRace(); }
    } else if (dir > 0 && race.state === 'race' && this.laps === 0) this.lapStart = race.time;
  }
  // voiture pilotée par un autre ordinateur : on suit son état reçu par le réseau (avec prédiction + lissage)
  netStep(dt) {
    const n = this.net; if (!n) return;
    const age = Math.min(0.25, (performance.now() - n.rt) / 1000);
    const px = n.x + Math.sin(n.va) * n.s * age, pz = n.z + Math.cos(n.va) * n.s * age;
    if (!this.netInit || Math.hypot(px - this.x, pz - this.z) > 20) { this.x = px; this.z = pz; this.heading = n.h; this.netInit = true; }
    const k = 1 - Math.exp(-dt * 12);
    this.x = lerp(this.x, px, k); this.z = lerp(this.z, pz, k);
    this.heading = wrapAngle(this.heading + wrapAngle(n.h - this.heading) * k);
    this.velAngle = n.va; this.spd = n.s; this.steerAngle = n.st; this.input.throttle = n.th; this.input.brake = n.b;
    this.slip = this.spd > 0 ? wrapAngle(this.heading - this.velAngle) : 0;
    this.idx = n.i; this.laps = n.l; if (n.bt) this.best = n.bt;
    const p = track.P[this.idx], nm = track.Nm[this.idx]; if (p) { this.lat = (this.x - p.x) * nm.x + (this.z - p.z) * nm.z; this.offroad = Math.abs(this.lat) > track.W / 2 + 1.7; this.onKerb = !this.offroad && Math.abs(this.lat) > track.W / 2; }
    if (n.f && !this.finished) { this.finished = true; this.finishTime = n.ft; race.order.push(this); }
    this.updateRpm(dt);
  }
  syncMesh() {
    const m = this.mesh, ud = m.userData;
    m.position.set(this.x, 0, this.z); m.rotation.y = this.heading;
    // roulis / tangage légers
    m.rotation.z = clamp(-this.slip * 0.15 - this.steerAngle * this.spd * 0.0025, -0.06, 0.06) * (this.spd > 0 ? 1 : 0);
    m.rotation.x = clamp((this.input.brake - this.input.throttle * 0.4) * 0.018 * Math.min(1, Math.abs(this.spd) / 10), -0.02, 0.03);
    if (this.onKerb || this.offroad) m.position.y = Math.sin(performance.now() * 0.06) * 0.025 * Math.min(1, Math.abs(this.spd) / 15);
    this.wheelRot += this.spd * 0.016 / 0.36;
    ud.wheels.forEach(w => w.rotation.x = this.wheelRot);
    ud.steerPivots.forEach(p => p.rotation.y = this.steerAngle * 1.2);
    ud.tailMat.emissiveIntensity = this.input.brake > 0.05 ? 3.5 : 0.6;
  }
}

/* ======================================================= PARTICULES (fumée) */
const smoke = [];
for (let i = 0; i < 90; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texSmoke, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); smoke.push({ s, life: 0 }); }
let smokeI = 0;
function emitSmoke(x, z, dusty) {
  const p = smoke[smokeI++ % smoke.length]; p.life = 1; p.s.visible = true; p.s.position.set(x + rand(-0.3, 0.3), 0.4, z + rand(-0.3, 0.3)); p.s.scale.setScalar(1.2);
  p.s.material.color.set(dusty ? (track.theme.props === 'trees' ? 0x8a7a5a : 0xd39a63) : 0xdddddd); p.vy = rand(0.6, 1.4);
}
function updateSmoke(dt) { for (const p of smoke) { if (p.life <= 0) continue; p.life -= dt * 0.9; p.s.position.y += p.vy * dt; p.s.scale.setScalar(1.2 + (1 - p.life) * 4.5); p.s.material.opacity = Math.max(0, p.life) * 0.45; if (p.life <= 0) p.s.visible = false; } }

/* ======================================================= INPUT */
const keys = {};
addEventListener('keydown', e => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) { if (e.code === 'Enter' && e.target.id === 'mpCode') $('btnJoin').click(); return; }
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') { if (race.state === 'race' || race.state === 'countdown') pauseGame(); else if (race.state === 'paused') resumeGame(); }
  if (e.code === 'KeyC') camMode = (camMode + 1) % 2;
  if (e.code === 'KeyM') { AudioSys.muted = !AudioSys.muted; AudioSys.setVolume(settings.volume); }
  if (e.code === 'KeyR' && player && race.state === 'race' && !player.finished) { const i = player.findIndex(true); player.placeAt(i, 0); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let padStartPrev = false;
function readPlayerInput() {
  const k = keys; let thr = (k.KeyW || k.ArrowUp) ? 1 : 0, brk = (k.KeyS || k.ArrowDown) ? 1 : 0;
  let st = ((k.KeyA || k.ArrowLeft) ? 1 : 0) - ((k.KeyD || k.ArrowRight) ? 1 : 0), hb = k.Space ? 1 : 0;
  const pad = navigator.getGamepads ? [...navigator.getGamepads()].find(p => p) : null;
  if (pad) {
    const ax = pad.axes[0] || 0; if (Math.abs(ax) > 0.12) st = -ax;
    if (pad.buttons[7] && pad.buttons[7].value > 0.05) thr = pad.buttons[7].value;
    if (pad.buttons[6] && pad.buttons[6].value > 0.05) brk = pad.buttons[6].value;
    if (pad.buttons[0] && pad.buttons[0].pressed) hb = 1;
    const sp = pad.buttons[9] && pad.buttons[9].pressed; if (sp && !padStartPrev) { if (race.state === 'race') pauseGame(); else if (race.state === 'paused') resumeGame(); } padStartPrev = sp;
  }
  // direction progressive au clavier
  if (race.overlay) { thr = 0; brk = 1; st = 0; hb = 0; }
  const inp = player.input; inp.throttle = thr; inp.brake = brk; inp.handbrake = hb;
  inp.steer = pad && Math.abs(pad.axes[0] || 0) > 0.12 ? st : lerp(inp.steer, st, 0.22);
}

/* ======================================================= RACE */
const race = { state: 'menu', time: 0, laps: 3, order: [], countdown: 0, lastLight: -1, prevState: null, attractTarget: 0, attractT: 0 };
let camMode = settings.cam, camShake = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

function clearCars() { cars.forEach(c => c.dispose()); cars = []; player = null; }
// Liste des voitures d'une course : { id, kind: 'human' | 'bot', name, color (index CAR_COLORS) }
function botRoster(count, usedColors) {
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  const free = CAR_COLORS.map((_, i) => i).filter(i => !usedColors.includes(i)), pool = free.length ? free : CAR_COLORS.map((_, i) => i);
  return Array.from({ length: count }, (_, j) => ({ id: 'b' + j, kind: 'bot', name: names[j % names.length], color: pool[j % pool.length] }));
}
function spawnRoster(roster, myId, simBots, diff) {
  clearCars();
  const ds = [0.86, 0.94, 1.0][diff];
  roster.forEach((r, j) => {
    const isMe = r.id === myId, isBot = r.kind === 'bot';
    const c = new Car({ name: isMe && !Net.active ? 'VOUS' : r.name, color: CAR_COLORS[r.color] ?? 0xffffff, isPlayer: isMe, netId: r.id, human: !isBot, model: isBot ? 'strada' : (CAR_MODELS.some(m => m.id === r.model) ? r.model : 'strada'), paint: PAINTS.some(p => p.id === r.paint) ? r.paint : '',
      remote: !isMe && !(isBot && simBots), skill: ds * (1 - j * 0.006) * rand(0.98, 1.02), laneBase: rand(-1.2, 1.2) });
    const g = gridSlot(j); c.placeAt(g.i, g.lat); c.laps = -1; cars.push(c); if (isMe) player = c;
  });
}
function setLights(n, green) { track.lights.forEach((l, k) => { const on = green || k < n; l.material.color.set(on ? (green ? 0x003300 : 0x330000) : 0x220000); l.material.emissive.set(on ? (green ? 0x00ff44 : 0xff1a00) : 0x000000); }); }

function startMenuAttract() {
  clearTimeout(race.resTimer);
  race.state = 'menu'; race.overlay = false; buildTrack(Net.active && Net.opts ? Net.opts.track : settings.track); spawnRoster(botRoster(6, []), null, true, 1);
  cars.forEach((c, j) => { c.skill = 0.9 + j * 0.01; }); race.time = 0; setLights(0, true);
  $('hud').classList.add('hidden'); $('menu').classList.remove('hidden'); $('pause').classList.add('hidden'); AudioSys.setEngineVolume(0);
}
function startRace() {
  const roster = botRoster(settings.bots, [settings.color]).concat([{ id: 'me', kind: 'human', name: 'VOUS', color: settings.color, model: wallet.car, paint: wallet.paint }]);
  launchRace(settings.track, settings.laps, roster, 'me', true, settings.difficulty);
}
function launchRace(trackIdx, laps, roster, myId, simBots, diff) {
  clearTimeout(race.resTimer);
  $('menu').classList.add('hidden'); $('results').classList.add('hidden'); $('pause').classList.add('hidden'); $('hud').classList.remove('hidden');
  buildTrack(trackIdx); race.laps = laps; race.order = []; race.time = 0; race.countdown = 4.2; race.lastLight = -1; race.state = 'countdown'; race.overlay = false; race.rewarded = false; race.newRecord = false; race.diff = diff;
  spawnRoster(roster, myId, simBots, diff); setLights(0);
  camPos.set(player.x - Math.sin(player.heading) * 30, 12, player.z - Math.cos(player.heading) * 30);
  $('center').textContent = ''; $('msg').textContent = ''; $('lapflash').innerHTML = '';
  AudioSys.init().then(() => { if (race.state === 'countdown') { AudioSys.setEngineVolume(1, 1.5); AudioSys.play('start', 0.9); } });
}
function finishRace() {
  $('lapflash').innerHTML = 'ARRIVÉE !<br><small>Position : ' + (race.order.indexOf(player) + 1) + ' / ' + cars.length + '</small>';
  race.resTimer = setTimeout(showResults, 2600);
}
function showResults() {
  if (race.state === 'menu') return;
  race.state = 'finished';
  // estimer les temps des voitures pas encore arrivées
  const rest = cars.filter(c => !c.finished).sort((a, b) => b.progress - a.progress);
  const est = rest.map(c => ({ c, t: race.time + (race.laps * track.L - c.progress) / Math.max(20, c.progress / Math.max(race.time, 1)) }));
  const fin = race.order.slice().sort((a, b) => a.finishTime - b.finishTime);
  const rows = fin.map(c => ({ c, t: c.finishTime, real: true })).concat(est.map(e => ({ ...e, real: false })));
  const winner = rows[0].t; const pos = rows.findIndex(r => r.c === player) + 1;
  $('resTitle').textContent = pos === 1 ? '🏆 Victoire !' : pos <= 3 ? 'Podium ! ' + pos + 'e place' : pos + 'e place';
  $('resTable').innerHTML = '<tr><th>Pos</th><th>Pilote</th><th>Temps</th><th>Écart</th><th>Meilleur tour</th></tr>' + rows.map((r, i) =>
    `<tr class="${r.c.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.c.name)}${r.c.human && Net.active ? ' 🎮' : ''}</td><td class="mono">${fmtTime(r.t)}${r.real ? '' : '*'}</td><td class="mono">${i ? '+' + (r.t - winner).toFixed(3) : '—'}</td><td class="mono">${fmtTime(r.c.best)}</td></tr>`).join('');
  if (!race.rewarded) {
    race.rewarded = true;
    const base = [600, 420, 320, 240, 190, 160, 140, 120, 110, 100][pos - 1] || 100;
    let gain = Math.round(base * clamp(0.55 + race.laps * 0.2, 0.75, 2.5) * [0.8, 1, 1.3][race.diff | 0] * (Net.active ? 1.2 : 1) / 10) * 10;
    if (race.newRecord) gain += 150;
    wallet.coins += gain; saveWallet(); refreshCoins();
    $('resReward').textContent = '+' + gain + ' crédits 💰' + (race.newRecord ? '  (dont +150 record du tour)' : '') + '  —  total : ' + wallet.coins;
  }
  const client = Net.active && !Net.isHost;
  $('btnAgain').classList.toggle('hidden', client); $('btnAgain').textContent = Net.active ? 'Rejouer (tout le monde)' : 'Rejouer';
  $('btnMenu').textContent = Net.active ? 'Retour au salon' : 'Menu'; $('resWait').classList.toggle('hidden', !client);
  $('results').classList.remove('hidden'); $('hud').classList.add('hidden');
  AudioSys.setEngineVolume(0.25, 1);
}
function pauseGame() {
  $('btnRestart').classList.toggle('hidden', Net.active && !Net.isHost);
  $('btnQuit').textContent = Net.active ? 'Quitter la partie' : 'Menu principal';
  $('pause').classList.remove('hidden');
  if (Net.active) { race.overlay = true; return; } // en ligne, la course continue pour les autres
  race.prevState = race.state; race.state = 'paused'; if (AudioSys.ctx) AudioSys.ctx.suspend();
}
function resumeGame() {
  $('pause').classList.add('hidden');
  if (race.overlay) { race.overlay = false; return; }
  race.state = race.prevState; if (AudioSys.ctx) AudioSys.ctx.resume();
}
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
let flashT = 0;
function flash(html) { $('lapflash').innerHTML = html; flashT = 2.5; }

/* ======================================================= COLLISIONS VOITURES */
function carCollisions() {
  for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
    const A = cars[a], B = cars[b]; if (Math.abs(A.x - B.x) > 6 || Math.abs(A.z - B.z) > 6) continue;
    if (A.remote && B.remote) continue;
    for (const oa of [-1.2, 1.2]) for (const ob of [-1.2, 1.2]) {
      const ax = A.x + Math.sin(A.heading) * oa, az = A.z + Math.cos(A.heading) * oa, bx = B.x + Math.sin(B.heading) * ob, bz = B.z + Math.cos(B.heading) * ob;
      let dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz); const R = 2.0;
      if (d < R && d > 1e-4) {
        dx /= d; dz /= d;
        // une voiture distante (autre joueur en ligne) est traitée comme un obstacle : seule la voiture locale bouge
        const wA = A.remote ? 0 : B.remote ? 1 : 0.5, wB = B.remote ? 0 : A.remote ? 1 : 0.5, pen = R - d;
        A.x -= dx * pen * wA; A.z -= dz * pen * wA; B.x += dx * pen * wB; B.z += dz * pen * wB;
        const avx = Math.sin(A.velAngle) * A.spd, avz = Math.cos(A.velAngle) * A.spd, bvx = Math.sin(B.velAngle) * B.spd, bvz = Math.cos(B.velAngle) * B.spd;
        const rel = (avx - bvx) * dx + (avz - bvz) * dz;
        if (rel > 0) { const j = rel * 1.5;
          if (!A.remote) A.setVel(avx - dx * j * wA, avz - dz * j * wA); if (!B.remote) B.setVel(bvx + dx * j * wB, bvz + dz * j * wB);
          if (A.isPlayer || B.isPlayer) (A.isPlayer ? A : B).impact(rel); }
      }
    }
  }
}

/* ======================================================= HUD */
const mm = $('minimap'), mmg = mm.getContext('2d'); let mmPath = null, mmXf = null;
function buildMinimapPath() {
  const { P } = track; let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9; P.forEach(p => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); });
  const s = 330 / Math.max(maxX - minX, maxZ - minZ), cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  mmXf = (x, z) => [230 - (x - cx) * s, 230 - (z - cz) * s];
  mmPath = new Path2D(); P.forEach((p, i) => { const [x, y] = mmXf(p.x, p.z); i ? mmPath.lineTo(x, y) : mmPath.moveTo(x, y); }); mmPath.closePath();
}
function drawMinimap() {
  const g = mmg; g.clearRect(0, 0, 460, 460);
  g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 18; g.stroke(mmPath); g.strokeStyle = '#e8ecf2'; g.lineWidth = 9; g.stroke(mmPath);
  const [sx, sy] = mmXf(track.P[0].x, track.P[0].z); g.fillStyle = '#ff3b30'; g.fillRect(sx - 7, sy - 7, 14, 14);
  for (const c of cars) { if (c.isPlayer) continue; const [x, y] = mmXf(c.x, c.z); g.fillStyle = '#' + new THREE.Color(c.color).getHexString(); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); }
  if (player) { const [x, y] = mmXf(player.x, player.z); g.save(); g.translate(x, y); g.rotate(-player.heading); g.fillStyle = '#ffb300'; g.strokeStyle = '#000'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, -16); g.lineTo(11, 11); g.lineTo(0, 5); g.lineTo(-11, 11); g.closePath(); g.fill(); g.stroke(); g.restore(); }
}
const sp = $('speedo'), spg = sp.getContext('2d');
function drawSpeedo() {
  const g = spg, cx = 280, cy = 290, R = 230; g.clearRect(0, 0, 560, 560);
  g.fillStyle = 'rgba(10,14,22,0.72)'; g.beginPath(); g.arc(cx, cy, R + 22, 0, 7); g.fill();
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, rpm = player.rpm;
  g.lineWidth = 22; g.lineCap = 'butt'; g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(cx, cy, R - 12, a0, a1); g.stroke();
  g.strokeStyle = 'rgba(255,40,40,0.5)'; g.beginPath(); g.arc(cx, cy, R - 12, a0 + (a1 - a0) * 0.85, a1); g.stroke();
  const grd = g.createLinearGradient(0, 560, 560, 0); grd.addColorStop(0, '#ffb300'); grd.addColorStop(1, '#ff3b30');
  g.strokeStyle = rpm > 0.88 ? '#ff2020' : grd; g.beginPath(); g.arc(cx, cy, R - 12, a0, a0 + (a1 - a0) * rpm); g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 22px Segoe UI'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; g.fillText(i, cx + Math.cos(a) * (R - 52), cy + Math.sin(a) * (R - 52));
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26)); g.lineTo(cx + Math.cos(a) * (R + 2), cy + Math.sin(a) * (R + 2)); g.stroke(); }
  const na = a0 + (a1 - a0) * rpm; g.strokeStyle = '#ff3b30'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(na) * (R - 30), cy + Math.sin(na) * (R - 30)); g.stroke();
  g.fillStyle = '#222'; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill();
  const kmh = Math.round(Math.abs(player.spd) * 3.6);
  g.fillStyle = '#fff'; g.font = 'italic 900 96px Segoe UI'; g.fillText(kmh, cx, cy + 95);
  g.font = 'bold 22px Segoe UI'; g.fillStyle = '#aab4c5'; g.fillText('KM/H', cx, cy + 150);
  g.font = 'italic 900 54px Segoe UI'; g.fillStyle = '#ffb300'; g.fillText(player.spd < -0.3 ? 'R' : player.spd < 0.3 && player.input.throttle === 0 ? 'N' : player.gear, cx, cy - 70);
}
let hudAcc = 0;
function updateHud(dt) {
  const ranking = cars.slice().sort((a, b) => { if (a.finished && b.finished) return a.finishTime - b.finishTime; if (a.finished) return -1; if (b.finished) return 1; return b.progress - a.progress; });
  const pos = ranking.indexOf(player) + 1;
  $('hPos').innerHTML = pos + '<small>/' + cars.length + '</small>';
  $('hLap').textContent = 'TOUR ' + clamp(player.laps + 1, 1, race.laps) + '/' + race.laps;
  $('hTime').textContent = fmtTime(race.time);
  $('hLapTime').textContent = fmtTime(race.state === 'race' ? race.time - player.lapStart : 0);
  const rec = records['track' + track.idx]; $('hBest').textContent = isFinite(player.best) ? fmtTime(player.best) : (rec ? fmtTime(rec) + ' (rec)' : '--');
  hudAcc += dt; if (hudAcc > 0.25) { hudAcc = 0;
    const lead = ranking[0];
    $('board').innerHTML = ranking.map((c, i) => `<div class="${c.isPlayer ? 'me' : ''}"><span>${i + 1}</span><i style="background:#${new THREE.Color(c.color).getHexString()}"></i><span>${esc(c.name)}${c.human && Net.active && !c.isPlayer ? ' 🎮' : ''}</span><span class="gap">${i === 0 ? 'Tête' : c.finished ? 'Arrivé' : '+' + ((lead.progress - c.progress) / Math.max(10, Math.abs(c.spd) || 40)).toFixed(1) + 's'}</span></div>`).join('');
  }
  // mauvais sens
  const t = track.T[player.idx]; const wrong = race.state === 'race' && player.spd > 4 && (Math.sin(player.heading) * t.x + Math.cos(player.heading) * t.z) < -0.3;
  $('msg').textContent = wrong ? '⚠ MAUVAIS SENS ⚠' : (race.state === 'race' && player.offroad && Math.abs(player.spd) > 5 ? 'HORS PISTE' : '');
  if (flashT > 0) { flashT -= dt; if (flashT <= 0) $('lapflash').innerHTML = ''; }
  drawMinimap(); drawSpeedo();
}

/* ======================================================= CAMERA */
function updateCamera(dt) {
  if (race.state === 'menu') {
    race.attractT += dt; if (race.attractT > 9 && !race.showroom) { race.attractT = 0; race.attractTarget = (race.attractTarget + 1) % cars.length; }
    const c = cars[race.attractTarget]; const a = performance.now() * 0.00018 + race.attractTarget * 1.7;
    const tgt = new THREE.Vector3(c.x, 0.9, c.z), want = new THREE.Vector3(c.x + Math.sin(a) * 11, 3.2 + Math.sin(a * 0.7) * 1.4, c.z + Math.cos(a) * 11);
    // caméra qui tourne autour de la voiture, en la suivant exactement (pas de retard même à pleine vitesse)
    const off = want.clone().sub(tgt);
    if (race.attractT < 0.05 || !race.camOff) { race.camOff = off; camLook.copy(tgt); }
    race.camOff.lerp(off, Math.min(1, dt * 3)); camPos.copy(tgt).add(race.camOff); camLook.copy(tgt);
    camera.position.copy(camPos); camera.lookAt(camLook); camera.fov = 55; camera.updateProjectionMatrix(); return;
  }
  const c = player, fx = Math.sin(c.heading), fz = Math.cos(c.heading), sp = Math.abs(c.spd);
  if (camMode === 0) {
    const dist = 7.2 + sp * 0.03, vx = Math.sin(c.velAngle), vz = Math.cos(c.velAngle);
    const bx = lerp(fx, vx, 0.35), bz = lerp(fz, vz, 0.35);
    const want = new THREE.Vector3(c.x - bx * dist, 2.7 + sp * 0.006, c.z - bz * dist);
    camPos.lerp(want, 1 - Math.exp(-dt * 7));
    camLook.set(c.x + fx * 4, 1.1, c.z + fz * 4);
  } else {
    camPos.set(c.x + fx * 0.1, 1.28, c.z + fz * 0.1); camLook.set(c.x + fx * 20, 0.9, c.z + fz * 20);
  }
  camera.position.copy(camPos);
  if (camShake > 0) { camera.position.x += rand(-1, 1) * camShake * 0.25; camera.position.y += rand(-1, 1) * camShake * 0.2; camShake = Math.max(0, camShake - dt * 2.5); }
  if ((c.offroad || c.onKerb) && sp > 8) camera.position.y += rand(-1, 1) * 0.02 * (c.offroad ? 2 : 1);
  camera.lookAt(camLook);
  camera.fov = lerp(camera.fov, (camMode === 0 ? 60 : 68) + sp * 0.17, Math.min(1, dt * 3)); camera.updateProjectionMatrix();
  player.mesh.visible = camMode === 0;
}

/* ======================================================= MAIN LOOP */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (race.state === 'paused') { renderer.render(scene, camera); return; }
  if (!track) return;
  update(dt);
  renderer.render(scene, camera);
}
function update(dt) {
  // compte à rebours
  if (race.state === 'countdown') {
    race.countdown -= dt; const n = Math.ceil(race.countdown - 1.2);
    if (n !== race.lastLight && n <= 3 && n >= 1) { race.lastLight = n; setLights(4 - n); $('center').textContent = n; AudioSys.beep(520, 0.25); }
    if (race.countdown <= 1.2) {
      race.state = 'race'; race.time = 0; setLights(5, true); $('center').textContent = 'GO !'; AudioSys.beep(1040, 0.6, 0.45);
      cars.forEach(c => c.lapStart = 0); setTimeout(() => { if ($('center').textContent === 'GO !') $('center').textContent = ''; }, 1100);
    }
  }
  if (race.state === 'race' || race.state === 'finished') race.time += dt;
  // entrées & physique (sous-pas)
  const frozen = race.state === 'countdown';
  for (const c of cars) {
    if (c.remote) { c.netStep(dt); continue; }
    if (c.isPlayer && !c.finished && race.state !== 'finished') readPlayerInput(); else c.aiInput(dt);
    if (frozen && c.isPlayer === false) { c.input.throttle = Math.random() < 0.05 ? 1 : c.input.throttle * 0.9; }
  }
  const steps = 2, h = dt / steps;
  for (let s = 0; s < steps; s++) { for (const c of cars) if (!c.remote) c.physics(h, frozen); carCollisions(); }
  netTick(dt);
  // sorties de piste / IA bloquée
  for (const c of cars) {
    if (!c.remote && (!c.isPlayer || c.finished)) { if (Math.abs(c.spd) < 2 && !frozen) c.stuck += dt; else c.stuck = 0; if (c.stuck > 2.5) { c.stuck = 0; c.placeAt(c.findIndex(true), 0); } }
    c.syncMesh();
    // fumée de pneus
    const slipAmt = Math.abs(Math.sin(c.slip)) * Math.abs(c.spd);
    c.smokeT -= dt;
    if (((slipAmt > 5) || (c.offroad && Math.abs(c.spd) > 10)) && c.smokeT <= 0) { c.smokeT = c.offroad ? 0.05 : 0.04;
      const bx = Math.sin(c.heading), bz = Math.cos(c.heading); emitSmoke(c.x - bx * 1.4 + bz * 0.9, c.z - bz * 1.4 - bx * 0.9, c.offroad); emitSmoke(c.x - bx * 1.4 - bz * 0.9, c.z - bz * 1.4 + bx * 0.9, c.offroad); }
    if (c.engine) c.engine.update(c.rpm, c.input.throttle, c);
  }
  updateSmoke(dt);
  // audio joueur
  if (AudioSys.ready && player) {
    const t = AudioSys.ctx.currentTime, sp = Math.abs(player.spd), slipAmt = Math.abs(Math.sin(player.slip)) * sp;
    if (AudioSys.skid) { AudioSys.skid.g.gain.setTargetAtTime(clamp((slipAmt - 3) / 14, 0, 0.7) * (player.offroad ? 0.2 : 1), t, 0.05); AudioSys.skid.s.playbackRate.setTargetAtTime(0.85 + clamp(sp / 60, 0, 0.3), t, 0.1); }
    AudioSys.wind.g.gain.setTargetAtTime(clamp(sp / VMAX, 0, 1) ** 2 * 0.12, t, 0.1);
    AudioSys.rumble.g.gain.setTargetAtTime((player.offroad ? 0.5 : player.onKerb ? 0.35 : 0) * clamp(sp / 25, 0, 1), t, 0.05);
    AudioSys.rumble.f.frequency.setTargetAtTime(player.onKerb ? 90 + sp * 4 : 180, t, 0.05);
    const L = AudioSys.ctx.listener, fx = Math.sin(player.heading), fz = Math.cos(player.heading);
    if (L.positionX) { L.positionX.value = camera.position.x; L.positionY.value = camera.position.y; L.positionZ.value = camera.position.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(camera.position.x, camera.position.y, camera.position.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  // soleil + ombres suivent la caméra
  const focus = player || cars[race.attractTarget] || { x: 0, z: 0 };
  sun.position.set(focus.x + track.sunDir.x * 150, track.sunDir.y * 150, focus.z + track.sunDir.z * 150); sun.target.position.set(focus.x, 0, focus.z);
  skyMesh.position.copy(camera.position);
  updateCamera(dt);
  if (player && race.state !== 'finished') updateHud(dt);
}

/* ======================================================= MULTIJOUEUR (PeerJS / WebRTC) */
// L'hôte crée un "pair" dont l'identifiant contient le code de la partie ; les potes s'y connectent avec ce code.
// Chaque ordinateur simule sa propre voiture et envoie son état 20 fois par seconde ; l'hôte simule les bots et relaie tout.
const Net = { active: false, isHost: false, peer: null, conns: new Map(), host: null, code: '', myId: '', players: [], opts: null, sendT: 0 };
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const peerIdFor = code => 'apexrivals-v1-' + code.toUpperCase();
const myName = () => (settings.name || '').trim().slice(0, 14) || 'Pilote' + Math.floor(Math.random() * 900 + 100);
function mpStatus(t, err) { const el = $('mpStatus'); el.textContent = t || ''; el.classList.toggle('err', !!err); }
function lobInfo(t, err) { const el = $('lobInfo'); el.textContent = t || ''; el.classList.toggle('err', !!err); }
function netErr(e) {
  const t = e && e.type;
  if (t === 'peer-unavailable') return 'Code introuvable : vérifie le code (la partie est peut-être fermée).';
  if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'Connexion au serveur impossible. Vérifie ta connexion internet.';
  if (t === 'browser-incompatible') return 'Ton navigateur ne gère pas le multijoueur. Essaie Chrome, Edge ou Firefox.';
  return 'Erreur réseau (' + (t || 'inconnue') + ').';
}
function netNewPeer(id) { return new Peer(id, { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } }); }
function netReady() { if (typeof Peer === 'undefined') { mpStatus('Module réseau non chargé (connexion internet nécessaire).', true); return false; } return true; }

function netHost(tries = 0) {
  if (!netReady()) return;
  netLeave(true); settings.name = myName(); $('mpName').value = settings.name; saveSettings();
  const code = Array.from({ length: 5 }, () => CODE_CHARS[(Math.random() * CODE_CHARS.length) | 0]).join('');
  mpStatus('Création de la partie…');
  const peer = Net.peer = netNewPeer(peerIdFor(code));
  peer.on('open', id => {
    Object.assign(Net, { active: true, isHost: true, code, myId: id, players: [{ id, name: settings.name, color: settings.color, model: wallet.car, paint: wallet.paint }],
      opts: { track: settings.track, laps: settings.laps, bots: Math.min(settings.bots, 4), difficulty: settings.difficulty } });
    mpStatus(''); showLobby(); hostBroadcastLobby();
  });
  peer.on('connection', conn => {
    conn.on('open', () => {
      if (race.state === 'countdown' || race.state === 'race') { conn.send({ t: 'deny', msg: 'Une course est en cours, réessaie dans un instant.' }); setTimeout(() => conn.close(), 400); return; }
      if (Net.players.length >= 8) { conn.send({ t: 'deny', msg: 'La partie est pleine (8 joueurs max).' }); setTimeout(() => conn.close(), 400); return; }
      Net.conns.set(conn.peer, conn);
    });
    conn.on('data', d => hostRecv(conn, d));
    conn.on('close', () => hostDrop(conn.peer));
    conn.on('error', () => hostDrop(conn.peer));
  });
  peer.on('error', e => { if (e.type === 'unavailable-id' && tries < 5) { netLeave(true); return netHost(tries + 1); } if (Net.isHost && Net.active && e.type === 'peer-unavailable') return; mpStatus(netErr(e), true); lobInfo(netErr(e), true); });
  peer.on('disconnected', () => { if (Net.active) try { peer.reconnect(); } catch (e) {} });
}
function hostSendAll(msg, except) { for (const [id, c] of Net.conns) if (id !== except && c.open) try { c.send(msg); } catch (e) {} }
function hostBroadcastLobby() { hostSendAll({ t: 'lobby', code: Net.code, players: Net.players, opts: Net.opts }); renderLobby(); }
function hostRecv(conn, d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'hello') {
    if (!Net.conns.has(conn.peer)) return;
    const name = String(d.name || 'Pilote').replace(/[<>&"']/g, '').slice(0, 14) || 'Pilote';
    Net.players = Net.players.filter(p => p.id !== conn.peer).concat([{ id: conn.peer, name, color: clamp(d.color | 0, 0, CAR_COLORS.length - 1), model: String(d.model || 'strada'), paint: String(d.paint || '') }]);
    hostBroadcastLobby(); AudioSys.beep(990, 0.08, 0.2);
  } else if (d.t === 's') netApply(conn.peer, d);
}
function hostDrop(id) {
  if (!Net.conns.has(id) && !Net.players.some(p => p.id === id)) return;
  Net.conns.delete(id);
  const p = Net.players.find(p => p.id === id); Net.players = Net.players.filter(p => p.id !== id);
  removeNetCar(id); hostSendAll({ t: 'left', id }); hostBroadcastLobby();
  if (p && race.state !== 'menu') flash(esc(p.name) + ' a quitté la partie');
}
function removeNetCar(id) { const c = cars.find(c => c.netId === id && c.remote); if (c) { c.dispose(); cars.splice(cars.indexOf(c), 1); } }
function hostStartRace() {
  if (!Net.active || !Net.isHost) return;
  const humans = Net.players.map(p => ({ id: p.id, kind: 'human', name: p.name, color: p.color, model: p.model, paint: p.paint }));
  const bots = botRoster(Math.min(Net.opts.bots, 10 - humans.length), humans.map(h => h.color));
  const msg = { t: 'start', track: Net.opts.track, laps: Net.opts.laps, difficulty: Net.opts.difficulty, roster: bots.concat(humans) };
  hostSendAll(msg); netStartRace(msg);
}

function netJoin(code) {
  if (!netReady()) return;
  code = (code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) return mpStatus('Le code fait 5 caractères.', true);
  netLeave(true); settings.name = myName(); $('mpName').value = settings.name; saveSettings();
  mpStatus('Connexion à la partie ' + code + '…');
  const peer = Net.peer = netNewPeer();
  peer.on('open', id => {
    Net.myId = id;
    const conn = Net.host = peer.connect(peerIdFor(code), { reliable: true });
    const to = setTimeout(() => { if (!Net.active && Net.peer === peer) { mpStatus('Impossible de rejoindre : code faux, partie fermée, ou réseau qui bloque la connexion directe.', true); netLeave(true); } }, 12000);
    conn.on('open', () => { clearTimeout(to); Object.assign(Net, { active: true, isHost: false, code }); conn.send({ t: 'hello', name: settings.name, color: settings.color, model: wallet.car, paint: wallet.paint }); mpStatus(''); showLobby(); });
    conn.on('data', clientRecv);
    conn.on('close', () => hostLost());
    conn.on('error', () => hostLost());
  });
  peer.on('error', e => { mpStatus(netErr(e), true); if (!Net.active) netLeave(true); });
}
function clientRecv(d) {
  if (!d || typeof d !== 'object') return;
  if (d.t === 'lobby') { Net.players = d.players || []; const tr = Net.opts && Net.opts.track; Net.opts = d.opts; renderLobby(); if (race.state === 'menu' && tr !== d.opts.track) startMenuAttract(); }
  else if (d.t === 'deny') { mpStatus(d.msg, true); netLeave(true); showPanel('pMulti'); }
  else if (d.t === 'start') netStartRace(d);
  else if (d.t === 'w') { for (const st of d.cars) if (st.id !== Net.myId) netApply(st.id, st); }
  else if (d.t === 'left') { removeNetCar(d.id); }
  else if (d.t === 'closed') hostLost();
}
function hostLost() {
  if (!Net.active || Net.isHost) return;
  netLeave(true); startMenuAttract(); showPanel('pMulti'); $('results').classList.add('hidden');
  mpStatus("L'hôte a fermé la partie (ou la connexion a été perdue).", true);
}
function netStartRace(d) {
  AudioSys.init();
  $('results').classList.add('hidden');
  launchRace(clamp(d.track | 0, 0, TRACKS.length - 1), clamp(d.laps | 0, 1, 10), d.roster, Net.myId, Net.isHost, clamp(d.difficulty | 0, 0, 2));
}
function netState(c) {
  return { id: c.netId, x: +c.x.toFixed(2), z: +c.z.toFixed(2), h: +c.heading.toFixed(3), va: +c.velAngle.toFixed(3), s: +c.spd.toFixed(2), st: +c.steerAngle.toFixed(3),
    th: +c.input.throttle.toFixed(2), b: +c.input.brake.toFixed(2), i: c.idx, l: c.laps, f: c.finished ? 1 : 0, ft: +c.finishTime.toFixed(3), bt: isFinite(c.best) ? +c.best.toFixed(3) : 0 };
}
function netApply(id, st) { const c = cars.find(c => c.netId === id && c.remote); if (c && race.state !== 'menu') c.net = Object.assign(st, { rt: performance.now() }); }
function netTick(dt) {
  if (!Net.active || race.state === 'menu') return;
  Net.sendT += dt; if (Net.sendT < 0.05) return; Net.sendT = 0;
  if (Net.isHost) {
    const all = cars.filter(c => !c.remote).map(netState).concat(cars.filter(c => c.remote && c.net).map(c => { const s = Object.assign({}, c.net); delete s.rt; s.id = c.netId; return s; }));
    hostSendAll({ t: 'w', cars: all });
  } else if (player && Net.host && Net.host.open) { try { Net.host.send(Object.assign({ t: 's' }, netState(player))); } catch (e) {} }
}
function netLeave(silent) {
  if (Net.isHost) hostSendAll({ t: 'closed' });
  for (const c of Net.conns.values()) try { c.close(); } catch (e) {}
  if (Net.host) try { Net.host.close(); } catch (e) {}
  if (Net.peer) try { Net.peer.destroy(); } catch (e) {}
  Object.assign(Net, { active: false, isHost: false, peer: null, conns: new Map(), host: null, code: '', myId: '', players: [], opts: null });
}
addEventListener('beforeunload', () => netLeave(true));
function shareLink() { return location.origin + location.pathname + '?code=' + Net.code; }
function showLobby() { showPanel('pLobby'); renderLobby(); }
function renderLobby() {
  if (!Net.active) return;
  $('lobCode').textContent = Net.code;
  $('lobPlayers').innerHTML = Net.players.map((p, i) => `<div><i style="background:#${new THREE.Color(CAR_COLORS[p.color] ?? 0xffffff).getHexString()}"></i>${esc(p.name)} <small>${esc(modelById(p.model).name)} · ${i === 0 ? '(hôte)' : ''} ${p.id === Net.myId ? '(toi)' : ''}</small></div>`).join('')
    + (Net.players.length < 2 ? '<div><small>Envoie le code à tes potes pour qu\'ils te rejoignent…</small></div>' : '');
  $('lobHostOpts').classList.toggle('hidden', !Net.isHost);
  const o = Net.opts;
  if (Net.isHost) { $('loTrack').value = o.track; $('loLaps').value = o.laps; $('loBots').value = o.bots; $('loDiff').value = o.difficulty; lobInfo(''); }
  else if (o) lobInfo(`${TRACKS[o.track].name} · ${o.laps} tour${o.laps > 1 ? 's' : ''} · ${o.bots} bot${o.bots > 1 ? 's' : ''} · ${['Facile', 'Normal', 'Pro'][o.difficulty]} — en attente que l'hôte lance la course…`);
}
TRACKS.forEach((t, i) => $('loTrack').add(new Option(t.name, i)));
for (let i = 1; i <= 10; i++) $('loLaps').add(new Option(i, i));
for (let i = 0; i <= 8; i++) $('loBots').add(new Option(i, i));
['loTrack', 'loLaps', 'loBots', 'loDiff'].forEach(id => $(id).onchange = () => {
  const o = Net.opts; if (!o) return; const tr = o.track;
  o.track = +$('loTrack').value; o.laps = +$('loLaps').value; o.bots = +$('loBots').value; o.difficulty = +$('loDiff').value;
  hostBroadcastLobby(); if (tr !== o.track && race.state === 'menu') startMenuAttract();
});
const copyText = (t, btn) => { const done = () => { const o = btn.textContent; btn.textContent = 'Copié ✔'; setTimeout(() => btn.textContent = o, 1400); };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(done, () => prompt('Copie ceci :', t)); else prompt('Copie ceci :', t); };
$('btnCopyCode').onclick = () => copyText(Net.code, $('btnCopyCode'));
$('btnCopyLink').onclick = () => copyText(shareLink(), $('btnCopyLink'));
$('btnHost').onclick = () => { AudioSys.init(); netHost(); };
$('btnJoin').onclick = () => { AudioSys.init(); netJoin($('mpCode').value); };
$('btnLobStart').onclick = () => { if (Net.players.length < 2 && !confirm('Tu es seul dans le salon. Lancer quand même ?')) return; hostStartRace(); };
$('btnLobLeave').onclick = () => { netLeave(); startMenuAttract(); showPanel('pMulti'); mpStatus(''); };
$('mpName').value = settings.name || '';
$('mpName').oninput = e => { settings.name = e.target.value; saveSettings(); };

/* ======================================================= BOUTIQUE / GARAGE */
function refreshCoins() { const t = wallet.coins.toLocaleString('fr-FR') + ' 💰'; $('coinBadge').textContent = t; $('shopCoins').textContent = t; }
function statBar(label, v, lo, hi) { return `<div class="stat"><span>${label}</span><div><i style="width:${Math.round(25 + 75 * (v - lo) / (hi - lo))}%"></i></div></div>`; }
function renderShop() {
  refreshCoins();
  $('shopCars').innerHTML = CAR_MODELS.map(m => {
    const own = wallet.owned.includes(m.id), eq = wallet.car === m.id;
    const btn = eq ? '<button class="buy on">✔ Équipée</button>' : own ? `<button class="buy use" data-use="${m.id}">Choisir</button>`
      : `<button class="buy price" data-buy="${m.id}" ${wallet.coins < m.price ? 'disabled' : ''}>Acheter — ${m.price.toLocaleString('fr-FR')} 💰</button>`;
    return `<div class="car ${eq ? 'eq' : ''}"><b>${m.name}</b><p>${m.desc}</p>${statBar('Vitesse', m.vmax, 0.95, 1.13)}${statBar('Accélération', m.acc, 0.95, 1.2)}${statBar('Adhérence', m.grip, 0.95, 1.11)}${btn}</div>`;
  }).join('');
  $('shopPaints').innerHTML = [{ id: '', name: 'Couleur classique', price: 0, css: '#' + new THREE.Color(CAR_COLORS[settings.color]).getHexString() }].concat(PAINTS).map(p => {
    const own = !p.id || wallet.paints.includes(p.id), eq = wallet.paint === p.id;
    const btn = eq ? '<button class="buy on">✔</button>' : own ? `<button class="buy use" data-paint="${p.id}">Choisir</button>`
      : `<button class="buy price" data-buyp="${p.id}" ${wallet.coins < p.price ? 'disabled' : ''}>${p.price.toLocaleString('fr-FR')} 💰</button>`;
    return `<div class="paint ${eq ? 'eq' : ''}"><div class="chip" style="background:${p.css}"></div>${p.name}${btn}</div>`;
  }).join('');
  const msg = (t) => { $('shopMsg').textContent = t; };
  $('shopCars').querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const m = modelById(b.dataset.buy); if (wallet.coins < m.price) return;
    wallet.coins -= m.price; wallet.owned.push(m.id); wallet.car = m.id; saveWallet(); AudioSys.beep(1320, 0.15, 0.25); msg('Achetée ! ' + m.name + ' est maintenant ta voiture.'); renderShop(); showroom(); });
  $('shopCars').querySelectorAll('[data-use]').forEach(b => b.onclick = () => { wallet.car = b.dataset.use; saveWallet(); renderShop(); showroom(); });
  $('shopPaints').querySelectorAll('[data-buyp]').forEach(b => b.onclick = () => { const p = PAINTS.find(p => p.id === b.dataset.buyp); if (!p || wallet.coins < p.price) return;
    wallet.coins -= p.price; wallet.paints.push(p.id); wallet.paint = p.id; saveWallet(); AudioSys.beep(1320, 0.15, 0.25); msg('Peinture ' + p.name + ' achetée !'); renderShop(); showroom(); });
  $('shopPaints').querySelectorAll('[data-paint]').forEach(b => b.onclick = () => { wallet.paint = b.dataset.paint; saveWallet(); renderShop(); showroom(); });
}
// le menu en fond montre ta voiture pendant que tu es dans le garage
function showroom() {
  if (race.state !== 'menu' || !cars.length) return;
  const old = cars[0]; const c = new Car({ name: 'Toi', color: CAR_COLORS[settings.color], model: wallet.car, paint: wallet.paint, skill: 0.9 });
  Object.assign(c, { x: old.x, z: old.z, heading: old.heading, velAngle: old.velAngle, spd: old.spd, idx: old.idx, laps: old.laps }); c.syncMesh();
  old.dispose(); cars[0] = c; race.attractTarget = 0; race.attractT = 0.01; race.showroom = true;
}

/* ======================================================= MENU UI */
function showPanel(id) { ['pMain', 'pSetup', 'pOptions', 'pKeys', 'pMulti', 'pLobby', 'pShop'].forEach(p => $(p).classList.toggle('hidden', p !== id));
  race.showroom = false; if (id === 'pShop') { renderShop(); showroom(); } refreshCoins(); $('coinBadge').classList.toggle('hidden', id === 'pShop'); }
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { AudioSys.init(); AudioSys.beep(880, 0.05, 0.15); showPanel(b.dataset.go); }));
function refreshSetup() {
  $('vBots').textContent = settings.bots; $('vLaps').textContent = settings.laps;
  document.querySelectorAll('#segDiff button').forEach(b => b.classList.toggle('sel', +b.dataset.v === settings.difficulty));
  document.querySelectorAll('#segQual button').forEach(b => b.classList.toggle('sel', b.dataset.v === settings.quality));
  document.querySelectorAll('#segCam button').forEach(b => b.classList.toggle('sel', +b.dataset.v === settings.cam));
  ['swatches', 'swatches2'].forEach(id => $(id).querySelectorAll('.sw').forEach((s, i) => s.classList.toggle('sel', i === settings.color)));
  document.querySelectorAll('.card').forEach((c, i) => { c.classList.toggle('sel', i === settings.track); const r = records['track' + i]; c.querySelector('small.rec').textContent = r ? 'Record : ' + fmtTime(r) : 'Pas encore de record'; });
  $('optVol').value = settings.volume; saveSettings();
}
TRACKS.forEach((t, i) => {
  const d = document.createElement('div'); d.className = 'card';
  d.innerHTML = `<canvas width="300" height="110"></canvas><b>${t.name}</b><small>${t.desc}</small><br><small class="rec"></small>`;
  const c = d.querySelector('canvas'), g = c.getContext('2d');
  const crv = new THREE.CatmullRomCurve3(t.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal'), pts = crv.getSpacedPoints(200);
  let mx = 1e9, Mx = -1e9, mz = 1e9, Mz = -1e9; pts.forEach(p => { mx = Math.min(mx, p.x); Mx = Math.max(Mx, p.x); mz = Math.min(mz, p.z); Mz = Math.max(Mz, p.z); });
  const s = Math.min(270 / (Mx - mx), 90 / (Mz - mz));
  g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = t.theme === 'green' ? '#7ddc6a' : '#ffa45c'; g.beginPath();
  pts.forEach((p, k) => { const x = 150 - (p.x - (mx + Mx) / 2) * s, y = 55 - (p.z - (mz + Mz) / 2) * s; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke();
  d.addEventListener('click', () => { settings.track = i; refreshSetup(); if (race.state === 'menu') startMenuAttract(); });
  $('trackCards').appendChild(d);
});
['swatches', 'swatches2'].forEach(box => CAR_COLORS.forEach((col, i) => { const s = document.createElement('div'); s.className = 'sw'; s.style.background = '#' + new THREE.Color(col).getHexString(); s.onclick = () => { settings.color = i; refreshSetup(); }; $(box).appendChild(s); }));
document.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => { const [k, d] = b.dataset.step.split(':'); const lim = { bots: [1, 8], laps: [1, 10] }[k]; settings[k] = clamp(settings[k] + +d, ...lim); refreshSetup(); }));
document.querySelectorAll('#segDiff button').forEach(b => b.onclick = () => { settings.difficulty = +b.dataset.v; refreshSetup(); });
document.querySelectorAll('#segQual button').forEach(b => b.onclick = () => { settings.quality = b.dataset.v; refreshSetup(); applyQuality(); });
document.querySelectorAll('#segCam button').forEach(b => b.onclick = () => { settings.cam = +b.dataset.v; camMode = settings.cam; refreshSetup(); });
$('optVol').oninput = e => { AudioSys.setVolume(+e.target.value); saveSettings(); };
$('btnStart').onclick = () => { AudioSys.init(); startRace(); };
$('btnResume').onclick = resumeGame;
$('btnRestart').onclick = () => { $('pause').classList.add('hidden'); if (AudioSys.ctx) AudioSys.ctx.resume(); if (Net.active) hostStartRace(); else startRace(); };
$('btnQuit').onclick = () => { $('pause').classList.add('hidden'); if (AudioSys.ctx) AudioSys.ctx.resume();
  if (Net.active) { netLeave(); startMenuAttract(); showPanel('pMulti'); } else { startMenuAttract(); showPanel('pMain'); } };
$('btnAgain').onclick = () => { if (Net.active) hostStartRace(); else startRace(); };
$('btnMenu').onclick = () => { $('results').classList.add('hidden'); startMenuAttract(); if (Net.active) showLobby(); else showPanel('pMain'); };

// ---- démarrage
applyQuality(); refreshSetup(); startMenuAttract(); refreshCoins();
// lien d'invitation : ?code=ABCDE ouvre directement l'écran "Rejoindre"
const urlCode = new URLSearchParams(location.search).get('code');
if (urlCode) { showPanel('pMulti'); $('mpCode').value = urlCode.toUpperCase().slice(0, 5); mpStatus('Choisis ton pseudo puis clique sur « Rejoindre ».'); }
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
window.__game = { wallet, renderShop, Net, netHost, netJoin, hostStartRace, sim: sec => { for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); }, race, cars: () => cars, player: () => player, track: () => track };
})();
