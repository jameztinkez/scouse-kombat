// Where the fun is: wires between roofs, high places to climb, and soft things to land in. Worked out from the real map. No graphics.
import { makeZip } from './runner.js';
const hyp = Math.hypot;
export const VIEWS = [
  { id: 'liver', name: 'Royal Liver Building', at: [-319, -354], r: 14 }, { id: 'port', name: 'Port of Liverpool Building', at: [-226, -210], r: 45 }, { id: 'town', name: 'Town Hall dome', at: [-7, -514], r: 8 }, { id: 'dock', name: 'Albert Dock', at: [-100, 160], r: 45 },
  { id: 'wheel', name: 'Echo Arena roof', at: [-67, 560], r: 70 }, { id: 'l1', name: 'Liverpool ONE', at: [260, -130], r: 60 }, { id: 'exchange', name: 'Exchange Flags', at: [-70, -600], r: 50 }, { id: 'dale', name: 'Dale Street rooftops', at: [230, -590], r: 60 }, { id: 'lord', name: 'Lord Street rooftops', at: [230, -350], r: 45 }, { id: 'church', name: 'Church Street', at: [430, -290], r: 50 }, { id: 'james', name: 'James Street', at: [-50, -225], r: 40 },
];
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const flat = (s, x, z, r = 1, tol = .5) => { const y = s.topY(x, z); for (let a = 0; a < 6.28; a += .785) if (Math.abs(s.topY(x + Math.cos(a) * r, z + Math.sin(a) * r) - y) > tol) return false; return true; };
// open pavement: nothing on it, not water
export const openGround = (s, x, z, r = 2) => !s.wet(x, z) && Math.abs(s.topY(x, z) - s.groundY(x, z)) < .35 && [r / 2, r].every(q => [0, 1, 2, 3, 4, 5, 6, 7].every(i => { const a = i * .785, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q; return !s.wet(X, Z) && Math.abs(s.topY(X, Z) - s.groundY(X, Z)) < .35; }));
export function spiral(x, z, max, ok, step = 1.5) { for (let i = 0; ; i++) { const r = step * Math.sqrt(i) * .9; if (r > max) return null; const a = i * 2.39996, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (ok(X, Z)) return [X, Z]; } }
// a proper bit of roof near here
export const roofNear = (s, x, z, max = 45, min = 7) => spiral(x, z, max, (X, Z) => { const h = s.topY(X, Z) - s.groundY(X, Z); return h > min && h < 60 && flat(s, X, Z, 1.6, .5); }) || spiral(x, z, max * 2, (X, Z) => s.topY(X, Z) - s.groundY(X, Z) > 4 && flat(s, X, Z, 1, .8));
export const streetNear = (s, x, z, max = 40, r = 1.6) => spiral(x, z, max, (X, Z) => openGround(s, X, Z, r)) || [x, z];

