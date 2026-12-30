import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildLandmarks } from './landmarks.js';
import { OPPONENTS } from './roster.js';

export const BOUNDS = { x0: -700, z0: -850, w: 1500, h: 1700 };
const MASK = 2; // collision cells per metre
const TEX = 2.6; // ground texture pixels per metre

// Deterministic randomness so the city is the same every visit.
export function rng(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pairs = f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]); return r; };

// While fighting, anything between the camera and the fighters is cut away,
// so a scrap can happen in the tightest alley and still be seen.
export const cut = { uCut: { value: 0 }, uCutFocus: { value: new THREE.Vector3() }, uCutMargin: { value: 3.2 } };
export function cutaway(mat) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, cut);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 cp = vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        cp = instanceMatrix * cp;
      #endif
      vCutPos = (modelMatrix * cp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCutPos; uniform float uCut; uniform vec3 uCutFocus; uniform float uCutMargin;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uCut > 0.5) { vec3 cf = uCutFocus - cameraPosition; cf.y = 0.0; float cl = length(cf);
        if (dot(vCutPos - cameraPosition, cf / max(cl, 0.001)) < cl - uCutMargin) discard; }`);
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

// 8 x 8 window bays covering 28m x 28m, with a matching "who's still in the office" light map.
function facade(style) {
  const N = 1024, [c, g] = canvas(N, N), [l, e] = canvas(N, N), R = rng(style * 991 + 7), s = N / 8;
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  g.fillStyle = '#fff'; g.fillRect(0, 0, N, N);
  if (style === 1) for (let y = 0; y < N; y += 8) for (let x = (y / 8 % 2) * 10; x < N; x += 20) { const v = 205 + R() * 50 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 10})`; g.fillRect(x, y, 19, 7); }
  if (style === 0) { for (let y = 0; y < N; y += 32) { g.fillStyle = 'rgba(60,45,30,.20)'; g.fillRect(0, y, N, 2); for (let x = (y / 32 % 2) * 32; x < N; x += 64) g.fillRect(x, y, 2, 32); } }
  if (style === 2) { g.fillStyle = '#59636e'; g.fillRect(0, 0, N, N); }
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = i * s, y = j * s, lit = R() < (style === 2 ? 0.42 : 0.3);
    const wx = style === 2 ? 5 : s * 0.29, wy = style === 2 ? 12 : s * 0.2, ww = s - wx * 2, wh = s - wy * 2 + (style === 2 ? 0 : s * 0.04);
    if (style !== 2) { g.fillStyle = style ? '#ddd3c0' : '#f8f0dd'; g.fillRect(x + wx - 7, y + wy - 9, ww + 14, wh + 18); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + wx - 7, y + wy + wh + 9, ww + 14, 4); }
    const gr = g.createLinearGradient(0, y + wy, 0, y + wy + wh); gr.addColorStop(0, style === 2 ? '#8ba3b8' : '#46566a'); gr.addColorStop(1, '#202a38');
    g.fillStyle = gr; g.fillRect(x + wx, y + wy, ww, wh);
    if (lit) {
      const warm = ['#ffc56e', '#ffd998', '#ffb052', '#dfe9ff'][R() * 4 | 0];
      e.globalAlpha = 0.45 + R() * 0.55; e.fillStyle = warm; e.fillRect(x + wx, y + wy, ww, wh); e.globalAlpha = 1;
      if (R() < 0.4) { e.fillStyle = 'rgba(0,0,0,.6)'; e.fillRect(x + wx, y + wy, ww, wh * (0.2 + R() * 0.4)); }
    }
    g.fillStyle = e.fillStyle = style === 2 ? '#2c343d' : '#efe8da';
    const bar = b => { b.fillRect(x + wx + ww / 2 - 1.5, y + wy, 3, wh); b.fillRect(x + wx, y + wy + wh / 2 - 1.5, ww, 3); };
    bar(g); e.fillStyle = '#000'; bar(e);
  }
  return cutaway(new THREE.MeshStandardMaterial({ map: tex(c), emissiveMap: tex(l), emissive: 0xffffff, emissiveIntensity: 1.25, vertexColors: true, roughness: style === 2 ? 0.35 : 0.85, metalness: style === 2 ? 0.25 : 0 }));
}

