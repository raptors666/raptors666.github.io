/* APEX RIVALS — décor procédural : bruit, terrain, montagnes, rochers, arbres, herbe, matériaux PBR */
window.Decor = (() => {
'use strict';
THREE.ColorManagement.legacyMode = false; // couleurs physiquement justes (PBR)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------------- bruit de Perlin 3D (option : périodique, pour des textures sans raccord) */
const perm = new Uint8Array(512);
{ const r = rng(1337), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
function grad(h, x, y, z) { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
function perlin(x, y, z, per) {
  let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); const fx = x - X, fy = y - Y, fz = z - Z;
  let X1 = X + 1, Y1 = Y + 1;
  if (per) { X = ((X % per) + per) % per; Y = ((Y % per) + per) % per; X1 = (X + 1) % per; Y1 = (Y + 1) % per; }
  X &= 255; Y &= 255; X1 &= 255; Y1 &= 255; Z &= 255; const Z1 = (Z + 1) & 255;
  const u = fade(fx), v = fade(fy), w = fade(fz), h = (a, b, c) => perm[perm[perm[a] + b] + c];
  return mix(mix(mix(grad(h(X, Y, Z), fx, fy, fz), grad(h(X1, Y, Z), fx - 1, fy, fz), u), mix(grad(h(X, Y1, Z), fx, fy - 1, fz), grad(h(X1, Y1, Z), fx - 1, fy - 1, fz), u), v),
    mix(mix(grad(h(X, Y, Z1), fx, fy, fz - 1), grad(h(X1, Y, Z1), fx - 1, fy, fz - 1), u), mix(grad(h(X, Y1, Z1), fx, fy - 1, fz - 1), grad(h(X1, Y1, Z1), fx - 1, fy - 1, fz - 1), u), v), w);
}
function fbm(x, y, z, oct, per) { let a = 0.5, s = 0, f = 1; for (let i = 0; i < oct; i++) { s += a * perlin(x * f, y * f, z + i * 7.3, per ? per * f : 0); a *= 0.5; f *= 2; } return s; }
function ridged(x, y, z, oct) { let a = 0.5, s = 0, f = 1, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(perlin(x * f, y * f, z + i * 5.1)) * 1.6; n = Math.max(0, n); n *= n; s += a * n * w; w = clamp(n * 1.6, 0, 1); a *= 0.5; f *= 2.07; } return s; }

/* ---------------- matériaux PBR : couleur + normales + rugosité calculées depuis une même hauteur */
const pbrCache = {};
function pbr(name, size, heightFn, colorFn, roughFn, strength) {
  if (pbrCache[name]) return pbrCache[name];
  const H = new Float32Array(size * size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = heightFn(x / size, y / size);
  const col = colorFn && new Uint8Array(size * size * 4), nor = new Uint8Array(size * size * 4), rou = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, o = i * 4, h = H[i];
    const dx = (H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size]) * strength, dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * strength;
    const l = 1 / Math.hypot(dx, dy, 1); nor[o] = (-dx * l * 0.5 + 0.5) * 255; nor[o + 1] = (-dy * l * 0.5 + 0.5) * 255; nor[o + 2] = (l * 0.5 + 0.5) * 255; nor[o + 3] = 255;
    const r = clamp(roughFn(h, x / size, y / size), 0.03, 1) * 255; rou[o] = 255; rou[o + 1] = r; rou[o + 2] = 0; rou[o + 3] = 255; // R = AO, G = rugosité, B = métal
    if (col) { const c = colorFn(h, x / size, y / size); col[o] = clamp(c[0], 0, 255); col[o + 1] = clamp(c[1], 0, 255); col[o + 2] = clamp(c[2], 0, 255); col[o + 3] = 255; }
  }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t; };
  return pbrCache[name] = { map: col ? tex(col, true) : null, normalMap: tex(nor), roughnessMap: tex(rou) };
}
const lerpCol = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const speck = (() => { const r = rng(5), a = new Float32Array(65536); for (let i = 0; i < 65536; i++) a[i] = r(); return (u, v, n) => a[(((v * n) | 0) * 251 + ((u * n) | 0)) & 65535]; })();
const Mat = {
  asphalt: () => pbr('asphalt', 1024, (u, v) => speck(u, v, 512) * 0.35 + speck(u, v, 256) * 0.35 + fbm(u * 8, v * 8, 1, 3, 8) * 0.5, null,
    // la trajectoire gommée au milieu est plus lisse, donc plus brillante
    (h, u, v) => { const line = Math.exp(-Math.pow((Math.abs(u - 0.5) - 0.18) / 0.1, 2)); return 0.93 - line * 0.32 - fbm(u * 4, v * 4, 9, 3, 4) * 0.35 - h * 0.08; }, 1.5),
  gravel: warm => pbr('gravel' + warm, 512, (u, v) => { let b = 0; for (let k = 0; k < 2; k++) b = Math.max(b, 1 - Math.abs(perlin(u * 48, v * 48, k * 9, 48)) * 2.2); return b * 0.6 + fbm(u * 24, v * 24, 3, 3, 24) * 0.9; },
    (h, u, v) => { const t = clamp(h * 0.9 + speck(u, v, 256) * 0.35 - 0.1, 0, 1); return warm ? lerpCol([140, 92, 56], [226, 180, 126], t) : lerpCol([92, 86, 74], [182, 174, 154], t); }, () => 0.95, 2.6),
  grass: () => pbr('grass', 512, (u, v) => fbm(u * 16, v * 40, 2, 4, 8) + speck(u, v, 256) * 0.35, (h, u, v) => { const t = clamp(0.5 + fbm(u * 6, v * 6, 4, 4, 6) * 1.1 + (speck(u, v, 512) - 0.5) * 0.5, 0, 1); return lerpCol([44, 74, 24], [104, 140, 54], t); }, () => 0.96, 2.2),
  sand: () => pbr('sand', 512, (u, v) => Math.sin((v * 14 + fbm(u * 4, v * 4, 6, 3, 4) * 1.6) * Math.PI * 2) * 0.22 + fbm(u * 16, v * 16, 8, 4, 16) * 0.6 + speck(u, v, 256) * 0.1,
    (h, u, v) => { const t = clamp(0.5 + fbm(u * 5, v * 5, 3, 4, 5) + (speck(u, v, 512) - 0.5) * 0.35, 0, 1); return lerpCol([168, 104, 60], [222, 164, 106], t); }, h => 0.92 - h * 0.1, 3),
  rock: () => pbr('rock', 512, (u, v) => 1 - Math.abs(fbm(u * 6, v * 6, 2, 5, 6)) * 2.4 + fbm(u * 24, v * 24, 5, 3, 24) * 0.5, (h, u, v) => { const t = clamp(h * 0.55 + 0.25 + (speck(u, v, 512) - 0.5) * 0.2, 0, 1); return lerpCol([116, 112, 108], [236, 232, 226], t); }, h => 0.95 - h * 0.12, 6),
  concrete: () => pbr('concrete', 512, (u, v) => fbm(u * 10, v * 10, 7, 5, 10) + (speck(u, v, 256) > 0.985 ? -0.6 : 0), (h, u, v) => { const t = clamp(0.55 + h * 0.9 + (speck(u, v, 512) - 0.5) * 0.12, 0, 1); return lerpCol([120, 122, 126], [186, 188, 190], t); }, h => 0.85 - h * 0.2, 1.6),
  bark: () => pbr('bark', 256, (u, v) => 1 - Math.abs(perlin(u * 14 + fbm(u * 4, v * 4, 2, 2, 4), v * 3, 4)) * 2, h => lerpCol([48, 34, 24], [122, 92, 66], clamp(h, 0, 1)), () => 0.95, 5),
  flake: () => pbr('flake', 256, (u, v) => speck(u, v, 256) * 0.5, null, (h, u, v) => 0.8 + speck(u, v, 256) * 0.2, 0.22),
};