export function makeToys(s, rooms = []) {
  const R = rng(1984), walls = [], seen = new Set();
  for (const l of s.bins.values()) for (const w of l) { if (seen.has(w)) continue; seen.add(w); const x = (w.a[0] + w.b[0]) / 2, z = (w.a[1] + w.b[1]) / 2; if (w.L < 6 || Math.abs(x) > 640 || Math.abs(z) > 800) continue; const g = s.groundY(x + w.nx * 2, z + w.nz * 2), h = w.y1 - g; if (h < 8 || h > 60) continue; const ix = x - w.nx * 1.5, iz = z - w.nz * 1.5; if (Math.abs(s.topY(ix, iz) - w.y1) > .4 || !flat(s, ix, iz, 1, .5)) continue; walls.push({ w, x, z, ix, iz, y: s.topY(ix, iz), g }); }
  walls.sort((a, b) => a.x - b.x || a.z - b.z); for (let i = walls.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [walls[i], walls[j]] = [walls[j], walls[i]]; }
  // ---- viewpoints ----
  const views = VIEWS.map(v => { let b = null; for (let x = v.at[0] - v.r; x <= v.at[0] + v.r; x++) for (let z = v.at[1] - v.r; z <= v.at[1] + v.r; z++) { const y = s.topY(x, z); if (y < 300 && (!b || y > b.y + .3) && s.built(x, z, 6) && flat(s, x, z, .7, .9)) b = { x, z, y }; } return b && { ...v, ...b }; }).filter(Boolean);
  // ---- soft landings, and the leaps that end in them ----
  const soft = [], leaps = [], addLeap = (x, z, y, max, r) => { const g = spiral(x, z, max, (X, Z) => hyp(X - x, Z - z) > 4 && openGround(s, X, Z, 2.6) && !soft.some(b => hyp(b.x - X, b.z - Z) < 6), 1.2); if (!g) return; const to = { x: g[0], z: g[1], y: s.groundY(...g), r: 2.3 }; soft.push(to); leaps.push({ from: [x, z], y, r, to }); };
  for (const v of views) { addLeap(v.x, v.z, v.y, 95, 4); v.leap = leaps.at(-1); }
  for (const q of walls) { if (leaps.length > 58) break; if (q.y - q.g < 11 || leaps.some(l => hyp(l.from[0] - q.ix, l.from[1] - q.iz) < 34)) continue; const X = q.x + q.w.nx * 4.5, Z = q.z + q.w.nz * 4.5; if (!openGround(s, X, Z, 2.6)) continue; const to = { x: X, z: Z, y: s.groundY(X, Z), r: 2.3 }; soft.push(to); leaps.push({ from: [q.ix, q.iz], y: q.y, r: 3.2, to }); }
  // ---- wires ----
  const zips = [], ends = [], clearLine = z => { for (let t = 2; t < z.L - 2; t += 1) { const x = z.a[0] + z.d[0] * t, w = z.a[2] + z.d[2] * t, y = z.a[1] + z.d[1] * t - Math.sin(t / z.L * Math.PI) * z.L * .012; if (s.topY(x, w) > y - (t < 5 || t > z.L - 5 ? 2.1 : 2.9)) return false; } return true; };
  for (const a of walls) { if (zips.length > 46) break; if (ends.some(e => hyp(e[0] - a.ix, e[1] - a.iz) < 34)) continue; let best = null, bs = 1e9; for (const b of walls) { const d = hyp(a.ix - b.ix, a.iz - b.iz), dy = a.y - b.y; if (d < 26 || d > 90 || dy < d * .05 || dy > d * .42 || ends.some(e => hyp(e[0] - b.ix, e[1] - b.iz) < 16)) continue; const sc = Math.abs(d - 58) - 6 * ((b.x - a.x) * a.w.nx + (b.z - a.z) * a.w.nz > 0); if (sc > bs) continue; const z = makeZip([a.ix, a.y + 2.7, a.iz], [b.ix, b.y + 2.7, b.iz]); if (clearLine(z)) { best = z; bs = sc; } } if (best) { zips.push(best); ends.push([best.a[0], best.a[2]], [best.b[0], best.b[2]]); } }
  return { views, soft, leaps, zips, walls };
}

// ---- finding a way along the streets, for people who need chasing ----
export function makeRoutes(city, s) {
  const N = new Map(), key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2), node = (x, z) => { const k = key(x, z); if (!N.has(k)) N.set(k, { x, z, to: [] }); return N.get(k); };
  for (const r of city.roads) { if (r.a) continue; for (let i = 0; i + 3 < r.p.length; i += 2) { const [ax, az, bx, bz] = r.p.slice(i, i + 4), mx = (ax + bx) / 2, mz = (az + bz) / 2; if (s.built(mx, mz) || s.built(ax, az) || s.built(bx, bz) || s.wet(mx, mz)) continue; const a = node(ax, az), b = node(bx, bz), d = hyp(ax - bx, az - bz); a.to.push([b, d]); b.to.push([a, d]); } }
  // only the big connected part is any use
  let main = []; const got = new Set(); for (const n of N.values()) { if (got.has(n)) continue; const c = [n]; got.add(n); for (let i = 0; i < c.length; i++) for (const [m] of c[i].to) if (!got.has(m)) { got.add(m); c.push(m); } if (c.length > main.length) main = c; }
  const near = (x, z) => main.reduce((b, n) => hyp(n.x - x, n.z - z) < hyp(b.x - x, b.z - z) ? n : b);
  return (...pts) => { const out = []; for (let i = 0; i + 1 < pts.length; i++) { const a = near(...pts[i]), b = near(...pts[i + 1]), D = new Map([[a, 0]]), P = new Map(), open = new Set([a]); while (open.size) { let n = null; for (const o of open) if (!n || D.get(o) < D.get(n)) n = o; if (n === b) break; open.delete(n); for (const [m, d] of n.to) { const q = D.get(n) + d; if (q < (D.get(m) ?? 1e9)) { D.set(m, q); P.set(m, n); open.add(m); } } } const leg = []; for (let n = b; n; n = P.get(n)) leg.unshift([n.x, n.z]); out.push(...(out.length ? leg.slice(1) : leg)); } return out; };
}
