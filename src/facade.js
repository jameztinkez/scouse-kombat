import * as THREE from 'three';

// Building fronts, drawn from knowledge of the real streets rather than from photographs.
// Each style is a 4 x 4 grid of window bays (3.5m wide, one storey high): the bottom row is the ground floor,
// the two middle rows repeat up the building and the top row is the top storey.
// Alongside colour we draw height, so the light catches sills and reveals, and a glass mask,
// so every window gets a room behind it.
export const STONE = 0, BRICK = 1, GLASS = 2, PLAIN = 3, LIVER = 4, DOCK = 5, GEORGIAN = 6, CONCRETE = 7, RETAIL = 8, CLASSICAL = 9, STRIPED = 10;
export const STYLES = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10];
const N = 1024, B = 256; // pixels per tile and per bay: about 73 to the metre

const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function pen(seed) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); return g; }, A = mk(), H = mk(), R = rng(seed);
  // h: height 0..1 (0.5 is the wall), t: how much of the building's own colour shows through, gl: glass
  const put = (path, col, h, t = 1, gl = 0) => { for (const [g, f] of [[A, col], [H, `rgb(${h * 255 | 0},${t * 255 | 0},${gl * 255 | 0})`]]) { if (!f) continue; g.fillStyle = f; g.beginPath(); path(g); g.fill(); } };
  const rect = (x, y, w, h, ...o) => put(g => g.rect(x, y, w, h), ...o);
  const open = (x, y, w, h, arch) => g => { if (!arch) return g.rect(x, y, w, h); const r = arch === 'round' ? w / 2 : w * .16, k = arch === 'round' ? w / 2 : (w * w / 4 + r * r) / (2 * r); g.moveTo(x, y + h); g.lineTo(x, y + r); if (arch === 'round') g.arc(x + w / 2, y + r, r, Math.PI, 0); else { const a = Math.asin(w / 2 / k); g.arc(x + w / 2, y + k, k, -Math.PI / 2 - a, -Math.PI / 2 + a); } g.lineTo(x + w, y + h); g.closePath(); };
  const P = {
    A, H, R, rect, put,
    brick(tone = 1) { rect(0, 0, N, N, '#b5a797', .44, .35); for (let j = 0; j < 192; j++) for (let i = -1; i < 64; i++) { const v = (178 + R() * 77) * tone | 0, w = R() < .05 ? .55 : 1; A.fillStyle = `rgb(${v * w | 0},${(v - 5) * w | 0},${(v - 9) * w | 0})`; const x = i * 16 + (j % 2) * 8, y = j * 5.333; A.fillRect(x, y, 15.2, 4.6); H.fillStyle = `rgb(${126 + R() * 12 | 0},255,0)`; H.fillRect(x, y, 15.2, 4.6); } },
    ashlar(w, h, deep = 0, y0 = 0, y1 = N) { rect(0, y0, N, y1 - y0, '#9d978c', .5 - .05 - deep, 1); for (let y = y0, j = 0; y < y1 - 1; y += h, j++) for (let x = -w; x < N; x += w) { const v = 222 + R() * 33 | 0; A.fillStyle = `rgb(${v},${v - 2},${v - 6})`; const X = x + (j % 2) * w / 2, e = deep ? 5 : 1.6; A.fillRect(X, y, w - e, h - e); H.fillStyle = `rgb(${128 + R() * 4 | 0},255,0)`; H.fillRect(X, y, w - e, h - e); } },
    grain(n = 9000, a = .06) { for (let i = 0; i < n; i++) { const s = 1 + R() * 3; A.fillStyle = `rgba(${R() < .5 ? '30,24,18' : '255,250,240'},${R() * a})`; A.fillRect(R() * N, R() * N, s, s * (1 + R() * 2)); } },
    // o: arch, cols, rows, frame colour, surround width and colour, sill, lintel, key, depth, bar
    win(x, y, w, h, o = {}) {
      const f = o.frame || '#ece7dc', t = o.st ?? 1, sc = o.sc || '#f6f2ea';
      if (o.sur) put(open(x - o.sur, y - o.sur, w + o.sur * 2, h + o.sur, o.arch), sc, .5 + (o.lift ?? .1), t);
      if (o.lintel) { const l = o.lintel; put(g => { g.moveTo(x - 10, y - l); g.lineTo(x + w + 10, y - l); g.lineTo(x + w + 3, y + 8); g.lineTo(x - 3, y + 8); g.closePath(); }, sc, .56, t); }
      if (o.ped) put(g => { g.moveTo(x - 26, y - 16); g.lineTo(x + w / 2, y - 16 - o.ped); g.lineTo(x + w + 26, y - 16); g.closePath(); }, sc, .74, t);
      if (o.ped === 0 || o.ped) { rect(x - 28, y - 26, w + 56, 12, sc, .8, t); }
      if (o.key) put(g => { g.moveTo(x + w / 2 - 13, y - 24); g.lineTo(x + w / 2 + 13, y - 24); g.lineTo(x + w / 2 + 8, y + 12); g.lineTo(x + w / 2 - 8, y + 12); g.closePath(); }, sc, .72, t);
      put(open(x, y, w, h, o.arch), '#6b655c', o.depth ?? .14, .5);
      A.save(); H.save(); for (const g of [A, H]) { g.beginPath(); open(x + 1, y + 1, w - 2, h - 1, o.arch)(g); g.clip(); }
      const b = o.bar ?? 4, e = o.edge ?? 7; rect(x, y, w, h, f, .22, 0); const c = o.cols || 2, r = o.rows || 2, pw = (w - e * 2 - b * (c - 1)) / c, ph = (h - e * 2 - b * (r - 1)) / r;
      if (o.arch) { put(open(x + e, y + e, w - e * 2, h - e * 2, o.arch), '#1d2530', .1, 0, 1); for (let i = 1; i < c; i++) rect(x + e + i * (pw + b) - b, y, b, h, f, .2, 0); for (let j = 1; j < r; j++) rect(x, y + e + j * (ph + b) - b, w, b * (o.sash && j === (r >> 1) ? 1.8 : 1), f, .2, 0); }
      else for (let i = 0; i < c; i++) for (let j = 0; j < r; j++) rect(x + e + i * (pw + b), y + e + j * (ph + b), pw, ph, '#1d2530', .1, 0, 1);
      A.restore(); H.restore();
      if (o.sill) { rect(x - 12, y + h, w + 24, o.sill, sc, .72, t); A.fillStyle = 'rgba(20,16,12,.30)'; A.fillRect(x - 12, y + h + o.sill, w + 24, 5); }
    },
    band(y, h, col, up = .66, t = 1) { rect(0, y, N, h, col, up, t); A.fillStyle = 'rgba(20,16,12,.28)'; A.fillRect(0, y + h, N, 4); },
  };
  return P;
}
const each = f => { for (let i = 0; i < 4; i++) f(i * B, i); };