/* ---------------- outils de géométrie */
function mergeGeo(list) { // liste de géométries (position, normal, uv, color)
  let n = 0, ni = 0; list.forEach(g => { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const A = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), color: new Float32Array(n * 3).fill(1) }, I = new Uint32Array(ni); let o = 0, oi = 0;
  for (const g of list) { for (const k in A) if (g.attributes[k]) A[k].set(g.attributes[k].array, o * (k === 'uv' ? 2 : 3)); const c = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) I[oi++] = g.index.array[i] + o; else for (let i = 0; i < c; i++) I[oi++] = i + o; o += c; }
  const G = new THREE.BufferGeometry(); for (const k in A) G.setAttribute(k, new THREE.BufferAttribute(A[k], k === 'uv' ? 2 : 3)); G.setIndex(new THREE.BufferAttribute(I, 1)); return G;
}
function smoothNormals(g) { // normales lissées même quand les sommets sont dupliqués
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => Math.round(p.getX(i) * 500) + '_' + Math.round(p.getY(i) * 500) + '_' + Math.round(p.getZ(i) * 500);
  for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); }
  for (let i = 0; i < p.count; i++) { const a = m.get(key(i)), l = 1 / (Math.hypot(a[0], a[1], a[2]) || 1); n.setXYZ(i, a[0] * l, a[1] * l, a[2] * l); } return g;
}
function colorize(g, fn) { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = fn(p.getX(i), p.getY(i), p.getZ(i)); c.set(k, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function rockGeo(seed, detail) { // rocher : sphère déplacée par du bruit 3D
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize();
    const big = fbm(v.x * 1.3 + seed, v.y * 1.3, v.z * 1.3 + seed, 3), sharp = ridged(v.x * 1.7 + seed, v.y * 1.7 + v.z * 1.3, seed, 4), fine = fbm(v.x * 6, v.y * 6 + seed, v.z * 6, 2);
    v.multiplyScalar(0.72 + big * 0.95 + sharp * 0.38 + fine * 0.12); v.y = v.y < -0.35 ? -0.35 : v.y * 0.85; p.setXYZ(i, v.x, v.y, v.z); }
  smoothNormals(g); return colorize(g, (x, y, z) => { const k = 0.72 + 0.3 * clamp(y + 0.4, 0, 1) + fbm(x * 3, y * 3, z * 3 + seed, 2) * 0.35; return [k, k, k]; });
}

/* ---------------- champ de distance à la piste + relief */
function makeField(track, green) {
  const { P, N, center, radius, wallD } = track, S = radius + 420, F = 1024, CAP = 120, cell = 2 * S / F, D = new Float32Array(F * F).fill(CAP), R = Math.ceil(CAP / cell);
  for (let i = 0; i < N; i += 2) { const a = P[i], cx = (a.x - center.x + S) / cell - 0.5, cz = (a.z - center.z + S) / cell - 0.5; // pastilles grossières
    for (let z = Math.max(0, Math.floor(cz - R)); z <= Math.min(F - 1, cz + R); z++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(F - 1, cx + R); x++) { const d = Math.hypot(x - cx, z - cz) * cell, k = z * F + x; if (d < D[k]) D[k] = d; } }
  const G = 256, st = 2 * S / G, Hh = new Float32Array((G + 1) * (G + 1));
  const distAt = (x, z) => { const u = clamp((x - center.x + S) / cell - 0.5, 0, F - 1.001), v = clamp((z - center.z + S) / cell - 0.5, 0, F - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j; return mix(mix(D[j * F + i], D[j * F + i + 1], a), mix(D[(j + 1) * F + i], D[(j + 1) * F + i + 1], a), b); };
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) {
    const x = center.x - S + i * st, z = center.z - S + j * st, d = distAt(x, z), edge = 1 - smooth(0.8 * S, 0.99 * S, Math.max(Math.abs(x - center.x), Math.abs(z - center.z)));
    const ramp = smooth(wallD + 18, 112, d) * edge; let h;
    if (green) h = Math.pow(clamp(fbm(x / 170, z / 170, 1.5, 4) + 0.62, 0, 2), 1.7) * 24 + fbm(x / 38, z / 38, 4.2, 3) * 5;
    else { const n = fbm(x / 150, z / 150, 8.5, 4) + 0.5; h = Math.pow(1 - Math.abs(perlin(x / 90 + n, z / 210, 3)), 2) * 9 + smooth(0.62, 0.72, n) * 20 + smooth(0.8, 0.86, n) * 14 + fbm(x / 30, z / 30, 2, 3) * 3; }
    Hh[j * (G + 1) + i] = -0.05 + ramp * Math.max(0, h);
  }
  const heightAt = (x, z) => { const u = (x - center.x + S) / st, v = (z - center.z + S) / st; if (u < 0 || v < 0 || u >= G || v >= G) return -0.05; const i = u | 0, j = v | 0, a = u - i, b = v - j, w = G + 1; return mix(mix(Hh[j * w + i], Hh[j * w + i + 1], a), mix(Hh[(j + 1) * w + i], Hh[(j + 1) * w + i + 1], a), b); };
  const half = arr => { const o = new Uint16Array(arr.length); for (let i = 0; i < arr.length; i++) o[i] = THREE.DataUtils.toHalfFloat(arr[i]); return o; };
  const tx = (a, n) => { const t = new THREE.DataTexture(half(a), n, n, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return { S, F, G, st, Hh, distAt, heightAt, distTex: tx(D, F), heightTex: tx(Hh, G + 1) };
}
function terrain(track, field, green) {
  const { center } = track, { S, G, st, Hh } = field, w = G + 1, pos = new Float32Array(w * w * 3), uv = new Float32Array(w * w * 2), col = new Float32Array(w * w * 3), idx = [];
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const k = j * w + i; let x = center.x - S + i * st, z = center.z - S + j * st;
    if (i === 0) x -= 4200; if (i === G) x += 4200; if (j === 0) z -= 4200; if (j === G) z += 4200; // la dernière rangée part à l'horizon
    const h = Hh[k], sl = Math.min(1, (Math.abs((Hh[k + 1] ?? h) - h) + Math.abs((Hh[k + w] ?? h) - h)) / st * 1.1), t = fbm(x / 60, z / 60, 3, 4), rock = smooth(0.45, 0.8, sl + t * 0.35);
    pos.set([x, h, z], k * 3); uv.set([x / 7, z / 7], k * 2);
    const base = green ? [0.92 + t * 0.55, 0.95 + t * 0.35, 0.85 + t * 0.2] : [0.95 + t * 0.4, 0.92 + t * 0.4, 0.9 + t * 0.4], r = green ? [1.05, 0.72, 0.95] : [0.85, 0.6, 0.5]; col.set(lerpCol(base, r, rock), k * 3);
    if (i < G && j < G) idx.push(k, k + w, k + 1, k + 1, k + w, k + w + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const M = green ? Mat.grass() : Mat.sand(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: M.map, normalMap: M.normalMap, roughnessMap: M.roughnessMap, roughness: 1, vertexColors: true })); m.receiveShadow = true; m.castShadow = false; return m;
}
function mountains(track, green) { // couronne de montagnes / mesas sculptée par bruit
  const { center, radius } = track, A = 768, R = 46, r0 = radius + 760, r1 = r0 + 1700, pos = [], uv = [], idx = [], col = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const a = i / A * Math.PI * 2, r = mix(r0, r1, Math.pow(j / R, 1.15)), c = Math.cos(a), s = Math.sin(a), x = c * r, z = s * r, env = smooth(0, 0.42, j / R);
    let h, k; const n = fbm(x / 60, z / 60, 2, 3);
    if (green) { h = env * (ridged(x / 1050, z / 1050, 3.3, 6) * 430 + fbm(x / 420, z / 420, 1, 4) * 130 + 25) - 6; const hn = h + n * 90; k = hn < 130 ? [0.2, 0.32, 0.16] : lerpCol([0.24, 0.32, 0.2], [0.44, 0.43, 0.42], smooth(130, 230, hn)); k = lerpCol(k, [0.95, 0.97, 1], smooth(330, 390, hn)); }
    else { const f = fbm(x / 520, z / 520, 7.7, 5) + 0.5; h = env * (smooth(0.44, 0.52, f) * 150 + smooth(0.56, 0.62, f) * 120 + smooth(0.68, 0.74, f) * 90 + f * 30 + n * 14) - 6; const b = 0.5 + 0.5 * Math.sin(h * 0.16 + n * 3); k = lerpCol([0.5, 0.2, 0.1], [0.82, 0.46, 0.27], b * 0.75 + n * 0.4); }
    pos.push(center.x + x, h, center.z + z); uv.push(i / A * 180, (r + h * 1.4) / 45); col.push(...k); if (j < R && i < A) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const M = Mat.rock(); return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: M.map, normalMap: M.normalMap, roughness: 0.95, vertexColors: true, side: THREE.DoubleSide }));
}

