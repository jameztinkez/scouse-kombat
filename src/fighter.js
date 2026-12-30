import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, sz = 0.66, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg).scale(1, 1, sz);
const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h).scale(sx, sy, sz).translate(x, y, z);
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const limb = (a, b, l) => mergeGeometries([new THREE.CylinderGeometry(a, b, l, 12, 1, true).translate(0, -l / 2, 0), ball(a, 0, 0, 0, 1, 1, 1, 12, 8), ball(b, 0, -l, 0, 1, 1, 1, 12, 8)]);
const cap = (r, th, tilt, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, th).rotateX(tilt).scale(sx, sy, sz);

// Things that get swung or thrown.
export function makeItem(kind) {
  const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o });
  const add = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = true; g.add(q); return q; };
  switch (kind) {
    case 'bat': add(new THREE.CylinderGeometry(.042, .018, .78, 12).rotateX(Math.PI / 2).translate(0, 0, .36), M('#c89554')); add(new THREE.CylinderGeometry(.021, .021, .2, 10).rotateX(Math.PI / 2).translate(0, 0, .02), M('#1a1a1a')); break;
    case 'bag': add(new THREE.CapsuleGeometry(.09, .16, 4, 10).rotateZ(Math.PI / 2).scale(1, 1.1, .6).translate(0, 0, .42), M('#ffd23e', { metalness: .5, roughness: .3 })); add(new THREE.TorusGeometry(.17, .012, 6, 20).rotateY(Math.PI / 2).translate(0, 0, .2), M('#222')); break;
    case 'guitar': { const w = M('#7a2a12', { roughness: .3 }); add(mergeGeometries([ball(.17, 0, 0, .78, .9, .32, 1), ball(.13, 0, 0, .58, .9, .34, 1)]).rotateZ(Math.PI / 2), w); add(box(.05, .035, .6, 0, 0, .2), M('#caa06a')); add(box(.08, .04, .13, 0, 0, -.14), M('#241510')); break; }
    case 'tape': add(new THREE.TorusGeometry(.5, .02, 4, 40).scale(1, 1, 2).rotateX(Math.PI / 2), M('#ffe14d', { emissive: '#ffe14d', emissiveIntensity: .8, side: THREE.DoubleSide })); break;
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

export function buildFighter(L) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.scale.setScalar(L.scale || 1);
  const b = L.build || 1, j = {}, cache = {};
  const mat = (c, o = {}) => cache[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: L.metal ? .42 : .78, metalness: L.metal ? .55 : 0, ...(L.ghost ? { transparent: true, opacity: .62, emissive: c, emissiveIntensity: .35 } : {}), ...o });
  const joint = (name, parent, x, y, z, order = 'XYZ') => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.order = order; (parent || body).add(g); j[name] = g; return g; };
  const add = (p, geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = !L.ghost; q.receiveShadow = true; p.add(q); return q; };
  const f = L.female ? 1 : 0, skin = mat(L.skin, { roughness: L.metal ? .42 : .62 }), top = mat(L.topCol || L.skin, L.sparkle ? { metalness: .25, roughness: .42 } : {}), trim = mat(L.trim || '#fff'), leg = mat(L.legCol), shoe = L.shoe === 'bare' ? skin : mat(L.shoe, { roughness: .45 });
  const hairM = mat(L.hairCol, { roughness: .9 }), dark = mat('#15110f'), gold = mat('#f2c14b', { metalness: .9, roughness: .25 });

  joint('hips', null, 0, .96, 0, 'YXZ'); joint('spine', j.hips, 0, .09, 0, 'YXZ'); joint('chest', j.spine, 0, .15, 0, 'YXZ'); joint('head', j.chest, 0, .345, .005, 'YXZ');
  const sw = (.2 - f * .025) * (.5 + b * .5);
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    joint('sh' + S, j.chest, s * sw, .265, 0, 'YXZ'); joint('el' + S, j['sh' + S], 0, -.27, 0, 'YXZ'); joint('ha' + S, j['el' + S], 0, -.25, 0);
    joint('leg' + S, j.hips, s * .092 * (.6 + b * .4), -.03, 0, 'YXZ'); joint('kn' + S, j['leg' + S], 0, -.43, 0); joint('ft' + S, j['kn' + S], 0, -.42, 0);
  }

  // --- torso ---
  const T = L.top, bareChest = T === 'bare', belly = b > 1.2 && !L.ghost ? 1.18 : 1;
  const coat = /jacket|suit|sheepskin|robe|hivis|pyjama/.test(T), k = coat ? 1.07 : 1;
  const midriff = bareChest || T === 'crop' ? skin : top, hipsM = T === 'dress' ? top : leg;
  add(j.hips, lathe([[0, -.13], [.1, -.12], [.158 * b, -.05], [.162 * b * belly, .03], [.15 * b * belly, .11], [0, .12]], .74), hipsM);
  add(j.spine, lathe([[0, -.04], [.148 * b * k * belly, -.03], [(.142 - f * .014) * b * k * belly, .06], [.158 * b * k, .19], [0, .2]], belly > 1 ? .86 : .7), midriff);
  add(j.chest, lathe([[0, -.03], [.158 * b * k, -.02], [(.192 - f * .02) * b * k, .12], [(.196 - f * .025) * b * k, .22], [.15 * b * k, .3], [.07, .335], [.06, .36], [0, .36]], .66), bareChest ? skin : top);
  if (f) for (const s of [-1, 1]) add(j.chest, ball(.084, s * .062, .145, .05, 1, .95, .92), top);
  add(j.chest, new THREE.CylinderGeometry(.052 * (.7 + b * .3), .066 * (.7 + b * .3), .12, 12).translate(0, .355, 0), skin);
  const fz = .128 * b * k; // front of chest
  if (bareChest) { for (const s of [-1, 1]) { add(j.chest, ball(.1 * b, s * .068 * b, .175, .072 * b, .98, .72, .66), skin); for (let i = 0; i < 3; i++) add(j.spine, ball(.038, s * .034, .02 + i * .062, .084 * b, 1, .8, .66, 10, 8), skin); } }
  const panel = (p, w, h, x, y, z, m, rx = 0, rz = 0) => { const q = add(p, box(w, h, .014), m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); return q; };
  const collar = (m, r = .085, t = .024) => add(j.chest, new THREE.TorusGeometry(r, t, 8, 18).rotateX(Math.PI / 2 + .25).translate(0, .315, .008), m);
  const hem = (m, r, y, p = j.hips, t = .02) => add(p, new THREE.TorusGeometry(r * b, t, 8, 24).rotateX(Math.PI / 2).scale(1, 1, .76).translate(0, y, 0), m);
  const skirt = (a, c, len, m, y = .08, open = 0) => { const g = new THREE.CylinderGeometry(a * b, c * b, len, 24, 1, true, open / 2, Math.PI * 2 - open).scale(1, 1, .8).translate(0, y - len / 2, 0); const mm = m.clone(); mm.side = THREE.DoubleSide; return add(j.hips, g, mm); };
  if (T === 'jacket' || T === 'pyjama') { collar(top, .085, .03); panel(j.chest, .012, .3, 0, .13, fz + .004, trim, -.08); hem(top, .158, .045, j.hips, .02); if (T === 'jacket' && L.trim !== L.topCol) for (const s of [-1, 1]) panel(j.chest, .012, .2, s * .11, .17, fz * .86, trim, -.05, s * .5); if (T === 'pyjama') for (let i = 0; i < 16; i++) { const a = (i / 16 - .5) * 3, y = (i * 7 % 5) * .055; add(j.chest, ball(.014, Math.sin(a) * .185, y + .02, Math.cos(a) * .125, 1, 1, .5, 6, 5), trim); } }
  if (T === 'suit' || T === 'robe') {
    panel(j.chest, .085, .24, 0, .2, fz - .002, mat('#f7f6f2'), -.12); panel(j.chest, .034, .27, 0, .16, fz + .01, mat(L.tie, { roughness: .5 }), -.1);
    for (const s of [-1, 1]) panel(j.chest, .05, .24, s * .058, .19, fz + .006, T === 'robe' ? trim : top, -.12, s * .2);
    skirt(.17, .195, .2, top, .1, .5);
  }
  if (T === 'robe') { skirt(.2, .32, .74, top, .1, .9); for (const s of [-1, 1]) { const q = add(j.hips, new THREE.CylinderGeometry(.03, .04, .74, 8).translate(0, -.27, 0), trim); q.position.set(s * .1, 0, .15); q.rotation.set(-.12, 0, s * .1); } add(j.chest, new THREE.TorusGeometry(.15 * b, .05, 10, 22).rotateX(Math.PI / 2).scale(1, 1, .75).translate(0, .27, 0), trim); }
  if (T === 'sheepskin') { const fl = mat(L.trim, { roughness: 1 }); collar(fl, .1, .045); skirt(.178, .225, .34, top, .1, .35); add(j.hips, new THREE.TorusGeometry(.222 * b, .028, 8, 26).rotateX(Math.PI / 2).scale(1, 1, .8).translate(0, -.24, 0), fl); for (const s of [-1, 1]) panel(j.chest, .055, .3, s * .045, .13, fz + .004, fl, -.08, s * .08); panel(j.chest, .05, .12, 0, .25, fz, mat('#e9dcc2'), -.2); }
  if (T === 'hivis') { const re = mat('#eef6c8', { emissive: '#eef6c8', emissiveIntensity: .35 }); collar(top); hem(re, .172, .02, j.chest, .018); hem(re, .165, .05, j.hips, .018); for (const s of [-1, 1]) panel(j.chest, .034, .32, s * .1, .13, fz * .93, re, -.06); }
  if (T === 'kit') { collar(trim, .075, .014); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = L.trim; g.font = '110px Anton, Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L.num, 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const nm = new THREE.MeshStandardMaterial({ map: t, transparent: true }); const back = add(j.chest, new THREE.PlaneGeometry(.2, .22), nm); back.position.set(0, .15, -.135 * b); back.rotation.y = Math.PI; const fr = add(j.chest, new THREE.PlaneGeometry(.075, .08), nm); fr.position.set(-.07, .2, .134 * b); back.castShadow = fr.castShadow = false; }
  if (T === 'singlet') for (let i = 0; i < 4; i++) hem(trim, .162 + (i > 1 ? .03 : 0), [.02, .12, .06, .14][i], i < 2 ? j.spine : j.chest, .012);
  if (T === 'rags') for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, q = add(j.hips, new THREE.ConeGeometry(.05, .2, 4).rotateX(Math.PI).translate(0, -.06, 0), i % 2 ? top : trim); q.position.set(Math.sin(a) * .13, 0, Math.cos(a) * .1); }
  if (T === 'dress') { skirt(.155, .27, .36, top, .1); hem(trim, .268, -.26, j.hips, .012); hem(trim, .15, .02, j.spine, .012); }
  if (L.chain) { add(j.chest, new THREE.TorusGeometry(.13, .017, 8, 26).scale(1, 1.25, 1).rotateX(-.2).translate(0, .16, fz + .02), gold); add(j.chest, ball(.045, 0, -.0, fz + .055, 1, 1, .35), gold); }
  if (L.gold) { add(j.chest, new THREE.TorusGeometry(.07, .008, 6, 22).rotateX(-.4).translate(0, .27, fz * .82), gold); }
  if (L.extra === 'lanyard') { add(j.chest, box(.06, .085, .012, .03, .03, fz + .02), mat('#fff')); add(j.chest, box(.04, .02, .014, .03, .045, fz + .021), mat('#ffd800')); }
  if (L.mma || T === 'bare') hem(trim, .163, .07, j.hips, .018);

  // --- arms ---
  const sleeve = /jacket|suit|sheepskin|robe|pyjama|bird|rags/.test(T) ? 2 : /kit|hivis/.test(T) ? 1 : 0;
  const ar = (.053 - f * .009) * (.35 + b * .65);
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    const kk = sleeve ? 1.18 : 1;
    add(j['sh' + S], limb(ar * 1.18 * kk, ar * (sleeve === 2 ? 1.05 : .9), .27), sleeve ? top : skin);
    if (!sleeve) add(j['sh' + S], ball(ar * 1.25, 0, -.03, 0, 1, 1.25, 1), skin);
    add(j['el' + S], limb(ar * (sleeve === 2 ? 1.08 : .92), ar * (sleeve === 2 ? .9 : .66), .235), sleeve === 2 ? top : skin);
    if (T === 'jacket' && L.trim !== L.topCol || T === 'kit' && 0) for (const o of [-.018, .018]) { add(j['sh' + S], box(.006, .26, .009, s * ar * 1.2, -.13, o), trim); add(j['el' + S], box(.006, .2, .009, s * ar * 1.03, -.12, o), trim); }
    if (/robe|sheepskin/.test(T)) add(j['el' + S], new THREE.TorusGeometry(ar * 1.05, .026, 8, 14).rotateX(Math.PI / 2).translate(0, -.21, 0), trim);
    if (T === 'suit') add(j['el' + S], new THREE.CylinderGeometry(ar * .8, ar * .8, .03, 12).translate(0, -.235, 0), mat('#f7f6f2'));
    if (L.armband && s > 0) add(j['sh' + S], new THREE.CylinderGeometry(ar * 1.3, ar * 1.28, .06, 12).translate(0, -.12, 0), mat('#ffd23e'));
    const H = j['ha' + S];
    if (L.gloves) { const gm = mat(L.gloves, { roughness: .35 }); if (L.mma) { add(H, box(.075, .085, .09, 0, -.035, 0), gm); add(H, box(.07, .035, .07, 0, -.088, .012), skin); } else { add(H, ball(.082, 0, -.045, .006, 1, 1.12, 1.08), gm); add(H, ball(.036, -s * .062, -.03, .035), gm); add(H, new THREE.CylinderGeometry(.052, .056, .07, 12).translate(0, .035, 0), mat('#fff')); } }
    else { const q = L.goblin ? 1.25 : f ? .84 : 1; add(H, box(.066 * q, .08 * q, .082 * q, 0, -.04, .004), skin); add(H, ball(.036 * q, 0, -.07, .012, 1, .8, 1.1, 8, 6), skin); add(H, box(.022, .05, .026, -s * .036, -.03, .036), skin); }
    if (L.gold) add(H, ball(.014, 0, -.08, .035), gold);
    // --- legs ---
    const lg = L.legs, lr = (.078 + f * .003) * (.45 + b * .55), pad = /joggers|trousers|cargo/.test(lg) ? 1.14 : 1, longM = /shorts/.test(lg) ? skin : leg;
    add(j['leg' + S], limb(lr * 1.08 * pad, lr * .78 * pad, .43), longM);
    add(j['kn' + S], limb(lr * .8 * pad, lr * (pad > 1 ? .72 : .52), .4), lg === 'bird' ? mat(L.shoe) : longM);
    if (lg === 'shorts') { const sh = leg.clone(); sh.side = THREE.DoubleSide; add(j['leg' + S], new THREE.CylinderGeometry(lr * 1.16, lr * 1.28, .3, 16, 1, true).translate(0, -.12, 0), sh); add(j['leg' + S], box(.008, .28, .05, s * lr * 1.2, -.12, 0), trim); }
    if (lg === 'joggers' && L.trim !== L.topCol && T === 'jacket') for (const o of [-.02, .02]) { add(j['leg' + S], box(.006, .4, .01, s * lr * 1.08, -.22, o), trim); add(j['kn' + S], box(.006, .36, .01, s * lr * .92, -.2, o), trim); }
    if (lg === 'cargo') add(j['leg' + S], box(.04, .13, .11, s * lr * 1.05, -.26, 0), leg);
    if (L.socks) add(j['kn' + S], new THREE.CylinderGeometry(lr * .84, lr * .62, .33, 14).translate(0, -.23, 0), mat(L.socks));
    const F = j['ft' + S];
    if (lg === 'bird') { for (const a of [-.45, 0, .45]) add(F, new THREE.ConeGeometry(.028, .24, 6).rotateX(Math.PI / 2).translate(0, -.045, .12).rotateY(a), shoe); }
    else { const q = L.goblin ? 1.3 : 1; add(F, mergeGeometries([ball(.05 * q, 0, -.03, -.02, 1, .95, 1.2), ball(.05 * q, 0, -.042, .09 * q, 1.02, .62, 1.75)]), shoe); if (L.shoe !== 'bare') add(F, box(.088, .02, .225, 0, -.071, .045), mat(/^#[ef]/.test(L.shoe) ? '#cfcfd2' : '#1d1814')); }
  }

  // --- head ---
  const H = new THREE.Group(); H.position.y = .0; H.scale.setScalar(1.13); j.head.add(H); const h = (g, m) => add(H, g, m);
  h(ball(.103, 0, .135, 0, .93, 1.12, 1.02, 22, 16), skin); h(ball(.08, 0, .07, .022, .96, .85, 1, 16, 12), skin);
  for (const s of [-1, 1]) {
    h(ball(.024, s * .098, .118, -.004, .5, 1.15, .8, 8, 6), skin);
    h(ball(.0205, s * .037, .142, .087, 1.12, .85, .7, 12, 8), mat(L.goblin ? '#ffe94a' : L.bird ? '#ffcf3a' : '#ffffff', { roughness: .2, ...(L.ghost || L.goblin || L.bird ? { emissive: L.goblin ? '#ffe94a' : L.bird ? '#ffb000' : '#bff', emissiveIntensity: .9 } : {}) }));
    h(ball(.0105, s * .0355, .141, .101, 1, 1, .5, 8, 6), dark);
    if (!L.bird) { const q = h(box(.047, .012, .014), L.hair === 'bouffant' || L.hair === 'blondmop' ? mat('#8a5a2c') : hairM); q.position.set(s * .038, .17, .096); q.rotation.z = s * .26; }
    if (L.lashes) { const q = h(box(.044, .01, .02), dark); q.position.set(s * .04, .156, .1); q.rotation.z = s * .2; }
    if (L.glasses) h(new THREE.TorusGeometry(.027, .0045, 6, 18).translate(s * .037, .14, .108), dark);
  }
  if (L.glasses) h(box(.02, .005, .005, 0, .143, .111), dark);
  if (L.bird) { h(new THREE.ConeGeometry(.034, .2, 8).rotateX(Math.PI / 2 + .22).translate(0, .1, .18), mat('#d8a63c', { metalness: .5, roughness: .4 })); }
  else {
    h(L.goblin ? new THREE.ConeGeometry(.024, .13, 8).rotateX(Math.PI / 2 + .5).translate(0, .1, .14) : mergeGeometries([ball(.0165, 0, .1, .112, 1, .9, 1.05, 8, 6), new THREE.CylinderGeometry(.008, .013, .045, 8).rotateX(-.35).translate(0, .125, .106)].map(g => g.toNonIndexed())), skin);
    h(box(L.goblin ? .088 : .046, L.goblin ? .03 : .011, .014, 0, .058, .1), L.lashes ? mat('#c2183e') : mat('#5a1f1f'));
    if (L.goblin) { h(ball(.05, 0, .025, .055, 1, .7, 1.1), skin); for (const s of [-1, 1]) { const q = h(new THREE.ConeGeometry(.035, .2, 6).scale(1, 1, .4), skin); q.position.set(s * .16, .15, -.02); q.rotation.z = -s * 1.25; } }
  }
  if (L.beard) h(new THREE.SphereGeometry(.087, 18, 10, 0, Math.PI, 1.35, 1.1).scale(.99, 1, 1.09).translate(0, .082, .016), mat(L.hairCol, { transparent: true, opacity: .62, roughness: 1 }));
  if (L.tache) for (const s of [-1, 1]) { const q = h(new THREE.ConeGeometry(.014, .085, 8), hairM); q.position.set(s * .04, .082, .11); q.rotation.z = -s * 1.9 + (s > 0 ? 0 : 0); }
  const R = (() => { let s = 77; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const tufts = (n, th0, th1, r, len, m, flop = 1) => { const G = []; for (let i = 0; i < n; i++) { const a = R() * 6.28, t = th0 + (th1 - th0) * R(); if (t > .8 && Math.cos(a) > .25) continue; const g = new THREE.ConeGeometry(.026, len, 5).rotateX(Math.PI).translate(0, -len * .35, 0).rotateX(-(Math.PI / 2 - t) * .4 * flop); g.rotateY(a); G.push(g.translate(Math.sin(a) * Math.sin(t) * r, .14 + Math.cos(t) * r * 1.1, Math.cos(a) * Math.sin(t) * r)); } h(mergeGeometries(G), m); };
  const scalp = (r, th, tilt, m = hairM, sy = 1.12) => h(cap(r, th, tilt, .95, sy, 1.04).translate(0, .138, -.004), m);
  switch (L.hair) {
    case 'crop': scalp(.106, 1.5, -.42); break;
    case 'short': scalp(.112, 1.55, -.45); h(ball(.088, 0, .2, .026, 1.06, .62, 1.0), hairM); break;
    case 'slick': scalp(.108, 1.5, -.4); h(box(.004, .006, .12, .02, .256, .02), skin); break;
    case 'ketwig': { scalp(.105, 1.5, -.4, mat(L.hairCol, { transparent: true, opacity: .75 })); const G = []; for (let i = 0; i < 95; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * .098; G.push(new THREE.IcosahedronGeometry(.021 + R() * .012, 1).translate(Math.sin(a) * r * .95, .232 + .035 * (1 - (r / .1) ** 2) + R() * .025 - (Math.cos(a) * r > .06 ? .025 : 0), Math.cos(a) * r * 1.05 + .014)); } h(mergeGeometries(G), hairM); break; }
    case 'rollers': { scalp(.112, 1.6, -.4); const G = []; for (let r = 0; r < 4; r++) for (let i = -1; i <= 1; i++) { const t = -.75 + r * .62; G.push(new THREE.CylinderGeometry(.027, .027, .064, 12).rotateZ(Math.PI / 2).translate(i * .068, 0, 0).translate(0, .14 + Math.cos(t) * .13, -Math.sin(t) * .12 - .004)); } h(mergeGeometries(G), mat(L.roller, { roughness: .5 })); break; }
    case 'moptop': scalp(.126, 1.62, -.16, hairM, 1.06); h(new THREE.SphereGeometry(.118, 20, 8, .55, Math.PI - 1.1, .85, .55).scale(.98, 1.05, 1.02).translate(0, .132, .004), hairM); for (const s of [-1, 1]) h(ball(.03, s * .105, .1, .01, .5, 1.7, 1), hairM); h(ball(.09, 0, .08, -.05, 1.12, 1, .7), hairM); break;
    case 'blondmop': scalp(.122, 1.65, -.2, hairM, 1.08); tufts(150, .3, 1.75, .118, .13, hairM); h(mergeGeometries([-.06, -.03, 0, .03, .06].map((x, i) => new THREE.ConeGeometry(.022, .08, 5).rotateX(Math.PI).rotateZ(x * 4).translate(x, .185 + (i % 2) * .008, .1))), hairM); break;
    case 'bouffant': scalp(.12, 1.6, -.35); h(ball(.135, 0, .225, -.03, 1.02, .82, 1), hairM); h(ball(.09, 0, .1, -.075, 1.35, 1.1, .7), hairM); for (const s of [-1, 1]) h(ball(.04, s * .108, .11, .0, .6, 1.9, 1), hairM); h(ball(.07, .02, .235, .055, 1.25, .5, .8), hairM); break;
    case 'balding': h(new THREE.SphereGeometry(.109, 20, 8, Math.PI * .92, Math.PI * 1.16, 1.0, .85).scale(.98, 1.1, 1.04).translate(0, .138, -.002), mat(L.hairCol, { side: THREE.DoubleSide })); break;
    case 'braids': scalp(.109, 1.55, -.42); for (const x of [-.045, 0, .045]) { h(new THREE.TorusGeometry(.112, .012, 6, 16, 2.4).rotateY(-Math.PI / 2).rotateX(-.8).translate(x, .142, 0), mat('#a87c36')); for (let i = 0; i < 6; i++) h(ball(.02 - i * .0015, x * 1.3, .06 - i * .036, -.105 - i * .004, 1, 1.15, 1, 8, 6), hairM); } break;
    case 'wisps': tufts(16, .2, 1.3, .1, .17, hairM, -1); break;
    case 'crest': for (let i = 0; i < 6; i++) { const q = h(new THREE.ConeGeometry(.02, .2 - i * .012, 4), hairM); q.position.set(0, .275 - i * .035, -.03 - i * .022); q.rotation.x = -.7 - i * .26; } break;
  }
  if (L.hat === 'hard') { const y = mat('#ffd21f', { roughness: .3 }); h(cap(.134, 1.55, 0, 1, 1.02, 1.1).translate(0, .172, 0), y); h(new THREE.CylinderGeometry(.15, .15, .012, 24).scale(1, 1, 1.18).translate(0, .175, .018), y); h(box(.03, .02, .24, 0, .302, 0), y); }
  if (L.hat === 'flatcap') { const t = mat('#5b5346', { roughness: 1 }); h(ball(.138, 0, .222, .012, 1, .42, 1.15, 20, 10), t); h(new THREE.CylinderGeometry(.095, .105, .014, 20, 1, false, -1.2, 2.4).translate(0, .19, .072).rotateX(.04), mat('#4a4338')); h(ball(.012, 0, .28, .01), t); }

  if (L.bird) { // wings and tail
    const w = mat(L.topCol, { side: THREE.DoubleSide }), w2 = mat(L.trim, { side: THREE.DoubleSide });
    for (const [s, S] of [[1, 'L'], [-1, 'R']]) { const W = joint('wing' + S, j.chest, s * .1, .24, -.1, 'YXZ'); for (let i = 0; i < 9; i++) { const l = .95 - i * .065, q = add(W, new THREE.ConeGeometry(.075, l, 4).scale(1, 1, .16).rotateX(Math.PI).translate(0, -l / 2, 0), i % 2 ? w2 : w); q.position.set(s * (.03 + i * .012), 0, -.01 * i); q.rotation.z = s * (2.0 - i * .2); } }
    for (let i = -2; i <= 2; i++) { const q = add(j.hips, new THREE.ConeGeometry(.06, .5, 4).scale(1, 1, .2).rotateX(Math.PI).translate(0, -.25, 0), i % 2 ? w2 : w); q.position.set(i * .03, 0, -.1); q.rotation.set(.9, 0, i * .16); }
    for (let i = 0; i < 22; i++) { const a = (i % 7 - 3) * .4, y = .03 + (i / 7 | 0) * .085; const q = add(j.chest, new THREE.ConeGeometry(.045, .11, 4).scale(1, 1, .3).rotateX(Math.PI), i % 2 ? w2 : w); q.position.set(Math.sin(a) * .19 * b, y, Math.cos(a) * .127 * b); q.rotation.set(.15, a, 0); }
  }

  // --- held items ---
  const held = { bat: 'bat', handbag: 'bag', guitar: 'guitar' }[L.extra];
  if (held) { const it = makeItem(held); it.position.set(0, -.05, .01); j.haR.add(it); }
  if (L.extra === 'mic') { const it = makeItem('mic'); it.position.set(0, -.05, .06); j.haL.add(it); }
  let tape = null;
  if (L.extra === 'tape') { add(j.chest, new THREE.TorusGeometry(.11, .014, 6, 24).scale(1, 1.6, 1).rotateX(-.15).translate(0, .14, fz + .0), mat('#ffe14d')); tape = makeItem('tape'); tape.position.y = 1.1; tape.visible = false; body.add(tape); tape.scale.setScalar(2.4); }

  const keys = ['hips', 'spine', 'chest', 'head', 'shL', 'elL', 'shR', 'elR', 'legL', 'knL', 'ftL', 'legR', 'knR', 'ftR'];
  const cur = Object.fromEntries(keys.map(n => [n, [0, 0, 0]]));
  const rig = { root, body, j, look: L, tape, lift: 0, phase: Math.random() * 6, spin: 0, yaw: 0, clock: Math.random() * 9 };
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
    if (j.wingL) { const w = P.wing ?? (.25 + Math.sin(rig.clock * 2.2) * .12), c = j.wingL.rotation.y; j.wingL.rotation.set(0, c + (w - c) * a, 0); j.wingR.rotation.set(0, -(c + (w - c) * a), 0); }
  };
  rig.dispose = () => root.traverse(o => { o.geometry?.dispose(); if (o.material) [].concat(o.material).forEach(m => { m.map?.dispose(); m.dispose(); }); });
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
  stand: { hips: [0, 0, 0], spine: [.03, 0, 0], chest: [-.02, 0, 0], head: [0, 0, 0], shL: [.05, 0, .14], elL: [-.3, 0, 0], shR: [.05, 0, -.14], elR: [-.3, 0, 0], legL: [-.03, .1, .06], knL: [.05, 0, 0], legR: [.02, -.1, -.06], knR: [.05, 0, 0] },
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