const DRAW = {
  [STONE](p) { // Edwardian offices: ashlar, big sashes, a rusticated arcade at street level
    p.ashlar(85.33, 42.66); p.ashlar(128, 51.2, .12, 768, N); p.grain();
    each((x, i) => {
      p.win(x + 74, 52, 108, 148, { cols: 2, rows: 2, sash: 1, sur: 13, sill: 12 });
      for (const j of [1, 2]) p.win(x + 66, j * B + 50, 124, 166, { cols: 2, rows: 2, sash: 1, sur: 15, sill: 14, key: j === 1, ...(j === 2 ? (i % 2 ? { ped: 0 } : { ped: 26 }) : {}) });
      p.win(x + 48, 806, 160, 176, { arch: 'round', cols: 2, rows: 3, frame: '#2d3b33', sur: 14, key: 1, depth: .06 });
    });
    p.band(8, 18, '#f6f2ea', .8); p.band(B + 4, 10, '#efe9de'); p.band(744, 22, '#f6f2ea', .82); p.rect(0, 1000, N, 24, '#8f887c', .62);
  },
  [BRICK](p) { // Victorian warehouse
    p.brick(); each((x, i) => {
      for (const k of [26, 140]) p.win(x + k, 56, 90, 150, { arch: 'round', cols: 2, rows: 3, frame: '#39423c', sur: 9, sc: '#e2d2b8', st: .15, sill: 12 });
      for (const j of [1, 2]) p.win(x + 62, j * B + 52, 132, 164, { arch: 'seg', cols: 2, rows: 2, sash: 1, frame: '#dcd6c8', lintel: 0, sur: 11, sc: '#d9c9ae', st: .15, sill: 14, key: 1 });
      p.win(x + 40, 806, 176, 186, { arch: 'seg', cols: 3, rows: 2, frame: '#26332f', sur: 12, sc: '#d9c9ae', st: .15, depth: .06 });
    }); p.band(6, 16, '#d9c9ae', .8, .15); p.band(748, 20, '#d9c9ae', .78, .15); for (let i = 0; i < 32; i++) p.rect(i * 32, 24, 16, 12, '#c8b79b', .7, .2); p.grain(5000);
  },
  [GLASS](p) { // curtain walling
    p.rect(0, 0, N, N, '#4a5058', .5, .5); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { p.rect(i * 128 + 4, j * B + 52, 120, 200, '#1d2530', .34, 0, 1); p.rect(i * 128 + 4, j * B + 4, 120, 44, '#5c6570', .38, .7); }
    for (let i = 0; i <= 8; i++) p.rect(i * 128 - 4, 0, 8, N, '#9aa1a8', .8, .2); for (let j = 0; j < 4; j++) p.rect(0, j * B + 48, N, 5, '#8b929a', .66, .2);
  },
  [LIVER](p) { // grey granite: deep channelled base, then tall arched groups climbing the wall
    p.ashlar(102.4, 51.2, .05); p.ashlar(128, 64, .2, 768, N); p.grain(16000, .1);
    each(x => {
      for (const k of [40, 100, 160]) p.win(x + k, 88, 48, 126, { arch: 'round', cols: 1, rows: 3, frame: '#3a4a48', sur: 6, depth: .02, edge: 5 });
      for (const j of [1, 2]) { p.rect(x + 44, j * B, 168, B, '#d8d4ca', .3); for (const k of [54, 134]) p.win(x + k, j * B + 34, 68, 172, { cols: 2, rows: 3, frame: '#3a4a48', depth: .04, edge: 5 }); p.rect(x + 44, j * B + 212, 168, 36, '#e6e2d8', .42); p.rect(x + 122, j * B, 12, B, '#ece8de', .56); }
      p.rect(x, B, 34, B * 2, '#f1ede4', .74); p.rect(x + 222, B, 34, B * 2, '#f1ede4', .74);
      p.win(x + 52, 800, 152, 186, { arch: 'round', cols: 3, rows: 4, frame: '#2c3a38', sur: 24, lift: .16, key: 1, depth: 0 });
    }); p.band(8, 30, '#f3efe6', .9); p.band(56, 10, '#efeae0', .7); p.band(742, 26, '#f3efe6', .9);
  },
  [DOCK](p) { // Jesse Hartley's warehouses: plain brick, small iron windows, no ornament at all
    p.brick(.94); for (let j = 0; j < 4; j++) each(x => p.win(x + 78, j * B + 78, 100, 122, { arch: 'seg', cols: 5, rows: 5, frame: '#d8d2c4', bar: 3, edge: 5, depth: .1, sur: 7, sc: '#c98c72', st: .6, sill: 9 }));
    p.rect(0, 1004, N, 20, '#a79d8f', .66, .1); p.grain(9000, .1);
  },
  [GEORGIAN](p) { // Mathew Street and the old merchants' rows: narrow, tall, six-over-six
    p.brick(1.02); each((x, i) => {
      for (const k of [30, 144]) p.win(x + k, 74, 82, 118, { cols: 3, rows: 2, sash: 1, bar: 3, lintel: 20, sc: '#ece2cc', st: .1, sill: 10 });
      for (const j of [1, 2]) for (const k of [28, 142]) p.win(x + k, j * B + 40, 86, 176, { cols: 3, rows: 4, sash: 1, bar: 3, lintel: 22, sc: '#ece2cc', st: .1, sill: 11 });
      const c = ['#26352f', '#5a1d1c', '#1f2c44', '#2b2320'][i]; p.rect(x, 772, B, 252, c, .6, 0); p.rect(x + 6, 778, B - 12, 40, '#141210', .7, 0); p.rect(x + 14, 960, B - 28, 48, c, .7, 0); for (const k of [14, 98]) p.win(x + k, 830, 76, 126, { cols: 2, rows: 2, frame: c, bar: 5 }); p.rect(x + 184, 830, 58, 186, '#17120f', .3, 0); p.win(x + 190, 838, 46, 70, { cols: 1, rows: 1, frame: c });
    }); p.band(4, 14, '#ddd0b6', .8, .1); p.band(760, 12, '#ddd0b6', .8, .1); p.grain(6000, .08);
  },
  [CONCRETE](p) { // 1960s and 70s: ribbons of window between ribbed panels
    p.rect(0, 0, N, N, '#d5d0c6', .5); for (let j = 0; j < 4; j++) { for (let k = 0; k < 64; k++) p.rect(k * 16, j * B + 168, 9, 80, '#e0dbd1', .6); for (let i = 0; i < 8; i++) p.rect(i * 128 + 5, j * B + 24, 118, 130, '#1d2530', .22, 0, 1); for (let i = 0; i < 9; i++) p.rect(i * 128 - 4, j * B + 18, 8, 142, '#6a6a68', .4, .1); p.band(j * B + 156, 10, '#ece8df', .74); }
    each(x => p.rect(x - 14, 0, 28, N, '#e4dfd5', .8)); p.grain(14000, .12);
  },
  [RETAIL](p) { // Liverpool ONE: limestone panels and tall slots of glass over full-height shopfronts
    p.rect(0, 0, N, N, '#a9a59d', .42); for (let y = 0; y < 768; y += 64) for (let x = -64; x < N; x += 128) { const v = 226 + p.R() * 26 | 0; p.rect(x + (y / 64 % 2) * 64, y, 125, 61, `rgb(${v},${v - 2},${v - 7})`, .5); }
    for (const [x, w] of [[36, 78], [196, 170], [470, 78], [640, 78], [780, 190]]) { p.rect(x - 8, 40, w + 16, 676, '#4a4d50', .62, .1); for (let j = 0; j < 3; j++) { const c = Math.max(1, Math.round(w / 80)); for (let i = 0; i < c; i++) p.rect(x + i * w / c + 2, 48 + j * 224, w / c - 4, 208, '#1d2530', .2, 0, 1); } }
    p.rect(0, 768, N, 256, '#3b3d40', .56, 0); p.rect(0, 772, N, 40, '#26272a', .66, 0); for (let i = 0; i < 8; i++) p.rect(i * 128 + 4, 818, 120, 198, '#1d2530', .26, 0, 1); p.grain(4000);
  },
  [CLASSICAL](p) { // Portland stone palaces: pilasters, pediments, balustrade
    p.ashlar(128, 51.2); p.ashlar(128, 51.2, .14, 768, N); p.grain(9000, .05);
    each((x, i) => {
      p.win(x + 82, 96, 92, 104, { cols: 2, rows: 2, sur: 12, sill: 10 }); for (let k = 0; k < 12; k++) p.rect(x + 40 + k * 15, 24, 8, 34, '#f7f3ea', .72);
      p.win(x + 68, B + 70, 120, 146, { cols: 2, rows: 2, sash: 1, sur: 14, sill: 14 }); p.win(x + 66, 2 * B + 60, 124, 184, { cols: 2, rows: 3, sash: 1, sur: 15, sill: 12, ...(i % 2 ? { ped: 30 } : { ped: 0 }) });
      for (const s of [-24, 0]) { const X = x + s + (s ? 0 : 0); p.rect(X, B + 30, 24, 480, '#fbf7ee', .84); for (let k = 0; k < 3; k++) p.rect(X + 4 + k * 7, B + 62, 3, 430, '#d6d0c4', .74); } p.rect(x - 32, B + 14, 64, 14, '#fffaf0', .94); p.rect(x - 30, B + 28, 60, 26, '#e9e3d7', .9); p.rect(x - 32, 2 * B + 238, 64, 18, '#fffaf0', .92);
      if (!x) { p.rect(N - 24, B + 30, 24, 480, '#fbf7ee', .84); p.rect(N - 32, B + 14, 32, 14, '#fffaf0', .94); }
      p.win(x + 52, 806, 152, 180, { arch: 'round', cols: 2, rows: 3, frame: '#2d3a33', sur: 16, key: 1, depth: .05 });
    }); p.band(4, 18, '#fbf7ee', .86); p.band(60, 8, '#efe9de', .74); p.band(B - 14, 24, '#fbf7ee', .92); p.band(746, 22, '#fbf7ee', .86);
  },
  [STRIPED](p) { // Albion House, the old White Star Line office: red brick striped with Portland stone
    p.brick(); for (let y = 0; y < 768; y += 42.66) { p.rect(0, y, N, 17, '#efe6d3', .54, 0); for (let x = 0; x < N; x += 73) p.rect(x + (y % 85 > 40 ? 36 : 0), y, 2, 17, '#b9ad98', .46, 0); }
    p.ashlar(102.4, 51.2, .1, 768, N); p.rect(0, 768, N, 256, null, .5, 0); each(x => { for (const j of [0, 1, 2]) p.win(x + 70, j * B + 54, 116, 156, { cols: 2, rows: 2, sash: 1, sur: 14, sc: '#f4ecda', st: 0, sill: 14, key: 1 }); p.win(x + 52, 806, 152, 184, { arch: 'round', cols: 2, rows: 3, frame: '#24332d', sur: 14, sc: '#f4ecda', st: 0, key: 1, depth: .06 }); }); p.band(748, 20, '#f4ecda', .8, 0); p.grain(7000, .08);
  },
};