/* ---------------- vent (partagé par l'herbe et les feuillages) */
const NFIX = '#include <normal_fragment_begin>\n normal = normalize(vNormal); geometryNormal = normal;'; // feuilles : même éclairage des deux côtés
const wind = { uTime: { value: 0 } };
function windy(mat, amount) {
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = wind.uTime; if (mat.side === THREE.DoubleSide) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', NFIX); sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 ip = vec3(0.0);
      #ifdef USE_INSTANCING
      ip = instanceMatrix[3].xyz;
      #endif
      float hh = max(position.y - 1.0, 0.0); float g = sin(uTime*1.1 + ip.x*0.05 + ip.z*0.07);
      transformed.x += (sin(uTime*1.7 + ip.x + position.y*0.6)*0.5 + g) * hh * ${amount.toFixed(4)}; transformed.z += cos(uTime*1.3 + ip.z + position.x*1.5) * hh * ${(amount * 0.7).toFixed(4)}; }`); };
  mat.customProgramCacheKey = () => 'wind' + amount; return mat;
}

/* ---------------- arbres : tronc + volumes déplacés par bruit + cartes de feuillage découpées */
function leafTex(needles) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = rng(needles ? 21 : 22);
  if (needles) { g.lineCap = 'round'; for (let b = 0; b < 5; b++) { const y0 = 40 + b * 44; for (let i = 0; i < 90; i++) { const x = 10 + r() * 236, l = 14 + r() * 26, s = 150 + r() * 105; g.strokeStyle = `rgb(${s * 0.8 | 0},${s | 0},${s * 0.75 | 0})`; g.lineWidth = 2 + r() * 2.5; const y = y0 + (r() - 0.5) * 14 + Math.abs(x - 128) * 0.12; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - 128) * 0.12 + (r() - 0.5) * 10, y + l); g.stroke(); } } }
  else for (let i = 0; i < 150; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 108, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 135 + r() * 120; g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${s * 0.92 | 0},${s | 0},${s * 0.7 | 0})`; g.beginPath(); g.ellipse(0, 0, 12 + r() * 6, 6 + r() * 3, 0, 0, 7); g.fill(); g.restore(); }
  // évite un liseré noir autour des feuilles : on propage une couleur moyenne sous la transparence
  const im = g.getImageData(0, 0, 256, 256), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 20) { d[i] = 150; d[i + 1] = 178; d[i + 2] = 120; d[i + 3] = 1; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
}
function cards(list, up) { // quads orientés, normales « sphériques » pour un éclairage doux
  const pos = [], nor = [], uv = [], col = [], idx = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), q = new THREE.Vector3();
  for (const c of list) { Z.copy(c.dir).normalize(); X.crossVectors(up, Z); if (X.lengthSq() < 1e-3) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); const cs = Math.cos(c.rot), sn = Math.sin(c.rot), o = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const a = (u - 0.5) * c.w, b = (v - 0.5) * c.h; q.copy(c.p).addScaledVector(X, a * cs - b * sn).addScaledVector(Y, a * sn + b * cs); pos.push(q.x, q.y, q.z); nor.push(c.n.x, c.n.y, c.n.z); uv.push(u, v); col.push(c.k, c.k, c.k); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
