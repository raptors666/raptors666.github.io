/* APEX RIVALS — effets : rendu HDR, lumière volumétrique, reflets, halo lumineux, particules */
window.makeFX = (renderer, scene, camera, sun) => {
'use strict';
const V2 = THREE.Vector2, V3 = THREE.Vector3, rand = (a, b) => a + Math.random() * (b - a);
const HALF = THREE.HalfFloatType, okHDR = renderer.capabilities.isWebGL2 && !!renderer.extensions.get('EXT_color_buffer_float');
const target = (o = {}) => { const t = new THREE.WebGLRenderTarget(4, 4, Object.assign({ type: HALF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o)); t.texture.generateMipmaps = false; return t; };

/* ------------------------------------------------ passes plein écran */
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quad = new THREE.Mesh(quadGeo); quad.frustumCulled = false; const quadScene = new THREE.Scene(); quadScene.add(quad);
const pass = (uniforms, frag, tone) => { const u = {}; for (const k in uniforms) u[k] = { value: uniforms[k] }; return new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, toneMapped: !!tone, vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }', fragmentShader: 'varying vec2 vUv;\n' + frag }); };
function run(mat, rt) { quad.material = mat; renderer.setRenderTarget(rt); renderer.render(quadScene, quadCam); }
let main = null, vol = null, ssr = null, b1 = null, b2 = null, b3 = null, b4 = null, scale = 1;
if (okHDR) { main = target({ depthBuffer: true, samples: 4 }); main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); vol = target(); ssr = target(); b1 = target(); b2 = target(); b3 = target(); b4 = target(); }
const RECON = 'uniform sampler2D tDepth; uniform mat4 invVP; uniform vec3 camPos; vec3 worldAt(vec2 uv, float d){ vec4 p = invVP * vec4(vec3(uv,d)*2.0-1.0,1.0); return p.xyz/p.w; }\nfloat ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }\n';
const invVP = new THREE.Matrix4(), VP = new THREE.Matrix4();

// lumière volumétrique : on avance le long du regard et on demande à la carte d'ombres si l'air est éclairé
const volMat = pass({ tDepth: null, tShadow: null, shadowMat: new THREE.Matrix4(), invVP, camPos: new V3(), sunDir: new V3(), sunCol: new THREE.Color(), dens: 0.01 }, `
  #include <packing>
  ${RECON} uniform sampler2D tShadow; uniform mat4 shadowMat; uniform vec3 sunDir; uniform vec3 sunCol; uniform float dens;
  void main(){ float d = texture2D(tDepth, vUv).x; vec3 w = worldAt(vUv, d), r = w - camPos; float L = length(r); r /= L; L = min(L, 120.0);
    const int N = 26; float dt = L / float(N), t = dt * ign(gl_FragCoord.xy), acc = 0.0;
    for (int i = 0; i < N; i++) { vec3 p = camPos + r * t; vec4 s = shadowMat * vec4(p, 1.0); float lit = 1.0;
      if (all(greaterThan(s.xyz, vec3(0.0))) && all(lessThan(s.xyz, vec3(1.0)))) lit = step(s.z - 0.0015, unpackRGBAToDepth(texture2D(tShadow, s.xy)));
      acc += lit * exp(-max(p.y, 0.0) * 0.07 - t * dens) * dt; t += dt; }
    float c = dot(r, sunDir), g = 0.72, hg = (1.0 - g*g) / pow(1.0 + g*g - 2.0*g*c, 1.5) * 0.0796;
    gl_FragColor = vec4(sunCol * acc * dens * (min(hg, 0.6) * 2.0 + 0.06), 1.0); }`);

// reflets sur l'asphalte : rayon miroir suivi dans l'image (SSR), limité à la piste grâce au champ de distance
const ssrMat = pass({ tDepth: null, tCol: null, tDist: null, invVP, VP, camPos: new V3(), org: new V3(), halfW: 7, amount: 1 }, `
  ${RECON} uniform sampler2D tCol; uniform sampler2D tDist; uniform mat4 VP; uniform vec3 org; uniform float halfW; uniform float amount;
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
  void main(){ gl_FragColor = vec4(0.0); float d = texture2D(tDepth, vUv).x; if (d >= 1.0) return; vec3 w = worldAt(vUv, d); if (w.y > 0.075 || w.y < -0.02) return;
    float dist = texture2D(tDist, (w.xz - org.xy) / org.z).r; if (dist > halfW) return; vec3 v = w - camPos; float L = length(v); if (L > 140.0) return; v /= L;
    float fres = 0.05 + 0.95 * pow(1.0 - max(-v.y, 0.0), 5.0); vec3 r = vec3(v.x, -v.y, v.z); r.x += (vn(w.xz * 9.0) - 0.5) * 0.035; r.z += (vn(w.zx * 9.0 + 7.0) - 0.5) * 0.035; r = normalize(r);
    float t = 0.25 + 0.3 * ign(gl_FragCoord.xy), st = 0.35;
    for (int i = 0; i < 26; i++) { vec3 p = w + r * t; vec4 c = VP * vec4(p, 1.0); vec2 q = c.xy / c.w * 0.5 + 0.5; if (c.w <= 0.0 || q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) break;
      float sd = texture2D(tDepth, q).x; if (sd < 1.0) { vec3 sw = worldAt(q, sd); float diff = distance(p, camPos) - distance(sw, camPos);
        if (diff > 0.0 && diff < st * 1.6 + 0.5 && sw.y > 0.12) { float e = smoothstep(0.0, 0.12, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y))); float puddle = 0.55 + 0.6 * smoothstep(0.45, 0.8, vn(w.xz * 0.13) * 0.7 + vn(w.xz * 0.6) * 0.3);
          gl_FragColor = vec4(min(texture2D(tCol, q).rgb, vec3(6.0)), clamp(fres * puddle * amount, 0.0, 1.0) * e * (1.0 - t / 60.0) * smoothstep(140.0, 70.0, L)); return; } }
      t += st; st *= 1.16; } }`);
const brightMat = pass({ tCol: null, px: new V2() }, 'uniform sampler2D tCol; uniform vec2 px; void main(){ vec3 c = vec3(0.0); for (int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.0:1.0, (i==0||i==2)?-1.0:1.0); c += min(texture2D(tCol, vUv+o*px).rgb, vec3(8.0)); } c*=0.25; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(1.1,2.6,l),1.0); }');
const blurMat = pass({ tCol: null, dir: new V2() }, 'uniform sampler2D tCol; uniform vec2 dir; void main(){ vec3 c = texture2D(tCol,vUv).rgb*0.227; c += (texture2D(tCol,vUv+dir*1.385).rgb+texture2D(tCol,vUv-dir*1.385).rgb)*0.316; c += (texture2D(tCol,vUv+dir*3.231).rgb+texture2D(tCol,vUv-dir*3.231).rgb)*0.0703; gl_FragColor = vec4(c,1.0); }');
const finalMat = pass({ tCol: null, tVol: null, tSsr: null, tBloom: null, tBloom2: null, tDepth: null, invVP, camPos: new V3(), px: new V2(), near: 0.1, far: 6000 }, `
  uniform sampler2D tCol, tVol, tSsr, tBloom, tBloom2, tDepth; uniform vec2 px; uniform float near, far;
  float lin(float d){ return near*far/(far-d*(far-near)); }
  void main(){ vec3 c = texture2D(tCol, vUv).rgb; float z = lin(texture2D(tDepth, vUv).x);
    vec4 R = vec4(0.0); for (int i=-2;i<=2;i++) { vec4 s = texture2D(tSsr, vUv + vec2(float(i)*0.4, float(i))*px*1.5); R += vec4(s.rgb*s.a, s.a); } R /= 5.0; c = c*(1.0-R.a) + R.rgb;
    vec3 v = vec3(0.0); float W = 1e-4; for (int y=-1;y<=2;y++) for (int x=-1;x<=2;x++) { vec2 u = vUv + (vec2(float(x),float(y))-0.5)*px; float w = 1.0/(0.05+abs(lin(texture2D(tDepth,u).x)-z)/z); v += texture2D(tVol,u).rgb*w; W += w; }
    c += v/W; c += texture2D(tBloom,vUv).rgb*0.12 + texture2D(tBloom2,vUv).rgb*0.1;
    vec2 q = vUv-0.5; c *= 1.0 - dot(q,q)*0.42; gl_FragColor = vec4(c,1.0);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    gl_FragColor.rgb += (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))-0.5)/255.0; }`, true);
finalMat.extensions = {};
function size() { if (!okHDR) return; const s = renderer.getDrawingBufferSize(new V2()), w = Math.max(8, Math.round(s.x * scale)), h = Math.max(8, Math.round(s.y * scale)); main.setSize(w, h); vol.setSize(w >> 1, h >> 1); ssr.setSize(w >> 1, h >> 1); b1.setSize(w >> 2, h >> 2); b2.setSize(w >> 2, h >> 2); b3.setSize(w >> 4, h >> 4); b4.setSize(w >> 4, h >> 4); }

/* ------------------------------------------------ reflets temps réel : la scène filmée autour de la voiture */
const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: HALF, generateMipmaps: false, minFilter: THREE.LinearFilter }), cube = new THREE.CubeCamera(0.4, 5000, cubeRT); let face = 0, warm = 0, reflCar = null;
scene.add(cube);
function mirrorOn(car) { // seule la voiture du joueur utilise ces reflets (peinture, vitres, jantes)
  if (!car || car === reflCar) return; reflCar = car; warm = 0; const done = new Map();
  car.mesh.traverse(o => { if (!o.isMesh || !o.material.isMeshStandardMaterial) return; const m = o.material; if (!done.has(m)) { const own = m === car.mesh.userData.paint || m === car.mesh.userData.tailMat; done.set(m, own ? m : m.clone()); done.get(m).envMap = cubeRT.texture; done.get(m).needsUpdate = true; } o.material = done.get(m); });
}
function captureFaces(car, hide) {
  const vis = hide.map(o => o && o.visible); hide.forEach(o => { if (o) o.visible = false; }); const mv = car.mesh.visible; car.mesh.visible = false;
  cube.position.set(car.x, 0.85, car.z); cube.updateMatrixWorld(true); renderer.shadowMap.autoUpdate = false;
  const n = warm < 1 ? 6 : 1; for (let k = 0; k < n; k++) { renderer.setRenderTarget(cubeRT, face); renderer.render(scene, cube.children[face]); face = (face + 1) % 6; if (face === 0) warm = 1; }
  if (warm && face % 3 === 0) cubeRT.texture.needsPMREMUpdate = true;
  renderer.shadowMap.autoUpdate = true; car.mesh.visible = mv; hide.forEach((o, i) => { if (o) o.visible = vis[i]; });
}