// Turn a drawing into two textures: colour + own-colour amount, and slope + glass + shade.
function bake(style) {
  const p = pen(style * 971 + 13); DRAW[style](p);
  const soft = document.createElement('canvas'); soft.width = soft.height = N; const s = soft.getContext('2d', { willReadFrequently: true }); s.filter = 'blur(1.1px)'; s.drawImage(p.H.canvas, 0, 0); const fine = s.getImageData(0, 0, N, N).data;
  s.filter = 'blur(9px)'; s.drawImage(p.H.canvas, 0, 0); const wide = s.getImageData(0, 0, N, N).data, col = p.A.getImageData(0, 0, N, N).data, raw = p.H.getImageData(0, 0, N, N).data, a = new Uint8Array(N * N * 4), b = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, o = ((N - 1 - y) * N + x) * 4, h = (X, Y) => fine[(((Y + N) % N) * N + (X + N) % N) * 4], dx = (h(x - 1, y) - h(x + 1, y)) / 255 * 7, dy = (h(x, y + 1) - h(x, y - 1)) / 255 * 7, L = 1 / Math.sqrt(1 + dx * dx + dy * dy);
    const shade = Math.min(1, Math.max(.35, 1 - (wide[i] - fine[i]) / 255 * 2.1)); a[o] = col[i] * shade; a[o + 1] = col[i + 1] * shade; a[o + 2] = col[i + 2] * shade; a[o + 3] = raw[i + 1]; b[o] = (dx * L * .5 + .5) * 255; b[o + 1] = (dy * L * .5 + .5) * 255; b[o + 2] = raw[i + 2]; b[o + 3] = shade * 255;
  }
  return [a, b].map((d, k) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); if (!k) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; });
}