const UP = new THREE.Vector3(0, 1, 0);
function trunkGeo(h, r0, r1, seed) { const g = new THREE.CylinderGeometry(r1, r0, h, 9, 8, true); g.translate(0, h / 2, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + fbm(x * 3 + seed, y * 0.7, z * 3, 2) * 0.7 + Math.max(0, 0.5 - y) * 0.9; p.setXYZ(i, x * k + fbm(y * 0.25, seed, 1, 2) * 0.8, y, z * k + fbm(y * 0.25, seed, 9, 2) * 0.8); } return smoothNormals(g); }
function pine(seed) {
  const r = rng(seed), core = [], list = [], H = 10.5;
  for (let t = 0; t < 7; t++) { const y = 1.7 + t * 1.25, R = 2.7 * (1 - t / 7.6), c = new THREE.ConeGeometry(R * 0.72, 2.1, 12, 2, true); c.translate(0, y + 0.8, 0); const p = c.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), k = 1 + perlin(x * 2 + seed, yy, z * 2) * 0.55; p.setXYZ(i, x * k, yy + perlin(x, z, seed) * 0.4, z * k); }
    c.deleteAttribute('uv'); core.push(colorize(smoothNormals(c), () => [0.3, 0.38, 0.28]));
    const n = Math.round(15 - t * 1.4); for (let i = 0; i < n; i++) { const a = (i + r() * 0.7) / n * 6.283 + t, d = R * (0.55 + r() * 0.2), dir = new THREE.Vector3(Math.cos(a), 0.75, Math.sin(a)), w = R * 0.95 + 0.5; list.push({ p: new THREE.Vector3(Math.cos(a) * d, y + 0.55 - d * 0.18 + r() * 0.3, Math.sin(a) * d), dir, n: new THREE.Vector3(Math.cos(a) * 0.8, 0.65, Math.sin(a) * 0.8).normalize(), rot: (r() - 0.5) * 0.4, w, h: w * 0.95, k: 0.62 + t * 0.05 + r() * 0.2 }); } }
  return { trunk: trunkGeo(H * 0.8, 0.34, 0.06, seed), core: mergeGeo(core), leaves: cards(list, UP) };
}
function oak(seed) {
  const r = rng(seed), core = [], list = [], blobs = [[0, 6.2, 0, 2.3]]; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + r(); blobs.push([Math.cos(a) * 1.8, 4.9 + r() * 1.6, Math.sin(a) * 1.8, 1.5 + r() * 0.5]); }
  for (const [x, y, z, R] of blobs) { const g = new THREE.IcosahedronGeometry(R * 0.82, 2), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + fbm(v.x + seed + x, v.y, v.z, 3) * 0.7); p.setXYZ(i, v.x + x, v.y + y, v.z + z); } core.push(colorize(smoothNormals(g), () => [0.32, 0.38, 0.24]));
    for (let i = 0; i < 34; i++) { const d = new THREE.Vector3(r() * 2 - 1, r() * 2 - 0.85, r() * 2 - 1).normalize(), n = d.clone().multiplyScalar(0.7).add(new THREE.Vector3(x * 0.2, 0.5, z * 0.2)).normalize(), w = 1.3 + r() * 0.8; list.push({ p: new THREE.Vector3(x, y, z).addScaledVector(d, R * (0.86 + r() * 0.2)), dir: d.clone().add(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5)), n, rot: r() * 6, w, h: w, k: 0.6 + 0.4 * clamp((y + d.y * R - 3) / 5, 0, 1) }); } }
  return { trunk: trunkGeo(5.4, 0.36, 0.17, seed), core: mergeGeo(core), leaves: cards(list, UP) };
}
function bush(seed) { const r = rng(seed), list = []; for (let i = 0; i < 30; i++) { const d = new THREE.Vector3(r() * 2 - 1, r(), r() * 2 - 1).normalize(), w = 0.7 + r() * 0.5; list.push({ p: new THREE.Vector3(d.x * 0.7, 0.35 + d.y * 0.6, d.z * 0.7), dir: d, n: d.clone().add(UP).normalize(), rot: r() * 6, w, h: w, k: 0.55 + d.y * 0.4 }); } return cards(list, UP); }
function cactus(seed) { // cactus côtelé, bras coudés
  const r = rng(seed), out = [], limb = (pts, R) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, R, 16, false), p = g.attributes.position, c = new Float32Array(p.count * 3), nm = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = i % 17, rib = Math.cos(k / 16 * Math.PI * 2 * 8), seg = Math.floor(i / 17) / 14, taper = seg > 0.86 ? Math.sqrt(Math.max(0, 1 - Math.pow((seg - 0.86) / 0.14, 2))) : 1, off = R * (rib * 0.09 + taper - 1); p.setXYZ(i, p.getX(i) + nm.getX(i) * off, p.getY(i) + nm.getY(i) * off, p.getZ(i) + nm.getZ(i) * off); const s = 0.72 + rib * 0.28; c.set([s, s, s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); out.push(g); }, V = (x, y, z) => new THREE.Vector3(x, y, z);
  limb([V(0, -0.2, 0), V(0.05, 1.6, 0), V(0, 3.3, 0.05), V(0, 5, 0)], 0.42); const n = 1 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const a = r() * 6.28, y = 1.4 + r() * 1.4, c = Math.cos(a), s = Math.sin(a), l = 1.1 + r() * 1.2; limb([V(c * 0.2, y, s * 0.2), V(c * 0.9, y + 0.05, s * 0.9), V(c * 1.15, y + 0.6, s * 1.15), V(c * 1.15, y + 0.6 + l, s * 1.15)], 0.25); } return mergeGeo(out);
}
function instanced(geo, mat, list, shadow = true) { // list : {x,y,z,ry,s,sy,col}
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), o = new THREE.Object3D(); m.count = list.length;
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.rx || 0, t.ry, t.rz || 0); o.scale.set(t.s, t.s * (t.sy || 1), t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (t.col) m.setColorAt(i, t.col); });
  m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; return m;
}

