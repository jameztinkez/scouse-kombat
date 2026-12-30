// Sculpts characters as signed distance fields and turns them into skinned meshes.
// Pure maths with no three.js, so it runs in a worker and in the tests.
// Bind pose: arms out by ARM radians, legs apart by LEG. Units are metres, facing +z, left is +x.

export const ARM = .72, LEG = .11;
export const BONES = ['hips', 'spine', 'chest', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'legL', 'knL', 'ftL', 'legR', 'knR', 'ftR'];
const sq = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max, sin = Math.sin, cos = Math.cos;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const smin = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? min(a, b) - h * h / k * .25 : min(a, b); };
const smax = (a, b, k) => { const h = k - abs(a - b); return h > 0 ? max(a, b) + h * h / k * .25 : max(a, b); };
const ell = (x, y, z, cx, cy, cz, a, b, c) => { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / c; const k = sq(x * x + y * y + z * z); if (k < 1e-5) return -min(a, b, c); x /= a; y /= b; z /= c; return k * (k - 1) / sq(x * x + y * y + z * z); };
const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), dx = px - ux * t, dy = py - uy * t, dz = pz - uz * t; return sq(dx * dx + dy * dy + dz * dz) - ra - (rb - ra) * t; };
const h3 = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647 ^ 0x5bd1e995) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); x -= i; y -= j; z -= k; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z); const l = c => mix(mix(h3(i, j, k + c), h3(i + 1, j, k + c), x), mix(h3(i, j + 1, k + c), h3(i + 1, j + 1, k + c), x), y); return mix(l(0), l(1), z) * 2 - 1; }

// Joint positions, shared with the animated rig.
export function frame(L) {
  const b = L.build || 1, f = L.female ? 1 : 0;
  return { b, f, sw: (.178 - f * .026) * (.5 + b * .5), lw: .09 * (.6 + b * .4) + f * .004, hips: .96, spine: 1.05, chest: 1.2, head: 1.545, sh: 1.438, leg: .93, ua: .27, fa: .25, th: .43, sn: .42 };
}
// Face landmarks, shared with the face painter.
export function faceOf(L) { return { ex: .0315, ey: .133, mouth: .068, brow: .1535, hl: .2, jaw: 1, chin: 1, nose: 1, noseLen: 1, cheek: 0, lips: 1, eye: 1, brows: 1, age: 0, wide: 1, ...(L.female ? { jaw: .86, chin: .9, nose: .86, lips: 1.25, eye: 1.1, brows: .7 } : {}), ...L.face }; }

function anatomy(L) {
  const F = frame(L), { b, f } = F, m = L.muscle ?? (f ? .9 : 1), fat = L.fat ?? 0, wx = .5 + .5 * b, dz = .62 + .38 * b;
  const Sx = F.sw, ca = cos(ARM), sa = sin(ARM), cl = cos(LEG), sl = sin(LEG), am = (.45 + .55 * b) * (f ? .82 : 1), lm = (.5 + .5 * b) * (f ? .98 : 1);
  // limb-local coordinates: x outwards, -y down the limb
  const arm = (x, y) => { const px = abs(x) - Sx, py = y - F.sh; return [px * ca + py * sa, -px * sa + py * ca]; };
  const legL = (x, y) => { const px = abs(x) - F.lw, py = y - F.leg; return [px * cl + py * sl, -px * sl + py * cl]; };
  const torso = (x, y, z, grow = 0) => {
    const ax = abs(x); let d = ell(ax, y, z, 0, 1.31, -.008, (.158 - f * .012) * wx, .2, .112 * dz);
    d = smin(d, ell(ax, y, z, 0, 1.1, .002 + fat * .035, (.13 - f * .012 + fat * .045) * wx, .17, (.092 + fat * .06) * dz), .07);
    d = smin(d, ell(ax, y, z, 0, .975, -.006, (.148 + f * .012 + fat * .02) * wx, .11, (.108 + fat * .02) * dz), .06);
    d = smin(d, ell(ax, y, z, .07 * wx, .925, -.05, .078 * wx, .083, .074 * dz), .04);
    d = smin(d, ell(ax, y, z, .108 * wx, 1.3, -.035, .06 * wx * m, .13, .068 * dz), .05);
    d = smin(d, ell(ax, y, z, .132 * wx, 1.412, -.005, .066 * wx, .048, .06 * dz), .06);
    d = smin(d, cap(ax, y, z, .025, 1.535, -.022, .135 * wx, 1.443, -.016, .032 * m * wx, .027), .055);
    if (f) d = smin(d, ell(ax, y, z, .068, 1.335, .062 * dz + .008, .064, .066, .056), .035);
    else d = smin(d, ell(ax, y, z, .074 * wx, 1.36, .058 * dz, .084 * wx, .058, .046 * m), .028);
    d = smin(d, cap(ax, y, z, 0, 1.46, -.014, 0, 1.6, .006, (.054 - f * .011) * (.55 + .45 * b), (.051 - f * .01) * (.55 + .45 * b)), .035);
    return d - grow;
  };
  const cut = (x, y, z) => { // muscle definition for bare torsos
    const ax = abs(x); let c = 0; if (z > 0 && !f) { c += .0045 * Math.exp(-((ax / .006) ** 2)) * ss(1.0, 1.05, y) * (1 - ss(1.38, 1.42, y)); for (const yy of [1.075, 1.135, 1.195]) c += .0035 * Math.exp(-(((y - yy) / .007) ** 2)) * (1 - ss(.05, .075, ax)); c += .003 * Math.exp(-(((ax - .078) / .008) ** 2)) * ss(1.0, 1.05, y) * (1 - ss(1.2, 1.26, y)); c += .003 * Math.exp(-(((y - 1.3 - ax * .12) / .008) ** 2)) * (1 - ss(.12, .16, ax)); }
    if (z < 0) c += .006 * Math.exp(-((ax / .01) ** 2)) * ss(.98, 1.05, y) * (1 - ss(1.4, 1.48, y)); return c * m * (1 - fat) * 1.35;
  };
  const upperArm = (u, v, z) => { const k = am * (.55 + .45 * m); let d = cap(u, v, z, 0, 0, 0, 0, -.27, 0, .037 * am, .034 * am); d = smin(d, ell(u, v, z, .002, -.052, 0, .051 * k, .085, .054 * k), .03); d = smin(d, ell(u, v, z, -.002, -.155, .017 * am, .035 * k, .082, .034 * k), .02); return smin(d, ell(u, v, z, 0, -.14, -.018 * am, .036 * k, .1, .034 * k), .02); };
  const foreArm = (u, v, z) => { const k = am * (.6 + .4 * m); let d = cap(u, v, z, 0, -.27, 0, 0, -.52, 0, .034 * am, .0235 * (.6 + .4 * am)); d = smin(d, ell(u, v, z, .005, -.34, .003, .042 * k, .085, .038 * k), .025); return smin(d, ell(u, v, z, 0, -.275, -.014, .028 * am, .03, .026 * am), .015); };
  const hq = (L.goblin ? 1.2 : f ? .86 : 1) * (.75 + .25 * b);
  const hand = (u, v, z) => { // a closed fist
    u /= hq; v = (v + .52) / hq; z /= hq; let d = ell(u, v, z, .002, -.045, 0, .021, .05, .043); d = smin(d, cap(u, v, z, 0, .01, 0, 0, -.03, 0, .025, .026), .02);
    for (let i = 0; i < 4; i++) { const zz = .031 - i * .0205, e = i === 3 ? .003 : 0; let g = cap(u, v, z, .012, -.076 + e, zz, -.018, -.097 + e, zz, .0118 - e * .5, .011 - e * .5); g = smin(g, cap(u, v, z, -.018, -.097 + e, zz, -.034, -.074 + e, zz, .0105 - e * .5, .0095), .004); d = smin(d, g, .005); }
    let t = cap(u, v, z, -.004, -.02, .034, -.022, -.052, .048, .014, .012); t = smin(t, cap(u, v, z, -.022, -.052, .048, -.043, -.077, .024, .0115, .0095), .005); return smin(d, t, .007) * hq;
  };
  const thigh = (u, v, z) => { const k = lm * (.6 + .4 * m); let d = cap(u, v, z, 0, 0, 0, 0, -.43, 0, (.071 + f * .004 + fat * .01) * lm, .047 * lm); d = smin(d, ell(u, v, z, .006, -.17, .022, .064 * k, .17, .056 * k), .03); d = smin(d, ell(u, v, z, -.002, -.2, -.026, .053 * k, .16, .05 * k), .03); return smin(d, ell(u, v, z, 0, -.425, .016, .041 * lm, .045, .038 * lm), .02); };
  const shin = (u, v, z) => { const k = lm * (.6 + .4 * m); const d = cap(u, v, z, 0, -.43, .002, 0, -.85, -.006, .042 * lm, .029 * (.6 + .4 * lm)); return smin(d, ell(u, v, z, .002, -.55, -.026, .045 * k, .11, .043 * k), .03); };
  const arms = (x, y, z, to = 9) => { const [u, v] = arm(x, y); let d = upperArm(u, v, z); if (to > .27) d = smin(d, foreArm(u, v, z), .02); return d; };
  const legs = (x, y, z) => { const [u, v] = legL(x, y); return smin(thigh(u, v, z), shin(u, v, z), .02); };
  const body = (x, y, z) => { let d = torso(x, y, z); d = smin(d, arms(x, y, z), .035); return smin(d, legs(x, y, z), .035); };
  const foot = (x, y, z) => { const [, v] = legL(x, y); const ay = F.leg - (F.th + F.sn) * cl, axx = F.lw + (F.th + F.sn) * sl; return [abs(x) - axx, y - ay, z, v]; };
  return { F, b, f, m, fat, wx, dz, am, lm, arm, legL, torso, cut, arms, legs, body, hand, foot, foreArm, upperArm, thigh, shin };
}

