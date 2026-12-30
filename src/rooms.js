// Buildings you can go in. Works out where a room really fits inside the mapped walls, and what's solid in there. No graphics.
import { inRing, pairs } from './space.js';
const H = 4.2, WALL = .4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hyp = Math.hypot;

export const PLACES = [
  { id: 'liver', name: 'Royal Liver Building', at: [-330, -345], kind: 'grand', floors: 5 },
  { id: 'cunard', name: 'Cunard Building', at: [-275, -262], kind: 'grand', floors: 4 },
  { id: 'dock', name: 'Albert Dock warehouse', at: [-128, 180], kind: 'warehouse', floors: 3 },
  { id: 'station', name: 'James Street Station', at: [-40, -228], kind: 'station', floors: 3 },
  { id: 'india', name: 'India Buildings', at: [-60, -428], kind: 'office', floors: 5 },
  { id: 'townhall', name: 'The Town Hall', at: [18, -508], kind: 'grand', floors: 2 },
  { id: 'dale', name: 'The Bevvy', at: [130, -590], kind: 'pub', floors: 3 },
  { id: 'cavern', name: 'The Cavern-ish Club', at: [262, -432], kind: 'club', floors: 3 },
  { id: 'castle', name: 'Castle Street Bank', at: [36, -420], kind: 'office', floors: 4 },
  { id: 'exchange', name: 'Exchange Flags', at: [-20, -565], kind: 'office', floors: 4 },
  { id: 'l1', name: 'Liverpool ONE', at: [230, -150], kind: 'shop', floors: 3 },
  { id: 'lord', name: 'Dead Good Gifts', at: [210, -335], kind: 'shop', floors: 3 },
  { id: 'church', name: 'Trackies R Us', at: [420, -300], kind: 'shop', floors: 3 },
  { id: 'victoria', name: 'Yer Nan\'s Cafe', at: [230, -500], kind: 'pub', floors: 3 },
  { id: 'tithe', name: 'The Exchange', at: [60, -640], kind: 'office', floors: 4 },
];

export class Room {
  constructor(o) { Object.assign(this, o); this.r = hyp(this.w, this.d); this.stairs(); }
  // room coordinates: u along the front wall, v going in from the door
  local(x, z) { const dx = x - this.ox, dz = z - this.oz; return [dx * this.tx + dz * this.tz, -(dx * this.nx + dz * this.nz)]; }
  world(u, v) { return [this.ox + this.tx * u - this.nx * v, this.oz + this.tz * u - this.nz * v]; }
  inside(x, z, m = 0) { const [u, v] = this.local(x, z); return u > this.u0 + m && u < this.u1 - m && v > WALL + m && v < this.d - m; }
  level(y) { return clamp(Math.floor((y - this.y0 + .6) / H), 0, this.n - 1); }
  lane(k) { return this.sv + this.sw * (k % 2 ? .5 : 1.5); }
  // flights run along the back wall, turning at each floor
  stairs() { const L = Math.min(8.4, this.w - 3.2); this.sw = 1.7; this.run = L; this.su = (this.u0 + this.u1) / 2 - L / 2; this.sv = this.d - .15 - this.sw * 2; this.hatch = this.world(this.su + L / 2, this.sv - 1.6); }
  flight(k, u) { const t = clamp((u - this.su) / this.run, 0, 1); return this.y0 + k * H + (k % 2 ? 1 - t : t) * H; }
  onStairs(u, v) { return v > this.sv && u > this.su && u < this.su + this.run; }
  floor(x, z, y) {
    const [u, v] = this.local(x, z); if (u < this.u0 + .28 || u > this.u1 - .28 || v < WALL + .1 || v > this.d - .12) return 400; const k = this.level(y), base = this.y0 + k * H;
    if (this.onStairs(u, v)) { // two lanes: even flights climb along the back wall, odd ones come back in front
      const q = v > this.sv + this.sw ? 0 : 1, j = k % 2 === q ? k : k - 1; if (j >= 0 && j < this.n - 1) { const h = this.flight(j, u); return h > y + .75 || h < y - 1.6 ? 400 : h; } return base; }
    for (const b of this.solid) if (b.k === k && Math.abs(u - b.u) < b.w / 2 && Math.abs(v - b.v) < b.d / 2) return base + b.h;
    return base;
  }
  ceil(y) { return this.y0 + (this.level(y) + 1) * H - .3; }
  // doors and open windows: gaps in the front (or back) wall
  opening(x, z, y) { const [u, v] = this.local(x, z); for (const o of this.openings) if (Math.abs(u - o.u) < o.w / 2 - .1 && v > -.75 && v < WALL + .9 && y > o.y - .9 && y < o.y + o.h - .6) return o; return null; }
}

