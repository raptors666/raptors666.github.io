// Rayons bleus, eclats, boules de feu
import * as THREE from 'three';
import { uTemps } from './monde.js';
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), c = new THREE.Color(), NUL = new THREE.Matrix4().makeScale(0, 0, 0);
export class Effets {
  constructor(scene) {
    const add = (g, n, o) => { const i = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(o), n); i.frustumCulled = false; for (let k = 0; k < n; k++) { i.setMatrixAt(k, NUL); if (o.vc !== 0) i.setColorAt(k, c.set(0xffffff)); } scene.add(i); return i; };
    const g = new THREE.SphereGeometry(1, 6, 5);
    this.NR = 72; this.coeur = add(g, 72, { fog: false }); this.halo = add(g, 72, { transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); this.rayons = [];
    this.NP = 260; this.eclats = add(new THREE.OctahedronGeometry(1, 0), 260, { fog: false }); this.p = Array.from({ length: 260 }, () => ({ v: 0, pos: new THREE.Vector3(), vit: new THREE.Vector3() })); this.k = 0;
    this.lum = new THREE.PointLight(0x3a8cff, 0, 9, 1.8); scene.add(this.lum); const tx = document.createElement('canvas'); tx.width = tx.height = 64; const x = tx.getContext('2d'); x.translate(32, 32); for (let i = 0; i < 9; i++) { x.rotate(.698); const f = x.createLinearGradient(0, 0, 0, 30); f.addColorStop(0, '#fff6d8'); f.addColorStop(.35, '#ffb43c'); f.addColorStop(1, '#ff500000'); x.fillStyle = f; x.beginPath(); x.moveTo(-6, 0); x.lineTo(0, i % 2 ? 30 : 20); x.lineTo(6, 0); x.fill(); } const mt = new THREE.CanvasTexture(tx); mt.colorSpace = THREE.SRGBColorSpace;
    this.flammes = Array.from({ length: 4 }, () => { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); f.visible = false; f.v = 0; scene.add(f); return f; }); this.kf = 0; this.boules = new Map(); this.scene = scene;
    this.gb = new THREE.IcosahedronGeometry(.3, 3); this.mb = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uTemps }, vertexShader: 'varying vec3 n; varying vec3 p; varying vec3 e; uniform float t; void main(){ p=position; vec3 q=position*(1.+.14*sin(position.x*31.+t*17.)*sin(position.y*27.-t*13.)); n=normalMatrix*normal; vec4 m=modelViewMatrix*vec4(q,1.); e=-m.xyz; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 n; varying vec3 p; varying vec3 e; uniform float t; void main(){ float f=clamp(dot(normalize(n),normalize(e)),0.,1.); float w=.7+.3*sin(p.x*38.+t*14.)*sin(p.z*33.-t*11.+p.y*20.); gl_FragColor=vec4(vec3(.05,.8,.18)*pow(f,2.2)*w+vec3(.8,1.,.7)*smoothstep(.80,.97,f*(.94+.06*w)),1.); }' });
    this.om = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor=vec4(0.,0.,0.,.72*pow(max(1.-dot(v,v),0.),1.6)); }' }), 32); this.om.frustumCulled = false; this.om.renderOrder = 1; scene.add(this.om);
  }
  ombres(vues) { let i = 0; for (const v of vues.values()) { if (i > 31) break; const o = v.corps.racine; s.setScalar(v.type === 3 ? 1.8 : v.tm > 4 ? Math.max(0, 1 - (v.tm - 4)) : v.c === 0 ? .7 : 1); this.om.setMatrixAt(i++, m4.compose(o.position.clone().setY(.03), q.identity(), o.visible ? s : s.setScalar(0))); } this.om.count = i; this.om.instanceMatrix.needsUpdate = true;
  }
  tirer(o, d, moi, qui, A = {}) { // A : arme (voir armes.js) ; sans son propre = blaster
    const feu = !!A.son, n = A.plombs || 1; for (let i = 0; i < n; i++) { const e = d.clone().normalize(); if (A.disp) { e.x += (Math.random() + Math.random() - 1) * A.disp; e.y += (Math.random() + Math.random() - 1) * A.disp; e.z += (Math.random() + Math.random() - 1) * A.disp; e.normalize(); } this.rayons.push({ o: o.clone(), d: e, l: 0, moi, qui, max: 70, feu, deg: A.deg || 1, muet: i % 3 !== 0 }); } while (this.rayons.length > this.NR) this.rayons.shift();
    if (feu) { this.eclair(o, n > 1 ? 34 : 20, 0xffa040); this.gerbe(o, n > 1 ? 9 : 3, 0xffb347, 2.2, .010, .12, d); const f = this.flammes[this.kf++ % 4]; f.position.copy(o).addScaledVector(d, .05); f.material.rotation = Math.random() * 6; f.scale.setScalar((n > 1 ? .34 : .2) * (.8 + Math.random() * .4)); f.v = .045; f.visible = true; }
    else { this.eclair(o, 14); this.gerbe(o, 3, 0x6ab8ff, 1.6, .012, .12, d); }
  }
  eclair(p, i, coul = 0x3a8cff) { this.lum.position.copy(p); this.lum.color.set(coul); this.lum.intensity = i; }
  gerbe(o, n, coul, v, t, vie, d) {
    for (let i = 0; i < n; i++) { const p = this.p[this.k], a = this.k; this.k = (this.k + 1) % this.NP; p.pos.copy(o); p.vit.set(Math.random() - .5, Math.random() - .3, Math.random() - .5).multiplyScalar(2 * v); if (d) p.vit.addScaledVector(d, v); p.v = p.vie = vie * (.6 + Math.random() * .8); p.t = t * (.5 + Math.random()); this.eclats.setColorAt(a, c.set(coul).multiplyScalar(.6 + Math.random() * .7)); }
    this.eclats.instanceColor.needsUpdate = true;
  }
  boule(id, o, v) { const m = new THREE.Mesh(this.gb, this.mb); m.position.copy(o); m.frustumCulled = false; this.scene.add(m); this.boules.set(id, { m, v: v.clone(), t: 0 }); }
  finBoule(id, son) { const b = this.boules.get(id); if (!b) return; this.gerbe(b.m.position, 26, 0x4dff6a, 3, .035, .5); this.eclair(b.m.position, 22, 0x3dff6a); this.scene.remove(b.m); this.boules.delete(id); son?.(b.m.position); }
  animer(dt, test) {
    this.lum.intensity *= Math.exp(-dt * 16); for (const f of this.flammes) if (f.visible && (f.v -= dt) <= 0) f.visible = false;
    for (let i = this.rayons.length - 1; i >= 0; i--) { const r = this.rayons[i], L = (r.feu ? 110 : 58) * dt; if (test(r, L)) { this.rayons.splice(i, 1); continue; } r.o.addScaledVector(r.d, L); r.l += L; if (r.l > r.max) this.rayons.splice(i, 1); }
    for (let i = 0; i < this.NR; i++) {
      const r = this.rayons[i]; if (!r) { this.coeur.setMatrixAt(i, NUL); this.halo.setMatrixAt(i, NUL); continue; }
      q.setFromUnitVectors(Z, r.d); const l = Math.min(.32, .05 + r.l * .3), w = r.feu ? .45 : 1; this.coeur.setColorAt(i, c.set(r.feu ? 0xfff0c0 : 0xd8f2ff)); this.halo.setColorAt(i, c.set(r.feu ? 0xff8a1c : 0x1d6dff)); this.coeur.setMatrixAt(i, m4.compose(r.o, q, s.set(.013 * w, .013 * w, l))); this.halo.setMatrixAt(i, m4.compose(r.o, q, s.set(.042 * w, .042 * w, l * 1.25)));
    }
    this.coeur.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = this.coeur.instanceColor.needsUpdate = this.halo.instanceColor.needsUpdate = true;
    this.p.forEach((p, i) => { if (p.v <= 0) return; p.v -= dt; p.vit.y -= 9 * dt; p.pos.addScaledVector(p.vit, dt); if (p.pos.y < .015) { p.pos.y = .015; p.vit.multiplyScalar(.3); } this.eclats.setMatrixAt(i, p.v <= 0 ? NUL : m4.compose(p.pos, q.identity(), s.setScalar(p.t * Math.min(1, p.v / p.vie * 2)))); });
    this.eclats.instanceMatrix.needsUpdate = true;
    for (const b of this.boules.values()) { b.t += dt; b.m.position.addScaledVector(b.v, dt); if (Math.random() < dt * 40) this.gerbe(b.m.position, 1, 0x2fd04c, .5, .03, .35); }
  }
}