// How far forward the chest is at (x, y), for hanging chains and pearls on.
export function chest(L) { const A = anatomy(L), t = { suit: .02, robe: .024, sheepskin: .012, dress: .012, sequin: .012, singlet: .01 }[L.top] || .008; return (x, y) => { let z = .3; for (let i = 0; i < 40; i++) { const d = A.torso(x, y, z) - t; if (d < .001 || z < -.02) break; z -= d * .8; } return z; }; }

// ---------- head ----------
function headSDF(L) {
  const P = faceOf(L), w = P.wide, age = P.age, g = L.goblin, j = P.jaw;
  if (L.bird) return (x, y, z) => { const ax = abs(x); let d = ell(x, y, z, 0, .16, -.01, .07, .078, .088); d = smin(d, ell(x, y, z, 0, .11, .012, .055, .07, .062), .04); d = smin(d, cap(ax, y, z, .03, .172, .06, .012, .165, .088, .016, .01), .02); d = smax(d, -ell(ax, y, z, .042, .15, .083, .016, .013, .02), .012); d = smin(d, ell(ax, y, z, .04, .15, .06, .015, .015, .015), .004); return smin(d, cap(x, y, z, 0, .02, -.012, 0, .1, -.01, .058, .055), .05); };
  return (x, y, z) => {
    const ax = abs(x); let d = ell(ax, y, z, 0, .162, -.014, .0755 * w, .086, .095);
    d = smin(d, ell(ax, y, z, 0, .108, .026, .058 * w + P.cheek * .006, .078, .06), .035);
    d = smin(d, cap(ax, y, z, .05 * w * j, .078, -.002, .016 * j, .033, .062, .019 * j, .017 * P.chin), .032);
    d = smin(d, ell(ax, y, z, 0, .031, .066, .019 * j * P.chin, .015 * P.chin, .016), .016);
    d = smin(d, ell(ax, y, z, .043 * w, .105, .05, .02 + P.cheek * .008, .018 + P.cheek * .008, .02), .025);
    d = smin(d, cap(ax, y, z, .006, .153, .08, .042, .155, .064, .011 * (L.female ? .8 : 1.05), .009), .018);
    d = smax(d, -ell(ax, y, z, P.ex, P.ey, .101, .02, .013 * P.eye, .019), .014);
    d = smin(d, ell(ax, y, z, P.ex, P.ey, .0715, .0155, .0125 * P.eye, .0135), .005);
    d = smin(d, cap(ax, y, z, P.ex - .014, P.ey + .0095 * P.eye, .083, P.ex + .015, P.ey + .008 * P.eye, .077, .0028, .0024), .005); // upper lid
    const n = P.nose, nl = .012 * (P.noseLen - 1);
    d = smin(d, cap(x, y, z, 0, .145, .082, 0, .108 - nl * .5, .1 + nl * 1.6, .0062 * n, .0095 * n), .013);
    d = smin(d, ell(x, y, z, 0, .1 - nl, .1035 + nl * 2, .0118 * n, .0098 * n, .0115 * n), .008);
    d = smin(d, ell(ax, y, z, .0125 * n, .0985 - nl, .0925 + nl, .0072 * n, .0078 * n, .0105 * n), .006);
    d = smax(d, -ell(ax, y, z, .0068 * n, .0905 - nl, .101 + nl * 1.6, .0032 * n, .0036, .0055), .004);
    if (g) { d = smin(d, cap(x, y, z, 0, .112, .1, 0, .078, .165, .013, .006), .012); d = smax(d, -ell(x, y, z, 0, .058, .092, .03, .009, .02), .006); }
    else {
      d = smin(d, ell(ax, y, z, .007, P.mouth + .0052, .087, .0165, .0052 * P.lips, .0092), .006); d = smin(d, ell(x, y, z, 0, P.mouth - .0058, .0855, .0185, .0062 * P.lips, .0095), .006);
      d = smax(d, -cap(ax, y, z, 0, P.mouth, .0985, .0225, P.mouth - .0008, .0855, .0016, .001), .003);
      d = smax(d, -cap(ax, y, z, .019, .093, .087, .031, .066, .0765, .0024 * (.4 + age), .0016), .008 + .004 * age); // smile lines
    }
    if (age > .4) d = smin(d, ell(ax, y, z, .036, .05, .045, .014, .014, .016), .02);
    const ex = g ? .1 : .078 * w; let e = ell(ax, y, z, ex + (y - .12) * .1, g ? .15 : .124, -.006 - (y - .124) * .22, g ? .05 : .0075, g ? .024 : .031, g ? .012 : .0185);
    if (g) e = smin(e, cap(ax, y, z, .08, .14, -.004, .185, .2, -.03, .02, .003), .02); else e = smax(e, -ell(ax, y, z, ex + .0085, .126, -.002, .006, .019, .0105), .004);
    d = smin(d, e, .005);
    return smin(d, cap(x, y, z, 0, .0, -.014, 0, .09, -.02, .05 * (L.female ? .8 : 1) * (.55 + .45 * (L.build || 1)), .054 * (L.female ? .88 : 1)), .025);
  };
}

