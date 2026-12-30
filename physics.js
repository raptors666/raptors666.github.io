/* APEX RIVALS — physique Jolt : chocs entre voitures, murets, cônes et piles de pneus */
window.makePhysics = scene => {
'use strict';
let J = null, jolt = null, sys = null, bi = null, track = null, statics = [], props = [], groups = [], group = null, bodies = new Map(), tp, tq, tv, tw;
const L_STATIC = 0, L_CAR = 1, L_PROP = 2, L_GROUND = 3, HL = 2.25, HW = 0.98;
const Phys = { ready: false, failed: false, setTrack, step, resetProps, syncProps, info: () => ({ bodies: sys ? sys.GetNumBodies() : 0, props: props.length }), props: () => props };
const s = document.createElement('script'); s.src = 'lib/jolt-physics.js'; s.onerror = () => { Phys.failed = true; }; s.onload = () => { window.JoltInit().then(init).catch(e => { Phys.failed = true; console.warn('Jolt indisponible, physique simple utilisée', e); }); }; document.head.appendChild(s);

function init(mod) {
  J = mod; const set = new J.JoltSettings(); set.mMaxBodies = 2048; set.mMaxBodyPairs = 4096; set.mMaxContactConstraints = 2048; set.mMaxWorkerThreads = 0;
  const f = new J.ObjectLayerPairFilterTable(4); f.EnableCollision(L_CAR, L_STATIC); f.EnableCollision(L_CAR, L_CAR); f.EnableCollision(L_CAR, L_PROP); f.EnableCollision(L_PROP, L_PROP); f.EnableCollision(L_PROP, L_STATIC); f.EnableCollision(L_PROP, L_GROUND);
  const b0 = new J.BroadPhaseLayer(0), b1 = new J.BroadPhaseLayer(1), bp = new J.BroadPhaseLayerInterfaceTable(4, 2); bp.MapObjectToBroadPhaseLayer(L_STATIC, b0); bp.MapObjectToBroadPhaseLayer(L_GROUND, b0); bp.MapObjectToBroadPhaseLayer(L_CAR, b1); bp.MapObjectToBroadPhaseLayer(L_PROP, b1);
  set.mObjectLayerPairFilter = f; set.mBroadPhaseLayerInterface = bp; set.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, f, 4);
  jolt = new J.JoltInterface(set); J.destroy(set); sys = jolt.GetPhysicsSystem(); bi = sys.GetBodyInterface();
  tp = new J.RVec3(0, 0, 0); tq = new J.Quat(0, 0, 0, 1); tv = new J.Vec3(0, 0, 0); tw = new J.Vec3(0, 0, 0); Phys.ready = true; if (track) setTrack(track);
}
function body(shape, x, y, z, ry, motion, layer, tune) {
  tp.Set(x, y, z); tq.Set(0, Math.sin(ry / 2), 0, Math.cos(ry / 2)); const c = new J.BodyCreationSettings(shape, tp, tq, motion, layer); if (tune) tune(c);
  const b = bi.CreateBody(c); J.destroy(c); bi.AddBody(b.GetID(), motion === J.EMotionType_Static || layer === L_PROP ? J.EActivation_DontActivate : J.EActivation_Activate); return b;
}
const kill = b => { bi.RemoveBody(b.GetID()); bi.DestroyBody(b.GetID()); };

