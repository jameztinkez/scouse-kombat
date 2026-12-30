import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildLandmarks } from './landmarks.js';
import { OPPONENTS } from './roster.js';
import { STONE, BRICK, GLASS, PLAIN, LIVER, DOCK, GEORGIAN, CONCRETE, RETAIL, CLASSICAL, STRIPED, STYLES, ROOM, facadeMaterial, plainMaterial } from './facade.js';

import { Space, BOUNDS, WATER, pairs, inRing } from './space.js';
export { BOUNDS };
const TEX = matchMedia('(hover: none) and (pointer: coarse)').matches ? 1.9 : 2.6; // ground texture pixels per metre. iPhones won't draw a picture over 16 million pixels

// Deterministic randomness so the city is the same every visit.
export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Doorways and open windows: holes cut in the painted fronts of the building you're near, so you can walk straight in.
export const HOLES = 10;
export const cut = { uHoles: { value: 0 }, uHole: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }, uHoleSize: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) } };
export function cutaway(mat) {
  const own = mat.onBeforeCompile, key = 'cut-' + (mat.userData.key || 'std'); mat.customProgramCacheKey = () => key; if (!mat.userData.key) return mat;
  mat.onBeforeCompile = (sh, r) => {
    own?.call(mat, sh, r); Object.assign(sh.uniforms, cut);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutPos;').replace('#include <project_vertex>', '#include <project_vertex>\nvCutPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCutPos; uniform int uHoles; uniform vec4 uHole[${HOLES}]; uniform vec4 uHoleSize[${HOLES}];`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      for (int i = 0; i < uHoles; i++) { vec3 d = vCutPos - uHole[i].xyz; vec2 n = vec2(cos(uHole[i].w), sin(uHole[i].w)); if (abs(dot(d.xz, n)) < uHoleSize[i].z && abs(dot(d.xz, vec2(-n.y, n.x))) < uHoleSize[i].x && d.y > 0. && d.y < uHoleSize[i].y) discard; }`);
  };
  return mat;
}

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: false })]; }
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const SHOPS = ['BOSS SCRAN', 'SOUND AS A POUND', 'LA\'S BARBERS', 'A CUT ABOVE', 'CHIPPY TEA', 'GIZ A PINT', 'JARG TRAINEES', 'THE BEVVY', 'MADE UP MAKEUP', 'YER NAN\'S CAFE', 'BUTTY BAR', 'DEAD GOOD GIFTS', 'TRACKIES R US', 'GO \'ED TAXIS', 'BIZZIES\' DONUTS', 'SCOUSE HOUSE'];
// Sixteen shopfronts, with real glass: you see into a lit room with stock in the window.
function shopMaterial() {
  const W = 4096, H = 2048, [c, g] = canvas(W, H), [m, e] = canvas(W / 2, H / 2), R = rng(5); e.fillStyle = '#000'; e.fillRect(0, 0, W / 2, H / 2); e.scale(.5, .5);
  const TONES = [['#1f3a30', '#e9d9a8'], ['#1b2747', '#f2efe6'], ['#5b1717', '#f0d9a0'], ['#22211f', '#e8e4da'], ['#efe9dc', '#23211e'], ['#0f3f4a', '#f3efe4'], ['#7a2c16', '#fff3dc'], ['#3a2a4a', '#efe3f4']];
  SHOPS.forEach((name, i) => {
    const x = (i % 4) * 1024, y = (i / 4 | 0) * 512, [bg, fg] = TONES[(i * 5 + 1) % 8], q = (X, Y, w, h, col) => { g.fillStyle = col; g.fillRect(x + X, y + Y, w, h); }, shade = (X, Y, w, h, a) => q(X, Y, w, h, `rgba(0,0,0,${a})`), light = (X, Y, w, h, a) => q(X, Y, w, h, `rgba(255,250,235,${a})`);
    q(0, 0, 1024, 512, bg); for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .05})`; g.fillRect(x + R() * 1024, y + R() * 512, 2 + R() * 30, 1 + R() * 3); }
    q(0, 0, 1024, 14, '#d8d0c0'); shade(0, 14, 1024, 6, .5); light(0, 22, 1024, 3, .25); shade(0, 116, 1024, 8, .45); light(0, 113, 1024, 3, .22); // fascia and cornice
    g.font = '700 74px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillText(name, x + 515, y + 74); g.fillStyle = fg; g.fillText(name, x + 512, y + 70);
    for (const X of [0, 984]) { q(X, 124, 40, 388, bg); light(X + 6, 130, 2, 370, .25); shade(X + 32, 130, 3, 370, .4); shade(X, 470, 40, 6, .4); } // pilasters
    shade(40, 440, 944, 6, .5); light(40, 446, 944, 2, .2); for (const X of [60, 250, 640, 810]) { shade(X, 460, 150, 40, .16); light(X, 498, 150, 2, .15); } // stall riser
    const pane = (X, Y, w, h) => { q(X - 5, Y - 5, w + 10, h + 10, bg); shade(X - 5, Y - 5, w + 10, 4, .5); q(X, Y, w, h, '#1a1d20'); e.fillStyle = '#ff0000'; e.fillRect(x + X, y + Y, w, h); };
    const door = 420 + (i % 3) * 10; for (const [a, b] of [[52, door - 10], [door + 150, 972]]) { const n = i % 2 ? 2 : 3, w = (b - a) / n; for (let k = 0; k < n; k++) { pane(a + k * w + 5, 200, w - 10, 236); pane(a + k * w + 5, 138, w - 10, 48); } }
    pane(door + 6, 138, 128, 48); shade(door, 200, 140, 312, .55); q(door + 8, 204, 124, 300, bg); pane(door + 24, 220, 92, 200); q(door + 108, 350, 8, 40, '#c9a85a'); q(0, 504, 1024, 8, '#6d675e');
  });
  const mask = tex(m, false), M = new THREE.MeshStandardMaterial({ map: tex(c), roughness: .55 }); M.userData.key = 'shop';
  M.onBeforeCompile = sh => {
    sh.uniforms.tMask = { value: mask }; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFN; varying vec3 vFP; varying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFN=normal; vFP=position; vS=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFN; varying vec3 vFP; varying vec2 vS; uniform sampler2D tMask; vec3 sRoom; float fh(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*37.7); } ${ROOM}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float glass=smoothstep(.4,.6,texture2D(tMask,vS).r); { vec3 T=normalize(cross(vFN,vec3(0.,1.,0.))); vec3 d=normalize(vFP-cameraPosition), ld=vec3(dot(d,T),d.y,-dot(d,vFN)); vec2 c=floor(vS*4.), f=fract(vS*4.); float br; vec3 sz=vec3(9.,3.6,5.); vec2 p0=vec2(f.x*9.,min(3.55,f.y*3.7)); sRoom=room(ld,p0,sz,dot(c,vec2(7.,13.)),br)*vec3(1.,.80,.55)*.34; // warm lamps, dim corners
        // stock on shelves just inside the glass
        vec2 h=p0+ld.xy/max(ld.z,.05)*.55; float sh=floor((h.y-.62)/.46), hy=fract((h.y-.62)/.46), w=.13+.12*fh(vec2(sh,dot(c,vec2(3.,5.)))), k=floor(h.x/w), a=fh(vec2(k+sh*31.,dot(c,vec2(3.,5.)))), gap=step(.38,fh(vec2(floor(h.x/2.2),dot(c,vec2(11.,2.)))));
        vec3 it=.5+.5*cos(6.28*(a*2.3+vec3(0.,.33,.67))); it=mix(vec3(dot(it,vec3(.33))),it,.72); it*=it*(.10+.42*fh(vec2(a*57.,1.))); float ix=fract(h.x/w), top=.32+.5*fh(vec2(a*91.,4.)), ly=hy/top; it=mix(it,mix(vec3(.42,.38,.30),it.brg*.6,step(.6,fh(vec2(a*23.,7.)))),step(.28,ly)*step(ly,.62)*step(.16,ix)*step(ix,.92)); it*=(.55+.45*sin(3.14*ix))*(.7+.3*hy); float on=step(0.,sh)*step(sh,2.5)*gap; sRoom=mix(sRoom*(.55+.45*smoothstep(0.,3.4,h.y)),vec3(.16,.11,.07),on*step(.93,hy)); sRoom=mix(sRoom,it,on*step(hy,top)*step(.08,ix)*step(.1,a)); }
      diffuseColor.rgb=mix(diffuseColor.rgb*mix(.72,1.,smoothstep(0.,.9,vFP.y)),vec3(.012),glass);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.06,glass);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vec3(.10),glass); material.specularColorBlended=mix(material.specularColorBlended,vec3(.10),glass);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=sRoom*glass;');
  };
  return cutaway(M);
}

class Geo {
  static lift = 0;
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.b = []; }
  tri(a, b, c, col, uv, bld) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-7) return; nx /= L; ny /= L; nz /= L;
    const y = Geo.lift; this.p.push(a[0], a[1] + y, a[2], b[0], b[1] + y, b[2], c[0], c[1] + y, c[2]); for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); if (bld) this.b.push(bld[0], bld[1]); if (col) this.c.push(col.r, col.g, col.b); }
    uv ? this.u.push(...uv) : this.u.push(0, 0, 0, 0, 0, 0);
  }
  quad(a, b, c, d, col, uv, bld) { this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3]], bld); this.tri(a, c, d, col, uv && [uv[0], uv[1], uv[2], uv[3], uv[0], uv[3]], bld); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.b.length) g.setAttribute('uv2', new THREE.Float32BufferAttribute(this.b, 2));
    return g;
  }
}

const PALETTE = {
  [STONE]: ['#c8bda5', '#d2c9b6', '#b3a790', '#bdb099', '#a59a88', '#d5cec0'], [BRICK]: ['#93503c', '#874838', '#a05c45', '#7a4435', '#9a6350', '#8b5743'], [GLASS]: ['#a9b4bd', '#8f9ba6', '#b9b6ae', '#7f8b96'], [PLAIN]: ['#c3bbab'],
  [LIVER]: ['#b5b3ac'], [DOCK]: ['#96553d'], [GEORGIAN]: ['#8a4a38', '#7d4636', '#9b5f48', '#6f4034', '#a88b74', '#8f5a4a'], [CONCRETE]: ['#b8b2a6', '#a7a196', '#c4bcae'], [RETAIL]: ['#d6cbb6', '#c9b79c', '#b8a48a', '#dcd6ca'], [CLASSICAL]: ['#d6d0c2', '#cbc4b4', '#dedace'], [STRIPED]: ['#a04a35'],
};
// Which kind of front does each building really have? Boxes are [x0, z0, x1, z1] in metres.
const REAL = [[[-341, -418, -236, -326], LIVER], [[-307, -346, -197, -260], CLASSICAL], [[-270, -260, -178, -160], CLASSICAL], [[-36, -550, 18, -490], CLASSICAL], [[-132, -622, 14, -524], CLASSICAL], [[-80, -260, -38, -222], STRIPED], [[-220, 103, 66, 412], DOCK]];
let mathew = [];
function styleOf(b, cx, cz, R) {
  const tall = b.h - (b.m || 0); if (b.s === 3 && cx > -341 && cx < -236 && cz > -418 && cz < -326 && tall >= 7 && !b.r) return LIVER; if (b.s === 3 && !b.m && tall > 5 && tall < 7 && b.o.length === 8 && cx > -36 && cx < 18 && cz > -550 && cz < -490) return CLASSICAL; if (b.s === 3) return b.m > 0 && tall > 18 ? GLASS : PLAIN; for (const [k, st] of REAL) if (cx > k[0] && cx < k[2] && cz > k[1] && cz < k[3] && (st !== DOCK || b.s === 1)) return st;
  const r = R(); if (mathew.some(p => Math.hypot(p[0] - cx, p[1] - cz) < 30) && b.h < 30) return r < .75 ? GEORGIAN : BRICK;
  if (b.s === 2) return b.h > 45 ? GLASS : cx > 30 && cz > -330 && cz < 160 ? (r < .7 ? RETAIL : GLASS) : r < .5 ? GLASS : r < .78 ? CONCRETE : RETAIL;
  if (b.s === 1) return b.h < 17 && r < .55 ? GEORGIAN : BRICK; return b.h > 40 ? CONCRETE : r < .24 ? CLASSICAL : STONE;
}
// A moulding running round the outside of a building: cornices, string courses, gutters.
function moulding(P, ring, y0, y1, out, col) {
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < .5) continue; const dx = (q[0] - p[0]) / L * out, dz = (q[1] - p[1]) / L * out;
    const a = [p[0] + dz - dx, p[1] - dx - dz], b = [q[0] + dz + dx, q[1] - dx + dz];
    P.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], col); P.quad([b[0], y1, b[1]], [a[0], y1, a[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], col); P.quad([q[0], y0, q[1]], [p[0], y0, p[1]], [a[0], y0, a[1]], [b[0], y0, b[1]], col);
  }
}
const block = (P, x, z, w, d, y0, y1, a, col) => { const c = Math.cos(a), n = Math.sin(a), k = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([u, v]) => [x + u * c - v * n, z + u * n + v * c]); k.forEach((p, j) => { const q = k[(j + 1) % 4]; P.quad([q[0], y0, q[1]], [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], col); }); P.quad([k[3][0], y1, k[3][1]], [k[2][0], y1, k[2][1]], [k[1][0], y1, k[1][1]], [k[0][0], y1, k[0][1]], col); };

// A turned shape standing at x, z: rows of [radius, height] from the bottom up.
const turned = (P, x, z, rows, col, n = 16) => { for (let k = 0; k < rows.length - 1; k++) { const [r0, y0] = rows[k], [r1, y1] = rows[k + 1]; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)]; P.quad([x + B[0] * r0, y0, z + B[1] * r0], [x + A[0] * r0, y0, z + A[1] * r0], [x + A[0] * r1, y1, z + A[1] * r1], [x + B[0] * r1, y1, z + B[1] * r1], col); } } };
const column = (P, x, z, r, y0, y1, col) => { const h = y1 - y0; turned(P, x, z, [[r * 1.45, y0], [r * 1.45, y0 + h * .03], [r * 1.25, y0 + h * .05], [r, y0 + h * .065], [r, y0 + h * .35], [r * .86, y1 - h * .14], [r * .98, y1 - h * .135], [r * .9, y1 - h * .12], [r * 1.12, y1 - h * .06], [r * 1.42, y1 - h * .03], [r * 1.42, y1], [0, y1]], col); };
// Minerva, sat on top of the Town Hall dome with her helmet and spear
function minerva(P, x, z, y) {
  const c = new THREE.Color('#b08d4a'), a = .35; block(P, x, z, .75, .75, y, y + .5, a, c); turned(P, x, z, [[.85, y + .5], [.8, y + 1.1], [.55, y + 1.35], [.36, y + 1.6], [.46, y + 2.2], [.4, y + 2.5], [.14, y + 2.62], [.14, y + 2.75], [.24, y + 2.9], [.24, y + 3.1], [.08, y + 3.3], [0, y + 3.32]], c, 12);
  block(P, x, z, .05, .3, y + 3.1, y + 3.5, a, c); turned(P, x + .85, z + .25, [[.045, y + .5], [.045, y + 4], [.1, y + 4.05], [0, y + 4.5]], c, 6);
}

function addBuilding(b, cityBlock, R, space) {
  if (b.id) R = rng(b.id); Geo.lift = b.y || 0; const inner = new Set(b.q || []); // walls between two blocks of the same building
  const G = cityBlock(b.o[0], b.o[1]);
  const ring = pairs(b.o), holes = (b.i || []).map(pairs), m = b.m || 0, h = b.h;
  const pitched = !!b.r, rh = pitched ? Math.min(b.rh, h - m) : 0, eave = h - rh;
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length, st = styleOf(b, cx, cz, R), pal = PALETTE[st];
  const col = new THREE.Color(st === LIVER || st === DOCK || st === STRIPED ? pal[0] : b.c || pal[R() * pal.length | 0]), seed = R(), trim = new THREE.Color(st === LIVER ? '#c4c0b4' : st === BRICK || st === DOCK || st === GEORGIAN ? '#b9a78a' : st === STRIPED ? '#ded2ba' : col).multiplyScalar(st === LIVER || st === BRICK ? 1 : 1.04);
  const g = G[st];
  if (st === PLAIN && !pitched && m >= 5 && h - m > 5 && h - m < 12 && ring.length > 5) { // OSM maps these as thin posts; they are really columns
    const wide = Math.max(...ring.map(p => p[0])) - Math.min(...ring.map(p => p[0])); if (wide < 1.4) { if (!b.rc) R(); column(G[PLAIN], cx, cz, Math.max(.3, wide * .56), m, h, new THREE.Color('#ddd8ca')); return; }
  }
  let top = () => eave;
  if (b.r === 'skillion') {
    // low side faces roof:direction (or the longest edge's normal when unmapped)
    let a = b.rd !== undefined ? b.rd * Math.PI / 180 : 0;
    if (b.rd === undefined) { let L = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > L) { L = d; a = Math.atan2(q[1] - p[1], -(q[0] - p[0])) + Math.PI / 2; } }); }
    const dx = Math.sin(a), dz = -Math.cos(a), pr = ring.map(p => p[0] * dx + p[1] * dz), lo = Math.min(...pr), hi = Math.max(...pr);
    top = p => eave + rh * (1 - (p[0] * dx + p[1] * dz - lo) / (hi - lo || 1));
  }
  const uo = R() * 4 | 0, floors = Math.max(1, Math.round((h - m) / (st === DOCK ? 4.1 : st === LIVER ? 4 : 3.7))), bld = [m > 3 ? -floors : floors, seed], storey = (h - m) / floors;
  for (const r of [ring, ...holes]) {
    let run = 0;
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); let m = b.m || 0;
      if (r === ring && inner.has(i)) { const nx = (q[1] - p[1]) / L * .8, nz = -(q[0] - p[0]) / L * .8; let lo = 1e9; for (const t of [.12, .35, .65, .88]) lo = Math.min(lo, space.topY(p[0] + (q[0] - p[0]) * t + nx, p[1] + (q[1] - p[1]) * t + nz)); m = Math.max(0, lo - Geo.lift - .3); if (m >= eave - .4) { run += Math.max(1, Math.round(L / 3.5)); continue; } }
      // whole number of window bays per wall, so corners stay clean
      const bays = Math.max(1, Math.round(L / 3.5)), u0 = uo + run, u1 = u0 + (L < 2 ? .1 : bays); run += bays;
      const v = y => (y - (b.m || 0)) / (h - (b.m || 0)) * floors;
      const tp = top(p), tq = top(q);
      if (eave > m || b.r === 'skillion') g.quad([q[0], m, q[1]], [p[0], m, p[1]], [p[0], tp, p[1]], [q[0], tq, q[1]], col, [u1, v(m), u0, v(Math.max(tp, tq))], bld);
      if (b.g && r === ring && L > 4 && !inner.has(i)) {
        const n = Math.max(1, Math.round(L / 9)), ox = (q[1] - p[1]) / L * 0.12, oz = -(q[0] - p[0]) / L * 0.12;
        for (let k = 0; k < n; k++) {
          const a = k / n, c = (k + 1) / n, id = R() * 16 | 0, sx = (id % 4) / 4, sy = 1 - ((id >> 2) + 1) / 4;
          const A = [p[0] + (q[0] - p[0]) * a + ox, p[1] + (q[1] - p[1]) * a + oz], C = [p[0] + (q[0] - p[0]) * c + ox, p[1] + (q[1] - p[1]) * c + oz];
          const lo = Math.min(space.groundY(A[0] + ox * 6, A[1] + oz * 6), space.groundY(C[0] + ox * 6, C[1] + oz * 6)) - Geo.lift, hi = lo + Math.min(3.7, h - lo); // shops step down the hill
          if (hi - lo > 2.4) G.shop.quad([C[0], lo, C[1]], [A[0], lo, A[1]], [A[0], hi, A[1]], [C[0], hi, C[1]], null, [sx + 0.001, sy + 0.002, sx + 0.249, sy + 0.248]);
        }
      }
    }
  }
  // mouldings, and a stack or two of chimney pots on the older ones
  if (st !== GLASS && st !== PLAIN && !b.far && b.r !== 'skillion' && h - m > 5) {
    const grand = st === CLASSICAL || st === LIVER || st === STONE; if (st !== CONCRETE && st !== RETAIL) moulding(G[PLAIN], ring, eave - (grand ? .95 : .5), eave - .08, grand ? .62 : .28, trim); else moulding(G[PLAIN], ring, eave - .3, eave + .05, .08, trim);
    if (m < 1 && floors > 2 && st !== DOCK && st !== RETAIL && !b.g) moulding(G[PLAIN], ring, storey - .38, storey, grand ? .24 : .14, trim);
    if (m < 1 && (st === BRICK || st === GEORGIAN || st === STONE && h < 26)) { const cb = new THREE.Color(st === STONE ? '#a59b88' : '#7c4536'), pot = new THREE.Color('#a3583a'); for (let k = 0; k < 2; k++) { const i = R() * ring.length | 0, p = ring[i], q = ring[(i + 1) % ring.length], t = .2 + R() * .6, L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 5) continue; const a = Math.atan2(q[1] - p[1], q[0] - p[0]), x = p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / L * .8, z = p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / L * .8, y = eave + (pitched ? 1.6 : 0); block(G[PLAIN], x, z, 1.1, .42, eave - 1, y + 1.7, a, cb); block(G[PLAIN], x, z, 1.2, .5, y + 1.7, y + 1.9, a, cb); for (const o of [-.7, 0, .7]) block(G[PLAIN], x + Math.cos(a) * o, z + Math.sin(a) * o, .15, .15, y + 1.9, y + 2.5, a, pot); } }
  }
  const roofCol = new THREE.Color(b.rc || (b.r && b.s !== 2 ? '#565b63' : '#75736f')); if (!b.rc) roofCol.multiplyScalar(0.8 + R() * 0.4);
  const P = G[3];
  if (!pitched || b.r === 'skillion') {
    const v2 = r => r.map(p => new THREE.Vector2(p[0], p[1]));
    const flat = [...ring, ...holes.flat()];
    for (const t of THREE.ShapeUtils.triangulateShape(v2(ring), holes.map(v2))) {
      const [a, c, d] = t.map(i => flat[i]);
      const up = (c[1] - a[1]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[1] - a[1]) > 0, o = up ? [a, c, d] : [a, d, c];
      P.tri(...o.map(p => [p[0], top(p), p[1]]), roofCol);
      if (m > 3) P.tri(...o.reverse().map(p => [p[0], m, p[1]]), col);
    }
    // rooftop plant and parapet boxes
    const w = Math.max(...ring.map(p => p[0])) - Math.min(...ring.map(p => p[0]));
    if (b.far && !m && w > 18 && st !== PLAIN && !b.i && ring.length < 12) for (let i = 0; i < 3; i++) {
      const x = cx + (R() - .5) * w * .3, z = cz + (R() - .5) * w * .3, s = 1 + R() * 2.4, t = 1 + R() * 2.2, y = h, k = [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]];
      k.forEach((p, j) => { const q = k[(j + 1) % 4]; P.quad([q[0], y, q[1]], [p[0], y, p[1]], [p[0], y + t, p[1]], [q[0], y + t, q[1]], roofCol); });
      P.quad([k[3][0], y + t, k[3][1]], [k[2][0], y + t, k[2][1]], [k[1][0], y + t, k[1][1]], [k[0][0], y + t, k[0][1]], roofCol);
    }
    return;
  }
  // Every pitched roof is the outline pulled in towards a point or a ridge line.
  let target = () => [cx, cz];
  if (/gabled|hipped|round|mansard|gambrel/.test(b.r)) {
    let L = 0, a = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > L) { L = d; a = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
    const dx = Math.cos(a), dz = Math.sin(a), pr = ring.map(p => (p[0] - cx) * dx + (p[1] - cz) * dz), pw = ring.map(p => -(p[0] - cx) * dz + (p[1] - cz) * dx);
    const mid = (Math.min(...pw) + Math.max(...pw)) / 2, half = (Math.max(...pw) - Math.min(...pw)) / 2, inset = /hipped/.test(b.r) ? half * 0.9 : 0;
    const lo = Math.min(...pr) + inset, hi = Math.max(...pr) - inset;
    target = p => { const t = lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, (p[0] - cx) * dx + (p[1] - cz) * dz)); return [cx + dx * t - dz * mid, cz + dz * t + dx * mid]; };
  }
  const curved = /dome|onion|round/.test(b.r), N = curved ? 7 : 1;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], tp = target(p), tq = target(q);
    for (let k = 0; k < N; k++) {
      const f = t => curved ? [1 - Math.cos(t * Math.PI / 2), Math.sin(t * Math.PI / 2)] : [t, t];
      const [a0, y0] = f(k / N), [a1, y1] = f((k + 1) / N), at = (s, t, a, y) => [s[0] + (t[0] - s[0]) * a, eave + rh * y, s[1] + (t[1] - s[1]) * a];
      P.quad(at(q, tq, a0, y0), at(p, tp, a0, y0), at(p, tp, a1, y1), at(q, tq, a1, y1), roofCol);
    }
  }
}

export const NIGHT = { value: 0 };
export const SUN = new THREE.Vector3(-0.78, 0.44, 0.34).normalize();
function skyMesh() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, t: { value: 0 }, night: NIGHT },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*0.99999; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float t, night;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,sun),0.), west=dot(normalize(v.xz+1e-4),normalize(sun.xz))*.5+.5;
      vec3 haze=mix(vec3(.52,.60,.70),vec3(.96,.80,.60),west*west); vec3 c=mix(haze,mix(vec3(.13,.28,.60),vec3(.17,.33,.62),west),pow(smoothstep(-.02,.55,y),.50));
      c+=vec3(1.,.74,.42)*pow(s,9.)*.28+vec3(1.,.86,.62)*pow(s,120.)*.9+vec3(1.,.9,.7)*smoothstep(.9993,.9997,s)*9.;
      vec2 u=v.xz/(y+.16)*.95+vec2(t*.004,t*.0015); float f=fbm(u), g=fbm(u+sun.xz*.16), cover=smoothstep(.50,.72,f)*smoothstep(.015,.16,y), lit=clamp(.55+(f-g)*3.4,0.,1.);
      vec3 cl=mix(mix(vec3(.42,.46,.54),vec3(.62,.54,.48),west),mix(vec3(.95,.94,.92),vec3(1.25,1.05,.80),west),lit); c=mix(c,cl,cover*.86);
      c=mix(c,mix(c,vec3(.95,.92,.88),.55),smoothstep(.45,.85,fbm(vec2(u.x*.5,u.y*2.6)+9.))*.35*smoothstep(.1,.4,y));
      c=mix(c,vec3(.012,.02,.05)+c*vec3(.05,.07,.13)+vec3(.9)*step(.9975,h(floor(v.xz/(y+.3)*170.)))*(1.-cover)*smoothstep(.08,.3,y),night); gl_FragColor=vec4(c,1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(3500, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

function waterMesh() {
  const m = new THREE.ShaderMaterial({
    fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, sun: { value: SUN }, night: { value: 0 } }]),
    vertexShader: `varying vec3 w; #include <fog_pars_vertex>
      void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition; 
      #include <fog_vertex>
      }`.replace('; #include', ';\n#include'),
    fragmentShader: `varying vec3 w; uniform float t, night; uniform vec3 sun;
      #include <fog_pars_fragment>
      vec2 wv(vec2 p,vec2 d,float f,float s){ return d*cos(dot(p,d)*f+t*s); }
      void main(){ vec2 p=w.xz; vec3 V=cameraPosition-w; float dist=length(V); V/=dist;
      vec2 g=wv(p,vec2(.8,.6),.35,1.1)*.5+wv(p,vec2(-.5,.86),.6,1.5)*.4+wv(p,vec2(.2,-.98),1.3,2.1)*.35+wv(p+sin(p.yx*.3),vec2(-.9,.4),2.7,2.8)*.35+wv(p+sin(p.yx),vec2(.6,.8),5.1,3.7)*.25;
      vec3 N=normalize(vec3(-g.x*.13,1.,-g.y*.13)); N=normalize(mix(N,vec3(0.,1.,0.),smoothstep(100.,1400.,dist)*.8)); vec3 R=reflect(-V,N); R.y=abs(R.y);
      float west=dot(normalize(R.xz+1e-4),normalize(sun.xz))*.5+.5;
      vec3 sky=mix(mix(vec3(.50,.57,.66),vec3(.98,.80,.58),west*west),vec3(.22,.36,.58),smoothstep(0.,.6,R.y));
      float F=.05+.95*pow(1.-clamp(dot(N,V),0.,1.),4.); vec3 c=mix(vec3(.075,.085,.07),sky,F)+vec3(1.,.82,.55)*pow(max(dot(R,sun),0.),190.)*2.4;
      gl_FragColor=vec4(c*mix(vec3(1.),vec3(.06,.08,.14),night),1.);
      #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = WATER; return mesh;
}