export function makeRooms(space, places = PLACES) {
  const byId = new Map(); for (const b of space.city?.buildings || []) if (b.id) byId.get(b.id)?.push(b) ?? byId.set(b.id, [b]);
  return places.map(p => fit(space, p, byId)).filter(Boolean);
}
function fit(space, p, byId) {
  const seen = new Set(), cand = []; for (const l of space.bins.values()) for (const w of l) { if (seen.has(w) || w.L < 5 || !w.of?.id || w.of.m) continue; seen.add(w); const mx = (w.a[0] + w.b[0]) / 2, mz = (w.a[1] + w.b[1]) / 2, d = hyp(mx - p.at[0], mz - p.at[1]); if (d < 60) cand.push([d, w]); }
  cand.sort((a, b) => a[0] - b[0]); let best = null;
  for (const [far, w] of cand) {
    const tx = (w.b[0] - w.a[0]) / w.L, tz = (w.b[1] - w.a[1]) / w.L, zones = byId.get(w.of.id).filter(b => !b.m).map(b => [pairs(b.o), b.y + b.h - (b.r ? b.rh : 0), (b.i || []).map(pairs)]);
    for (const f of [.5, .3, .7]) {
      if (w.L * Math.min(f, 1 - f) < 2) continue; const ox = w.a[0] + (w.b[0] - w.a[0]) * f, oz = w.a[1] + (w.b[1] - w.a[1]) * f, y0 = space.groundY(ox + w.nx * 1.2, oz + w.nz * 1.2) + .06;
      // you need a street outside to come in from
      if ([1, 2, 3, 4].some(q => Math.abs(space.topY(ox + w.nx * q, oz + w.nz * q) - y0) > .8 || space.wet(ox + w.nx * q, oz + w.nz * q))) continue;
      for (let n = p.floors; n >= 2; n--) {
        const need = y0 + n * H + .4, ok = (u, v) => { const x = ox + tx * u - w.nx * v, z = oz + tz * u - w.nz * v; return zones.some(([o, h, i]) => h > need && inRing(x, z, o) && !i.some(q => inRing(x, z, q))); };
        let a = 0, b = 0, d = 0; const col = (u, D) => { for (let v = .5; v <= D; v += .75) if (!ok(u, v)) return false; return ok(u, D); }; for (const D of [15, 12, 9.5, 7.5]) { a = b = 0; d = D; if (!col(0, D)) continue; while (a > -9 && a > -w.L * f + .3 && col(a - 1, D)) a--; while (b < 9 && b < w.L * (1 - f) - .3 && col(b + 1, D)) b++; if (b - a >= 9) break; }
        if (b - a < 9 || !col(0, d)) continue; const score = (b - a) * d + n * 22 - far * 2.2; if (!best || score > best.score) best = { score, w, ox, oz, y0, n, tx, tz, u0: a, u1: b, d }; break;
      }
    }
  }
  if (!best) return null; const { w } = best, W = best.u1 - best.u0;
  const openings = [{ u: 0, w: 2, h: 2.7, y: best.y0, door: 1 }]; for (let k = 1; k < best.n; k++) for (const u of W > 12 ? [best.u0 + W * .25, best.u0 + W * .75] : [best.u0 + W * .5]) if (openings.length < 9) openings.push({ u, w: 1.7, h: 2.3, y: best.y0 + k * H + .25, win: k });
  const r = new Room({ id: p.id, name: p.name, kind: p.kind, ox: best.ox, oz: best.oz, tx: best.tx, tz: best.tz, nx: w.nx, nz: w.nz, u0: best.u0, u1: best.u1, w: W, d: best.d, n: best.n, y0: best.y0, y1: best.y0 + best.n * H, openings, solid: [] });
  [r.cx, r.cz] = r.world((r.u0 + r.u1) / 2, r.d / 2); [r.dx, r.dz] = r.world(0, -1.4); r.roof = space.topY(r.hatch[0], r.hatch[1]); furnish(r); return r;
}
// Furniture you can jump on to. Each piece: floor k, centre u,v, size w,d,h, and what it is.
function furnish(r) {
  const mid = (r.u0 + r.u1) / 2, put = (k, u, v, w, d, h, what) => { if (u - w / 2 < r.u0 + .5 || u + w / 2 > r.u1 - .5 || v + d / 2 > r.sv - 1.1 || v - d / 2 < 1.7) return; r.solid.push({ k, u, v, w, d, h, what }); }, back = r.sv - 1.4;
  for (let k = 0; k < r.n; k++) {
    const side = [r.u0 + 1.5, r.u1 - 1.5];
    if (r.kind === 'pub') { put(k, r.u0 + 2, back / 2 + 1, 1, Math.min(5, back - 3), 1.1, 'bar'); for (let v = 2.8; v < back; v += 2.6) put(k, r.u1 - 2.2, v, 1.2, 1.2, .75, 'table'); }
    else if (r.kind === 'club') { if (!k) put(k, r.u1 - 3, back - 1, 4, 2, .7, 'stage'); put(k, r.u0 + 2, back / 2 + 1, 1, 4, 1.1, 'bar'); put(k, mid + 1, 3.4, 1, 1, 1, 'speaker'); }
    else if (r.kind === 'shop') for (let u = r.u0 + 2; u < r.u1 - 1; u += 2.7) { if (Math.abs(u) < 1.5) continue; put(k, u, back / 2 + 1.2, .8, Math.min(4.4, back - 3.2), 1.5, 'shelf'); }
    else if (r.kind === 'warehouse') { let q = 3 + k * 5; for (let v = 2.9; v < back; v += 2.2) for (const u of side) { q = (q * 7 + 3) % 11; if (q > 3) put(k, u + (q % 3 - 1) * .2, v, 1.3, 1.3, q > 7 ? 2.4 : 1.2, 'crate'); } }
    else if (r.kind === 'station') { if (!k) { for (const u of [mid - 3, mid - 1.5, mid + 1.5, mid + 3]) put(k, u, back * .55, .35, 1.6, 1, 'gate'); } else for (const u of side) put(k, u, back / 2 + 1, .7, 2.4, .5, 'bench'); }
    else if (r.kind === 'office') for (let v = 3; v < back; v += 2.6) for (const u of [r.u0 + 2.2, r.u1 - 2.2]) put(k, u, v, 1.8, .9, .76, 'desk');
    else { put(k, mid - W4(r), 3.6, .9, .9, 3.9, 'column'); put(k, mid + W4(r), 3.6, .9, .9, 3.9, 'column'); put(k, k ? mid : r.u1 - 2.4, back - .6, 2.6, .9, 1.1, 'counter'); }
  }
}
const W4 = r => r.w * .3;
