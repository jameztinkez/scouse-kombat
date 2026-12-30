import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARM, LEG, BONES, frame, faceOf, chest } from './sculpt.js';
import { material, paintFace, paintCloth } from './skin.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Things that get swung or thrown.
export function makeItem(kind) {
  const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o });
  const add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = true; g.add(q); return q; };
  switch (kind) {
    case 'bat': add(new THREE.CylinderGeometry(.042, .018, .78, 12).rotateX(Math.PI / 2).translate(0, 0, .36), M('#c89554')); add(new THREE.CylinderGeometry(.021, .021, .2, 10).rotateX(Math.PI / 2).translate(0, 0, .02), M('#1a1a1a')); break;
    case 'bag': { const m = M('#8a1622', { roughness: .36 }), gd = M('#d9a83c', { metalness: 1, roughness: .28 }); add(new THREE.CapsuleGeometry(.036, .135, 6, 14).rotateX(Math.PI / 2).scale(1, 1.9, 1.1).translate(0, -.215, 0), m); add(box(.082, .07, .2, 0, -.185, 0), m); add(box(.09, .026, .034, 0, -.215, 0), gd); add(new THREE.TorusGeometry(.066, .0065, 8, 24, Math.PI).rotateY(Math.PI / 2).scale(1, 2.2, 1).translate(0, -.15, 0), m); break; }
    case 'guitar': { const w = M('#7a2a12', { roughness: .3 }); add(mergeGeometries([ball(.17, 0, 0, .78, .9, .32, 1), ball(.13, 0, 0, .58, .9, .34, 1)]).rotateZ(Math.PI / 2), w); add(box(.05, .035, .6, 0, 0, .2), M('#caa06a')); add(box(.08, .04, .13, 0, 0, -.14), M('#241510')); break; }
    case 'tape': add(new THREE.TorusGeometry(.5, .02, 4, 40).scale(1, 1, 2).rotateX(Math.PI / 2), M('#ffe14d', { emissive: '#ffe14d', emissiveIntensity: .8, side: THREE.DoubleSide })); break;
    case 'tyre': add(new THREE.TorusGeometry(.2, .085, 14, 30), M('#141416', { roughness: .9 })); add(new THREE.CylinderGeometry(.13, .13, .07, 20).rotateX(Math.PI / 2), M('#b9bdc4', { metalness: .9, roughness: .3 })); break;
    case 'letter': add(box(.36, .24, .012), M('#efe4c8')); for (const s of [-1, 1]) { const q = add(box(.21, .004, .016), M('#b9a98a')); q.position.set(s * .09, .045, 0); q.rotation.z = -s * .6; } add(new THREE.CylinderGeometry(.035, .038, .02, 16).rotateX(Math.PI / 2).translate(0, 0, .008), M('#9c1220', { roughness: .3 })); break;
    case 'mic': add(new THREE.CylinderGeometry(.022, .016, .2, 10).rotateX(Math.PI / 2), M('#15151a')); add(ball(.042, 0, 0, .13), M('#aeb2ba', { metalness: .8, roughness: .35 })); break;
    case 'pie': add(new THREE.CylinderGeometry(.2, .14, .12, 20), M('#d8d4c8')); add(ball(.19, 0, .05, 0, 1, .4, 1), M('#a35a26')); for (let i = 0; i < 5; i++) add(ball(.045, Math.cos(i * 1.26) * .1, .12, Math.sin(i * 1.26) * .1), M(i % 2 ? '#e8812c' : '#e5cf8c')); break;
    case 'meatball': add(new THREE.IcosahedronGeometry(.24, 2), M('#7a3418', { roughness: .4, emissive: '#ff3a00', emissiveIntensity: .35 })); add(ball(.2, 0, .1, 0, 1, .7, 1), M('#d11f10', { roughness: .2 })); break;
    case 'heart': { const s = new THREE.Shape(); s.moveTo(0, -.24); s.bezierCurveTo(-.42, .06, -.2, .34, 0, .14); s.bezierCurveTo(.2, .34, .42, .06, 0, -.24); add(new THREE.ExtrudeGeometry(s, { depth: .08, bevelSize: .03, bevelThickness: .03 }), M('#ff2f8e', { emissive: '#ff2f8e', emissiveIntensity: .9 })); break; }
    case 'bill': add(box(.42, .28, .02), M('#f6f3e8', { emissive: '#fff', emissiveIntensity: .15 })); add(box(.3, .035, .03, -.02, .06, 0), M('#c4121f')); add(box(.3, .02, .03, -.02, -.01, 0), M('#444')); add(box(.2, .02, .03, -.07, -.06, 0), M('#444')); break;
    case 'teeth': for (const y of [.05, -.05]) { add(new THREE.TorusGeometry(.12, .035, 8, 16, Math.PI).rotateX(Math.PI / 2).translate(0, y * 1.5, 0), M('#e5707c')); for (let i = 0; i < 9; i++) { const a = Math.PI * (i + .5) / 9; add(box(.035, .06, .03, Math.cos(a) * .12, y * .7, Math.sin(a) * .12), M('#fffbe8', { roughness: .2 })); } } break;
    case 'football': add(new THREE.IcosahedronGeometry(.17, 2), M('#fafafa', { roughness: .35 })); new THREE.IcosahedronGeometry(1, 0).getAttribute('position').array.forEach((_, i, a) => { if (i % 9 === 0) add(ball(.05, a[i] * .135, a[i + 1] * .135, a[i + 2] * .135, 1, 1, 1, 8, 6), M('#15151a')); }); break;
    case 'feather': add(new THREE.ConeGeometry(.09, .8, 4).scale(1, 1, .25).rotateX(Math.PI / 2), M('#7fe0cb', { metalness: .6, roughness: .3, emissive: '#2fae95', emissiveIntensity: .6 })); break;
  }
  return g;
}