function hairSDF(L) {
  const P = faceOf(L), w = P.wide, hl = P.hl, strands = (x, y, z, n, a, s = 7) => a * noise(Math.atan2(x, z + .02) * n, y * s, 3.3);
  const shell = (x, y, z, t) => ell(x, y, z, 0, .162, -.014, .0755 * w + t, .086 + t, .095 + t);
  const line = (z, front, side, nape) => z > .055 ? front : z > .012 ? mix(side, front, ss(.012, .055, z)) : z > -.03 ? side : mix(nape, side, ss(-.075, -.03, z));
  const above = (d, y, z, front = hl, side = .135, nape = .055) => smax(d, (line(z, front, side, nape) - y) * .7, .007);
  switch (L.hair) {
    case 'crop': return (x, y, z) => above(shell(x, y, z, .0035), y, z) - .0006 * noise(x * 420, y * 420, z * 420);
    case 'short': return (x, y, z) => { let d = above(shell(x, y, z, .006), y, z, hl - .002); d = smin(d, ell(x, y, z, .006, .236, .014, .062, .027, .078), .022); return d - strands(x, y, z, 34, .0028) - .002 * noise(x * 160, y * 60, z * 60); };
    case 'slick': return (x, y, z) => { const d = above(shell(x, y, z, .007), y, z, hl + .004); return smax(d, -cap(x, y, z, .028, .25, .07, .03, .262, -.05, .0035, .0025), .004) - .0012 * noise(x * 330, y * 30, z * 24); };
    case 'mullet': return (x, y, z) => { let d = above(shell(x, y, z, .009), y, z, hl - .012, .12, .02); d = smin(d, ell(x, y, z, 0, .236, .02, .064, .03, .076), .024); const r = .066 + .012 * sin((y + .1) * 22); d = smin(d, ell(x, y, z, 0, .035, -.082, r, .125, .034), .03); d = smin(d, ell(abs(x), y, z, .03, .195, .083, .03, .02, .012), .012); return d - strands(x, y, z, 30, .0045, 9) - .002 * noise(x * 150, y * 30, z * 80); };
    case 'quiff': return (x, y, z) => { let d = above(shell(x, y, z, .0035), y, z, hl, .13, .06); const lean = z - (y - .24) * .22; let q = ell(x, y, lean, 0, .262, .008, .079 * w, .078, .096); q = smin(q, ell(x, y, lean, 0, .292, .056, .074 * w, .048, .05), .04); q = smax(q, y - .336 + abs(x) * .2, .025); d = smin(d, q, .03); return d - .0032 * noise(x * 170, y * 14, lean * 12) - .0014 * noise(x * 420, y * 30, lean * 30); };
    case 'fringe': return (x, y, z) => { // long, straight and dark, straight into the eyes
      const ax = abs(x); let d = smax(shell(x, y, z, .0135), (line(z, .1475 + .002 * sin(x * 300), .06, .0) - y) * .8, .006); let s = ell(ax, y, z, .079 - max(0, .06 - y) * .06, .045, .004, .02, .165, .043); s = smax(s, -.115 - y, .012); let k = ell(x, y, z, 0, .02, -.062, .088, .19, .044); k = smax(k, -.125 - y, .012); d = smin(d, smin(s, k, .03), .02); return d - strands(x, y, z, 42, .003, 3) - .0012 * noise(x * 420, y * 12, z * 200); };
    case 'waves': return (x, y, z) => { const wv = sin(y * 58 + (x > 0 ? 0 : 1.3)) * .0065, ax = abs(x) - wv; let d = smax(shell(x, y, z, .015), (line(z, .163 - x * .12, .07, .0) - y) * .8, .008); d = smin(d, ell(x, y, z, .012, .238, .008, .07, .034, .085), .025); let s = ell(ax, y, z, .087, .055, .002, .026, .125, .042); s = smax(s, -.066 - y, .02); const k = smax(ell(x + wv, y, z - wv, 0, .04, -.062, .093, .145, .046), -.072 - y, .02); d = smin(d, smin(s, k, .035), .024); return d - strands(x, y, z, 26, .0045, 8); };
    case 'moptop': return (x, y, z) => { const d = smax(shell(x, y, z, .017), (line(z, .1545, .09, .04) - y) * .8, .008); return d - strands(x, y, z, 36, .0032, 4); };
    case 'blondmop': return (x, y, z) => { let d = smax(shell(x, y, z, .02), (line(z, .163 + .01 * noise(x * 60, 1, 1), .075 + .012 * noise(z * 60, x * 9, 2), .02) - y) * .7, .01); d = smin(d, ell(x, y, z, -.01, .246, .0, .074, .034, .082), .02); return d - strands(x, y, z, 15, .011, 11) - strands(x, y, z, 40, .0035, 14); };
    case 'bouffant': return (x, y, z) => { const ax = abs(x); let d = smax(shell(x, y, z, .02), (line(z, hl - .025, .08, .02) - y) * .7, .01); d = smin(d, ell(x, y, z, 0, .24, -.024, .102, .076, .1), .035); d = smin(d, ell(x, y, z, .016, .232, .058, .062, .03, .04), .02); d = smin(d, ell(ax, y, z, .092, .095, -.004, .02, .05, .036), .02); d = smin(d, ell(ax, y, z, .101, .055, .012, .013, .014, .022), .014); return d - .0028 * noise(x * 90, y * 30, z * 30) - strands(x, y, z, 34, .002, 5); };
    case 'balding': return (x, y, z) => smax(smax(above(shell(x, y, z, .0055), y, z, .3, .125, .05), y - .192 + z * .2, .01), z - .045, .008) - strands(x, y, z, 40, .0018, 20);
    case 'braids': return (x, y, z) => { let d = above(shell(x, y, z, .0055), y, z) + .0028 * cos(x * 330) * (1 - ss(.03, .08, z) * .75); d = smin(d, .5 * (cap(x, y, z, 0, .13, -.11, 0, .06, -.128, .024, .022)), .02); const t = clamp((.07 - y) / .22, 0, 1); d = smin(d, cap(x, y, z, sin(y * 90) * .004, .07, -.125, 0, -.15, -.13, .021, .012) - .004 * sin(y * 210 + (x > 0 ? 1.6 : 0)) * (1 - t * .5), .01); return d - .001 * noise(x * 300, y * 60, z * 300); };
    case 'wisps': return (x, y, z) => { let d = 1; for (let i = 0; i < 9; i++) { const a = -1.1 + i * .275, sx = sin(a) * .055, sy = .222 + cos(a) * .022; d = min(d, cap(x, y, z, sx, sy, -.02 + (i % 3) * .012, sx * 2.1, sy + .05 + (i % 2) * .025, -.06 - (i % 3) * .02, .0052, .0012)); } return d; };
    case 'crest': return (x, y, z) => { let d = 1; for (let i = 0; i < 6; i++) { const a = .25 + i * .33; d = min(d, cap(x, y, z, 0, .15 + cos(a) * .075, -.01 - sin(a) * .08, 0, .15 + cos(a) * (.2 - i * .008), -.02 - sin(a) * (.21 - i * .008), .013, .002)); } return d; };
  }
  return null;
}