/* ---- objets à renverser */
function layoutProps(t) {
  const out = [], { P, Nm, T, N, Ks, K, W, wallD } = t, at = (i, lat) => { i = ((i % N) + N) % N; return { x: P[i].x + Nm[i].x * lat, z: P[i].z + Nm[i].z * lat, ry: Math.atan2(T[i].x, T[i].z) }; };
  for (let i = 0; i < N; i++) { const k = Math.abs(Ks[i]); let top = k > 0.012; for (let j = -14; j <= 14 && top; j++) if (Math.abs(Ks[(i + j + N) % N]) > k) top = false; if (!top) continue;
    const inside = Math.sign(Ks[i]), outS = -inside; // corde du virage : cônes à l'intérieur, pneus à l'extérieur
    for (let j = -3; j <= 3; j++) out.push(Object.assign({ k: 'cone', y: 0.02 }, at(i + j * 2, inside * (W / 2 + 2.7))));
    for (let j = -4; j <= 4; j++) for (let row = 0; row < 2; row++) for (const half of [0, 1]) for (let h = 0; h < 3 - row; h++) { const q = at(i + 8 + j, outS * (wallD - 0.55 - row * 0.94)); q.x += Math.sin(q.ry) * half; q.z += Math.cos(q.ry) * half; out.push(Object.assign({ k: 'tyre', y: 0.19 + h * 0.337, red: ((j + 4) >> 1) % 2 === 0 }, q)); }
    for (let b = 1; b <= 3; b++) out.push(Object.assign({ k: 'cone', y: 0.02 }, at(i - 14 - b * 13, outS * (W / 2 + 2.4)))); }
  return out;
}
function coneGeo() { const g = new THREE.LatheGeometry([[0.001, 0.72], [0.045, 0.72], [0.055, 0.68], [0.1, 0.47], [0.105, 0.46], [0.15, 0.27], [0.155, 0.26], [0.2, 0.07], [0.29, 0.06], [0.3, 0.05], [0.3, 0]].map(p => new THREE.Vector2(p[0], p[1])), 18), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const y = p.getY(i); c.set(y > 0.265 && y < 0.465 ? [0.9, 0.9, 0.9] : [0.95, 0.16, 0.02], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g.translate(0, -0.24, 0); }
function buildProps(t) {
  if (group) { scene.remove(group); group.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); } group = new THREE.Group(); scene.add(group); props = layoutProps(t); groups = [];
  const cones = props.filter(p => p.k === 'cone'), tyres = props.filter(p => p.k === 'tyre'), tg = new THREE.TorusGeometry(0.3, 0.15, 12, 26).rotateX(Math.PI / 2).scale(1, 1.12, 1);
  for (const [list, geo, mat] of [[cones, coneGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide })], [tyres, tg, new THREE.MeshStandardMaterial({ roughness: 0.82 })]]) { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); m.count = list.length; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m);
    list.forEach((p, i) => { p.m = m; p.i = i; p.live = true; if (p.k === 'tyre') m.setColorAt(i, new THREE.Color(p.red ? 0xb01818 : 0x1a1a1a)); }); groups.push(m); }
  drawProps(true);
}
const M4 = new THREE.Matrix4(), pV = new THREE.Vector3(), pQ = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), Yax = new THREE.Vector3(0, 1, 0);
function drawProps(all) { const dirty = new Set(); for (const p of props) { if (p.body) { const id = p.body.GetID(), act = bi.IsActive(id); if (!act && !p.live && !all) continue; p.live = act; bi.GetPositionAndRotation(id, tp, tq); pV.set(tp.GetX(), tp.GetY(), tp.GetZ()); pQ.set(tq.GetX(), tq.GetY(), tq.GetZ(), tq.GetW()); } else { if (!all) continue; pV.set(p.x, p.y + (p.k === 'cone' ? 0.24 : 0), p.z); pQ.setFromAxisAngle(Yax, p.ry); } M4.compose(pV, pQ, ONE); p.m.setMatrixAt(p.i, M4); dirty.add(p.m); } dirty.forEach(m => { m.instanceMatrix.needsUpdate = true; }); }
function syncProps() { if (group) drawProps(false); }
function resetProps() { if (!Phys.ready) return; for (const p of props) if (p.body) { const id = p.body.GetID(); tp.Set(p.x, p.y + (p.k === 'cone' ? 0.24 : 0), p.z); tq.Set(0, Math.sin(p.ry / 2), 0, Math.cos(p.ry / 2)); tv.Set(0, 0, 0); tw.Set(0, 0, 0); bi.SetPositionRotationAndVelocity(id, tp, tq, tv, tw); bi.DeactivateBody(id); } drawProps(true); }