// ---------- sculpted geometry, made off the main thread and shared between copies ----------
const cache = new Map(), waiting = new Map(); let pool = null, turn = 0;
function ask(msg) {
  pool ||= Array.from({ length: Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 4) - 2)) }, () => { const w = new Worker(new URL('./sculpt.worker.js', import.meta.url), { type: 'module' }); w.onmessage = e => { waiting.get(e.data.key)?.(e.data.r); waiting.delete(e.data.key); }; return w; });
  if (!cache.has(msg.key)) cache.set(msg.key, new Promise(ok => { waiting.set(msg.key, ok); pool[turn++ % pool.length].postMessage(msg); })); return cache.get(msg.key);
}
const geoCache = new Map();
export const sculptLook = async L => { const key = JSON.stringify(L); if (!geoCache.has(key)) geoCache.set(key, ask({ key, look: L, q: 1 }).then(parts => parts.map(p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 4, true)); g.setAttribute('shade', new THREE.BufferAttribute(p.col, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(p.si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(p.sw, 4, true)); g.setIndex(new THREE.BufferAttribute(p.idx, 1)); return { mat: p.mat, geo: g }; }))); return geoCache.get(key); };
export const sculptPeople = (look, q) => ask({ key: 'crowd' + JSON.stringify(look) + q, look, q, crowd: true });