// ---------- clothes ----------
// Each layer: { mat, d(x,y,z), box:[x,y0,y1,z0,z1], cell, bone? }. Outer layers hide what is under them.
function layers(L) {
  const A = anatomy(L), { F, f, wx, dz, arm, legL, torso, arms, legs, am, lm } = A, out = [], add = (mat, d, box, cell = .0105, o = {}) => out.push({ mat, d, box, cell, ...o });
  const HY = F.head, hz = .005, T = L.top, G = L.legs;
  const folds = (x, y, z, a) => { const [, v] = arm(x, y), ax = abs(x); const el = Math.exp(-(((v + .27) / .07) ** 2)) * (ax > F.sw ? 1 : 0), wa = Math.exp(-(((y - 1.05) / .07) ** 2)); return a * 1.35 * ((.4 + el * 1.2 + wa * .9) * noise(x * 16 + y * 9, y * 34 - ax * 26, z * 13) + .3 * noise(x * 40, y * 60, z * 40) * (el + wa * .5)); };
  // torso + sleeves: t thickness, s sleeve length, hem and neck heights, loose = how much it hangs off the body
  const garment = (t, s, hem, neck, loose = 0, fold = .004) => (x, y, z) => {
    const ax = abs(x), [u, v] = arm(x, y); let d = torso(x, y, z);
    if (loose) d = smin(d, ell(ax, y, z, 0, 1.12, .0 + A.fat * .02, (.15 + A.fat * .03) * wx, .26, (.104 + A.fat * .045) * dz), .09) - loose * .3;
    if (s > 0) { let a = smin(A.upperArm(u, v, z), A.foreArm(u, v, z), .03); if (loose) a = smin(a, cap(u, v, z, 0, 0, 0, 0, -.52, 0, .05 * am, .036 * am), .04) - loose * .25; a = smax(a, -s - v, .006); d = smin(d, a, .045); }
    else d = smax(d, ax - F.sw * .84 + (y - 1.3) * .1, .012);
    d -= t + folds(x, y, z, fold); d = smax(d, hem - y, .006); if (neck > 1.55) return smax(d, y - neck, .007); const yy = y + max(z, 0) * .55 - (z < 0 ? .012 : 0), hole = .066 * (.5 + .5 * A.b) + (yy - neck) * .75; return smax(d, (hole - sq(x * x * .9 + (z + .006) ** 2)) * .8, .006);
  };
  const collar = (h, t, r = .062, open = 0) => (x, y, z) => { const k = sq(x * x * .92 + (z + .008) ** 2 * 1.05), rr = r * (.55 + .45 * A.b) + (y - 1.5) * .12; let d = max(abs(k - rr) - t, abs(y - 1.518 - h / 2 + z * .28) - h / 2) - .003; if (open) d = smax(d, z > 0 ? open - abs(x) : -1, .006); return d; };
  const TB = [.66, .84, 1.6, -.2, .24], front = (x, z) => z > 0 ? abs(x) : 9;
  // a shaped patch laid on top of another surface: lapels, ties, pockets, trim
  const patch = (base, lift, region) => (x, y, z) => smax(base(x, y, z) - lift, region(x, y, z), .004);
  const strip = (hw, y0, y1, taper = 0) => (x, y, z) => max(front(x, z) - hw - (y1 - y) * taper, y0 - y, y - y1);

  // --- skin ---
  const boxing = L.gloves && !L.mma, bareTop = T === 'bare', head = headSDF(L);
  add('skin', (x, y, z) => { let d = torso(x, y, z); if (bareTop) d += A.cut(x, y, z); d = smin(d, arms(x, y, z), .035); d = smin(d, legs(x, y, z), .035); if (!boxing) { const [u, v] = arm(x, y); d = smin(d, A.hand(u, v, z), .012); } return d; }, [.68, .06, 1.6, -.2, .22], .0092);
  add('head', (x, y, z) => head(x, y - HY, z - hz), [.24, HY - .035, HY + .27, -.14, .2], .0031, { bone: 'head' });
  if (L.bird) add('beak', (x, y, z) => { y -= HY; let d = cap(x, y, z, 0, .125, .075, 0, .085, .185, .026, .004); d = smax(d, -cap(abs(x), y, z, 0, .1, .1, .03, .102, .06, .0022, .002), .003); return d; }, [.05, HY + .05, HY + .17, .03, .2], .0035, { bone: 'head' });

  // --- feet ---
  const shoe = (x, y, z, o = 0, tall = 0) => { const [u, w] = A.foot(x, y, z), q = L.goblin ? 1.2 : f ? .9 : 1; let d = ell(u, w, z, 0, -.03, -.026, .036, .046, .046); d = smin(d, ell(u, w, z, .001, -.034, .04 * q, .037, .034, .07 * q), .03); d = smin(d, ell(u, w, z, .003, -.05, .108 * q, .043, .025, .056 * q), .03); { const [lu, lv] = legL(x, y); d = smin(d, cap(lu, lv, z, 0, -.855, tall ? -.004 : -.012, 0, -.81 + tall, -.008, tall ? .041 : .035, .04 + tall * .17), .03); } return smax(d - o, -.07 - w, .006); };
  if (L.shoe === 'bare') add('skin', (x, y, z) => { const [u, w] = A.foot(x, y, z); let d = shoe(x, y, z, -.004); const q = L.goblin ? 1.2 : f ? .9 : 1; for (let i = 0; i < 5; i++) d = smin(d, ell(u, w, z, -.028 + i * .0145, -.06, (.155 - i * .009 - (i === 0 ? 0 : .003)) * q, i ? .0085 : .0125, i ? .009 : .012, .017), .006); return d; }, [.3, -.02, .12, -.09, .22], .0062);
  else if (G === 'bird') add('claw', (x, y, z) => { const [u, w] = A.foot(x, y, z); let d = cap(u, w, z, 0, .05, 0, 0, -.035, 0, .024, .022); for (const a of [-.55, 0, .55]) { d = smin(d, cap(u, w, z, 0, -.045, .01, sin(a) * .11, -.058, .02 + cos(a) * .11, .016, .011), .012); d = smin(d, cap(u, w, z, sin(a) * .11, -.056, .02 + cos(a) * .11, sin(a) * .145, -.072, .02 + cos(a) * .15, .009, .002), .004); } return smin(d, cap(u, w, z, 0, -.045, 0, 0, -.066, -.07, .013, .004), .01); }, [.36, -.02, .2, -.1, .22], .0065);
  else { const tall = L.boots && !/jeans|trousers/.test(G) ? .09 : 0; add('shoe', (x, y, z) => shoe(x, y, z, .001, tall), [.3, -.02, .25, -.1, .21], .0062); add('sole', (x, y, z) => { const [, w] = A.foot(x, y, z); return smax(shoe(x, y + (-.052 - w), z, .006), abs(w + .067) - (L.boots ? .013 : .011), .004); }, [.3, -.03, .06, -.11, .22], .0062); if (!L.boots) add('lace', patch((x, y, z) => shoe(x, y, z, .001), .0035, (x, y, z) => { const [u, w] = A.foot(x, y, z); return max(abs(u) - .016, .028 - z, z - .082, .0035 - abs(((z * 1000) % 13) / 1000 - .0065) - .001, -.045 - w); }), [.26, .0, .12, .01, .1], .0042); }

  // --- legs ---
  const trouser = (t, hemR, end, fold) => (x, y, z) => { const [u, v] = legL(x, y), ax = abs(x); let l = legs(x, y, z) - t; l = smin(l, cap(u, v, z, 0, -.05, 0, 0, -.86, -.004, .078 * lm + t * .6, hemR), .03); let p = smin(ell(ax, y, z, 0, .985, 0, (.153 + A.f * .012 + A.fat * .025) * wx + t * .4, .1, (.108 + A.fat * .03) * dz + t * .4), ell(ax, y, z, .068 * wx, .925, -.048, .08 * wx, .085, .076 * dz + t * .3), .04); let d = smin(smin(p, ell(ax, y, z, 0, .94, -.004, .125 * wx + t * .5, .098, .1 * dz + t * .5), .03), l, .05); const kn = Math.exp(-(((v + .43) / .08) ** 2)), an = Math.exp(-(((v + .8) / .07) ** 2)); d -= fold * ((.3 + kn + an * 1.6) * noise(x * 14, y * (an > .3 ? 52 : 30) + ax * 10, z * 12) + .25 * noise(x * 40, y * 50, z * 40)); d = smax(d, end - y, .005); return smax(d, y - 1.045, .006); };
  const LB = [.36, .03, 1.07, -.2, .2];
  if (G === 'jeans') add('legs', trouser(.007, .042 * lm + .004, .055, .0035), LB); else if (G === 'skinny') add('legs', trouser(.0045, .034 * lm, L.boots ? .125 : .06, .0022), LB);
  else if (G === 'joggers' || G === 'cargo') { add('legs', trouser(.013, .05 * lm, .055, .0055), LB); if (G === 'cargo') add('legs', (x, y, z) => { const [u, v] = legL(x, y); return max(abs(u - .092 * lm) - .012, abs(v + .27) - .075, abs(z) - .06) - .006; }, [.34, .5, .78, -.1, .1]); }
  else if (G === 'trousers') add('legs', trouser(.012, .061 * lm, .045, .0032), LB);
  else if (G === 'tights') add('legs', (x, y, z) => smax(smin(torso(x, y, z), legs(x, y, z), .035) - .003, max(y - 1.06, .04 - y), .004), LB);
  else if (G === 'bird') { add('legs', (x, y, z) => { const [, v] = legL(x, y); return smax(smin(torso(x, y, z), legs(x, y, z), .04) - .008 - .006 * abs(sin(v * 70 + noise(x * 30, y * 30, z * 30) * 2)), max(y - 1.1, .46 - y), .02); }, LB); add('claw', (x, y, z) => { const [u, v] = legL(x, y); return smax(cap(u, v, z, 0, -.4, 0, 0, -.85, 0, .036, .026) - .0025 * abs(sin(v * 160)), y - .52, .01); }, [.3, .06, .54, -.08, .08], .0075); }
  else if (G === 'shorts') { const len = L.top === 'crop' ? .27 : .31; add('legs', (x, y, z) => { const [u, v] = legL(x, y), ax = abs(x); let l = smin(legs(x, y, z) - .012, cap(u, v, z, 0, -.04, 0, .004, -.4, 0, .088 * lm, .108 * lm), .03); l = smax(l, -len - v, .005); const p = ell(ax, y, z, 0, .985, 0, (.158 + A.f * .01 + A.fat * .02) * wx, .1, (.114 + A.fat * .03) * dz); let d = smin(smin(p, ell(ax, y, z, 0, .925, -.004, .135 * wx, .1, .112 * dz), .03), smin(l, ell(ax, y, z, .068 * wx, .925, -.048, .084 * wx, .085, .082 * dz), .04), .045); d -= .005 * noise(x * 26, y * 9, z * 26); return smax(d, y - 1.05, .006); }, [.34, .52, 1.08, -.22, .2]); add('trim', (x, y, z) => max(torso(x, y, z) - .016, abs(y - 1.032) - .02) - .002, [.24, .98, 1.08, -.2, .2]); }
  if (L.socks) add('sock', (x, y, z) => { const [u, v] = legL(x, y); return smax(A.shin(u, v, z) - .005 - (abs(v + .505) < .018 ? .003 : 0), max(v + .485, .05 - y), .004); }, [.3, .04, .48, -.12, .1], .0085);
  if (L.belt && /singlet|bare|crop/.test(T)) add('belt', (x, y, z) => max(smin(torso(x, y, z), ell(x, y, z, 0, .985, 0, .153 * wx, .1, .108 * dz), .03) - .017, abs(y - 1.03) - .019) - .001, [.24, .99, 1.07, -.2, .2], .0085);

  // --- tops ---
  const wrist = .505, hipHem = .945;
  switch (T) {
    case 'tee': add('top', garment(.007, .17, hipHem, 1.515, .006, .0042), TB); break;
    case 'kit': add('top', garment(.011, .2, .93, 1.52, .02, .0055), TB); add('trim', collar(.012, .006, .066), [.13, 1.46, 1.58, -.12, .12], .007); break;
    case 'henley': add('top', garment(.0055, .36, hipHem, 1.515, .003, .0038), TB); break;
    case 'knit': add('top', garment(.016, wrist, .9, 1.53, .02, .006), TB); add('top', collar(.07, .013, .064), [.14, 1.46, 1.64, -.13, .13], .007); break;
    case 'check': add('shirt', garment(.005, 0, 1.2, 1.515, 0, .001), TB); { const g = garment(.013, .3, .9, 1.52, .018, .006), v = (x, y, z) => (y - 1.36) * .5 - front(x, z); add('top', (x, y, z) => smax(g(x, y, z), v(x, y, z), .005), TB); add('top', collar(.034, .007, .069, .03), [.15, 1.46, 1.6, -.13, .13], .007); add('top', (x, y, z) => { const [u, w] = arm(x, y); return max(abs(sq(u * u + z * z) - .056 * am) - .011, abs(w + .29) - .026) - .003; }, [.56, 1.08, 1.4, -.1, .1], .008); } break;
    case 'denim': case 'sequin': case 'jacket': {
      const t = T === 'jacket' ? .014 : .015, g = garment(t, wrist, T === 'jacket' ? .92 : .95, 1.525, .018, T === 'sequin' ? .004 : .0062);
      if (T === 'jacket') add('top', g, TB); else { add('shirt', garment(.006, .1, .94, 1.51, .004, .003), TB); const gap = (x, y, z) => .032 + (y - 1.0) * .075 - front(x, z); add('top', (x, y, z) => smax(g(x, y, z), gap(x, y, z), .006), TB); }
      add('top', collar(.045, .008, .07, T === 'jacket' ? .008 : .042), [.16, 1.45, 1.62, -.14, .14], .007);
      if (T !== 'sequin') { add('top', (x, y, z) => { const [u, w] = arm(x, y); return max(abs(sq(u * u + z * z) - .039 * am) - .008, abs(w + .492) - .017) - .003; }, [.62, .95, 1.2, -.09, .09], .0075); add('top', (x, y, z) => max(garment(t + .003, 0, .9, 1.5, .018, 0)(x, y, z), abs(y - .945) - .024, T === 'denim' ? .03 - front(x, z) : -1) - .002, [.26, .9, .99, -.2, .22], .0085); }
      break;
    }
    case 'suit': case 'robe': case 'sheepskin': {
      const fleece = T === 'sheepskin', sh = garment(.006, 0, .96, 1.52, .003, .0015); add('shirt', sh, TB); add('shirt', collar(.032, .005, .06, .012), [.13, 1.46, 1.6, -.12, .12], .0065);
      if (!fleece) add('tie', patch(sh, .008, (x, y, z) => max(strip(.017, 1.04, 1.475, .045)(x, y, z), -9)), [.09, 1.0, 1.5, .03, .24], .0065); else add('tie', patch(sh, .006, (x, y, z) => max(front(x, z) - .05, 1.38 - y, y - 1.52)), [.09, 1.35, 1.55, .0, .2], .0065);
      const j = garment(fleece ? .024 : .015, wrist - .008, fleece ? .7 : .84, 1.53, fleece ? .03 : .015, fleece ? .007 : .0034), vee = (x, y, z) => (y > 1.13 ? (y - 1.13) * (fleece ? .19 : .235) : -(1.13 - y) * -.1) + (fleece ? .022 : 0) - front(x, z);
      const long = T === 'robe' ? .3 : fleece ? .62 : .8, hang = (x, y, z) => { const r = y < 1.0 ? (1 - y) : 0, fl = T === 'robe' ? .24 : fleece ? .2 : .1, a = Math.atan2(x, z); return (sq((x / (1.12 * wx)) ** 2 + (z / (.84 * dz)) ** 2) - (.142 + A.fat * .03) - r * fl - (T === 'robe' ? r * .035 * sin(a * 9) : 0)) * .8 - (fleece ? .018 : .008); };
      const coat = (x, y, z) => { let d = j(x, y, z); if (y < 1.12) d = smin(d, smax(hang(x, y, z), max(long - y, y - 1.06), .008), .03); return smax(d, vee(x, y, z), .006); }; add('top', coat, [.66, long - .02, 1.6, -.3, .3], .0112);
      const edge = (x, y, z) => { const v = -vee(x, y, z); return v; };
      add(fleece || T === 'robe' ? 'trim' : 'lapel', (x, y, z) => { const v = edge(x, y, z), wd = T === 'robe' ? .05 : fleece ? .042 : .04 * ss(1.12, 1.3, y) + .004; return smax(coat(x, y, z) - (fleece ? .012 : T === 'robe' ? .012 : .0045) - (fleece ? .004 * noise(x * 120, y * 120, z * 120) : 0), max(v - wd, (T === 'suit' ? 1.13 : long) - y, z > 0 ? -1 : .02), .005); }, [.26, long - .02, 1.56, .0, .34], .0085);
      add(fleece || T === 'robe' ? 'trim' : 'top', (x, y, z) => collar(fleece ? .055 : T === 'robe' ? .036 : .016, fleece ? .018 : T === 'robe' ? .024 : .008, fleece ? .08 : .076, fleece ? .035 : .04)(x, y, z) - (fleece ? .004 * noise(x * 110, y * 110, z * 110) : 0), [.18, 1.44, 1.63, -.16, .15], .0075);
      if (fleece || T === 'robe') { add('trim', (x, y, z) => { const [u, w] = arm(x, y); return max(abs(sq(u * u + z * z) - .044 * am) - .014, abs(w + .48) - .024) - .005 - .003 * noise(x * 120, y * 120, z * 120); }, [.64, .93, 1.24, -.1, .1], .0075); add('trim', (x, y, z) => max(abs(hang(x, y, z)) - .014, abs(y - long - .012) - .018, vee(x, y, z)) - .006, [.44, long - .05, long + .06, -.36, .36], .0095); }
      else add('shirt', (x, y, z) => { const [u, w] = arm(x, y); return max(sq(u * u + z * z) - .032 * am, abs(w + .505) - .012) - .003; }, [.62, .97, 1.16, -.07, .07], .0065);
      break;
    }
    case 'crop': add('top', smaxHem(garment(.006, 0, 1.235, 1.5, .002, .0012), 1.235), TB, .0095); break;
    case 'singlet': { const g = garment(.005, 0, .9, 1.6, 0, .0012); add('top', (x, y, z) => smax(g(x, y, z), max((y - 1.4) * .9 - abs(abs(x) - .085) * .0 - .02 + (abs(x) < .055 ? (.055 - abs(x)) * 1.2 : 0), -1), .01), TB); break; }
    case 'rags': { const g = garment(.007, .33, .88, 1.5, .012, .008); add('top', (x, y, z) => { const n = noise(x * 34, 3, z * 34) * .03; return smax(smax(g(x, y, z), .905 + n - y, .004), -ell(abs(x), y, z, .09, 1.18, .12, .03, .035, .05), .006); }, TB); break; }
    case 'dress': { const g = garment(.007, 0, 1.0, 1.48, .002, .0015), sk = (x, y, z) => { const r = max(0, 1.05 - y), a = Math.atan2(x, z); return (sq((x / (1.1 * wx)) ** 2 + (z / .86) ** 2) - .128 - r * .42 - r * .06 * sin(a * 11)) * .8; }; add('top', (x, y, z) => smin(g(x, y, z), smax(sk(x, y, z), max(.68 - y, y - 1.06), .006), .03), [.36, .66, 1.56, -.32, .32]); add('trim', (x, y, z) => max(torso(x, y, z) - .015, abs(y - 1.075) - .016) - .002, [.2, 1.03, 1.12, -.18, .18], .008); break; }
    case 'bird': add('top', (x, y, z) => { const [u, v] = arm(x, y); let d = smin(torso(x, y, z), smax(arms(x, y, z), -.42 - v, .02), .04); const row = ((y * 17 + 60) % 1), col = Math.atan2(x, z) * 7 + Math.floor(y * 17 + 60) * .5; d -= .006 + .011 * (1 - row) * (.55 + .45 * abs(cos(col * 3.14159))); return smax(d, max(y - 1.56, .98 - y), .01); }, TB, .0095); break;
  }
  function smaxHem(g, h) { return (x, y, z) => max(g(x, y, z), h - y) - (abs(y - h - .012) < .012 ? .002 : 0); }

  // --- gloves ---
  if (boxing) { add('glove', (x, y, z) => { let [u, v] = arm(x, y); v += .52; let d = ell(u, v, z, -.004, -.066, .006, .058, .07, .066); d = smin(d, ell(u, v, z, -.012, -.105, .008, .05, .044, .056), .03); d = smin(d, cap(u, v, z, -.03, -.03, .05, -.036, -.085, .055, .024, .021), .012); return smin(d, cap(u, v, z, 0, .03, 0, 0, -.03, 0, .041, .044), .02); }, [.74, .84, 1.12, -.1, .12], .0085); add('tape', (x, y, z) => { const [u, v] = arm(x, y); return max(sq(u * u + z * z) - .047, abs(v + .485) - .02) - .002; }, [.68, .97, 1.18, -.08, .08], .0085); }
  else if (L.gloves) add('glove', (x, y, z) => { const [u, v] = arm(x, y); let d = smin(A.hand(u, v, z), A.foreArm(u, v, z), .02) - .006; d = smin(d, ell(u, v + .52, z, .016, -.062, .002, .014, .034, .042), .012); return smax(d, max(-.6 + -v * .0 - v - .02, v + .47), .005); }, [.7, .84, 1.16, -.09, .1], .0062);

  // --- hair, hats ---
  const hs = hairSDF(L); if (hs) add('hair', (x, y, z) => hs(x, y - HY, z - hz), [.25, HY - .17, HY + .39, -.24, .17], .0043, { bone: 'head' });
  if (L.tache) add('hair', (x, y, z) => { y -= HY; const ax = abs(x); return smin(cap(ax, y, z, .002, .0835, .1, .028, .079, .092, .0062, .0052), cap(ax, y, z, .028, .079, .092, .055, .1, .078, .005, .0014), .006); }, [.08, HY + .06, HY + .13, .06, .13], .0034, { bone: 'head' });
  if (L.hat === 'flatcap') add('hat', (x, y, z) => { y -= HY; const t = y - .222 + (z - .02) * .16; let d = ell(x, t, z, 0, 0, -.004, .097, .036, .112); d = smin(d, cap(x, y, z, 0, .2, -.05, 0, .205, .02, .086, .084) + .012, .02); d = smax(d, .172 - y, .006); let p = ell(x, y + (z - .1) * .28, z, 0, .189, .1, .07, .0065, .044); d = smin(d, p, .008); d = smin(d, ell(x, y, z, 0, .258, -.004, .009, .006, .009), .003); return d - .0008 * noise(x * 300, y * 300, z * 300); }, [.12, HY + .14, HY + .29, -.14, .17], .0043, { bone: 'head' });
  return { A, out };
}

