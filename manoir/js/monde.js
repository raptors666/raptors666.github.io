// Le manoir : decor, materiaux, lumiere, collisions et recherche de chemin
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const TL = new THREE.TextureLoader();
export const QUEST = /OculusBrowser|Quest|Pico|Android/i.test(navigator.userAgent);
export const HQ = !QUEST && !/q=bas/.test(location.search);
export const uAmb = { value: new THREE.Color(.05, .05, .06) };
export const uTemps = { value: 0 };

export function texture(url, srgb = true, repeat = true) {
  return new Promise((ok, ko) => TL.load(url, t => {
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4; ok(t);
  }, undefined, () => ko(new Error('Image introuvable : ' + url))));
}
// Les objets mobiles n'ont pas de lightmap : on leur donne l'ambiance moyenne de la piece + un lisere bleu
export function ambiance(mat, lisere = .5) {
  mat.onBeforeCompile = s => {
    s.uniforms.uAmb = uAmb;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAmb;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float h = dot(normal, normalize((viewMatrix * vec4(0.,1.,0.,0.)).xyz));
          float r = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * uAmb * (.75 + .35 * h) + vec3(.05,.09,.17) * r * ${lisere.toFixed(2)}; }`);
  };
  mat.customProgramCacheKey = () => 'amb' + lisere;
  return mat;
}
export function matDyn(o, rough = .75) {
  return ambiance(HQ ? new THREE.MeshStandardMaterial({ ...o, roughness: rough }) : new THREE.MeshLambertMaterial(o));
}

const PORTES = [{ x: -8.5, z: -5, axe: 'x' }, { x: -17.5, z: -14.5, axe: 'z' }, { x: -8.5, z: -24, axe: 'x' }, { x: 8.5, z: -24, axe: 'x' }];
export const NOMS = ["Le grand hall", 'La bibliothèque', 'La salle à manger', 'La crypte', 'La salle de bal', 'La station'];
const TEX = ['parquet', 'boiserie', 'tapisserie', 'damier', 'pierre', 'platre', 'tapis', 'cloison', 'pont', 'tableaux'];
const RUG = { damier: .32, parquet: .5, boiserie: .48, pierre: .85, cloison: .5, pont: .45 };

export class Monde {
  constructor(scene) { this.scene = scene; this.pieces = []; this.portes = []; this.ouvertes = [false, false, false, false]; }
  async charger(maj) {
    const info = await (await fetch('assets/manoir.json')).json();
    const tex = {}, nor = {};
    await Promise.all(TEX.map(async n => {
      tex[n] = await texture(`assets/tex/${n}.jpg`); if (n !== 'tableaux') nor[n] = await texture(`assets/tex/${n}_n.jpg`, false); maj();
    }));
    this.tex = tex; this.nor = nor;
    await Promise.all(info.map(async (d, i) => {
      const [g, lm] = await Promise.all([gltf.loadAsync(`assets/piece_${i}.glb`), texture(`assets/lumiere_${i}.webp`, true, false)]);
      lm.flipY = false; lm.channel = 1; lm.anisotropy = 1; lm.generateMipmaps = false; lm.minFilter = THREE.LinearFilter; lm.needsUpdate = true;
      const grp = new THREE.Group(), mats = {}, base = d.lm * Math.PI * 2.3;
      grp.add(g.scene);
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        const n = o.material.name.replace(/\.\d+$/, '');
        if (n === 'lueur') { o.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: i !== 5 }); return; }
        if (!mats[n]) {
          const p = { lightMap: lm, lightMapIntensity: base, vertexColors: n === 'detail' };
          if (tex[n]) p.map = tex[n];
          if (nor[n]) { p.normalMap = nor[n]; p.normalScale = new THREE.Vector2(.9, -.9); }
          mats[n] = HQ ? new THREE.MeshStandardMaterial({ ...p, roughness: RUG[n] ?? .7, metalness: 0 }) : new THREE.MeshLambertMaterial(p);
        }
        o.material = mats[n]; o.receiveShadow = HQ; o.castShadow = HQ && !['tapisserie', 'platre', 'tapis'].includes(n);
        o.matrixAutoUpdate = false; o.updateMatrix();
      });
      const [x0, y0, x1, y1] = d.rect;
      const P = { i, grp, mats: Object.values(mats), base, amb: new THREE.Color(...d.amb).multiplyScalar(2.3 * 1.3), h: d.h, r: { x0, x1, z0: -y1, z1: -y0 },
        col: d.col.map(c => ({ x0: c[0], x1: c[2], z0: -c[3], z1: -c[1], h: c[4] ?? 1 })) };
      if (d.flammes.length) grp.add(this.flammes(d.flammes)); if (d.fenetres.length) grp.add(this.rayons(d)); this.scene.add(grp); this.pieces[i] = P; maj();
    }));
    this.grille();
  }
  poserPortes(modele) {
    const mat = matDyn({ map: this.tex.boiserie, normalMap: this.nor.boiserie, normalScale: new THREE.Vector2(.9, -.9) }, .5), det = matDyn({ vertexColors: true }, .4);
    PORTES.forEach((p, i) => {
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); if (p.axe === 'x') g.rotation.y = Math.PI / 2;
      const bat = [1, -1].map(s => {
        const b = new THREE.Group(); b.add(modele.clone()); b.traverse(o => { if (o.isMesh) { o.material = o.material.name.startsWith('detail') ? det : mat; o.castShadow = o.receiveShadow = HQ; } });
        const h = new THREE.Group(); h.position.x = -s * .95; b.scale.set(s * 1.053, 1.015, 1); b.position.set(0, 0, 0); h.add(b); g.add(h); return h;
      });
      this.scene.add(g); this.portes.push({ g, bat, a: 0, ...p });
    });
  }
  flammes(L) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv;
    g.setAttribute('ip', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(f => [f[0], f[2], -f[1], f[3]])), 4)); g.instanceCount = L.length;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uTemps },
      vertexShader: `attribute vec4 ip; varying vec2 v; varying float p; uniform float t; void main(){ v=uv; p=ip.x*7.+ip.z*13.;
        vec3 d=vec3(viewMatrix[0][0],0.,viewMatrix[2][0]); d/=max(length(d),.001); float s=.13*ip.w; vec3 w=ip.xyz+d*position.x*s*1.3+vec3(0.,1.,0.)*(position.y*1.6+.25)*s;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec2 v; varying float p; uniform float t; void main(){ vec2 q=v*2.-1.; float y=v.y; q.x+=sin(y*5.-t*7.+p)*.16*y+sin(y*11.-t*13.+p*2.)*.06*y;
        float w=.34*smoothstep(0.,.25,y)*pow(max(1.-y,0.),.8)*(1.+.12*sin(t*9.+p)); float f=smoothstep(w,w*.25,abs(q.x)); float h=exp(-dot(q*vec2(1.,.9),q)*3.2)*.33;
        vec3 c=mix(vec3(1.,.33,.05),vec3(1.,.83,.45),f*(1.-y*.6))*f+vec3(1.,.4,.1)*h; gl_FragColor=vec4(c,1.); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
  }
  rayons(d) {
    const V = [], U = [], I = [], s = new THREE.Vector3(d.sun[0], d.sun[2], -d.sun[1]).normalize();
    for (const [x, y, z, a, w, h] of d.fenetres) {
      const n = new THREE.Vector3(Math.sin(-a * Math.PI / 180), 0, -Math.cos(a * Math.PI / 180)); if (n.dot(s) < .25) continue;
      const lat = new THREE.Vector3(n.z, 0, -n.x), L = Math.min(9, (z + h * .3) / -s.y);
      for (const k of [-.55, 0, .55]) {
        const o = V.length / 3, c = new THREE.Vector3(x, z, -y).addScaledVector(lat, k * w);
        for (const [up, t] of [[-.5, 0], [.5, 0], [.5, 1], [-.5, 1]]) { const p = c.clone().addScaledVector(s, t * L); p.y += up * h; V.push(p.x, p.y, p.z); U.push(up + .5, t); }
        I.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: uTemps },
      vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=uv; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; varying vec3 w; uniform float t; void main(){ float a=smoothstep(0.,.3,v.x)*smoothstep(1.,.7,v.x)*pow(1.-v.y,1.3)*step(0.,w.y);
        a*=.75+.25*sin(w.x*2.1+w.y*1.7+t*.25)*sin(w.z*1.9-t*.2); gl_FragColor=vec4(vec3(.10,.17,.34)*a*.30,1.); }` });
    const o = new THREE.Mesh(g, m); o.renderOrder = 4; o.visible = I.length > 0; return o;
  }
  // ---- collisions ----
  passage(p, i, x, z, r) {
    if (!this.ouvertes[i]) return false;
    return p.axe === 'x' ? Math.abs(x - p.x) < 1.15 && Math.abs(z - p.z) < .95 - r : Math.abs(z - p.z) < 1.15 && Math.abs(x - p.x) < .95 - r;
  }
  libre(x, z, r = .3) {
    for (let i = 0; i < 4; i++) if (this.passage(PORTES[i], i, x, z, r)) return true;
    for (const P of this.pieces) {
      const q = P.r; if (x < q.x0 + r || x > q.x1 - r || z < q.z0 + r || z > q.z1 - r) continue;
      for (const c of P.col) if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r) return false;
      return true;
    }
    return false;
  }
  glisser(p, dx, dz, r) { // deplace p (x,z) en glissant le long des murs
    if (this.libre(p.x + dx, p.z + dz, r)) { p.x += dx; p.z += dz; return true; }
    if (this.libre(p.x + dx, p.z, r)) { p.x += dx; return true; }
    if (this.libre(p.x, p.z + dz, r)) { p.z += dz; return true; }
    return false;
  }
  pieceDe(x, z) { let m = -1, b = 1e9; for (const P of this.pieces) { const q = P.r, d = Math.max(q.x0 - x, x - q.x1, q.z0 - z, z - q.z1, 0); if (d < b) { b = d; m = P.i; } } return m; }
  // distance avant de toucher un mur ou un meuble
  rayon(o, d, max) {
    let t = max, i = this.pieceDe(o.x, o.z), dep = 0;
    for (let k = 0; k < 4; k++) {
      const P = this.pieces[i], q = P.r; let s = max;
      const f = (oo, dd, a, b) => dd > 1e-6 ? (b - oo) / dd : dd < -1e-6 ? (a - oo) / dd : 1e9;
      s = Math.min(f(o.x, d.x, q.x0, q.x1), f(o.z, d.z, q.z0, q.z1), f(o.y, d.y, 0, P.h)); s = Math.max(s, 0);
      for (const c of P.col) {
        if (!c.h) continue; let a = 0, b = s;
        for (const [oo, dd, lo, hi] of [[o.x, d.x, c.x0, c.x1], [o.z, d.z, c.z0, c.z1], [o.y, d.y, 0, c.h]]) {
          if (Math.abs(dd) < 1e-6) { if (oo < lo || oo > hi) { a = 1; b = 0; } continue; }
          let u = (lo - oo) / dd, v = (hi - oo) / dd; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v);
        }
        if (a <= b && a > .02) s = Math.min(s, a);
      }
      t = Math.min(max, s); if (t >= max) return max;
      // passe-t-on par une porte ouverte ?
      const x = o.x + d.x * (s + .05), y = o.y + d.y * s, z = o.z + d.z * (s + .05); let j = -1;
      if (y < 2.7) PORTES.forEach((p, n) => { if (this.passage(p, n, x, z, 0)) j = n; });
      if (j < 0) return t;
      i = i === j ? j + 1 : j; const X = o.x + d.x * (s + 1.1), Z = o.z + d.z * (s + 1.1); if (!this.passage(PORTES[j], j, X, Z, 0) && this.pieceDe(X, Z) !== i) return t;
    }
    return t;
  }
  grille() { this.pas = .4; this.gx = -27; this.gz = -34; this.nx = Math.ceil(59 / .4); this.nz = Math.ceil(35 / .4); this.maj(); }
  maj() { const { nx, nz } = this; this.lib = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) this.lib[j * nx + i] = this.libre(this.gx + (i + .5) * this.pas, this.gz + (j + .5) * this.pas, .33) ? 1 : 0; this.version = (this.version || 0) + 1; }
  cel(x, z) { const i = Math.floor((x - this.gx) / this.pas), j = Math.floor((z - this.gz) / this.pas); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  champ(x, z, F) { // carte des distances jusqu'au joueur
    const n = this.nx * this.nz; let c = this.cel(x, z); if (c < 0) return F;
    if (!this.lib[c]) { let b = 1e9, m = c; const ci = c % this.nx, cj = (c / this.nx) | 0; for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const k = (cj + dj) * this.nx + ci + di; if (this.lib[k] && di * di + dj * dj < b) { b = di * di + dj * dj; m = k; } } c = m; }
    if (F && F.c === c && F.v === this.version) return F;
    F ??= { d: new Uint16Array(n), q: new Int32Array(n) }; F.c = c; F.v = this.version; F.d.fill(65535); let a = 0, b = 0; F.q[b++] = c; F.d[c] = 0;
    while (a < b) { const k = F.q[a++], d = F.d[k] + 1; for (const e of [1, -1, this.nx, -this.nx]) { const m = k + e; if (m >= 0 && m < n && this.lib[m] && F.d[m] > d) { F.d[m] = d; F.q[b++] = m; } } }
    return F;
  }
  direction(F, x, z, out) {
    const c = this.cel(x, z), nx = this.nx; let b = c >= 0 && this.lib[c] ? F.d[c] : 65535, m = -1;
    for (const e of [1, -1, nx, -nx, nx + 1, nx - 1, -nx + 1, -nx - 1]) {
      const k = c + e; if (F.d[k] === undefined || F.d[k] >= b) continue;
      if (Math.abs(e) !== 1 && Math.abs(e) !== nx) { const s = (e > 0 ? nx : -nx), l = e - s; if (!this.lib[c + s] || !this.lib[c + l]) continue; }
      b = F.d[k]; m = k;
    }
    if (m < 0) return false;
    out.x = this.gx + (m % nx + .5) * this.pas - x; out.z = this.gz + (((m / nx) | 0) + .5) * this.pas - z; const l = Math.hypot(out.x, out.z) || 1; out.x /= l; out.z /= l; return true;
  }
  voie(x, z, X, Z) { const d = Math.hypot(X - x, Z - z), n = Math.ceil(d / .3); for (let i = 1; i < n; i++) if (!this.libre(x + (X - x) * i / n, z + (Z - z) * i / n, .28)) return false; return true; }
  pointLibre(piece, joueurs, dmin, dmax) {
    const q = this.pieces[piece].r;
    for (let k = 0; k < 90; k++) {
      const x = q.x0 + .6 + Math.random() * (q.x1 - q.x0 - 1.2), z = q.z0 + .6 + Math.random() * (q.z1 - q.z0 - 1.2); if (!this.libre(x, z, .5)) continue;
      let m = 1e9; for (const j of joueurs) m = Math.min(m, Math.hypot(j.x - x, j.z - z)); if (m > (k < 60 ? dmin : dmin * .6) && (m < dmax || k > 50)) return { x, z };
    }
    return { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 };
  }
  ouvrir(i, v) { if (this.ouvertes[i] === v) return false; this.ouvertes[i] = v; this.maj(); return true; }
  animer(dt, t, x, z) {
    uTemps.value = t; const c = this.pieceDe(x, z), P = this.pieces[c]; this.courante = c; uAmb.value.lerp(P.amb, Math.min(1, dt * 3));
    const vis = new Set([c]); for (let i = 0; i < 4; i++) if (this.ouvertes[i] || this.portes[i]?.a > .01) { if (i === c) vis.add(c + 1); if (i + 1 === c) vis.add(c - 1); }
    for (const p of this.pieces) {
      p.grp.visible = vis.has(p.i); if (!p.grp.visible) continue;
      const f = p.i === 5 ? p.base * (Math.sin(t * .9) * Math.sin(t * .37 + 2) > .82 ? .3 + .7 * Math.abs(Math.sin(t * 31) * Math.sin(t * 17)) : 1 + .02 * Math.sin(t * 50)) /* neons fatigues */ : p.base * (1 + .05 * Math.sin(t * 7.3 + p.i) + .04 * Math.sin(t * 12.7 + p.i * 2) + .03 * Math.sin(t * 23.1)); for (const m of p.mats) m.lightMapIntensity = f;
    }
    this.portes.forEach((p, i) => { p.g.visible = vis.has(i) || vis.has(i + 1); p.a += ((this.ouvertes[i] ? 1.75 : 0) - p.a) * Math.min(1, dt * 1.6); p.bat[0].rotation.y = p.a; p.bat[1].rotation.y = -p.a; });
  }
}