function materials(L) {
  const paint = paintCloth(L), G = L.ghost ? { ghost: 1 } : {}, topKind = { sequin: 'sequin', knit: 'knit', denim: L.topKind || 'denim', sheepskin: 'leather', kit: 'nylon', jacket: L.topKind || 'nylon', dress: 'silk', robe: 'cotton', bird: 'copper' }[L.top] || 'cotton', legKind = { jeans: 'denim', skinny: 'denim', shorts: 'silk', joggers: 'nylon', bird: 'copper' }[L.legs] || 'cotton', skinKind = L.bird ? 'copper' : 'skin';
  const face = faceOf(L), sole = L.soleCol || (/^#[ef]/i.test(L.shoe) ? '#dcdad4' : '#17130f');
  const make = {
    skin: () => material(skinKind, L.skin, G), head: () => material(skinKind, L.skin, { ...G, face, paint: paintFace(L), shave: L.shaveCol || '#b3aaa7' }), beak: () => material('leather', '#d39a35', { rough: .35 }), claw: () => material('scale', '#c9973a'),
    shoe: () => material(L.boots ? 'leather' : /^#[ef]/i.test(L.shoe) ? 'cotton' : 'leather', L.shoe, { ...G, rough: L.boots ? .5 : .45 }), sole: () => material('plain', sole, { ...G, rough: .85 }), lace: () => material('cotton', L.laceCol || (/^#[ef]/i.test(L.shoe) ? '#ffffff' : '#2a2622'), G),
    legs: () => material(legKind, L.legCol, G), trim: () => material(/sheepskin|robe/.test(L.top) ? 'fleece' : L.top === 'dress' ? 'silk' : 'cotton', L.trim || '#fff', G), sock: () => material('knit', L.socks || '#fff'), belt: () => material('leather', L.belt || '#2a1a10'), shirt: () => material('cotton', L.shirtCol || '#f1efe9'), tie: () => material('silk', L.tie || '#e9dfc8'),
    top: () => material(topKind, L.topCol || L.skin, { ...G, paint }), lapel: () => material(topKind, L.topCol, {}), glove: () => material('leather', L.gloves || '#222', { rough: L.mma ? .55 : .3 }), tape: () => material('cotton', '#f3f1ea'), hat: () => material('tweed', L.hatCol || '#6b5f4b'), hair: () => material('hair', L.hairCol, G),
  }; const got = {}; return k => got[k] ||= make[k]();
}

const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
export function buildFighter(L) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const F = frame(L), b = F.b, f = F.f, j = {}, side = { L: 1, R: -1 };
  const joint = (name, parent, x, y, z, order = 'YXZ') => { const g = new THREE.Bone(); g.position.set(x, y, z); g.rotation.order = order; (parent || body).add(g); j[name] = g; return g; };
  joint('hips', null, 0, F.hips, 0); joint('spine', j.hips, 0, F.spine - F.hips, 0); joint('chest', j.spine, 0, F.chest - F.spine, 0); joint('head', j.chest, 0, F.head - F.chest, .005);
  for (const S of ['L', 'R']) { const s = side[S]; joint('sh' + S, j.chest, s * F.sw, F.sh - F.chest, 0); joint('el' + S, j['sh' + S], 0, -F.ua, 0); joint('ha' + S, j['el' + S], 0, -F.fa, 0, 'XYZ'); joint('leg' + S, j.hips, s * F.lw, F.leg - F.hips, 0); joint('kn' + S, j['leg' + S], 0, -F.th, 0); joint('ft' + S, j['kn' + S], 0, -F.sn, 0, 'XYZ'); }
  // bind pose, then back to neutral
  for (const S of ['L', 'R']) { j['sh' + S].rotation.z = side[S] * ARM; j['leg' + S].rotation.z = side[S] * LEG; j['ft' + S].rotation.z = -side[S] * LEG; }
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(BONES.map(n => j[n])), I = new THREE.Matrix4();
  for (const S of ['L', 'R']) for (const n of ['sh', 'leg', 'ft']) j[n + S].rotation.z = 0;
  j.head.scale.setScalar(L.headScale || 1.06);
  const mats = materials(L), meshes = []; body.scale.setScalar(L.scale || 1);
  const add = (p, geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = !L.ghost; p.add(q); return q; }, std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .4, ...o });
  const gold = std('#d9a83c', { metalness: 1, roughness: .28 });

  const rig = { root, body, j, look: L, tape: null, lift: 0, phase: Math.random() * 6, spin: 0, yaw: 0, clock: Math.random() * 9, loaded: false };
  rig.ready = sculptLook(L).then(parts => { if (rig.gone) return; for (const p of parts) { const m = new THREE.SkinnedMesh(p.geo, mats(p.mat)); m.frustumCulled = false; m.castShadow = !L.ghost; m.receiveShadow = !L.ghost; body.add(m); m.bind(skeleton, I); meshes.push(m); } rig.loaded = true; });

  // --- rigid extras ---
  const H = j.head;
  if (L.glasses) {
    const fr = std(L.glassCol || '#14110f', { roughness: .25 }), P = faceOf(L), sh = new THREE.Shape(), w = .0275, h = .0195, r = .0095; sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
    const lens = new THREE.ShapeGeometry(sh, 6), pts = sh.getPoints(8).map(p => V(p.x, p.y, 0)); if (pts[0].distanceTo(pts.at(-1)) < 1e-5) pts.pop(); const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', .2), 64, .0021, 6, true), gl = new THREE.MeshStandardMaterial({ color: '#dfeaf0', transparent: true, opacity: .13, roughness: .04, metalness: .2 }), y = P.ey - .002, ex = .0345;
    for (const s of [-1, 1]) { for (const [g, m] of [[rim, fr], [lens, gl]]) { const q = add(H, g, m); q.position.set(s * ex, y, .1015); q.rotation.y = s * .2; } const A = V(s * (ex + w * .97), y + .009, .096), B = V(s * .081 * P.wide, y + .005, -.004), q = add(H, box(.0032, .0055, A.distanceTo(B)), fr); q.position.copy(A).lerp(B, .5); q.lookAt(0, 0, 0); q.rotation.set(0, Math.atan2(A.x - B.x, A.z - B.z), 0); }
    add(H, new THREE.TorusGeometry(.0075, .0019, 6, 12, Math.PI).translate(0, y + .003, .1085), fr);
  }
  // chains hang on the chest: a loop of links laid over the surface
  const front = (L.chain || L.gold || L.pearls || L.extra === 'tape') && chest(L), oy = F.chest;
  const drape = (w, top, low, n, link, m) => { const G = [], at = t => { const x = Math.sin(t) * w * (.75 + .25 * Math.cos(t)), y = low + (top - low) * (1 - Math.cos(t)) / 2; return V(x, y, front(x, y) + .003); }; for (let i = 0; i < n; i++) { const a = -2.5 + 5 * i / (n - 1), p = at(a), q = at(a + .02); G.push(link().rotateX(i % 2 ? .5 : -.5).rotateZ(Math.atan2(q.y - p.y, q.x - p.x)).translate(p.x, p.y - oy, p.z)); } return add(j.chest, mergeGeometries(G), m); };
  if (L.chain) { drape(.13, 1.5, 1.2, 46, () => new THREE.TorusGeometry(.011, .0038, 6, 10).scale(1.25, 1, 1), gold); const z = front(0, 1.17) + .008; add(j.chest, new THREE.CylinderGeometry(.034, .034, .01, 28).rotateX(Math.PI / 2).translate(0, 1.165 - oy, z), gold); add(j.chest, new THREE.SphereGeometry(.018, 14, 8).scale(1, 1, .4).translate(0, 1.165 - oy, z + .005), std('#b3121f', { roughness: .15 })); }
  if (L.gold) { drape(.062, 1.5, 1.38, 40, () => new THREE.TorusGeometry(.0042, .0015, 5, 8).scale(1.3, 1, 1), gold); for (const s of ['L', 'R']) add(j['ha' + s], new THREE.TorusGeometry(.012, .0032, 6, 14).rotateX(1.2).translate(side[s] * -.002, -.082, .012), gold); }
  if (L.pearls) drape(.066, 1.5, 1.4, 38, () => new THREE.SphereGeometry(.0058, 8, 6), std('#f4ece0', { roughness: .2, metalness: .1 }));
  if (L.bird) for (const s of [-1, 1]) { add(H, new THREE.SphereGeometry(.0135, 16, 12).translate(s * .042, .151, .062), std('#ffb52e', { emissive: '#ff8a00', emissiveIntensity: .9, roughness: .1 })); add(H, new THREE.SphereGeometry(.0068, 12, 8).translate(s * .0455, .151, .0715), std('#0a0605', { roughness: .05 })); }
  if (L.earrings) for (const s of [-1, 1]) add(H, new THREE.TorusGeometry(.0125, .0018, 6, 20).rotateY(Math.PI / 2).translate(s * .083, .083, -.004), gold);
  if (L.extra === 'lanyard') { add(j.chest, box(.058, .082, .004, .035, .02, .158), std('#f7f7f4')); add(j.chest, box(.044, .02, .006, .035, .035, .158), std('#ffd800')); for (const s of [-1, 1]) { const q = add(j.chest, box(.008, .27, .003), std('#1b3f86')); q.position.set(.017 + s * .027, .175, .142); q.rotation.set(-.16, 0, s * -.11); } }
  if (L.armband) add(j.shL, new THREE.CylinderGeometry(.071, .069, .05, 24, 1, true).translate(0, -.12, 0), std('#ffd23e', { roughness: .8, side: THREE.DoubleSide }));
  if (L.bird) { // wings and tail: overlapping copper feathers
    const w = material('copper', L.topCol), w2 = material('copper', L.trim); for (const m of [w, w2]) m.side = THREE.DoubleSide; const fe = (l, wd) => { const g = new THREE.SphereGeometry(1, 8, 14).scale(wd, l / 2, .006).translate(0, -l / 2, 0); g.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
    for (const [s, S] of [[1, 'L'], [-1, 'R']]) { const W = joint('wing' + S, j.chest, s * .08, .22, -.1); for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const q = add(W, fe((r ? .5 : 1.05) - i * (r ? .02 : .055), r ? .055 : .062), (i + r) % 2 ? w2 : w); q.position.set(s * (.02 + i * .016), 0, -.008 * i + r * .02); q.rotation.z = s * (2.1 - i * .165); } }
    for (let i = -3; i <= 3; i++) { const q = add(j.hips, fe(.55, .05), i % 2 ? w2 : w); q.position.set(i * .028, .02, -.11); q.rotation.set(.85, 0, i * .13); }
  }
  const held = { bat: 'bat', handbag: 'bag', guitar: 'guitar' }[L.extra]; if (held) { const it = makeItem(held); it.position.set(.018, -.078, .01); if (held === 'bag') rig.dangle = it; j.haR.add(it); }
  if (L.extra === 'mic') { const it = makeItem('mic'); it.position.set(-.018, -.078, .05); j.haL.add(it); }
  if (L.extra === 'tape') { drape(.085, 1.5, 1.14, 60, () => box(.014, .017, .003), std('#ffe14d', { roughness: .7 })); const t = rig.tape = makeItem('tape'); t.position.y = 1.1; t.visible = false; body.add(t); t.scale.setScalar(2.4); }

  const keys = ['hips', 'spine', 'chest', 'head', 'shL', 'elL', 'shR', 'elR', 'legL', 'knL', 'ftL', 'legR', 'knR', 'ftR'];
  const cur = Object.fromEntries(keys.map(n => [n, [0, 0, 0]]));
  // Ease every joint toward a pose; k is how snappy, per second.
  rig.apply = (P, k, dt) => {
    const a = 1 - Math.exp(-k * dt);
    for (const n of keys) { const t = P[n] || (n === 'ftL' ? [-(P.legL[0] + P.knL[0]) * .85 - (P.hips[0] || 0), 0, 0] : n === 'ftR' ? [-(P.legR[0] + P.knR[0]) * .85 - (P.hips[0] || 0), 0, 0] : [0, 0, 0]), c = cur[n]; for (let i = 0; i < 3; i++) c[i] += ((t[i] || 0) - c[i]) * a; j[n].rotation.set(c[0], c[1], c[2]); }
    if (P.hipY !== undefined) rig.lift += (P.hipY - rig.lift) * a;
    else { // plant whichever foot is lowest
      const y = S => { const e = j; let p = V(0, -.075, 0); p.applyEuler(e['ft' + S].rotation).add(V(0, -.42, 0)).applyEuler(e['kn' + S].rotation).add(V(0, -.43, 0)).applyEuler(e['leg' + S].rotation).add(e['leg' + S].position).applyEuler(e.hips.rotation); return p.y; };
      rig.lift = -Math.min(y('L'), y('R'));
    }
    j.hips.position.y = rig.lift;
    if (rig.dangle) { rig.dangle.parent.updateWorldMatrix(true, false); root.getWorldQuaternion(Q1); rig.dangle.parent.getWorldQuaternion(Q2).invert(); rig.dangle.quaternion.slerp(Q2.multiply(Q1), 1 - Math.exp(-14 * dt)); }
    if (j.wingL) { const w = P.wing ?? (.25 + Math.sin(rig.clock * 2.2) * .12), c = j.wingL.rotation.y; j.wingL.rotation.set(0, c + (w - c) * a, 0); j.wingR.rotation.set(0, -(c + (w - c) * a), 0); }
  };
  rig.dispose = () => { rig.gone = true; const shared = new Set(meshes); root.traverse(o => { if (!shared.has(o)) o.geometry?.dispose(); if (o.material) { o.material.dispose(); } }); skeleton.dispose(); };
  return rig;
}