// ---------- meshing (surface nets over a sparse grid) ----------
export function polygonise(d, [bx, y0, y1, z0, z1], c) {
  const B = 4, nx = Math.ceil(2 * bx / c / B) * B, ny = Math.ceil((y1 - y0) / c / B) * B, nz = Math.ceil((z1 - z0) / c / B) * B, sx = nx + 1, sy = ny + 1, x0 = -nx * c / 2;
  const S = new Float32Array(sx * sy * (nz + 1)).fill(NaN), id = (i, j, k) => (k * sy + j) * sx + i, at = (i, j, k) => { const n = id(i, j, k); let v = S[n]; if (v !== v) v = S[n] = d(x0 + i * c, y0 + j * c, z0 + k * c); return v; };
  const V = new Int32Array(S.length).fill(-1), P = [], cells = [], lim = B * c * .866 * 2.1;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    if (abs(d(x0 + (I + B / 2) * c, y0 + (J + B / 2) * c, z0 + (K + B / 2) * c)) > lim) continue;
    for (let k = K; k < K + B; k++) for (let j = J; j < J + B; j++) for (let i = I; i < I + B; i++) {
      const v = [at(i, j, k), at(i + 1, j, k), at(i, j + 1, k), at(i + 1, j + 1, k), at(i, j, k + 1), at(i + 1, j, k + 1), at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1)]; let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
      let X = 0, Y = 0, Z = 0, n = 0; for (let a = 0; a < 8; a++) for (const s of [1, 2, 4]) if (!(a & s)) { const b = a | s; if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); X += (a & 1) + (s === 1 ? t : 0); Y += (a >> 1 & 1) + (s === 2 ? t : 0); Z += (a >> 2) + (s === 4 ? t : 0); n++; } }
      V[id(i, j, k)] = P.length / 3; P.push(x0 + (i + X / n) * c, y0 + (j + Y / n) * c, z0 + (k + Z / n) * c); cells.push(i, j, k);
    }
  }
  const idx = [], quad = (a, b, e, f, flip) => { if (a < 0 || b < 0 || e < 0 || f < 0) return; flip ? idx.push(a, e, b, a, f, e) : idx.push(a, b, e, a, e, f); };
  for (let n = 0; n < cells.length; n += 3) {
    const i = cells[n], j = cells[n + 1], k = cells[n + 2], o = at(i, j, k) < 0, v = V[id(i, j, k)];
    if (j && k && o !== at(i + 1, j, k) < 0) quad(v, V[id(i, j - 1, k)], V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], !o);
    if (i && k && o !== at(i, j + 1, k) < 0) quad(v, V[id(i, j, k - 1)], V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], !o);
    if (i && j && o !== at(i, j, k + 1) < 0) quad(v, V[id(i - 1, j, k)], V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], !o);
  }
  // pull vertices onto the true surface and take exact normals
  const N = new Float32Array(P.length), e = c * .22, grad = (x, y, z) => { const a = d(x + e, y - e, z - e), b = d(x - e, y - e, z + e), q = d(x - e, y + e, z - e), w = d(x + e, y + e, z + e); return [a - b - q + w, -a - b + q + w, -a + b - q + w]; };
  for (let n = 0; n < P.length; n += 3) { let g = grad(P[n], P[n + 1], P[n + 2]), l = sq(g[0] ** 2 + g[1] ** 2 + g[2] ** 2) || 1; const D = clamp(d(P[n], P[n + 1], P[n + 2]), -c * .6, c * .6); P[n] -= g[0] / l * D; P[n + 1] -= g[1] / l * D; P[n + 2] -= g[2] / l * D; N[n] = g[0] / l; N[n + 1] = g[1] / l; N[n + 2] = g[2] / l; }
  return { P: new Float32Array(P), N, I: idx };
}