const NOISE = 'float fh(vec2 p){ p=fract(p*vec2(.1031,.1130)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*37.7); } float fn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+vec2(1,1)),f.x),f.y); }';
// Rooms behind windows: follow the eye through the glass to the walls, floor and ceiling of a box.
export const ROOM = `vec3 room(vec3 d,vec2 p,vec3 size,float id,out float bright){ d.z=max(d.z,.02); vec3 s=sign(d+1e-5); vec3 far=vec3(s.x>0.?size.x:0.,s.y>0.?size.y:0.,size.z); vec3 t=(far-vec3(p,0.))/(d+1e-5*s); float m=min(min(t.x,t.y),t.z); vec3 h=vec3(p,0.)+d*m; vec3 c; float k=fh(vec2(id,3.1));
  vec3 wall=mix(vec3(.62,.55,.44),vec3(.42,.47,.5),step(.5,k)); if(m==t.y) c=s.y>0.?vec3(.75):vec3(.24,.17,.12); else if(m==t.z){ c=wall; float px=fract(h.x/size.x*2.+k); c=mix(c,vec3(.2,.14,.12)+.25*k,step(.2,px)*step(px,.55)*step(h.y,size.y*.52)*.8); c=mix(c,vec3(.8,.75,.6),step(.68,px)*step(px,.86)*step(size.y*.45,h.y)*step(h.y,size.y*.7)*.6);} else c=wall*.7;
  bright=1.-.55*h.z/size.z; return c*bright; }`;