// ===================== POSES =====================
const STANCE = { hips: [0, -.55, 0], spine: [.14, .05, 0], chest: [.12, .1, 0], head: [-.16, .42, 0], shL: [-1.0, .3, .12], elL: [-1.45, .2, 0], shR: [-.62, .25, -.22], elR: [-2.05, -.2, 0], legL: [-.52, .4, .1], knL: [.6, 0, 0], legR: [.22, -.15, -.16], knR: [.55, 0, 0] };
const P = o => ({ ...STANCE, ...o });
const G = [-1.15, .3, .1], GR = [-.8, .3, -.15]; // guard arms
const POSE = {
  stance: STANCE,
  crouch: P({ hips: [.12, -.5, 0], spine: [.35, .05, 0], legL: [-1.5, .4, .15], knL: [1.95, 0, 0], legR: [-.75, -.1, -.3], knR: [2.05, 0, 0], shL: [-1.3, .3, .1], shR: [-1, .25, -.2] }),
  block: P({ spine: [.2, 0, 0], chest: [.2, .25, 0], head: [.1, .25, 0], shL: [-1.35, .05, .05], elL: [-2.1, .5, 0], shR: [-1.3, .15, -.05], elR: [-2.15, -.5, 0] }),
  jump: P({ hips: [.1, -.4, 0], legL: [-1.3, .3, .1], knL: [1.7, 0, 0], legR: [-.5, 0, -.1], knR: [1.7, 0, 0], shL: [-1.2, .3, .5], shR: [-1, .2, -.6] }),
  hitHigh: P({ hips: [-.12, -.5, 0], spine: [-.3, .1, .1], chest: [-.25, .3, 0], head: [-.55, .5, .3], shL: [-.5, .3, .6], elL: [-.9, 0, 0], shR: [-.2, 0, -.7], elR: [-1.1, 0, 0], legL: [-.6, .4, .1], knL: [.35, 0, 0], legR: [.35, -.1, -.2], knR: [.3, 0, 0] }),
  hitMid: P({ hips: [.1, -.5, 0], spine: [.55, 0, 0], chest: [.4, .1, 0], head: [.3, .3, 0], shL: [-.9, -.2, .1], elL: [-1.7, .8, 0], shR: [-.9, .4, -.1], elR: [-1.7, -.8, 0], legL: [-.8, .4, .1], knL: [.75, 0, 0], legR: [.1, -.1, -.2], knR: [.7, 0, 0] }),
  launched: { hips: [-1.05, -.2, .15], spine: [-.3, 0, 0], chest: [-.2, 0, 0], head: [-.4, 0, 0], shL: [-2.3, 0, .7], elL: [-.4, 0, 0], shR: [-2.0, 0, -.9], elR: [-.6, 0, 0], legL: [-.9, 0, .25], knL: [.7, 0, 0], legR: [-.3, 0, -.2], knR: [.9, 0, 0], ftL: [.4, 0, 0], ftR: [.4, 0, 0], hipY: .75, wing: 1.2 },
  down: { hips: [-1.5, -.15, 0], spine: [-.05, 0, 0], chest: [0, 0, 0], head: [.1, .5, 0], shL: [-.3, 0, 1.25], elL: [-.5, 0, 0], shR: [-.2, 0, -1.5], elR: [-.9, 0, 0], legL: [-.35, 0, .22], knL: [.6, 0, 0], legR: [.02, 0, -.2], knR: [.1, 0, 0], ftL: [.4, .3, 0], ftR: [.4, -.4, 0], hipY: .17, wing: 1.3 },
  win: { hips: [-.05, 0, 0], spine: [-.08, 0, 0], chest: [-.18, 0, 0], head: [-.2, 0, 0], shL: [-2.75, 0, .35], elL: [-.35, 0, 0], shR: [-2.75, 0, -.35], elR: [-.35, 0, 0], legL: [-.04, .2, .2], knL: [.06, 0, 0], legR: [0, -.2, -.2], knR: [.05, 0, 0], wing: -.4 },
  stand: { hips: [0, 0, 0], spine: [.03, 0, 0], chest: [-.02, 0, 0], head: [0, 0, 0], shL: [.05, 0, .1], elL: [-.24, 0, 0], shR: [.05, 0, -.1], elR: [-.24, 0, 0], legL: [-.03, .1, .06], knL: [.05, 0, 0], legR: [.02, -.1, -.06], knR: [.05, 0, 0] },
};
const batRest = { shR: [-.45, 0, -.35], elR: [-2.35, -.15, 0] };
// [wind-up, strike] for each move
const ATK = {
  jab: [P({ shL: [-.8, .3, .2], elL: [-1.9, 0, 0] }), P({ hips: [.06, -.85, 0], chest: [.1, -.1, 0], head: [-.1, .85, 0], shL: [-1.52, .95, 0], elL: [-.04, 0, 0], shR: GR, legL: [-.72, .6, .1], knL: [.6, 0, 0], legR: [.42, 0, -.12], knR: [.32, 0, 0] })],
  cross: [P({ chest: [.1, -.1, 0], shR: [-.5, .2, -.35], elR: [-2.2, 0, 0] }), P({ hips: [.08, .35, 0], spine: [.16, .15, 0], chest: [.12, .3, 0], head: [-.16, -.7, 0], shR: [-1.55, -.8, 0], elR: [-.03, 0, 0], shL: [-1.1, -.3, .1], elL: [-1.9, .2, 0], legL: [-.66, -.3, .1], knL: [.62, 0, 0], legR: [.5, -.3, -.12], knR: [.3, 0, 0] })],
  hook: [P({ hips: [.05, -.8, 0], chest: [.1, -.35, 0], head: [-.1, 1, 0], shL: [-1.2, .5, .7], elL: [-1.4, -1.2, 0] }), P({ hips: [.05, .5, 0], spine: [.1, .2, -.08], chest: [.08, .5, 0], head: [-.1, -1, 0], shL: [-1.55, -.75, .1], elL: [-1.35, -1.5, 0], shR: [-1, -.6, -.1], legL: [-.6, -.4, .12], legR: [.35, -.4, -.12] })],
  low: [P({ ...{ hips: [.12, -.5, 0], legL: [-1.5, .4, .15], knL: [1.95, 0, 0], legR: [-.75, -.1, -.3], knR: [2.05, 0, 0] } }), P({ hips: [.25, .2, 0], spine: [.3, .15, 0], chest: [.2, .25, 0], head: [-.4, -.5, 0], shR: [-1.5, -.6, 0], elR: [-.05, 0, 0], legL: [-1.55, -.2, .15], knL: [1.8, 0, 0], legR: [-.5, -.3, -.2], knR: [1.9, 0, 0] })],
  kick: [P({ hips: [-.05, -.1, 0], legR: [-1.3, .1, -.1], knR: [1.9, 0, 0], legL: [-.12, .1, .05], knL: [.25, 0, 0] }), P({ hips: [-.42, .55, -.1], spine: [-.12, -.1, 0], chest: [.1, -.2, 0], head: [.25, -.25, 0], shL: [-.9, 0, .6], elL: [-1.3, 0, 0], shR: [.3, 0, -.6], elR: [-.6, 0, 0], legL: [.42, -.5, .05], knL: [.12, 0, 0], legR: [-1.35, -.55, 0], knR: [.05, 0, 0], ftR: [-.2, 0, 0] })],
  sweep: [P({ hips: [.2, -.9, 0], spine: [.4, 0, 0], legL: [-1.6, .5, .15], knL: [2.2, 0, 0], legR: [-.9, .3, -.3], knR: [2.1, 0, 0] }), P({ hips: [.05, .75, 0], spine: [.45, -.3, 0], chest: [.2, -.2, 0], head: [-.3, -.3, 0], shL: [-.5, 0, .9], elL: [-.4, 0, 0], shR: [.4, 0, -.7], elR: [-.4, 0, 0], legL: [-1.55, -.4, .2], knL: [2.25, 0, 0], legR: [-1.35, -.75, -.05], knR: [.05, 0, 0], ftR: [.1, 0, 0] })],
  upper: [P({ hips: [.2, -.7, 0], spine: [.4, -.15, 0], chest: [.2, -.25, 0], head: [-.4, .8, 0], shR: [.35, 0, -.25], elR: [-1.4, 0, 0], legL: [-1.15, .5, .1], knL: [1.45, 0, 0], legR: [-.4, 0, -.2], knR: [1.5, 0, 0] }), P({ hips: [-.12, .45, 0], spine: [-.15, .15, 0], chest: [-.18, .25, 0], head: [-.25, -.6, 0], shR: [-2.65, -.6, .1], elR: [-.55, 0, 0], shL: [-.5, 0, .4], elL: [-1.5, 0, 0], legL: [-.15, -.3, .1], knL: [.12, 0, 0], legR: [.25, -.3, -.1], knR: [.12, 0, 0], wing: 1.4 })],
  air: [POSE.jump, P({ hips: [-.15, .5, 0], spine: [.1, -.1, 0], head: [0, -.4, 0], shL: [-.8, 0, .9], shR: [.4, 0, -.9], elL: [-.5, 0, 0], elR: [-.5, 0, 0], legR: [-1.2, -.5, 0], knR: [.05, 0, 0], ftR: [-.2, 0, 0], legL: [-1.2, 0, .2], knL: [2.1, 0, 0] })],
  nut: [P({ hips: [-.1, -.1, 0], spine: [-.25, 0, 0], chest: [-.2, 0, 0], head: [-.5, 0, 0], shL: [-1.45, .05, .1], elL: [-.45, 0, 0], shR: [-1.45, -.05, -.1], elR: [-.45, 0, 0] }), P({ hips: [.25, 0, 0], spine: [.35, 0, 0], chest: [.3, 0, 0], head: [.6, 0, 0], shL: [-1.7, .1, .15], elL: [-1.2, 0, 0], shR: [-1.7, -.1, -.15], elR: [-1.2, 0, 0], legL: [-.85, 0, .1], knL: [.7, 0, 0], legR: [.35, 0, -.1], knR: [.3, 0, 0] })],
  throw: [P({ hips: [-.05, -.9, 0], chest: [-.1, -.35, 0], head: [0, 1.1, 0], shR: [-2.3, -.2, -.6], elR: [-1.5, 0, 0], shL: [-1.4, .9, .1], elL: [-.3, 0, 0] }), P({ hips: [.18, .4, 0], spine: [.3, .1, 0], chest: [.2, .35, 0], head: [-.4, -.8, 0], shR: [-1.35, -.7, 0], elR: [-.1, 0, 0], shL: [-.3, 0, .6], elL: [-1.2, 0, 0], legL: [-.8, -.3, .1], knL: [.65, 0, 0], legR: [.5, -.3, -.1], knR: [.35, 0, 0], wing: 1.4 })],
  charge: [P({ hips: [.2, -.8, 0], spine: [.3, -.1, 0], chest: [.15, -.3, 0], head: [-.4, 1, 0], shR: [-.2, .2, -.9], elR: [-1.9, 0, 0], legL: [-1.0, .5, .1], knL: [1.3, 0, 0], legR: [-.1, 0, -.2], knR: [1.2, 0, 0] }), P({ hips: [.4, .5, 0], spine: [.15, .1, 0], chest: [.1, .3, 0], head: [-.5, -.8, 0], shR: [-1.75, -.85, 0], elR: [-.1, 0, 0], shL: [.5, 0, .5], elL: [-1.2, 0, 0], legL: [-1.0, -.4, .1], knL: [.7, 0, 0], legR: [.75, -.4, -.1], knR: [.35, 0, 0], ftR: [-.7, 0, 0] })],
  knee: [P({ hips: [.2, -.5, 0], spine: [.35, 0, 0], legL: [-1.1, .3, .1], knL: [1.5, 0, 0], legR: [-.3, 0, -.2], knR: [1.4, 0, 0] }), P({ hips: [-.2, .3, 0], spine: [.1, 0, 0], chest: [.15, .1, 0], head: [-.05, -.35, 0], shL: [-1.9, 0, .5], elL: [-1, 0, 0], shR: [-1.6, 0, -.6], elR: [-1.1, 0, 0], legR: [-1.85, -.3, 0], knR: [2.2, 0, 0], legL: [.35, -.2, .05], knL: [.45, 0, 0], hipY: 1.3 })],
  spin: [P({ chest: [.1, -.5, 0], shR: [-.9, .4, -1], elR: [-.9, 0, 0] }), { ...POSE.stand, spine: [.1, 0, 0], shL: [0, 0, 1.45], elL: [-.15, 0, 0], shR: [-1.45, 1.35, 0], elR: [-.05, 0, 0], legL: [-.3, 0, .25], knL: [.4, 0, 0], legR: [.1, 0, -.25], knR: [.4, 0, 0] }],
};
const clone = p => ({ ...p });
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Drive the model from the fight state.
export function poseFight(rig, f, dt, slow = 1) {
  rig.clock += dt; const t = rig.clock, L = rig.look; let p, k = 20, spin = 0;
  const armed = L.extra === 'bat';
  const base = () => { const q = clone(STANCE), s = Math.sin(t * 4.2) * .035; q.spine = [.14 + s, .05, 0]; q.shL = [STANCE.shL[0] + s * 1.5, .3, .12]; q.knL = [.6 + s * 1.6, 0, 0]; q.knR = [.55 + s * 1.6, 0, 0]; if (armed) { Object.assign(q, batRest); q.shL = [-.7, .3, .3]; q.elL = [-1.1, 0, 0]; } if (L.swagger) { q.chest = [.02, .1 + Math.sin(t * 2.4) * .08, Math.sin(t * 2.4) * .05]; q.head = [-.14, .42, Math.sin(t * 2.4 + 1) * .09]; } return q; };
  switch (f.state) {
    case 'idle': case 'step': {
      p = f.blocking ? clone(POSE.block) : f.crouch ? clone(POSE.crouch) : base();
      if (f.blocking && f.crouch) for (const n of ['legL', 'knL', 'legR', 'knR', 'spine']) p[n] = POSE.crouch[n];
      const mv = f.mx || f.side; if (mv && !f.blocking) { rig.phase += dt * (f.state === 'step' ? 20 : 12) * (f.mx < 0 ? -1 : 1); const a = Math.sin(rig.phase) * .42, up = Math.max(0, Math.cos(rig.phase)) * .55, dn = Math.max(0, -Math.cos(rig.phase)) * .55; p.legL = [-.35 + a, .3, .08 + (f.side ? Math.abs(a) * .5 : 0)]; p.legR = [-.05 - a, -.1, -.12 - (f.side ? Math.abs(a) * .5 : 0)]; p.knL = [.45 + up, 0, 0]; p.knR = [.5 + dn, 0, 0]; if (f.state === 'step') p.spine = [.3, 0, -f.side * .3]; }
      break;
    }
    case 'jump': p = POSE.jump; break;
    case 'attack': {
      const m = f.move; let a = ATK[f.moveName]; if (f.moveName === 'charge' && f.def.ai?.prefer === 'kick') a = ATK.knee;
      const wind = f.t < m.s * .6, strike = f.t < m.s + m.a + 3;
      p = wind ? a[0] : strike ? a[1] : base(); k = wind ? 34 : strike ? 55 : 11;
      if (f.moveName === 'spin' && !wind && strike) spin = 17;
      break;
    }
    case 'blockstun': p = clone(POSE.block); p.spine = [-.02, 0, 0]; if (f.crouch) for (const n of ['legL', 'knL', 'legR', 'knR']) p[n] = POSE.crouch[n]; k = 40; break;
    case 'hit': p = f.t > f.dur * .6 ? base() : f.lastLevel === 'mid' || f.lastLevel === 'low' ? POSE.hitMid : POSE.hitHigh; k = f.t > f.dur * .6 ? 12 : 48; break;
    case 'launched': p = POSE.launched; k = 16; break;
    case 'flying': p = clone(POSE.launched); p.shL = [-2 + Math.sin(t * 22) * .8, 0, .9]; p.shR = [-2 + Math.cos(t * 22) * .8, 0, -.9]; p.legL = [-.5 + Math.sin(t * 20) * .7, 0, .2]; p.legR = [-.5 - Math.sin(t * 20) * .7, 0, -.2]; k = 30; break;
    case 'down': case 'ko': p = POSE.down; k = 20; break;
    case 'getup': p = POSE.crouch; k = 9; break;
    case 'dizzy': p = clone(POSE.stand); p.hips = [.05 + Math.sin(t * 2.1) * .08, 0, Math.cos(t * 1.7) * .1]; p.spine = [.25 + Math.sin(t * 2.1) * .1, 0, Math.cos(t * 1.7) * .14]; p.head = [.35 + Math.sin(t * 2.6) * .2, Math.sin(t * 1.9) * .4, Math.cos(t * 2.6) * .25]; p.legL = [-.25, .1, .15]; p.knL = [.45, 0, 0]; p.legR = [-.2, -.1, -.15]; p.knR = [.45, 0, 0]; k = 8; break;
    case 'win': p = clone(POSE.win); { const b = Math.abs(Math.sin(t * 5)); p.shL = [-2.6 - b * .3, 0, .35]; p.shR = [-2.6 - b * .3, 0, -.35]; p.knL = p.knR = [.06 + b * .3, 0, 0]; p.legL = [-.04 - b * .15, .2, .2]; p.legR = [-b * .15, -.2, -.2]; } k = 10; break;
    default: p = base();
  }
  rig.apply(p, k * slow, dt);
  rig.spin = spin ? rig.spin + spin * dt : rig.spin * Math.exp(-14 * dt); if (!spin && Math.abs(rig.spin) > 7) rig.spin %= Math.PI * 2;
  const want = Math.atan2(f.fx, f.fz); rig.yaw += angDiff(want, rig.yaw) * (1 - Math.exp(-16 * dt));
  rig.root.position.set(f.x, f.y, f.z); rig.root.rotation.set(f.state === 'flying' ? -t * 9 : 0, rig.yaw + rig.spin, 0);
  if (rig.tape) { rig.tape.visible = spin > 0; rig.tape.rotation.y = t * 20; }
}