function weigher(A) {
  const F = A.F, ca = cos(ARM), sa = sin(ARM), cl = cos(LEG), sl = sin(LEG), seg = [[0, .88, 0, 0, 1.0, 0, .13], [0, 1.07, 0, 0, 1.16, 0, .12], [-.09, 1.33, 0, .09, 1.33, 0, .135], [0, 1.6, 0, 0, 1.74, 0, .075]];
  for (const s of [1, -1]) { const p = (t, x = F.sw, y = F.sh, a = sa, c = ca) => [s * (x + a * t), y - c * t], S = p(0), E = p(F.ua), W = p(F.ua + F.fa), H = p(F.ua + F.fa + .1); seg.push([S[0], S[1], 0, E[0], E[1], 0, .045], [E[0], E[1], 0, W[0], W[1], 0, .036], [W[0], W[1], 0, H[0], H[1], 0, .036]); }
  for (const s of [1, -1]) { const p = t => [s * (F.lw + sl * t), F.leg - cl * t], H = p(.03), K = p(F.th), N = p(F.th + F.sn); seg.push([H[0], H[1], 0, K[0], K[1], 0, .068], [K[0], K[1], 0, N[0], N[1], 0, .044], [N[0], N[1] - .02, 0, N[0], N[1] - .045, .1, .04]); }
  const D = new Float64Array(16);
  return (x, y, z, si, sw, o) => { let m = 9; for (let i = 0; i < 16; i++) { const s = seg[i]; if (i > 3 && s[0] * x < 0 && abs(x) > .03) { D[i] = 9; continue; } D[i] = cap(x, y, z, s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[6]); if (D[i] < m) m = D[i]; } let tot = 0; for (let k = 0; k < 4; k++) { let b = 0; for (let i = 1; i < 16; i++) if (D[i] < D[b]) b = i; const w = Math.exp(-(D[b] - m) / .017); si[o + k] = b; sw[o + k] = w > .01 ? w : 0; tot += sw[o + k]; D[b] = 99; } for (let k = 0; k < 4; k++) sw[o + k] /= tot; };
}