/* ---------------- herbe : des dizaines de milliers de touffes instanciées qui suivent la caméra */
function grass(track, field, green, count) {
  const r = rng(77), pos = [], idx = [], tip = [], blades = green ? 6 : 5;
  for (let b = 0; b < blades; b++) { const a = r() * 6.283, d = 0.03 + r() * 0.13, x = Math.cos(a) * d, z = Math.sin(a) * d, f = r() * 6.283, w = 0.013 + r() * 0.01, h = 0.65 + r() * 0.35, lean = 0.12 + r() * 0.25, dx = Math.cos(f), dz = Math.sin(f), o = pos.length / 3;
    pos.push(x - dx * w, 0, z - dz * w, x + dx * w, 0, z + dz * w, x - dx * w * 0.7 - dz * lean * 0.3, h * 0.55, z - dz * w * 0.7 + dx * lean * 0.3, x + dx * w * 0.7 - dz * lean * 0.3, h * 0.55, z + dz * w * 0.7 + dx * lean * 0.3, x - dz * lean, h, z + dx * lean); tip.push(0, 0, 0.55, 0.55, 1); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g.setIndex(idx);
  const sd = new Float32Array(count * 4); for (let i = 0; i < count * 4; i++) sd[i] = r(); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 4)); g.instanceCount = count;
  const R = 84, U = { uTime: wind.uTime, uCenter: { value: new THREE.Vector2() }, uCar: { value: new THREE.Vector2(1e5, 1e5) }, uDist: { value: field.distTex }, uHgt: { value: field.heightTex }, uOrg: { value: new THREE.Vector3(track.center.x - field.S, track.center.z - field.S, 2 * field.S) }, uV: { value: new THREE.Vector4(track.W / 2 + 1.75, track.W / 2 + 4.9, track.wallD + 0.5, field.G) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = `attribute vec4 aSeed; attribute float tip; uniform float uTime; uniform vec2 uCenter; uniform vec2 uCar; uniform sampler2D uDist; uniform sampler2D uHgt; uniform vec3 uOrg; uniform vec4 uV; varying vec3 vG;\n` + sh.vertexShader.replace('#include <begin_vertex>', `
      const float R = ${R.toFixed(1)}; vec2 wp = uCenter + mod(aSeed.xy * R - uCenter, R) - R * 0.5; vec2 fuv = (wp - uOrg.xy) / uOrg.z;
      float dist = texture2D(uDist, fuv).r, ej = (aSeed.w - 0.5) * 0.5;
      float verge = step(uV.x + abs(ej), dist) * step(dist, uV.y + ej * 3.0), wild = step(uV.z, dist);
      float clump = 0.5 + 0.5 * sin(wp.x * 0.31 + sin(wp.y * 0.23) * 2.0) * sin(wp.y * 0.27 + sin(wp.x * 0.19) * 2.0);
      float keep = ${green ? 'max(verge, wild)' : 'max(verge, wild) * step(0.62, clump)'}; float fadeE = 1.0 - smoothstep(R * 0.34, R * 0.49, length(wp - uCenter));
      float H = (verge > 0.5 ? ${green ? '0.2 + 0.12 * clump' : '0.3'} : ${green ? '0.32 + 0.5 * clump' : '0.55'}) * (0.65 + aSeed.w * 0.7) * keep * fadeE;
      float ca = cos(aSeed.z * 6.283), sa = sin(aSeed.z * 6.283); vec3 q = position; q.xz *= mix(1.0, 1.5, clump) * step(0.001, H); q.y *= H; q.xz = mat2(ca, sa, -sa, ca) * q.xz;
      float gust = sin(uTime * 1.6 + wp.x * 0.12 + wp.y * 0.09) * 0.6 + sin(uTime * 3.7 + wp.x * 0.7 + aSeed.w * 6.0) * 0.25; q.xz += vec2(0.8, 0.45) * gust * tip * tip * H * 0.45;
      vec2 cd = wp - uCar; float cl = length(cd), push = 1.0 - smoothstep(0.9, 2.3, cl); q.xz += cd / max(cl, 0.1) * push * tip * 0.3; q.y *= 1.0 - push * 0.75;
      vec2 huv = (fuv * uV.w + 0.5) / (uV.w + 1.0); vec3 transformed = vec3(wp.x + q.x, texture2D(uHgt, huv).r + q.y - 0.01, wp.y + q.z);
      float t2 = tip * tip; vG = ${green ? 'mix(vec3(0.035,0.075,0.012), mix(vec3(0.20,0.34,0.06), vec3(0.36,0.40,0.10), clump * aSeed.w), t2 * 0.85 + tip * 0.15)' : 'mix(vec3(0.20,0.10,0.04), vec3(0.72,0.50,0.22) * (0.7 + aSeed.w * 0.5), tip)'};
      ${green ? 'if (aSeed.w > 0.965 && tip > 0.9 && wild > 0.5) vG = aSeed.z > 0.5 ? vec3(0.95,0.95,0.9) : (aSeed.z > 0.25 ? vec3(0.95,0.7,0.05) : vec3(0.75,0.12,0.12));' : ''}`);
    sh.fragmentShader = 'varying vec3 vG;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vG;').replace('#include <normal_fragment_begin>', NFIX); };
  mat.customProgramCacheKey = () => 'grass' + green; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.userData.U = U; m.userData.R = R; return m;
}

