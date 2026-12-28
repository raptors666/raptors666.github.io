// Salle d'attente : station spatiale abandonnee, en orbite pres du manoir
import * as THREE from 'three';
import { uTemps, texture } from './monde.js';
import { Corps } from './creatures.js';
import { sons } from './sons.js';
export const PORTAIL = { x: 52, y: 1.28, z: -2.7 };
// x, z, orientation, type du zombie enferme (null : tube brise ou vide)
const TUBES = [[46.3, -.6, Math.PI / 2, 0], [57.7, -.6, -Math.PI / 2, 1], [46.3, 3.6, Math.PI / 2, null], [57.7, 3.6, -Math.PI / 2, null], [52, 6, Math.PI, 2]];
const NOISE = `float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fb(vec3 p){ return n3(p)*.5+n3(p*2.1)*.27+n3(p*4.3)*.15+n3(p*8.7)*.08; }`;
export class Station {
  constructor(monde) {
    const g = this.g = new THREE.Group(); this.piece = monde.pieces[5]; this.piece.grp.add(g); this.t = 0; this.coup = 6; this.cle = '';
    // ciel : etoiles, nebuleuse et planete rouge (dessine une seule fois dans une image)
    this.ciel = new THREE.Mesh(new THREE.PlaneGeometry(120, 50), new THREE.MeshBasicMaterial({ fog: false })); this.ciel.position.set(52, 6, -58); g.add(this.ciel);
    this.peindreCiel = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 v; ${NOISE}
      void main(){ vec2 p=v*vec2(120.,50.); vec3 c=vec3(.004,.006,.014); float a=fb(vec3(p*.055,1.)),b=fb(vec3(p*.09,7.)); c+=vec3(.22,.03,.05)*smoothstep(.45,.85,a)+vec3(.03,.05,.14)*smoothstep(.5,.85,b);
        for(int k=0;k<2;k++){ float s=k==0?2.6:1.3; vec2 q=p*s,i=floor(q); float r=h3(vec3(i,float(k)+3.)); vec2 o=vec2(h3(vec3(i,11.)),h3(vec3(i,17.)))*.7+.15; float d=length(fract(q)-o); c+=step(.86,r)*exp(-d*d*(k==0?150.:260.))*mix(vec3(.7,.8,1.),vec3(1.,.75,.6),h3(vec3(i,23.)))*(.4+1.6*fract(r*57.)); }
        vec2 e=(p-vec2(84.,25.))/13.; float r=length(e); if(r<1.){ vec3 n=vec3(e,sqrt(1.-r*r)); float l=max(dot(n,normalize(vec3(-.35,.45,.55))),0.); float m=fb(n*3.2+vec3(3.)),f=fb(n*9.+m*3.); float cr=smoothstep(.47,.5,f)*smoothstep(.56,.5,f); vec3 s=mix(vec3(.16,.02,.015),vec3(.62,.13,.05),m)*(.5+f); c=s*(l*1.3+.015)+vec3(1.,.25,.05)*cr*.55*(1.-l*.6); c+=vec3(1.,.22,.12)*pow(1.-n.z,3.)*(.12+l*.8); } else c+=vec3(.9,.16,.08)*exp(-(r-1.)*9.)*.35;
        gl_FragColor=vec4(c,1.); }` });
    // portail
    this.mp = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: uTemps, f: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 v; uniform float t,f; void main(){ float r=length(v),a=atan(v.y,v.x); float s=sin(a*3.+r*9.-t*2.4)*.5+.5, u=sin(a*5.-r*14.+t*3.3)*.5+.5; float w=s*u*.75+.25*sin(r*22.-t*5.)*s; float m=smoothstep(1.,.93,r);
        vec3 c=mix(vec3(.02,.10,.38),vec3(.25,.70,1.3),w*w)*(.35+.9*r*r)+vec3(.7,.9,1.)*f*(1.-r*.6); c+=vec3(.5,.02,.05)*pow(max(1.-r*1.6,0.),2.)*(.6+.4*sin(t*1.7)); gl_FragColor=vec4(c*m,1.); }` });
    const d = new THREE.Mesh(new THREE.CircleGeometry(1.27, 48), this.mp); d.position.set(PORTAIL.x, PORTAIL.y, PORTAIL.z); d.renderOrder = 6; g.add(d);
    // verre des tubes (un seul objet)
    const V = []; TUBES.forEach(([x, z], i) => { if (i === 2) return; V.push([x, z]); });
    const verre = new THREE.InstancedMesh(new THREE.CylinderGeometry(.56, .56, 2, 24, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uTemps }, vertexShader: 'varying vec3 n,e,p; void main(){ p=position; n=normalMatrix*normal; vec4 m=modelViewMatrix*instanceMatrix*vec4(position,1.); e=-m.xyz; gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying vec3 n,e,p; uniform float t; void main(){ float f=1.-abs(dot(normalize(n),normalize(e))); float b=sin(p.x*21.+p.y*3.)*sin(p.y*9.-t*1.1+p.z*13.); gl_FragColor=vec4(vec3(.10,.42,.32)*(pow(f,2.5)*.8+.05+.035*b)+vec3(.5,.6,.6)*smoothstep(.985,1.,sin(atan(p.z,p.x)*2.+.6))*.10,1.); }' }), V.length);
    V.forEach(([x, z], i) => verre.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.34, z))); verre.frustumCulled = false; verre.renderOrder = 7; g.add(verre);
    this.corps = []; for (const [x, z, a, ty] of TUBES) if (ty !== null) { const c = new Corps(ty); c.init(.98); c.racine.position.set(x, .35, z); c.racine.rotation.y = a; c.jouer('attente', 0, .35); c.mix.setTime(ty * 1.3); g.add(c.racine); this.corps.push(c); }
    // inscription au sang + ecran du portail
    const plan = (w, h, W, H, m) => { const k = document.createElement('canvas'); k.width = W; k.height = H; const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, ...m })); g.add(o); return { o, t, x: k.getContext('2d'), W, H }; };
    const s = plan(2.1, .95, 1024, 464, { color: 0xb0b0b0 }); s.o.position.set(58.97, 2.05, -3.5); s.o.rotation.y = -Math.PI / 2; this.sang(s);
    this.ecran = plan(3.3, .86, 1024, 268, { toneMapped: false, fog: false }); this.ecran.o.position.set(PORTAIL.x, 3.28, PORTAIL.z + .08);
  }
  preparer(R) { // rendu unique du ciel
    const rt = new THREE.WebGLRenderTarget(2048, 853, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace }), sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.peindreCiel); q.frustumCulled = false; sc.add(q);
    R.setRenderTarget(rt); R.render(sc, new THREE.Camera()); R.setRenderTarget(null); this.ciel.material.map = rt.texture; this.ciel.material.needsUpdate = true; q.geometry.dispose(); this.peindreCiel.dispose();
  }
  sang({ x: c, t, W }) {
    c.lineCap = c.lineJoin = 'round'; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const L = { D: [[0, 0, 0, 1], [0, 0, .7, .3], [.7, .3, .65, .75], [.65, .75, 0, 1]], E: [[0, 0, 0, 1], [0, 0, .7, .03], [0, .5, .55, .48], [0, 1, .7, .97]], R: [[0, 0, 0, 1], [0, 0, .65, .2], [.65, .2, .05, .5], [.05, .5, .7, 1]], I: [[.3, 0, .3, 1]], T: [[0, .02, .8, 0], [.4, 0, .4, 1]], O: [[.35, 0, 0, .5], [0, .5, .35, 1], [.35, 1, .7, .5], [.7, .5, .35, 0]] };
    let y = 40; for (const [mot, x0, h] of [['DERRIERE', 45, 150], ['TOI', 350, 150]]) { let x = x0; for (const l of mot) { for (const [a, b, d, e] of L[l]) for (let k = 0; k < 14; k++) { const u = k / 13; c.fillStyle = `rgba(${120 + r() * 60 | 0},4,5,.92)`; c.beginPath(); c.ellipse(x + (a + (d - a) * u) * 88 + r() * 5, y + (b + (e - b) * u) * h + r() * 7, 6 + r() * 4, 7 + r() * 5, r() * 3, 0, 7); c.fill(); if (r() < .035) { c.fillRect(x + (a + (d - a) * u) * 95, y + (b + (e - b) * u) * h, 4 + r() * 3, 30 + r() * 80); } } x += l === 'I' ? 78 : 122; }
      if (mot.length > 5) for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(658 + k * 4, 6 + k * 2.6, 7, 0, 7); c.fill(); } y += 205; } t.needsUpdate = true;
  }
  afficher(titre, sous, bas, rouge) {
    const k = titre + sous + bas + rouge; if (k === this.cle) return; this.cle = k; const { x: c, t, W, H } = this.ecran; c.clearRect(0, 0, W, H); c.fillStyle = '#03080ddd'; c.fillRect(0, 0, W, H); const v = rouge ? '#ff5a45' : '#63d8ff'; c.strokeStyle = v; c.lineWidth = 3; c.strokeRect(10, 10, W - 20, H - 20); c.fillStyle = v; c.fillRect(10, 10, 14, H - 20); c.fillRect(W - 24, 10, 14, H - 20);
    c.textAlign = 'center'; c.font = '600 74px "Segoe UI",Roboto,Arial,sans-serif'; c.fillText(titre, W / 2, 98, W - 90); c.fillStyle = '#e8f6ff'; c.font = '44px "Segoe UI",Roboto,Arial,sans-serif'; c.fillText(sous, W / 2, 162, W - 90); c.fillStyle = '#8fb3c4'; c.font = '36px "Segoe UI",Roboto,Arial,sans-serif'; c.fillText(bas, W / 2, 222, W - 90); c.fillStyle = '#00000038'; for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 2); t.needsUpdate = true;
  }
  animer(dt, depart) { // depart : 0..1, montee en puissance du portail
    if (!this.piece.grp.visible) return; this.t += dt; const f = this.mp.uniforms.f; f.value += (depart - f.value) * Math.min(1, dt * 5);
    // de temps en temps, un zombie frappe la vitre
    if ((this.coup -= dt) < 0) { this.coup = 7 + Math.random() * 9; const c = this.corps[Math.random() * this.corps.length | 0], p = c.racine.position; c.jouer('attaque', .3, .9); c.fin = 1.25; setTimeout(() => { if (this.piece.grp.visible) sons.jouer('vitre', { x: p.x, y: 1.6, z: p.z }, .9, .1); }, 560); if (Math.random() < .6) sons.jouer('grogne' + (1 + (Math.random() * 4 | 0)), { x: p.x, y: 1.6, z: p.z }, .5); }
    for (const c of this.corps) { if (c.fin && (c.fin -= dt) <= 0) { c.fin = 0; c.jouer('attente', .5, .35); } c.mix.update(dt); }
  }
}