// quality 1 = hero; larger numbers are coarser
export function sculpt(L, quality = 1) {
  const { A, out } = layers(L), weigh = weigher(A), byMat = new Map(), P = faceOf(L);
  out.forEach((l, n) => {
    const g = polygonise(l.d, l.box, l.cell * quality), nv = g.P.length / 3, keep = new Uint8Array(nv).fill(1);
    // drop anything buried under a later layer
    const over = out.slice(n + 1).filter(q => q.mat !== l.mat && !q.bone === !l.bone && !['lace', 'tie', 'lapel', 'trim', 'belt', 'tape'].includes(q.mat));
    for (let v = 0; v < nv; v++) { const x = g.P[v * 3], y = g.P[v * 3 + 1], z = g.P[v * 3 + 2]; for (const q of over) if (abs(x) < q.box[0] && y > q.box[1] && y < q.box[2] && z > q.box[3] && z < q.box[4] && q.d(x, y, z) < -.005) { keep[v] = 0; break; } }
    const map = new Int32Array(nv).fill(-1), t = byMat.get(l.mat) || { pos: [], nor: [], col: [], si: [], sw: [], idx: [] }; byMat.set(l.mat, t); const use = v => { if (map[v] >= 0) return map[v]; const o = t.pos.length / 3, x = g.P[v * 3], y = g.P[v * 3 + 1], z = g.P[v * 3 + 2]; map[v] = o; t.pos.push(x, y, z); t.nor.push(g.N[v * 3], g.N[v * 3 + 1], g.N[v * 3 + 2]);
      if (l.bone) { t.si.push(3, 0, 0, 0); t.sw.push(1, 0, 0, 0); } else weigh(x, y, z, t.si, t.sw, o * 4);
      // soft shading baked into creases: how much of the nearby space is filled
      const s = l.bone ? .012 : .03, ao = clamp(.5 + l.d(x + g.N[v * 3] * s, y + g.N[v * 3 + 1] * s, z + g.N[v * 3 + 2] * s) / s * .5, .35, 1); let shave = 0; if (l.mat === 'head' && L.shave) { const hy = y - A.F.head, hz = z; shave = ss(P.hl - .02, P.hl + .012, hy + (hz < .055 ? (.055 - hz) * 1.1 : 0)) * (abs(x) > .073 && hy < .15 ? 0 : 1) * (hy > .06 ? 1 : 0); } t.col.push(ao, shave, 0); return o; };
    for (let i = 0; i < g.I.length; i += 3) { const a = g.I[i], b = g.I[i + 1], c = g.I[i + 2]; if (keep[a] || keep[b] || keep[c]) t.idx.push(use(a), use(b), use(c)); }
  });
  return [...byMat].filter(([, t]) => t.idx.length).map(([mat, t]) => ({ mat, pos: new Float32Array(t.pos), nor: new Float32Array(t.nor), col: new Float32Array(t.col), si: new Uint8Array(t.si), sw: new Float32Array(t.sw), idx: new Uint32Array(t.idx) }));
}
// Rigid pieces for the crowd: body, head, hair, one arm, one leg, each in its own joint space.
export function sculptCrowd(L, q = 2) {
  const { out, A } = layers(L), F = A.F, ca = cos(ARM), sa = sin(ARM), cl = cos(LEG), sl = sin(LEG), res = {};
  const put = (k, d, box, c) => { const g = polygonise(d, box, c); res[k] = { pos: g.P, nor: g.N, idx: new Uint32Array(g.I) }; };
  const u = (mats, x, y, z) => { let d = 9; for (const l of out) if (mats.includes(l.mat) && !l.bone) d = min(d, l.d(x, y, z)); return d; };
  put('body', (x, y, z) => smax(u(['top', 'trim', 'shirt'], x, y, z), abs(x) - F.sw - .01, .02), [.3, .84, 1.6, -.2, .24], .012 * q);
  put('hips', (x, y, z) => smax(u(['legs'], x, y, z), .86 - y, .01), [.25, .84, 1.07, -.2, .2], .012 * q);
  // unrotate the limb so it hangs straight down from its joint
  const A2 = (x, y) => [F.sw + (x * ca - y * sa), F.sh + (x * sa + y * ca)], L2 = (x, y) => [F.lw + (x * cl - y * sl), F.leg + (x * sl + y * cl)];
  put('arm', (x, y, z) => { const [a, b] = A2(x, y); return smax(u(['top', 'shirt'], a, b, z), max(y - .03, -.06 - x * 1.2), .02); }, [.12, -.58, .1, -.12, .12], .0105 * q);
  put('hand', (x, y, z) => { const [a, b] = A2(x, y); return max(u(['skin'], a, b, z), y + .38); }, [.09, -.68, -.36, -.09, .1], .0085 * q);
  put('leg', (x, y, z) => { const [a, b] = L2(x, y); return max(u(['legs'], a, b, z), y - .01); }, [.15, -.92, .04, -.14, .14], .0115 * q);
  put('foot', (x, y, z) => { const [a, b] = L2(x, y); return u(['shoe', 'sole'], a, b, z); }, [.1, -.98, -.76, -.12, .23], .01 * q);
  const h = out.find(l => l.mat === 'head'), r = out.find(l => l.mat === 'hair'); put('head', h.d, [.12, F.head - .035, F.head + .27, -.14, .16], .0064 * q); put('hair', r.d, r.box, .0072 * q); return res;
}
