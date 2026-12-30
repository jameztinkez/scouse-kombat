// The shape of the city, for anything that needs to stand on it, climb it or hook on to it. No graphics.
export const BOUNDS = { x0: -700, z0: -850, w: 1500, h: 1700 };
export const WATER = -3;
const RES = 2, BIN = 8; // cells per metre, and metres per bin of walls
export const pairs = f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]); return r; };
export function inRing(x, z, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };

export class Space {
  constructor(city, land) {
    this.land = land; this.city = city; this.g = city.land; const { x0, z0, w, h } = BOUNDS; this.W = w * RES; this.H = h * RES;
    this.top = new Int16Array(this.W * this.H); this.wetCell = new Uint8Array(this.W * this.H); this.bins = new Map(); this.x0 = x0; this.z0 = z0;
    for (let j = 0, k = 0; j < this.H; j++) for (let i = 0; i < this.W; i++, k++) this.top[k] = this.groundY(x0 + (i + .5) / RES, z0 + (j + .5) / RES) * 100;
    // water first, then whatever crosses it
    const sea = [[-4000, -1600], ...pairs(city.coast), [-4000, 1600]]; this.fill([sea], k => this.wetCell[k] = 1); for (const o of city.water) this.fill([pairs(o.o), ...(o.i || []).map(pairs)], k => this.wetCell[k] = 1);
    const dry = k => this.wetCell[k] = 0; for (const p of city.piers) p.a ? this.fill([pairs(p.p)], dry) : this.stroke(pairs(p.p), 3, dry); for (const r of city.roads) r.a ? this.fill([pairs(r.p)], dry) : this.stroke(pairs(r.p), r.w, dry);
    for (let k = 0; k < this.top.length; k++) if (this.wetCell[k]) this.top[k] = WATER * 100;
    for (const b of [...city.buildings].sort((a, c) => a.y + (a.m || 0) - c.y - (c.m || 0))) this.addBuilding(b);
  }
  // the ground itself, with nothing on it
  groundY(x, z) {
    const { x0, z0, s, nx, nz } = this.g, u = Math.min(nx - 1.001, Math.max(0, (x - x0) / s)), v = Math.min(nz - 1.001, Math.max(0, (z - z0) / s)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i, L = this.land;
    // same diagonal as the ground mesh, so feet meet the floor exactly
    const p = L[k], q = L[k + 1], r = L[k + nx], t = L[k + nx + 1]; return (a + b < 1 ? p + (q - p) * a + (r - p) * b : t + (r - t) * (1 - a) + (q - t) * (1 - b)) / 100;
  }
  idx(x, z) { const i = Math.floor((x - this.x0) * RES), j = Math.floor((z - this.z0) * RES); return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i; }
  // the highest thing you could stand on here: street, car, roof
  topY(x, z) { const k = this.idx(x, z); if (k < 0) return 400; const t = this.top[k] / 100; if (this.wetCell[k]) return t; const g = this.groundY(x, z); return t < g + .3 ? g : t; }
  wet(x, z) { const k = this.idx(x, z); return k >= 0 && this.wetCell[k] === 1 && this.top[k] < WATER * 100 + 50; }
  built(x, z, by = 2) { const k = this.idx(x, z); return k < 0 || !this.wetCell[k] && this.top[k] / 100 > this.groundY(x, z) + by; }
  fill(rings, f) { // even-odd scanline fill, one call per half-metre cell
    let lo = 1e9, hi = -1e9; for (const r of rings) for (const p of r) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    for (let j = Math.max(0, Math.floor((lo - this.z0) * RES)); j <= Math.min(this.H - 1, Math.floor((hi - this.z0) * RES)); j++) {
      const z = this.z0 + (j + .5) / RES, xs = []; for (const r of rings) for (let i = 0, n = r.length - 1; i < r.length; n = i++) if ((r[i][1] > z) !== (r[n][1] > z)) xs.push((r[n][0] - r[i][0]) * (z - r[i][1]) / (r[n][1] - r[i][1]) + r[i][0]); xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil((xs[q] - this.x0) * RES - .5)); i <= Math.min(this.W - 1, Math.floor((xs[q + 1] - this.x0) * RES - .5)); i++) f(j * this.W + i, this.x0 + (i + .5) / RES, z);
    }
  }
  stroke(p, w, f) { for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * w / 2, nz = (b[0] - a[0]) / L * w / 2, ex = (b[0] - a[0]) / L * w / 2, ez = (b[1] - a[1]) / L * w / 2; this.fill([[[a[0] + nx - ex, a[1] + nz - ez], [b[0] + nx + ex, b[1] + nz + ez], [b[0] - nx + ex, b[1] - nz + ez], [a[0] - nx - ex, a[1] - nz - ez]]], f); } }
  addWall(a, b, y0, y1, of) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .3) return; const w = { a, b, y0, y1, L, of, nx: (b[1] - a[1]) / L, nz: -(b[0] - a[0]) / L }, n = Math.ceil(L / 4), seen = new Set();
    for (let i = 0; i <= n; i++) { const k = Math.floor((a[0] + (b[0] - a[0]) * i / n) / BIN) * 4096 + Math.floor((a[1] + (b[1] - a[1]) * i / n) / BIN); if (seen.has(k)) continue; seen.add(k); this.bins.get(k)?.push(w) ?? this.bins.set(k, [w]); }
  }
  addBuilding(b) {
    const ring = pairs(b.o), holes = (b.i || []).map(pairs), m = b.y + (b.m || 0), h = b.y + b.h, rh = b.r ? Math.min(b.rh, b.h - (b.m || 0)) : 0, eave = h - rh;
    if (b.m > 3) { let held = 0; for (const p of ring) { let ok = 0; for (let a = 0; a < 6.28 && !ok; a += .785) for (const r of [1, 3]) { const k = this.idx(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r); if (k >= 0 && this.top[k] / 100 > m - 2.5) ok = 1; } held += ok; } if (held < ring.length * .5) return; } // canopies and bridges: you go under them
    let deep = 1, slope; if (b.r === 'skillion') { const pr = ring.map(p => p[0] * Math.sin((b.rd || 0) * Math.PI / 180) - p[1] * Math.cos((b.rd || 0) * Math.PI / 180)), lo = Math.min(...pr), hi = Math.max(...pr); slope = (x, z) => 1 - (x * Math.sin((b.rd || 0) * Math.PI / 180) - z * Math.cos((b.rd || 0) * Math.PI / 180) - lo) / (hi - lo || 1); }
    const edge = (x, z) => { let d = 1e9; for (let i = 0; i < ring.length; i++) d = Math.min(d, segDist(x, z, ring[i], ring[(i + 1) % ring.length])); return d; };
    if (rh && !slope) { deep = .5; this.fill([ring], (k, x, z) => deep = Math.max(deep, edge(x, z))); }
    this.fill([ring, ...holes], (k, x, z) => { let y = eave; if (rh) { const t = slope ? slope(x, z) : Math.min(1, edge(x, z) / deep); y += rh * (/dome|onion|round/.test(b.r) ? Math.sqrt(1 - (1 - t) ** 2) : t); } this.top[k] = Math.max(this.top[k], Math.min(32000, y * 100)); this.wetCell[k] = 0; });
    for (const r of [ring, ...holes]) for (let i = 0; i < r.length; i++) this.addWall(r[i], r[(i + 1) % r.length], m, eave, b);
  }
  // put a small solid thing down (car, tree, bin)
  block(x, z, r, y) { for (let a = -r; a <= r; a += .5) for (let b = -r; b <= r; b += .5) { const k = this.idx(x + a, z + b); if (k >= 0 && a * a + b * b <= r * r) this.top[k] = Math.max(this.top[k], y * 100); } }
  // the wall face nearest to a point at height y, with its outward direction
  wall(x, z, y, reach = 1.3) {
    let best = null, bd = reach; const I = Math.floor(x / BIN), J = Math.floor(z / BIN);
    for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) for (const w of this.bins.get(i * 4096 + j) || []) { if (y > w.y1 - .05 || y < w.y0 - 2.2) continue; const d = segDist(x, z, w.a, w.b); if (d < bd && (x - w.a[0]) * w.nx + (z - w.a[1]) * w.nz > -.6) { bd = d; best = w; } }
    return best && { w: best, d: bd, nx: best.nx, nz: best.nz, top: best.y1 };
  }
  // first solid thing along a line
  ray(x, y, z, dx, dy, dz, max, step = .4) { for (let t = step; t < max; t += step) { const X = x + dx * t, Y = y + dy * t, Z = z + dz * t; if (Y < this.topY(X, Z)) return { t, x: X, y: Y, z: Z, top: this.topY(X, Z) }; } return null; }
}