export async function buildWorld(scene, onProgress = () => {}) {
  const [city, land] = await Promise.all([fetch(import.meta.env.BASE_URL + 'city.json').then(r => r.json()), fetch(import.meta.env.BASE_URL + 'land.bin').then(r => r.arrayBuffer())]);
  await document.fonts.load('700 40px "Barlow Condensed"').catch(() => {}); await document.fonts.load('40px "Anton"').catch(() => {});
  onProgress(0.2, 'Laying the cobbles'); await tick();
  const R = rng(1207);
  const { x0, z0, w: W, h: H } = BOUNDS;
  const river = [-4000, -1600, ...city.coast, -4000, 1600];

  // ---- ground picture ----
  const [gc, g] = canvas(W * TEX | 0, H * TEX | 0);
  const path = (ctx, f, close = true) => { ctx.moveTo(f[0], f[1]); for (let i = 2; i < f.length; i += 2) ctx.lineTo(f[i], f[i + 1]); if (close) ctx.closePath(); };
  const fill = (ctx, o) => { ctx.beginPath(); path(ctx, o.o || o); (o.i || []).forEach(h => path(ctx, h)); ctx.fill('evenodd'); };
  const line = (ctx, r, w, style, dash) => { ctx.beginPath(); path(ctx, r.p, !!r.a); ctx.strokeStyle = style; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.stroke(); };
  g.setTransform(TEX, 0, 0, TEX, -x0 * TEX, -z0 * TEX); g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#85817a'; g.fillRect(x0, z0, W, H);
  g.fillStyle = '#5f733f'; city.greens.forEach(o => fill(g, o));
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; fill(g, river); city.water.forEach(o => fill(g, o)); g.globalCompositeOperation = 'source-over';
  for (const p of city.piers) if (p.a) { g.fillStyle = '#6d6358'; fill(g, p.p); } else line(g, p, 3, '#6d6358');
  const roads = city.roads;
  for (const r of roads) if (r.a) { g.fillStyle = r.k ? '#98897b' : '#46464c'; fill(g, r.p); }
  for (const r of roads) if (!r.a && r.k === 2) line(g, r, r.w, '#969088');
  for (const r of roads) if (!r.a && r.k === 1) line(g, r, r.w, '#9a9187');
  for (const r of roads) if (!r.a && r.v) line(g, r, r.w, '#77736e');
  for (const r of roads) if (!r.a && r.k === 0 && !r.v) line(g, r, r.w + 4.4, '#9c968d'); // flagged pavements either side
  for (const r of roads) if (!r.a && r.k === 0 && !r.v) line(g, r, r.w + .7, '#b7b0a6');
  for (const r of roads) if (!r.a && r.k === 0 && !r.v) line(g, r, r.w, '#3e3f43');
  for (const r of roads) if (!r.a && r.k === 0 && !r.v && r.l > 1) { const p = pairs(r.p); for (let k = 1; k < r.l; k++) { const o = (k / r.l - .5) * r.w, q = p.map((c, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [c[0] - (b[1] - a[1]) / L * o, c[1] + (b[0] - a[0]) / L * o]; }); line(g, { p: q.flat() }, .16, '#cfc8b4', r.o ? [2, 4] : [4, 2]); } } else if (!r.a && r.k === 0 && !r.v && !r.o && r.w > 5.5) line(g, r, .16, '#cfc8b4', [2, 4]);
  for (const r of roads) if (r.x) { line(g, r, 3.1, '#3e3f43'); g.lineCap = 'butt'; for (const o of [-1.4, 1.4]) { const p = pairs(r.p), a = p[0], b = p.at(-1), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / L * o, z = (b[0] - a[0]) / L * o; line(g, { p: p.flatMap(c => [c[0] + x, c[1] + z]) }, .14, '#e2ddcf', [.35, .55]); } g.lineCap = 'round'; }
  g.setLineDash([]);
  // the ground is always a bit darker where a wall keeps the sky off it
  g.save(); g.globalCompositeOperation = 'source-atop'; for (const [px, a] of [[14, .34], [4, .3]]) { g.filter = `blur(${px}px)`; g.fillStyle = `rgba(14,13,16,${a})`; g.beginPath(); city.buildings.forEach(b => { if (!(b.m > 3)) path(g, b.o); }); g.fill(); } g.restore(); g.filter = 'none';
  g.fillStyle = '#55504b'; city.buildings.forEach(b => { if (!(b.m > 3)) fill(g, b); });

  // ---- what's solid, and how high ----
  const space = new Space(city, new Int16Array(land));
  const world = { city, group: scene, space, solid: (x, z) => space.built(x, z), wet: (x, z) => space.wet(x, z), groundY: (x, z) => space.groundY(x, z), topY: (x, z) => space.topY(x, z), block: (x, z, r, h) => space.block(x, z, r, space.groundY(x, z) + h) };
  onProgress(0.45, 'Putting up the Three Graces'); await tick();

  // ---- ground mesh ----
  const groundTex = tex(gc); groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  const gm = new THREE.MeshStandardMaterial({ map: groundTex, alphaTest: 0.5, roughness: 0.93 }); gm.userData.key = 'ground';
  gm.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; float damp; float gh(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*37.7);} float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { float away=length(vW-cameraPosition), fade=1.-smoothstep(16.,75.,away), close=1.-smoothstep(4.,22.,away); vec2 p=vW.xz; float lum=dot(diffuseColor.rgb,vec3(.33));
        float grass=step(diffuseColor.r*1.12,diffuseColor.g); float road=(1.-smoothstep(.058,.095,lum))*(1.-grass), yellow=step(diffuseColor.b*2.6,diffuseColor.r)*(1.-grass);
        float k=1., big=gn(p*.12); // only work out the surface this pixel actually is
        if(grass>.5){ k=(.62+.5*gn(p*.8))*(.75+.5*mix(.5,gn(p*vec2(34.,21.)),close)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.08,.7),gn(p*.33)*.7); }
        else if(away<80.){
          if(road<.99){ vec2 s=vec2(.9,.6), q=p/s; q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float grout=1.-smoothstep(.004,.022,min(f.x,1.-f.x))*smoothstep(.006,.034,min(f.y,1.-f.y)); k=(.86+.22*gh(floor(q)))*(1.-.45*grout)*(.88+.22*gn(p*5.)); }
          if(road>.01){ float n=gn(p*.45), grit=(.84+.3*mix(.5,gh(floor(p*70.)),close))*(.80+.36*n)*(1.-.22*step(.86,gh(floor(p*vec2(.22,.31)+n*.4)))); float crack=smoothstep(.02,.0,abs(gn(p*.9+n*.5)-.5))*step(.55,gn(p*.21)); k=mix(k,grit*(1.-.4*crack),road); }
        }
        diffuseColor.rgb*=mix(.96,k,grass>.5?1.-smoothstep(40.,160.,away):fade); diffuseColor.rgb*=.86+.26*big;
        damp=away>110.||grass>.5?0.:smoothstep(.60,.80,gn(p*.17+7.)*.7+big*.3)*(1.-grass)*mix(.45,1.,road); diffuseColor.rgb*=1.-.38*damp; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.34,damp*(1.-smoothstep(30.,110.,length(vW-cameraPosition))));');
  };
  cutaway(gm);
  { const { s: S, nx, nz } = city.land, N = 60; // in squares, so what's behind you isn't drawn
    for (let J = 0; J < nz - 1; J += N) for (let I = 0; I < nx - 1; I += N) {
      const a = Math.min(N, nx - 1 - I), b = Math.min(N, nz - 1 - J), P = [], U = [], X = []; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const x = x0 + (I + i) * S, z = z0 + (J + j) * S; P.push(x, space.land[(J + j) * nx + I + i] / 100, z); U.push((x - x0) / W, 1 - (z - z0) / H); if (i < a && j < b) { const k = j * (a + 1) + i, q = k + a + 1; X.push(k, q, k + 1, k + 1, q, q + 1); } }
      const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); t.setIndex(X); t.computeVertexNormals(); const m = new THREE.Mesh(t, gm); m.receiveShadow = true; scene.add(m);
    } }
  // land beyond the surveyed square: carries on from its edge, then climbs to the ridge at Hope Street
  const farM = new THREE.MeshStandardMaterial({ color: '#6a6a62', roughness: 1, side: THREE.DoubleSide }), coastP = pairs(city.coast).sort((a, b) => a[1] - b[1]), coastX = z => { let b = coastP[0]; for (const p of coastP) if (Math.abs(p[1] - z) < Math.abs(b[1] - z)) b = p; return b[0]; };
  const farY = (x, z) => { const g = space.groundY(Math.max(x, coastX(z)), z), t = Math.min(1, Math.max(0, (x - 800) / 620)); return g + (Math.max(g, 40) - g) * t * t * (3 - 2 * t); };
  const patch = (zs, xa, xb, n) => { const P = [], X = []; zs.forEach((z, j) => { const a = xa(z); for (let i = 0; i <= n; i++) { const x = a + (xb - a) * i / n; P.push(x, farY(x, z) - .03, z); if (i < n && j < zs.length - 1) { const k = j * (n + 1) + i, q = k + n + 1; X.push(k, q, k + 1, k + 1, q, q + 1); } } }); const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); t.setIndex(X); t.computeVertexNormals(); const m = new THREE.Mesh(t, farM); scene.add(m); };
  const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); patch(span(z0 + H, 3000, 40), coastX, 3000, 90); patch(span(-3000, z0, 40), coastX, 3000, 90); patch(span(z0, z0 + H, 68), () => x0 + W, 3000, 50);
  const water = waterMesh(); scene.add(water);
  const sky = skyMesh(); scene.add(sky);

  // ---- quay walls ----
  Geo.lift = 0;
  const quay = new Geo(), qc = new THREE.Color('#6b5f55');
  const wall = (r, closed) => { for (let i = 0; i < r.length - (closed ? 0 : 1); i++) { const p = r[i], q = r[(i + 1) % r.length]; quay.quad([p[0], WATER - 3, p[1]], [q[0], WATER - 3, q[1]], [q[0], space.groundY(...q) + .05, q[1]], [p[0], space.groundY(...p) + .05, p[1]], qc); } };
  city.water.forEach(o => { wall(pairs(o.o), true); (o.i || []).forEach(h => wall(pairs(h), true)); }); wall(pairs(city.coast), false);
  scene.add(new THREE.Mesh(quay.build(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })));

  // ---- buildings ----
  mathew = roads.filter(r => /Mathew Street|Rainford|Temple Court|Button Street|Harrington/.test(r.n || '')).flatMap(r => { const p = pairs(r.p), o = []; for (let i = 0; i + 1 < p.length; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), n = Math.ceil(L / 8); for (let k = 0; k <= n; k++) o.push([p[i][0] + (p[i + 1][0] - p[i][0]) * k / n, p[i][1] + (p[i + 1][1] - p[i][1]) * k / n]); } return o; });
  // the city is cut into squares so that only the ones in view get drawn
  const blocks = new Map(), CELL = 260, G = (x, z) => { const k = (x < x0 || x > x0 + W || z < z0 || z > z0 + H) ? 'far' + (x < 0) + (z < 0) : (x / CELL | 0) + (x < 0 ? '-' : '+') + (z / CELL | 0) + (z < 0 ? '-' : '+'); if (!blocks.has(k)) { const o = { shop: new Geo() }; for (const s of [PLAIN, ...STYLES]) o[s] = new Geo(); blocks.set(k, o); } return blocks.get(k); };
  city.buildings.forEach(b => addBuilding(b, G, R, space)); Geo.lift = space.topY(-7.05, -514.05); minerva(G(-7, -514)[PLAIN], -7.05, -514.05, 0);
  // anonymous rooftops beyond the map edge, so the city doesn't just stop
  for (let i = 0; i < 620; i++) {
    const x = -520 + R() * 2300, z = -1700 + R() * 3300;
    if (x > x0 && x < x0 + W - 20 && z > z0 && z < z0 + H - 20) continue;
    if (x < 220 && z > 700 || x < -330 && z < -800 && x < -500) continue;
    if (Math.hypot(x - 1215, z - 567) < 150 || Math.hypot(x - 1507, z + 245) < 90) continue;
    const a = 14 + R() * 26, b = 14 + R() * 26, h = 10 + R() * R() * 45, t = R() * .8, c = Math.cos(t), s = Math.sin(t);
    addBuilding({ o: [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([p, q]) => [x + p * c - q * s, z + p * s + q * c]), h, y: farY(x, z) - 3, s: R() * 3 | 0, far: 1 }, G, R, space);
  }
  for (let i = 0; i < 260; i++) { // the Wirral
    const x = -1750 - R() * 700, z = -1500 + R() * 3000, a = 15 + R() * 30, b = 15 + R() * 30, h = 6 + R() * R() * 34;
    addBuilding({ o: [x - a, z - b, x + a, z - b, x + a, z + b, x - a, z + b], h, s: R() * 3 | 0, far: 1 }, G, R, space);
  }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2400, 6000), farM); m.rotation.x = -Math.PI / 2; m.position.set(-2900, -.05, 0); scene.add(m); }
  for (const k of [PLAIN, ...STYLES, 'shop']) { const mat = k === 'shop' ? shopMaterial() : k === PLAIN ? plainMaterial(cutaway) : facadeMaterial(k, cutaway); for (const o of blocks.values()) { if (!o[k].p.length) continue; const m = new THREE.Mesh(o[k].build(), mat); m.castShadow = k !== 'shop'; m.receiveShadow = true; scene.add(m); o[k] = null; } onProgress(.5 + .02 * (k === 'shop' ? 10 : k), 'Pointing the brickwork'); await tick(); }
  onProgress(0.7, 'Polishing the Liver Birds'); await tick();

  const marks = buildLandmarks(scene, world, { cutaway, R, pairs, rng });

  // ---- street furniture ----
  const ringside = (x, z) => OPPONENTS.some(o => Math.hypot(x - o.venue.pos[0], z - o.venue.pos[1]) < o.venue.r + 2.5);
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list, shadow = true) => {
    const cells = new Map(); for (const o of list) { const k = Math.floor(o.x / 300) + ',' + Math.floor(o.z / 300); cells.get(k)?.push(o) ?? cells.set(k, [o]); } cutaway(mat); for (const l of cells.values()) instCell(geo, mat, l, shadow);
  };
  const instCell = (geo, mat, list, shadow) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => { dummy.position.set(o.x, o.y ?? space.groundY(o.x, o.z), o.z); dummy.rotation.set(o.tilt || 0, o.r || 0, 0, 'YXZ'); dummy.scale.setScalar(o.s || 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (o.c) m.setColorAt(i, new THREE.Color(o.c)); });
    m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m);
  };
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const lamps = [], cars = [], trees = [];
  for (const r of roads) {
    if (r.a || r.k === 2 || r.v || !r.n && r.k === 0) continue;
    const p = pairs(r.p); let acc = R() * 25, side = 1;
    for (let i = 0; i + 1 < p.length; i++) {
      const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], L = Math.hypot(dx, dz);
      for (; acc < L; acc += 26) {
        side = -side; const o = (r.w / 2 + 0.9) * side, x = p[i][0] + dx * acc / L - dz / L * o, z = p[i][1] + dz * acc / L + dx / L * o;
        if (!ringside(x, z) && !world.solid(x, z) && !world.wet(x, z) && !lamps.some(q => Math.hypot(q.x - x, q.z - z) < 14)) lamps.push({ x, z, r: Math.atan2(-dx * side, -dz * side) + Math.PI / 2 });
        if (r.k === 0 && r.w > 6 && !(r.l > 2) && R() < 0.3) { const f = (r.w / 2 - 1.1) * side, cx = x + dz / L * (o - f), cz = z - dx / L * (o - f); if (!ringside(cx, cz) && !world.solid(cx, cz) && !world.wet(cx, cz) && !cars.some(q => Math.hypot(q.x - cx, q.z - cz) < 7)) cars.push({ x: cx, z: cz, r: Math.atan2(dx, dz), tilt: Math.atan2(space.groundY(cx - dx / L, cz - dz / L) - space.groundY(cx + dx / L, cz + dz / L), 2), c: R() < 0.4 ? '#121214' : ['#b7b9bd', '#8b1f1f', '#20407a', '#e8e6df', '#3c4a3c'][R() * 5 | 0] }); }
      }
      acc -= L;
    }
  }
  for (const o of city.greens) {
    const p = pairs(o.o), xs = p.map(q => q[0]), zs = p.map(q => q[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs);
    for (let i = 0; i < Math.min(14, (b - a) * (d - c) / 160); i++) { const x = a + R() * (b - a), z = c + R() * (d - c); if (!ringside(x, z) && !world.solid(x, z) && !world.wet(x, z) && inRing(x, z, p)) trees.push({ x, z, s: 0.7 + R() * 0.7, r: R() * 6, c: ['#5d7a34', '#75802f', '#8c6a2b', '#4d6b35'][R() * 4 | 0] }); }
  }
  const pole = new THREE.MeshStandardMaterial({ color: '#23262b', roughness: 0.5, metalness: 0.4 });
  inst(mergeGeometries([new THREE.CylinderGeometry(0.06, 0.1, 6, 6).translate(0, 3, 0), box(1.4, 0.08, 0.08, 0.65, 6, 0)]), pole, lamps);
  inst(box(0.6, 0.1, 0.22, 1.2, 5.92, 0), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd9a0', emissiveIntensity: 1.1 }), lamps, false);
  { // plane trees: bark, boughs and a few hundred clumps of leaves each
    const bark = new THREE.MeshStandardMaterial({ color: '#6a5c4b', roughness: 1 }), limbs = [new THREE.CylinderGeometry(.13, .22, 2.9, 9).translate(0, 1.45, 0)], TR = rng(77), tips = [];
    for (let i = 0; i < 7; i++) { const a = i * .9 + TR() * .5, l = 1.7 + TR() * 1.2, t = .35 + TR() * .5, g2 = new THREE.CylinderGeometry(.03, .09, l, 6).translate(0, l / 2, 0).rotateZ(-t).rotateY(-a).translate(0, 2.6 + TR() * .5, 0); limbs.push(g2); tips.push([Math.cos(a) * Math.sin(t) * l, 2.9 + Math.cos(t) * l, Math.sin(a) * Math.sin(t) * l]); } tips.push([0, 5.2, 0]);
    inst(mergeGeometries(limbs), bark, trees.map(t => ({ ...t, c: null })));
    const [lc, lg] = canvas(256, 256); for (let i = 0; i < 95; i++) { const a = TR() * 6.28, r = Math.sqrt(TR()) * 104, v = 150 + TR() * 105 | 0; lg.save(); lg.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); lg.rotate(TR() * 6.28); lg.fillStyle = `rgb(${v * .95 | 0},${v},${v * .8 | 0})`; lg.beginPath(); lg.moveTo(0, -17); lg.quadraticCurveTo(12, -5, 0, 17); lg.quadraticCurveTo(-12, -5, 0, -17); lg.fill(); lg.restore(); }
    const P = [], N = [], U = []; for (let i = 0; i < 230; i++) { const t = tips[i % tips.length], e = () => (TR() + TR() + TR() - 1.5) * 1.05, c = new THREE.Vector3(t[0] + e() * 1.1, t[1] + e() * .85, t[2] + e() * 1.1), n = c.clone().sub(new THREE.Vector3(0, 3.6, 0)).normalize(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(TR() * 6, TR() * 6, TR() * 6)), z = .42 + TR() * .3; const k = [[-z, -z], [z, -z], [z, z], [-z, z]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyQuaternion(q).add(c)); for (const v of [0, 1, 2, 0, 2, 3]) { P.push(k[v].x, k[v].y, k[v].z); N.push(n.x, n.y * .7 + .3, n.z); U.push(v === 1 || v === 2 ? 1 : 0, v > 1 ? 1 : 0); } }
    const lf = new THREE.BufferGeometry(); lf.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lf.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); lf.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    inst(lf, new THREE.MeshStandardMaterial({ map: tex(lc), alphaTest: .4, side: THREE.DoubleSide, roughness: .85, emissive: '#1c2408', emissiveIntensity: .5 }), trees);
  }
  { // parked cars, from a side profile
    const body = new THREE.Shape(); body.moveTo(-2.12, .34); body.lineTo(-2.14, .72); body.quadraticCurveTo(-2.1, .9, -1.75, .93); body.lineTo(.95, .95); body.quadraticCurveTo(1.85, .88, 2.08, .68); body.quadraticCurveTo(2.16, .5, 2.1, .32); body.lineTo(1.72, .3); body.absarc(1.33, .32, .39, 0, Math.PI, false); body.lineTo(-.94, .28); body.absarc(-1.33, .32, .39, 0, Math.PI, false); body.lineTo(-2.12, .34);
    const roof = new THREE.Shape(); roof.moveTo(-1.95, .9); roof.quadraticCurveTo(-1.8, 1.4, -1.25, 1.46); roof.lineTo(.05, 1.47); roof.quadraticCurveTo(.45, 1.42, 1.02, .9); roof.lineTo(-1.95, .9);
    const ex = (sh, w, b) => new THREE.ExtrudeGeometry(sh, { depth: w - b * 2, bevelSize: b * .6, bevelThickness: b, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -w / 2 + b).rotateY(-Math.PI / 2), tyres = [[-.8, 1.33], [.8, 1.33], [-.8, -1.33], [.8, -1.33]];
    inst(mergeGeometries([ex(body, 1.78, .12).toNonIndexed(), box(1.12, .035, 1.2, 0, 1.485, -.62).toNonIndexed(), box(.2, .12, .1, .95, 1, .72).toNonIndexed(), box(.2, .12, .1, -.95, 1, .72).toNonIndexed()]), new THREE.MeshPhysicalMaterial({ roughness: .42, metalness: .35, clearcoat: 1, clearcoatRoughness: .06 }), cars);
    inst(ex(roof, 1.5, .2), new THREE.MeshStandardMaterial({ color: '#0d1115', roughness: .06, metalness: .2 }), cars, false);
    inst(mergeGeometries(tyres.map(([x, z]) => new THREE.CylinderGeometry(.325, .325, .2, 20).rotateZ(Math.PI / 2).translate(x, .325, z))), new THREE.MeshStandardMaterial({ color: '#111112', roughness: .95 }), cars, false);
    inst(mergeGeometries(tyres.map(([x, z]) => new THREE.CylinderGeometry(.2, .2, .03, 10).rotateZ(Math.PI / 2).translate(x * 1.125, .325, z))), new THREE.MeshStandardMaterial({ color: '#a6a9ad', roughness: .3, metalness: .9 }), cars, false);
    inst(mergeGeometries([box(.34, .14, .06, .62, .74, -2.12), box(.34, .14, .06, -.62, .74, -2.12)]), new THREE.MeshStandardMaterial({ color: '#5a0a08', roughness: .2 }), cars, false);
    inst(mergeGeometries([box(.36, .13, .08, .6, .7, 2.03), box(.36, .13, .08, -.6, .7, 2.03)]), new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: .1 }), cars, false);
    inst(mergeGeometries([box(.52, .11, .02, 0, .5, 2.15), box(.52, .11, .02, 0, .56, -2.17)]), new THREE.MeshStandardMaterial({ color: '#d9c65a', roughness: .6 }), cars, false);
  }
  cars.forEach(c => { for (const o of [-1.1, 0, 1.1]) world.block(c.x + Math.sin(c.r) * o, c.z + Math.cos(c.r) * o, .9, 1.35); }); world.lamps = lamps.map(l => ({ ...l, y: space.groundY(l.x, l.z) })); world.cars = cars;
  // promenade railings
  const posts = [], rails = []; const co = pairs(city.coast).filter(p => p[1] > z0 && p[1] < z0 + H);
  for (let i = 0; i + 1 < co.length; i++) {
    const [p, q] = [co[i], co[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L, s = -1; // land is on the left going south
    const ox = nx * s * .6, oz = nz * s * .6;
    for (let d = 0; d < L; d += 2.4) posts.push({ x: p[0] + (q[0] - p[0]) * d / L + ox, z: p[1] + (q[1] - p[1]) * d / L + oz });
    for (const y of [.55, 1.05]) rails.push(new THREE.CylinderGeometry(.03, .03, L, 5).rotateX(Math.PI / 2).rotateY(Math.atan2(q[0] - p[0], q[1] - p[1])).translate((p[0] + q[0]) / 2 + ox, y + space.groundY((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), (p[1] + q[1]) / 2 + oz));
  }
  inst(new THREE.CylinderGeometry(.05, .07, 1.1, 6).translate(0, .55, 0), pole, posts, false);
  scene.add(new THREE.Mesh(mergeGeometries(rails), cutaway(pole.clone())));

  world.nearestStreet = (() => {
    const segs = []; for (const r of roads) if (r.n && !r.a) { const p = pairs(r.p); for (let i = 0; i + 1 < p.length; i++) segs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], r.n]); }
    return (x, z) => { let best = 32, n = ''; for (const s of segs) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); if (d < best) { best = d; n = s[4]; } } return { name: n, dist: best }; };
  })();
  world.update = (dt, t, cam) => { water.material.uniforms.t.value = t; sky.material.uniforms.t.value = t; water.material.uniforms.night.value = NIGHT.value; sky.position.copy(cam.position); water.position.x = cam.position.x; water.position.z = cam.position.z; marks.update(dt, t); };
  world.sky = sky; world.marks = marks;
  onProgress(1, 'Gerrin!'); await tick();
  return world;
}
const tick = () => new Promise(r => setTimeout(r, 0));