const SHOPS = ['BOSS SCRAN', 'SOUND AS A POUND', 'LA\'S BARBERS', 'KET WIG KUTZ', 'CHIPPY TEA', 'GIZ A PINT', 'JARG TRAINEES', 'THE BEVVY', 'MADE UP MAKEUP', 'YER NAN\'S CAFE', 'BUTTY BAR', 'DEAD GOOD GIFTS', 'TRACKIES R US', 'GO \'ED TAXIS', 'BIZZIES\' DONUTS', 'SCOUSE HOUSE'];
function shopMaterial() {
  const [c, g] = canvas(2048, 1024), [l, e] = canvas(2048, 1024), R = rng(5);
  e.fillStyle = '#000'; e.fillRect(0, 0, 2048, 1024);
  SHOPS.forEach((name, i) => {
    const x = (i % 4) * 512, y = (i / 4 | 0) * 256, hue = R() * 360 | 0;
    g.fillStyle = `hsl(${hue},45%,18%)`; g.fillRect(x, y, 512, 256);
    g.fillStyle = `hsl(${hue},60%,30%)`; g.fillRect(x, y, 512, 62);
    const gr = g.createLinearGradient(0, y + 70, 0, y + 250); gr.addColorStop(0, '#ffe2a8'); gr.addColorStop(1, '#8a6a48');
    for (const b of [g, e]) {
      b.globalAlpha = b === e ? 0.6 : 1; b.fillStyle = gr; b.fillRect(x + 14, y + 74, 196, 150); b.fillRect(x + 302, y + 74, 196, 150); b.fillRect(x + 226, y + 80, 60, 166); b.globalAlpha = 1;
      b.fillStyle = `hsl(${hue + 40},90%,72%)`; b.font = '700 40px "Barlow Condensed",sans-serif'; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText(name, x + 256, y + 33);
      for (let k = 0; k < 9; k++) { b.fillStyle = `rgba(${R() * 90 | 0},${R() * 70 | 0},${R() * 90 | 0},.75)`; const w = 14 + R() * 24, h = 30 + R() * 80; b.fillRect(x + (k < 5 ? 20 : 308) + (k % 5) * 36, y + 224 - h, w, h); }
    }
  });
  return cutaway(new THREE.MeshStandardMaterial({ map: tex(c), emissiveMap: tex(l), emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.6 }));
}

class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, col, uv) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz); if (L < 1e-7) return; nx /= L; ny /= L; nz /= L;
    this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.n.push(nx, ny, nz); if (col) this.c.push(col.r, col.g, col.b); }
    uv ? this.u.push(...uv) : this.u.push(0, 0, 0, 0, 0, 0);
  }
  quad(a, b, c, d, col, uv) { this.tri(a, b, c, col, uv && [uv[0], uv[1], uv[2], uv[1], uv[2], uv[3]]); this.tri(a, c, d, col, uv && [uv[0], uv[1], uv[2], uv[3], uv[0], uv[3]]); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}

const PALETTE = [
  ['#cfc2a6', '#d8cdb6', '#b9a98a', '#c7b79a', '#a99c86', '#ddd5c4'],
  ['#a3523c', '#8f4735', '#b0644a', '#7f4234', '#a86a52', '#94553f'],
  ['#c4d0da', '#a9bac8', '#d6d2ca', '#93a6b5', '#c2b9ad'],
  ['#c9c1b2'],
];