/* ---------------- plante tout le décor autour du circuit */
function build(track, world, green, high) {
  const field = track.field = makeField(track, green), r = rng(green ? 101 : 202), { center, radius, wallD } = track, col = (h, s, l) => new THREE.Color().setHSL(h, s, l);
  world.add(terrain(track, field, green), mountains(track, green));
  const spots = [], stands = track.stands || [];
  for (let t = 0; t < 9000 && spots.length < (green ? 900 : 600); t++) { let x, z; if (r() < 0.62) { const i = r() * track.N | 0, l = (r() < 0.5 ? -1 : 1) * (wallD + 7 + r() * r() * 95); x = track.P[i].x + track.Nm[i].x * l; z = track.P[i].z + track.Nm[i].z * l; } else { const a = r() * 6.283, d = Math.sqrt(r()) * (radius + 330); x = center.x + Math.cos(a) * d; z = center.z + Math.sin(a) * d; } if (field.distAt(x, z) < wallD + 7 || stands.some(s => Math.hypot(s.x - x, s.z - z) < 30)) continue;
    if (green && fbm(x / 70, z / 70, 6, 2) < -0.12 && r() < 0.75) continue; spots.push({ x, z, y: field.heightAt(x, z), ry: r() * 6.28 }); } // clairières et bosquets
  const R = Mat.rock(), rockMat = new THREE.MeshStandardMaterial({ map: R.map, normalMap: R.normalMap, roughnessMap: R.roughnessMap, vertexColors: true }), rocks = [[], [], []];
  if (green) {
    const bark = Mat.bark(), trunkMat = new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normalMap, roughness: 1 }), coreMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const lm = n => windy(new THREE.MeshStandardMaterial({ map: leafTex(n), alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8 }), n ? 0.012 : 0.02), needle = lm(true), leaf = lm(false);
    const kinds = [pine(3), pine(8), oak(5), oak(12)], sets = [[], [], [], []], bushes = [];
    for (const s of spots) { const q = r(); if (q < 0.7) { const k = q < 0.27 ? 0 : q < 0.5 ? 1 : q < 0.6 ? 2 : 3, pi = k < 2; sets[k].push(Object.assign(s, { y: s.y - 0.15, s: pi ? 0.8 + r() * 0.75 : 0.85 + r() * 0.5, sy: 0.9 + r() * 0.3, col: pi ? col(0.29 + r() * 0.07, 0.38, 0.3 + r() * 0.1) : col(0.2 + r() * 0.09, 0.5, 0.34 + r() * 0.12) })); } else if (q < 0.92) bushes.push(Object.assign(s, { s: 0.8 + r() * 0.9, col: col(0.23 + r() * 0.08, 0.45, 0.33 + r() * 0.12) })); else rocks[r() * 3 | 0].push(Object.assign(s, { y: s.y, s: 0.5 + r() * 1.5, col: col(0.1, 0.05, 0.5 + r() * 0.2) })); }
    kinds.forEach((k, i) => { world.add(instanced(k.trunk, trunkMat, sets[i].map(t => Object.assign({}, t, { col: null })))); world.add(instanced(k.core, coreMat, sets[i])); world.add(instanced(k.leaves, i < 2 ? needle : leaf, sets[i])); });
    world.add(instanced(bush(4), leaf, bushes));
  } else {
    const cM = windy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), 0), sets = [[], [], []];
    for (const s of spots) { if (r() < 0.62) { const big = r() < 0.12; rocks[r() * 3 | 0].push(Object.assign(s, { s: big ? 3 + r() * 5 : 0.4 + r() * 1.8, sy: 0.7 + r() * 0.7, col: col(0.045 + r() * 0.02, 0.5, 0.36 + r() * 0.12) })); } else sets[r() * 3 | 0].push(Object.assign(s, { s: 0.7 + r() * 0.7, col: col(0.27 + r() * 0.06, 0.32, 0.27 + r() * 0.08) })); }
    sets.forEach((l, i) => world.add(instanced(cactus(i * 7 + 2), cM, l)));
  }
  rocks.forEach((l, i) => world.add(instanced(rockGeo(i * 11.3 + 2, 4), rockMat, l)));
  track.grass = grass(track, field, green, high ? 64000 : 14000); world.add(track.grass);
}
function tick(dt, track, cam, focus) {
  wind.uTime.value += dt; const g = track && track.grass; if (!g) return; const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, k = g.userData.R * 0.36;
  g.userData.U.uCenter.value.set(cam.position.x - e[8] / l * k, cam.position.z - e[10] / l * k); if (focus) g.userData.U.uCar.value.set(focus.x, focus.z);
}
return { build, tick, Mat, fbm, perlin, smooth, rng };
})();