// Drive the model while out and about.
export function poseRoam(rig, speed, dt, mode = 'walk', talk = 0) {
  rig.clock += dt; const t = rig.clock; let p;
  if (mode === 'ride') { p = clone(POSE.stand); p.hips = [.05, -.35, 0]; p.spine = [.12, .1, 0]; p.head = [-.12, .25, 0]; p.shL = [-.95, .28, .1]; p.elL = [-.35, 0, 0]; p.shR = [-1.0, .2, -.1]; p.elR = [-.3, 0, 0]; p.legL = [-.3, .2, 0]; p.knL = [.3, 0, 0]; p.legR = [.2, 0, 0]; p.knR = [.25, 0, 0]; }
  else if (speed > .3) {
    rig.phase += dt * (3.6 + speed * 1.55); const r = Math.min(1, speed / 6), s = Math.sin(rig.phase), c = Math.cos(rig.phase), a = .35 + r * .45;
    p = { hips: [.03 + r * .1, s * .1, 0], spine: [.05 + r * .08, -s * .1, 0], chest: [0, -s * .16, 0], head: [-.08 - r * .1, s * .14, 0], shL: [s * a * 1.05, 0, .12], elL: [-.35 - r * 1.1, 0, 0], shR: [-s * a * 1.05, 0, -.12], elR: [-.35 - r * 1.1, 0, 0], legL: [-s * a - r * .12, 0, .03], knL: [.12 + Math.max(0, c) * (.7 + r * .8), 0, 0], legR: [s * a - r * .12, 0, -.03], knR: [.12 + Math.max(0, -c) * (.7 + r * .8), 0, 0] };
  } else { const b = Math.sin(t * 1.8) * .02; p = clone(POSE.stand); p.spine = [.03 + b, 0, 0]; p.head = [0, Math.sin(t * .6) * .3, 0]; if (talk) { p.shL = [-.5 + Math.sin(t * 5) * .3, 0, .3]; p.elL = [-1.2 + Math.cos(t * 4) * .4, 0, 0]; p.head = [Math.sin(t * 7) * .07, Math.sin(t * 1.3) * .15, 0]; } if (rig.look.goblin) { p.spine = [.45, 0, Math.sin(t * 3) * .1]; p.head = [-.3, Math.sin(t * 2) * .4, 0]; p.legL = [-.7, .3, .1]; p.legR = [-.6, -.3, -.1]; p.knL = p.knR = [1.1, 0, 0]; } }
  if (rig.look.extra === 'bat' && mode !== 'ride') Object.assign(p, batRest);
  if (rig.look.swagger) p.chest = [-.05, (p.chest?.[1] || 0) + Math.sin(t * 2.4) * .07, Math.sin(t * 2.4) * .05];
  rig.apply(p, 13, dt); rig.spin = 0; if (rig.tape) rig.tape.visible = false;
}