function setTrack(t) {
  if (!group || track !== t) { if (Phys.ready) props.forEach(p => p.body && kill(p.body)); buildProps(t); } track = t; if (!Phys.ready) return;
  statics.forEach(kill); statics = []; for (const b of bodies.values()) kill(b.b); bodies.clear();
  const { P, Nm, N, wallD } = t; // murets : un maillage continu par côté, sans arêtes parasites
  for (const sd of [1, -1]) { const list = new J.TriangleList(); list.resize(N * 2); let n = 0; const put = (a, b, c) => { const tr = list.at(n++); [a, b, c].forEach((v, k) => { const o = tr.get_mV(k); o.x = v[0]; o.y = v[1]; o.z = v[2]; }); }, pt = (i, y) => [P[i].x + Nm[i].x * sd * wallD, y, P[i].z + Nm[i].z * sd * wallD];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = pt(i, -0.5), b = pt(j, -0.5), c = pt(i, 2.4), d = pt(j, 2.4); if (sd > 0) { put(a, c, b); put(b, c, d); } else { put(a, b, c); put(b, d, c); } }
    const ms = new J.MeshShapeSettings(list), res = ms.Create(); if (!res.IsValid()) { console.warn('mur Jolt', res.GetError().c_str()); continue; } statics.push(body(res.Get(), 0, 0, 0, 0, J.EMotionType_Static, L_STATIC, c => { c.mFriction = 0.15; c.mRestitution = 0.25; })); J.destroy(list); }
  tv.Set(4000, 0.5, 4000); statics.push(body(new J.BoxShape(tv, 0.05), 0, -0.48, 0, 0, J.EMotionType_Static, L_GROUND, c => { c.mFriction = 0.8; c.mRestitution = 0.2; }));
  const sc = new J.CylinderShape(0.24, 0.2, 0.03), st = new J.CylinderShape(0.167, 0.44, 0.03); sc.AddRef(); st.AddRef();
  for (const p of props) { const cone = p.k === 'cone'; p.body = body(cone ? sc : st, p.x, p.y + (cone ? 0.24 : 0), p.z, p.ry, J.EMotionType_Dynamic, L_PROP, c => { c.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; c.mMassPropertiesOverride.mMass = cone ? 3 : 11; c.mFriction = 0.7; c.mRestitution = cone ? 0.35 : 0.5; c.mAngularDamping = 0.35; c.mLinearDamping = 0.1; c.mMaxLinearVelocity = 60; }); }
  sys.OptimizeBroadPhase();
}

/* ---- voitures : corps dynamiques qui glissent dans le plan de la piste ; le pilotage donne la vitesse voulue, Jolt règle les chocs */
function carBody(c) {
  tv.Set(HW, 0.5, HL); const rem = c.remote; const b = body(new J.BoxShape(tv, 0.12), c.x, 0.75, c.z, c.heading, rem ? J.EMotionType_Kinematic : J.EMotionType_Dynamic, L_CAR, s => { if (!rem) { s.mAllowedDOFs = J.EAllowedDOFs_TranslationX | J.EAllowedDOFs_TranslationZ | J.EAllowedDOFs_RotationY; s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = 1250; } s.mGravityFactor = 0; s.mLinearDamping = 0; s.mAngularDamping = 0; s.mFriction = 0.18; s.mRestitution = 0.25; s.mAllowSleeping = false; s.mMotionQuality = J.EMotionQuality_LinearCast; s.mEnhancedInternalEdgeRemoval = true; });
  const e = { b, x: NaN, z: NaN, h: NaN }; bodies.set(c, e); return e;
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function step(dt, cars, frozen) {
  for (const [c, e] of bodies) if (!cars.includes(c)) { kill(e.b); bodies.delete(c); }
  for (const c of cars) { const e = bodies.get(c) || carBody(c), id = e.b.GetID(); const vx = Math.sin(c.velAngle) * c.spd, vz = Math.cos(c.velAngle) * c.spd;
    const still = frozen && !c.remote; e.vx = still ? 0 : vx; e.vz = still ? 0 : vz; e.w = c.remote || still ? 0 : (c.yawCmd || 0) + (c.spin || 0); tv.Set(e.vx, 0, e.vz); tw.Set(0, e.w, 0);
    if (c.x !== e.x || c.z !== e.z || c.heading !== e.h) { tp.Set(c.x, 0.75, c.z); tq.Set(0, Math.sin(c.heading / 2), 0, Math.cos(c.heading / 2)); bi.SetPositionRotationAndVelocity(id, tp, tq, tv, tw); } else bi.SetLinearAndAngularVelocity(id, tv, tw); }
  jolt.Step(dt, 1);
  for (const c of cars) { if (c.remote) continue; const e = bodies.get(c), id = e.b.GetID(); bi.GetPositionAndRotation(id, tp, tq); bi.GetLinearAndAngularVelocity(id, tv, tw);
    c.x = e.x = tp.GetX(); c.z = e.z = tp.GetZ(); c.heading = e.h = wrap(2 * Math.atan2(tq.GetY(), tq.GetW())); if (frozen) continue;
    const vx = tv.GetX(), vz = tv.GetZ(), dv = Math.hypot(vx - e.vx, vz - e.vz); c.spin = Math.max(-4, Math.min(4, tw.GetY() - (c.yawCmd || 0))) * Math.exp(-dt * 5); if (Math.abs(c.spin) < 0.01) c.spin = 0;
    if (dv > 0.02) { c.setVel(vx, vz); if (dv > 0.25) c.hit(dv, vx - e.vx, vz - e.vz); } }
}
return Phys;
};