/* ------------------------------------------------ particules : un seul nuage de points dessiné par la carte graphique */
const MAX = 3200, P = { pos: new Float32Array(MAX * 3), col: new Float32Array(MAX * 4), inf: new Float32Array(MAX * 4), vel: new Float32Array(MAX * 3), life: new Float32Array(MAX), max: new Float32Array(MAX), s0: new Float32Array(MAX), s1: new Float32Array(MAX), a0: new Float32Array(MAX), grav: new Float32Array(MAX), drag: new Float32Array(MAX), kind: new Uint8Array(MAX) };
let head = 0; const pg = new THREE.BufferGeometry(), aPos = new THREE.BufferAttribute(P.pos, 3).setUsage(THREE.DynamicDrawUsage), aCol = new THREE.BufferAttribute(P.col, 4).setUsage(THREE.DynamicDrawUsage), aInf = new THREE.BufferAttribute(P.inf, 4).setUsage(THREE.DynamicDrawUsage);
pg.setAttribute('position', aPos); pg.setAttribute('aCol', aCol); pg.setAttribute('aInf', aInf); // aInf : taille, rotation, additif, forme
const puff = (() => { const n = 128, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * 2 - 1, v = y / n * 2 - 1, r = Math.hypot(u, v), f = Decor.fbm(u * 2.2, v * 2.2, 3, 5), a = Math.max(0, 1 - Decor.smooth(0.15, 0.92, r + f * 0.75)) * (1 - Decor.smooth(0.55, 0.95, r)), o = (y * n + x) * 4; d[o] = d[o + 1] = d[o + 2] = 200 + f * 90 + v * -25; d[o + 3] = a * 255; } const t = new THREE.DataTexture(d, n, n); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const pMat = new THREE.ShaderMaterial({ uniforms: { tex: { value: puff }, vh: { value: 800 }, light: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
  vertexShader: 'attribute vec4 aCol; attribute vec4 aInf; varying vec4 vC; varying vec4 vI; uniform float vh; void main(){ vC=aCol; vI=aInf; vec4 m = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*m; gl_PointSize = aCol.a <= 0.0 ? 0.0 : clamp(aInf.x*vh*projectionMatrix[1][1]*0.5/max(-m.z,0.3), 0.0, 700.0); vC.a *= smoothstep(0.4,1.6,-m.z); vec4 f = projectionMatrix*vec4(m.xy, min(m.z + aInf.x*0.55, -0.3), 1.0); gl_Position.z = f.z/f.w*gl_Position.w; if (aCol.a <= 0.0) gl_Position = vec4(2.0,2.0,2.0,1.0); }',
  fragmentShader: `uniform sampler2D tex; uniform vec3 light; varying vec4 vC; varying vec4 vI; void main(){ vec2 p = gl_PointCoord-0.5; float a; vec3 c = vC.rgb;
    if (vI.w < 0.5) { float s = sin(vI.y), k = cos(vI.y); vec4 t = texture2D(tex, mat2(k,s,-s,k)*p+0.5); a = t.a; c *= t.rgb*light; } else if (vI.w < 1.5) a = smoothstep(0.5,0.1,length(p)); else { a = step(max(abs(p.x),abs(p.y)*1.9),0.45); c *= light; }
    a *= vC.a; if (a < 0.003) discard; gl_FragColor = vec4(c*a, a*(1.0-vI.z));
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    }` });
const points = new THREE.Points(pg, pMat); points.frustumCulled = false; points.renderOrder = 10; scene.add(points);
// kind : 0 fumée, 1 lumineux, 2 débris, 3 pollen
function spawn(x, y, z, vx, vy, vz, r, g, b, a, s0, s1, life, kind, grav, drag) { const i = head; head = (head + 1) % MAX; P.pos.set([x, y, z], i * 3); P.vel.set([vx, vy, vz], i * 3); P.col.set([r, g, b, a], i * 4); P.inf.set([s0, Math.random() * 6.28, kind === 1 ? 1 : 0, kind === 1 || kind === 3 ? 1 : kind === 2 ? 2 : 0], i * 4); P.life[i] = P.max[i] = life; P.s0[i] = s0; P.s1[i] = s1; P.a0[i] = a; P.grav[i] = grav; P.drag[i] = drag; P.kind[i] = kind; }
let green = true, pollenT = 0;
const FX = {
  tyreSmoke(x, z, vx, vz, k) { spawn(x + rand(-.15, .15), 0.2, z + rand(-.15, .15), vx * 0.18 + rand(-.6, .6), rand(.4, 1.2), vz * 0.18 + rand(-.6, .6), .86, .87, .9, .3 * k + .06, .6, rand(3, 5), rand(1.1, 2), 0, -.35, 1.2); },
  dust(x, z, vx, vz, onGrass) { const c = green ? [.52, .45, .33] : [.8, .5, .28]; spawn(x, .15, z, vx * .25 + rand(-1, 1), rand(.5, 1.7), vz * .25 + rand(-1, 1), ...c, .3, .7, rand(3, 5.5), rand(1.1, 2.2), 0, -.15, 1.3);
    for (let i = 0; i < 2; i++) { const g = onGrass ? [.16, .28, .06] : green ? [.38, .35, .28] : [.6, .36, .2]; spawn(x, .1, z, vx * .35 + rand(-2, 2), rand(1.5, 4.5), vz * .35 + rand(-2, 2), ...g, 1, rand(.05, .11), .06, rand(.6, 1.1), 2, 9.8, .3); } },
  sparks(x, y, z, vx, vz, n) { for (let i = 0; i < n; i++) spawn(x, y + rand(-.2, .2), z, vx * rand(.2, .85) + rand(-4, 4), rand(.5, 6), vz * rand(.2, .85) + rand(-4, 4), 7, rand(2.4, 4), .7, 1, rand(.05, .1), .02, rand(.3, .9), 1, 9.8, .6); for (let i = 0; i < 3; i++) spawn(x, y, z, vx * .3, rand(.5, 1.5), vz * .3, .5, .5, .52, .3, .5, 2.6, 1, 0, 0, 1.5); },
  flame(x, y, z, vx, vz, h) { for (let i = 0; i < 9; i++) { const k = rand(1, 4); spawn(x, y, z, vx - Math.sin(h) * k, rand(-.1, .4), vz - Math.cos(h) * k, 5, rand(1.2, 2.4), .35, .8, rand(.16, .28), .04, rand(.07, .18), 1, 0, 0); } },
  grindSparks(x, z, vx, vz) { for (let i = 0; i < 3; i++) spawn(x, rand(.15, .5), z, vx * rand(.4, .8) + rand(-2, 2), rand(.5, 3), vz * rand(.4, .8) + rand(-2, 2), 7, 3, .6, 1, rand(.04, .08), .02, rand(.2, .6), 1, 9.8, .5); },
  update(dt) {
    pollenT += dt; while (pollenT > .02) { pollenT -= .02; const a = rand(0, 6.28), d = rand(3, 30); const x = camera.position.x + Math.cos(a) * d, z = camera.position.z + Math.sin(a) * d; green ? spawn(x, rand(.3, 6), z, rand(.1, .9), rand(-.1, .15), rand(-.2, .4), 1.5, 1.45, 1, .55, rand(.02, .045), .03, rand(2, 4), 3, 0, 0) : spawn(x, rand(.1, 2.5), z, rand(1.5, 4), rand(-.05, .2), rand(-.5, .8), 1.3, .8, .45, .5, rand(.02, .05), .03, rand(1, 2.5), 3, 0, 0); }
    for (let i = 0; i < MAX; i++) { if (P.life[i] <= 0) continue; const l = P.life[i] -= dt, j = i * 3, o = i * 4; if (l <= 0) { P.col[o + 3] = 0; continue; }
      const t = 1 - l / P.max[i], dr = Math.exp(-P.drag[i] * dt); P.vel[j] *= dr; P.vel[j + 2] *= dr; P.vel[j + 1] -= P.grav[i] * dt; for (let k = 0; k < 3; k++) P.pos[j + k] += P.vel[j + k] * dt; if (P.pos[j + 1] < .04) { P.pos[j + 1] = .04; P.vel[j + 1] *= -.35; }
      const k = P.kind[i]; P.inf[o] = P.s0[i] + (P.s1[i] - P.s0[i]) * (k === 0 ? Math.sqrt(t) : t); P.inf[o + 1] += dt * (k === 2 ? 9 : .35) * (i & 1 ? 1 : -1); P.col[o + 3] = P.a0[i] * (k === 0 ? Math.min(1, t * 12) * (1 - t) * (1 - t) : k === 3 ? Math.sin(t * Math.PI) : k === 1 ? 1 - t * t : Math.min(1, (1 - t) * 4)); }
    aPos.needsUpdate = aCol.needsUpdate = aInf.needsUpdate = true;
  },
  setTheme(isGreen) { green = isGreen; volMat.uniforms.dens.value = isGreen ? .009 : .0095; pMat.uniforms.light.value.set(isGreen ? 0xffffff : 0xffdcc0); P.life.fill(0); P.col.fill(0); reflCar = null; },
  resize() { size(); }, count: () => P.life.reduce((n, l) => n + (l > 0), 0), hdr: okHDR, get scale() { return scale; }, set scale(v) { scale = v; size(); }, setCar: mirrorOn,
  render(o) { // o : {high, track, car, tone}
    pMat.uniforms.vh.value = renderer.getDrawingBufferSize(new V2()).y * (o.high && okHDR ? scale : 1);
    if (!o.high || !okHDR) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    renderer.toneMapping = THREE.NoToneMapping; if (o.car) { mirrorOn(o.car); if (sun.shadow.map) captureFaces(o.car, [points, o.track.grass]); }
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); invVP.copy(VP).invert();
    let u = volMat.uniforms; u.tDepth.value = main.depthTexture; u.tShadow.value = sun.shadow.map.texture; u.shadowMat.value.copy(sun.shadow.matrix); u.camPos.value.copy(camera.position); u.sunDir.value.copy(o.track.sunDir); u.sunCol.value.copy(sun.color).multiplyScalar(sun.intensity * 1.6); run(volMat, vol);
    u = ssrMat.uniforms; u.tDepth.value = main.depthTexture; u.tCol.value = main.texture; u.tDist.value = o.track.field.distTex; u.camPos.value.copy(camera.position); u.org.value.set(o.track.center.x - o.track.field.S, o.track.center.z - o.track.field.S, 2 * o.track.field.S); u.halfW.value = o.track.W / 2 + .3; run(ssrMat, ssr);
    brightMat.uniforms.tCol.value = main.texture; brightMat.uniforms.px.value.set(1 / main.width, 1 / main.height); run(brightMat, b1);
    const blur = (a, b, n) => { for (let i = 0; i < n; i++) { blurMat.uniforms.tCol.value = a.texture; blurMat.uniforms.dir.value.set(1 / a.width, 0); run(blurMat, b); blurMat.uniforms.tCol.value = b.texture; blurMat.uniforms.dir.value.set(0, 1 / a.height); run(blurMat, a); } };
    blur(b1, b2, 1); blurMat.uniforms.tCol.value = b1.texture; blurMat.uniforms.dir.value.set(2 / b1.width, 0); run(blurMat, b3); blur(b3, b4, 2);
    u = finalMat.uniforms; u.tCol.value = main.texture; u.tVol.value = vol.texture; u.tSsr.value = ssr.texture; u.tBloom.value = b1.texture; u.tBloom2.value = b3.texture; u.tDepth.value = main.depthTexture; u.px.value.set(1 / vol.width, 1 / vol.height); u.near.value = camera.near; u.far.value = camera.far;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; run(finalMat, null); renderer.toneMapping = THREE.NoToneMapping;
  },
};
return FX;
};