// chain keeps a material's own shader changes when the fight camera's cutaway is added on top
export function facadeMaterial(style, cutaway) {
  const [map, det] = bake(style), modern = style === GLASS || style === RETAIL || style === CONCRETE, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 });
  m.userData.key = 'facade'; m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tMap: { value: map }, tDet: { value: det }, uLit: { value: modern ? .34 : .16 }, uCool: { value: modern ? 1 : 0 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv2; varying vec2 vF; varying vec2 vB; varying vec3 vFN; varying vec3 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=uv; vB=uv2; vFN=normal; vFP=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vF; varying vec2 vB; varying vec3 vFN; varying vec3 vFP; uniform sampler2D tMap,tDet; uniform float uLit,uCool; ${NOISE} ${ROOM} vec4 fDet; vec3 fT; vec3 fRoom;`)
      .replace('#include <map_fragment>', `
      vec2 cell=floor(vF), f=fract(vF); float row=vB.x<0.?1.+mod(cell.y,2.):cell.y<.5?0.:cell.y>vB.x-1.5?3.:1.+mod(cell.y,2.); if(vB.x<0.&&cell.y>-vB.x-1.5) row=3.;
      vec2 fuv=vec2(mod(cell.x,4.)+f.x,row+f.y)/4., gx=dFdx(vF)/4., gy=dFdy(vF)/4.;
      vec4 fc=textureGrad(tMap,fuv,gx,gy); fDet=textureGrad(tDet,fuv,gx,gy); fT=normalize(cross(vFN,vec3(0.,1.,0.)));
      float glass=smoothstep(.4,.6,fDet.b), away=length(vFP-cameraPosition);
      if(glass<.99){ vec2 g=vec2(dot(vFP,fT),vFP.y); float soot=fn(g*vec2(.9,.16))*.55+fn(g*vec2(4.,.5))*.3+fn(g*.13)*.4; vec3 own=mix(vec3(1.),vColor.rgb,fc.a); fc.rgb*=own; fc.rgb*=mix(1.06,.70,soot*.85); fc.rgb*=mix(.62,1.,smoothstep(-.2,2.6,vFP.y+fn(g*1.7)*.9)); fc.rgb*=1.-.16*smoothstep(.5,.0,abs(fract(vF.y)-.02))*fn(g*vec2(7.,.4)); }
      fRoom=vec3(0.); if(glass>.01){ vec3 d=normalize(vFP-cameraPosition); vec3 ld=vec3(dot(d,fT),d.y,-dot(d,vFN)); float id=fh(cell+vB.y*17.3), lit=step(1.-uLit,fh(cell*1.7+vB.y*5.1)); float br; vec3 r=room(ld,f*vec2(3.5,3.5),vec3(3.5,3.5,4.2),id*91.,br);
        vec3 lamp=mix(vec3(1.,.70,.36),vec3(.93,.95,.9),uCool*step(.35,id)); fRoom=r*mix(vec3(.055,.065,.08),lamp*1.25,lit); float blind=fh(vec2(id*51.,2.)); float drop=blind>.62?(blind-.62)*2.2:0.; fRoom=mix(fRoom,mix(vec3(.20,.19,.17),lamp*.85,lit)*(.85+.15*sin(f.y*170.)),step(1.-drop,f.y)); fRoom=mix(fRoom,vec3(.05,.06,.07)+lamp*lit*.42,smoothstep(120.,260.,away)); }
      diffuseColor.rgb=mix(fc.rgb,vec3(.012,.016,.02),glass);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.07,glass);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 n=(fDet.rg*2.-1.)*(1.-glass)*(1.-.6*smoothstep(60.,220.,away)); vec3 T=normalize((viewMatrix*vec4(fT,0.)).xyz), U=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); normal=normalize(normal*sqrt(max(.05,1.-dot(n,n)))+T*n.x+U*n.y); normal=normalize(normal+glass*T*(fh(cell*3.3+vB.y)-.5)*.05); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vec3(.13),glass); material.specularColorBlended=mix(material.specularColorBlended,vec3(.13),glass);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=fRoom*glass*(1.-pow(1.-abs(dot(normalize(vFP-cameraPosition),vFN)),3.)*.8);');
  };
  return cutaway(m);
}