function addBuilding(b, G, R) {
  const ring = pairs(b.o), holes = (b.i || []).map(pairs), m = b.m || 0, h = b.h;
  const pitched = !!b.r, rh = pitched ? Math.min(b.rh, h - m) : 0, eave = h - rh;
  const col = new THREE.Color(b.c || PALETTE[b.s][R() * PALETTE[b.s].length | 0]);
  const g = G[b.s];
  const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length, cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  let top = () => eave;
  if (b.r === 'skillion') {
    // low side faces roof:direction (or the longest edge's normal when unmapped)
    let a = b.rd !== undefined ? b.rd * Math.PI / 180 : 0;
    if (b.rd === undefined) { let L = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > L) { L = d; a = Math.atan2(q[1] - p[1], -(q[0] - p[0])) + Math.PI / 2; } }); }
    const dx = Math.sin(a), dz = -Math.cos(a), pr = ring.map(p => p[0] * dx + p[1] * dz), lo = Math.min(...pr), hi = Math.max(...pr);
    top = p => eave + rh * (1 - (p[0] * dx + p[1] * dz - lo) / (hi - lo || 1));
  }
  const uo = R() * 8 | 0, vo = R() * 8 | 0;
  for (const r of [ring, ...holes]) {
    let run = 0;
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      // whole number of window bays per wall, so corners stay clean
      const bays = Math.max(1, Math.round(L / 3.5)), u0 = (uo + run) / 8, u1 = u0 + (L < 2 ? 0.02 : bays / 8); run += bays;
      const floors = Math.max(1, Math.round(h / 3.6)), v = y => (vo + y / h * floors) / 8;
      const tp = top(p), tq = top(q);
      if (eave > m || b.r === 'skillion') g.quad([q[0], m, q[1]], [p[0], m, p[1]], [p[0], tp, p[1]], [q[0], tq, q[1]], col, [u1, v(m), u0, v(Math.max(tp, tq))]);
      if (b.g && r === ring && L > 5) {
        const n = Math.max(1, Math.round(L / 9)), ox = (q[1] - p[1]) / L * 0.12, oz = -(q[0] - p[0]) / L * 0.12;
        for (let k = 0; k < n; k++) {
          const a = k / n, c = (k + 1) / n, id = R() * 16 | 0, sx = (id % 4) / 4, sy = 1 - ((id >> 2) + 1) / 4;
          const A = [p[0] + (q[0] - p[0]) * a + ox, p[1] + (q[1] - p[1]) * a + oz], C = [p[0] + (q[0] - p[0]) * c + ox, p[1] + (q[1] - p[1]) * c + oz];
          G.shop.quad([C[0], 0, C[1]], [A[0], 0, A[1]], [A[0], 3.7, A[1]], [C[0], 3.7, C[1]], null, [sx + 0.001, sy + 0.002, sx + 0.249, sy + 0.248]);
        }
      }
    }
  }
  const roofCol = new THREE.Color(b.rc || (b.r && b.s !== 2 ? '#5a5f69' : '#77736f')); if (!b.rc) roofCol.multiplyScalar(0.8 + R() * 0.4);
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
    if (!m && w > 18 && b.s !== 3 && !b.i && ring.length < 12) for (let i = 0; i < 3; i++) {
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

export const SUN = new THREE.Vector3(-0.80, 0.30, 0.28).normalize();
function skyMesh() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*0.99999; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float t;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float s=max(dot(v,sun),0.);
      vec3 c=mix(vec3(.95,.42,.20),vec3(.42,.20,.38),smoothstep(0.,.22,y)); c=mix(c,vec3(.07,.09,.24),smoothstep(.12,.75,y));
      float west=dot(normalize(v.xz+1e-4),normalize(sun.xz))*.5+.5; c=mix(c*vec3(.45,.45,.75),c,west);
      c+=vec3(1.,.55,.2)*pow(s,14.)*.55+vec3(1.,.8,.5)*smoothstep(.9992,.9996,s)*5.;
      vec2 u=v.xz/(y+.12); float cl=smoothstep(.48,.85,fbm(u*1.1+vec2(t*.006,0.)))*smoothstep(0.02,.2,y);
      c=mix(c,mix(vec3(.24,.13,.28),vec3(1.,.50,.30),pow(west,2.)*(1.-y*.8)),cl*.75);
      c+=vec3(.8)*step(.9975,h(floor(v.xz/(y+.3)*260.)))*smoothstep(.45,.9,y)*(1.-cl);
      gl_FragColor=vec4(c,1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(3500, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

function waterMesh() {
  const m = new THREE.ShaderMaterial({
    fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, sun: { value: SUN } }]),
    vertexShader: `varying vec3 w; #include <fog_pars_vertex>
      void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec4 mvPosition=viewMatrix*p; gl_Position=projectionMatrix*mvPosition; 
      #include <fog_vertex>
      }`.replace('; #include', ';\n#include'),
    fragmentShader: `varying vec3 w; uniform float t; uniform vec3 sun;
      #include <fog_pars_fragment>
      vec2 wv(vec2 p,vec2 d,float f,float s){ return d*cos(dot(p,d)*f+t*s); }
      void main(){ vec2 p=w.xz; vec3 V=cameraPosition-w; float dist=length(V); V/=dist;
      vec2 g=wv(p,vec2(.8,.6),.35,1.1)*.5+wv(p,vec2(-.5,.86),.6,1.5)*.4+wv(p,vec2(.2,-.98),1.3,2.1)*.35+wv(p+sin(p.yx*.3),vec2(-.9,.4),2.7,2.8)*.35+wv(p+sin(p.yx),vec2(.6,.8),5.1,3.7)*.25;
      vec3 N=normalize(vec3(-g.x*.13,1.,-g.y*.13)); N=normalize(mix(N,vec3(0.,1.,0.),smoothstep(100.,1400.,dist)*.8)); vec3 R=reflect(-V,N); R.y=abs(R.y);
      float west=dot(normalize(R.xz+1e-4),normalize(sun.xz))*.5+.5;
      vec3 sky=mix(mix(vec3(.30,.16,.28),vec3(.95,.46,.24),west*west),vec3(.09,.11,.27),smoothstep(0.,.6,R.y));
      float F=.05+.95*pow(1.-clamp(dot(N,V),0.,1.),4.); vec3 c=mix(vec3(.035,.055,.07),sky,F)+vec3(1.,.6,.3)*pow(max(dot(R,sun),0.),160.)*2.2;
      gl_FragColor=vec4(c,1.);
      #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = -2.4; return mesh;
}

export async function buildWorld(scene, onProgress = () => {}) {
  const city = await (await fetch(import.meta.env.BASE_URL + 'city.json')).json();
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
  g.fillStyle = '#7d766f'; g.fillRect(x0, z0, W, H);
  g.fillStyle = '#4e6b35'; city.greens.forEach(o => fill(g, o));
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; fill(g, river); city.water.forEach(o => fill(g, o)); g.globalCompositeOperation = 'source-over';
  for (const p of city.piers) if (p.a) { g.fillStyle = '#6d6358'; fill(g, p.p); } else line(g, p, 3, '#6d6358');
  const roads = city.roads;
  for (const r of roads) if (r.a) { g.fillStyle = r.k ? '#98897b' : '#46464c'; fill(g, r.p); }
  for (const r of roads) if (!r.a && r.k === 2) line(g, r, r.w, '#9a8f84');
  for (const r of roads) if (!r.a && r.k === 1) line(g, r, r.w, '#a08e7e');
  for (const r of roads) if (!r.a && r.k === 0) line(g, r, r.w + 0.7, '#a9a29a');
  for (const r of roads) if (!r.a && r.k === 0) line(g, r, r.w, '#3c3d44');
  for (const r of roads) if (!r.a && r.k === 0 && r.w > 6) line(g, r, 0.22, '#cfc8b4', [3, 4]);
  for (const r of roads) if (!r.a && r.k === 0 && r.n && r.w > 6 && r.w < 9) line(g, r, r.w - 0.9, 'rgba(230,190,60,.0)');
  g.setLineDash([]);
  g.fillStyle = '#55504b'; city.buildings.forEach(b => { if (!(b.m > 3)) fill(g, b); });

  // ---- collision raster: building height, and water you'd fall into ----
  const mw = W * MASK, mh = H * MASK, height = new Uint8Array(mw * mh), wet = new Uint8Array(mw * mh);
  {
    const [mc, m] = canvas(mw, mh); m.setTransform(MASK, 0, 0, MASK, -x0 * MASK, -z0 * MASK); m.lineJoin = m.lineCap = 'round';
    m.fillStyle = '#000'; m.fillRect(x0, z0, W, H);
    m.fillStyle = '#00f'; fill(m, river); city.water.forEach(o => fill(m, o));
    for (const p of city.piers) if (p.a) { m.fillStyle = '#000'; fill(m, p.p); } else line(m, p, 3, '#000');
    for (const r of roads) if (r.a) { m.fillStyle = '#000'; fill(m, r.p); } else line(m, r, r.w, '#000');
    m.globalCompositeOperation = 'lighten';
    for (const b of [...city.buildings].sort((a, c) => a.h - c.h)) if (!(b.m > 3)) { m.fillStyle = `rgb(${Math.min(255, Math.max(6, b.h) * 2) | 0},0,0)`; fill(m, b); }
    const d = m.getImageData(0, 0, mw, mh).data;
    for (let i = 0; i < height.length; i++) { height[i] = d[i * 4]; wet[i] = d[i * 4 + 2] > 128 ? 1 : 0; }
  }
  const idx = (x, z) => { const i = (x - x0) * MASK | 0, j = (z - z0) * MASK | 0; return i < 0 || j < 0 || i >= mw || j >= mh ? -1 : j * mw + i; };
  const world = {
    city, group: scene,
    solid: (x, z) => { const i = idx(x, z); return i < 0 || height[i] > 9; },
    heightAt: (x, z) => { const i = idx(x, z); return i < 0 ? 0 : height[i] / 2; },
    wet: (x, z) => { const i = idx(x, z); return i >= 0 && wet[i] === 1 && height[i] < 10; },
    block: (x, z, r, h) => { for (let a = -r; a <= r; a += .5) for (let b = -r; b <= r; b += .5) { const i = idx(x + a, z + b); if (i >= 0 && a * a + b * b <= r * r) height[i] = Math.max(height[i], h * 2); } },
  };
  onProgress(0.45, 'Putting up the Three Graces'); await tick();

  // ---- ground mesh ----
  const groundTex = tex(gc); groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  const gm = new THREE.MeshStandardMaterial({ map: groundTex, alphaTest: 0.5, roughness: 0.93 });
  gm.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; float gh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { float fade=1.-smoothstep(18.,70.,length(vW-cameraPosition)); vec2 p=vW.xz; float lum=dot(diffuseColor.rgb,vec3(.33));
        float grass=step(diffuseColor.r*1.12,diffuseColor.g); float road=(1.-smoothstep(.055,.085,lum))*(1.-grass);
        vec2 s=vec2(.6,.3); vec2 q=p/s; q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float grout=1.-smoothstep(.0,.05,f.x)*smoothstep(.0,.09,f.y);
        float slab=.9+.2*gh(floor(q))-.35*grout; float grit=.85+.3*gh(floor(p*26.)); float blades=mix(.8+.4*gh(floor(p*vec2(31.,17.)))*(.7+.6*gh(floor(p*3.))),1.,smoothstep(3.,16.,length(vW-cameraPosition)));
        float k=mix(mix(slab,grit,road),blades,grass); diffuseColor.rgb*=mix(1.,k,fade); 
        diffuseColor.rgb*=.92+.16*gh(floor(p*.11)); }`);
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), gm); ground.rotation.x = -Math.PI / 2; ground.position.set(x0 + W / 2, 0, z0 + H / 2); ground.receiveShadow = true; scene.add(ground);
  // land beyond the mapped square
  const far = new THREE.MeshStandardMaterial({ color: '#4d4846', roughness: 1 });
  const slab = (x, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), far); m.rotation.x = -Math.PI / 2; m.position.set(x, -0.05, z); scene.add(m); };
  slab(1900, 0, 2200, 6000);
  const cN = pairs(city.coast).filter(p => p[1] < z0), cS = pairs(city.coast).filter(p => p[1] > z0 + H);
  for (const [cs, zEnd, zEdge] of [[cN, -3000, z0], [cS, 3000, z0 + H]]) {
    if (!cs.length) continue; const s = new THREE.Shape(); const pts = cs.slice().sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]));
    s.moveTo(800, -zEdge); s.lineTo(pts[0][0], -zEdge); pts.forEach(p => s.lineTo(p[0], -p[1])); s.lineTo(pts.at(-1)[0], -zEnd); s.lineTo(800, -zEnd);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), far); m.material.side = THREE.DoubleSide; m.rotation.x = -Math.PI / 2; m.position.y = -0.05; scene.add(m);
  }
  const water = waterMesh(); scene.add(water);
  const sky = skyMesh(); scene.add(sky);

  // ---- quay walls ----
  const quay = new Geo(), qc = new THREE.Color('#6b5f55');
  const wall = (r, closed) => { for (let i = 0; i < r.length - (closed ? 0 : 1); i++) { const p = r[i], q = r[(i + 1) % r.length]; quay.quad([p[0], -5, p[1]], [q[0], -5, q[1]], [q[0], 0, q[1]], [p[0], 0, p[1]], qc); } };
  city.water.forEach(o => { wall(pairs(o.o), true); (o.i || []).forEach(h => wall(pairs(h), true)); }); wall(pairs(city.coast), false);
  scene.add(new THREE.Mesh(quay.build(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })));

  // ---- buildings ----
  const G = { 0: new Geo(), 1: new Geo(), 2: new Geo(), 3: new Geo(), shop: new Geo() };
  city.buildings.forEach(b => addBuilding(b, G, R));
  // anonymous rooftops beyond the map edge, so the city doesn't just stop
  for (let i = 0; i < 620; i++) {
    const x = -520 + R() * 2300, z = -1700 + R() * 3300;
    if (x > x0 && x < x0 + W - 20 && z > z0 && z < z0 + H - 20) continue;
    if (x < 220 && z > 700 || x < -330 && z < -800 && x < -500) continue;
    if (Math.hypot(x - 1215, z - 567) < 150 || Math.hypot(x - 1507, z + 245) < 90) continue;
    const a = 14 + R() * 26, b = 14 + R() * 26, h = 10 + R() * R() * 45, t = R() * .8, c = Math.cos(t), s = Math.sin(t);
    addBuilding({ o: [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([p, q]) => [x + p * c - q * s, z + p * s + q * c]), h, s: R() * 3 | 0 }, G, R);
  }
  for (let i = 0; i < 260; i++) { // the Wirral
    const x = -1750 - R() * 700, z = -1500 + R() * 3000, a = 15 + R() * 30, b = 15 + R() * 30, h = 6 + R() * R() * 34;
    addBuilding({ o: [x - a, z - b, x + a, z - b, x + a, z + b, x - a, z + b], h, s: R() * 3 | 0 }, G, R);
  }
  slab(-2900, 0, 2400, 6000);
  const mats = [facade(0), facade(1), facade(2), cutaway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }))];
  for (const k of [0, 1, 2, 3]) { const m = new THREE.Mesh(G[k].build(), mats[k]); m.castShadow = m.receiveShadow = true; scene.add(m); }
  const shops = new THREE.Mesh(G.shop.build(), shopMaterial()); shops.receiveShadow = true; scene.add(shops);
  onProgress(0.7, 'Polishing the Liver Birds'); await tick();

  const marks = buildLandmarks(scene, world, { cutaway, R, pairs, rng });

  // ---- street furniture ----
  const ringside = (x, z) => OPPONENTS.some(o => Math.hypot(x - o.venue.pos[0], z - o.venue.pos[1]) < o.venue.r + 2.5);
  const dummy = new THREE.Object3D();
  const inst = (geo, mat, list, shadow = true) => {
    const m = new THREE.InstancedMesh(geo, cutaway(mat), list.length);
    list.forEach((o, i) => { dummy.position.set(o.x, o.y || 0, o.z); dummy.rotation.set(0, o.r || 0, 0); dummy.scale.setScalar(o.s || 1); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (o.c) m.setColorAt(i, new THREE.Color(o.c)); });
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
  };
  const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const lamps = [], cars = [], trees = [];
  for (const r of roads) {
    if (r.a || r.k === 2 || !r.n && r.k === 0) continue;
    const p = pairs(r.p); let acc = R() * 25, side = 1;
    for (let i = 0; i + 1 < p.length; i++) {
      const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], L = Math.hypot(dx, dz);
      for (; acc < L; acc += 26) {
        side = -side; const o = (r.w / 2 + 0.9) * side, x = p[i][0] + dx * acc / L - dz / L * o, z = p[i][1] + dz * acc / L + dx / L * o;
        if (!ringside(x, z) && !world.solid(x, z) && !world.wet(x, z) && !lamps.some(q => Math.hypot(q.x - x, q.z - z) < 14)) lamps.push({ x, z, r: Math.atan2(-dx * side, -dz * side) + Math.PI / 2 });
        if (r.k === 0 && r.w > 6 && R() < 0.3) { const f = (r.w / 2 - 1.1) * side, cx = x + dz / L * (o - f), cz = z - dx / L * (o - f); if (!ringside(cx, cz) && !world.solid(cx, cz) && !world.wet(cx, cz) && !cars.some(q => Math.hypot(q.x - cx, q.z - cz) < 7)) cars.push({ x: cx, z: cz, r: Math.atan2(dx, dz), c: R() < 0.4 ? '#121214' : ['#b7b9bd', '#8b1f1f', '#20407a', '#e8e6df', '#3c4a3c'][R() * 5 | 0] }); }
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
  inst(box(0.6, 0.1, 0.22, 1.2, 5.92, 0), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffca80', emissiveIntensity: 5 }), lamps, false);
  inst(new THREE.CylinderGeometry(0.12, 0.2, 3, 6).translate(0, 1.5, 0), new THREE.MeshStandardMaterial({ color: '#4a382a' }), trees);
  inst(mergeGeometries([new THREE.IcosahedronGeometry(1.7, 1).translate(0, 4, 0), new THREE.IcosahedronGeometry(1.2, 1).translate(0.9, 3.4, 0.4), new THREE.IcosahedronGeometry(1.2, 1).translate(-0.7, 4.7, -0.5)]), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), trees);
  inst(mergeGeometries([box(1.8, 0.75, 4.3, 0, 0.75, 0), box(1.55, 0.6, 2.3, 0, 1.4, -0.2)]), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.4 }), cars);
  inst(mergeGeometries([box(1.57, 0.42, 2.0, 0, 1.4, -0.2), box(1.4, 0.45, 2.32, 0, 1.4, -0.2)]), new THREE.MeshStandardMaterial({ color: '#0c1016', roughness: 0.1 }), cars, false);
  inst(mergeGeometries([[-.85, 1.35], [.85, 1.35], [-.85, -1.35], [.85, -1.35]].map(([x, z]) => new THREE.CylinderGeometry(.36, .36, .22, 12).rotateZ(Math.PI / 2).translate(x, .36, z))), new THREE.MeshStandardMaterial({ color: '#0a0a0b' }), cars, false);
  inst(mergeGeometries([box(.35, .15, .05, .6, .85, -2.16), box(.35, .15, .05, -.6, .85, -2.16)]), new THREE.MeshStandardMaterial({ color: '#300', emissive: '#ff2010', emissiveIntensity: 2.5 }), cars, false);
  cars.forEach(c => world.block(c.x, c.z, 1.3, 5)); trees.forEach(t => world.block(t.x, t.z, .3, 5));
  // promenade railings
  const posts = [], rails = []; const co = pairs(city.coast).filter(p => p[1] > z0 && p[1] < z0 + H);
  for (let i = 0; i + 1 < co.length; i++) {
    const [p, q] = [co[i], co[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / L, nz = (q[0] - p[0]) / L, s = -1; // land is on the left going south
    const ox = nx * s * .6, oz = nz * s * .6;
    for (let d = 0; d < L; d += 2.4) posts.push({ x: p[0] + (q[0] - p[0]) * d / L + ox, z: p[1] + (q[1] - p[1]) * d / L + oz });
    for (const y of [.55, 1.05]) rails.push(new THREE.CylinderGeometry(.03, .03, L, 5).rotateX(Math.PI / 2).rotateY(Math.atan2(q[0] - p[0], q[1] - p[1])).translate((p[0] + q[0]) / 2 + ox, y, (p[1] + q[1]) / 2 + oz));
  }
  inst(new THREE.CylinderGeometry(.05, .07, 1.1, 6).translate(0, .55, 0), pole, posts, false);
  scene.add(new THREE.Mesh(mergeGeometries(rails), cutaway(pole.clone())));

  world.nearestStreet = (() => {
    const segs = []; for (const r of roads) if (r.n && !r.a) { const p = pairs(r.p); for (let i = 0; i + 1 < p.length; i++) segs.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], r.n]); }
    return (x, z) => { let best = 32, n = ''; for (const s of segs) { const dx = s[2] - s[0], dz = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); if (d < best) { best = d; n = s[4]; } } return { name: n, dist: best }; };
  })();
  world.update = (dt, t, cam) => { water.material.uniforms.t.value = t; sky.material.uniforms.t.value = t; sky.position.copy(cam.position); water.position.x = cam.position.x; water.position.z = cam.position.z; marks.update(dt, t); };
  world.sky = sky; world.marks = marks;
  onProgress(1, 'Gerrin!'); await tick();
  return world;
}
function inRing(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
const tick = () => new Promise(r => setTimeout(r, 0));