// Stone trim, roofs and plinths: slate on the slopes, felt on the flats, weathering on everything.
export function plainMaterial(cutaway) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86 }); m.userData.key = 'plain';
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFN; varying vec3 vFP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFN=normal; vFP=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vFN; varying vec3 vFP; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      { float up=vFN.y, near=1.-smoothstep(40.,130.,length(vFP-cameraPosition)); vec3 T=normalize(cross(abs(up)>.97?vec3(1.,0.,0.):vFN,vec3(0.,1.,.001))); vec2 g=vec2(dot(vFP,T),vFP.y); float k=.74+.42*fn(g*vec2(.8,.2))+.12*(fn(g*6.)-.5);
        if(up>.2&&up<.97){ vec2 q=vec2(g.x/.36,0.); q.y=vFP.y/max(.15,sqrt(1.-up*up))/.24; q.x+=.5*mod(floor(q.y),2.); vec2 e=fract(q); k=(.72+.4*fh(floor(q)))*mix(1.,(.62+.38*smoothstep(0.,.16,e.y))*(.75+.25*smoothstep(0.,.07,e.x)),near)*(.75+.4*fn(vFP.xz*.3)); }
        else if(up>=.97) k=.62+.5*fn(vFP.xz*.35)+.2*(fn(vFP.xz*3.)-.5);
        diffuseColor.rgb*=k; }`);
  };
  return cutaway(m);
}
