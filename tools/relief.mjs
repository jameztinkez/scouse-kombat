// Turns the raw height survey into things the game can use: a smooth ground surface, and roofs with real steps in them.
export const GRID = { x0: -700, z0: -850, s: 5, nx: 301, nz: 341 };
const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const pairs = f => { const r = []; for (let i = 0; i < f.length; i += 2) r.push([f[i], f[i + 1]]); return r; };
const median = a => { a = a.filter(Number.isFinite).sort((p, q) => p - q); return a.length ? a[a.length >> 1] : NaN; };
const r1 = v => Math.round(v * 10) / 10;

export function landGrid(dtm, water, coast) {
  const { x0, z0, s, nx, nz } = GRID, H = new Float64Array(nx * nz), known = new Uint8Array(nx * nz), sea = [[-4000, -1600], ...coast, [-4000, 1600]], pools = water.map(w => [pairs(w.o), (w.i || []).map(pairs)]);
  const wet = (x, z) => inside(x, z, sea) || pools.some(([o, i]) => inside(x, z, o) && !i.some(h => inside(x, z, h)));
  const ref = 6.8; // the quayside at the Pier Head is our zero
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * s, z = z0 + j * s, v = []; for (const a of [-1.6, 0, 1.6]) for (const b of [-1.6, 0, 1.6]) if (!wet(x + a, z + b)) v.push(dtm(x + a, z + b));
    const m = median(v); if (v.length > 3 && Number.isFinite(m)) { H[j * nx + i] = Math.max(-1.2, m - ref); known[j * nx + i] = 1; }
  }
  // carry the quay level out over the water, nearest first
  let edge = []; for (let k = 0; k < H.length; k++) if (known[k]) edge.push(k);
  while (edge.length) { const next = []; for (const k of edge) { const i = k % nx, j = k / nx | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + a, q = j + b, n = q * nx + p; if (p < 0 || q < 0 || p >= nx || q >= nz || known[n]) continue; known[n] = 1; H[n] = H[k]; next.push(n); } } edge = next; }
  // take the survey's speckle out but leave the hills
  for (let pass = 0; pass < 2; pass++) { const C = H.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const k = j * nx + i; H[k] = C[k] * .4 + (C[k - 1] + C[k + 1] + C[k - nx] + C[k + nx]) * .15; } }
  const cm = Int16Array.from(H, v => Math.round(v * 100));
  const at = (x, z) => { const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / s)), v = Math.min(nz - 1.001, Math.max(0, (z - z0) / s)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i; return (cm[k] * (1 - a) * (1 - b) + cm[k + 1] * a * (1 - b) + cm[k + nx] * (1 - a) * b + cm[k + nx + 1] * a * b) / 100; };
  const around = ring => { const v = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)); for (let k = 0; k < n; k++) v.push(at(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n)); }); return [r1(Math.min(...v) - .1), v.reduce((a, b) => a + b, 0) / v.length, Math.max(...v)]; };
  return { ref, at, around, head: GRID, bytes: () => cm };
}

// Cut a polygon down to an axis-aligned box in its own frame (Sutherland-Hodgman).
function clip(poly, box) {
  for (const [ax, lim, sg] of [[0, box[0], 1], [0, box[2], -1], [1, box[1], 1], [1, box[3], -1]]) { const out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], a = (p[ax] - lim) * sg, b = (q[ax] - lim) * sg; if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } poly = out; if (poly.length < 3) return []; }
  return poly.filter((p, i) => { const q = poly[(i + 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .12; });
}
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
const toEdge = (x, z, r) => { let m = 1e9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const dx = r[j][0] - r[i][0], dz = r[j][1] - r[i][1], t = Math.max(0, Math.min(1, ((x - r[i][0]) * dx + (z - r[i][1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - r[i][0] - t * dx, z - r[i][1] - t * dz)); } return m; };

// Returns the blocks a building is really made of, or null when the survey can't say (it was built since, or lies off the edge).
export function roofZones(p, a, roofY, ground, shape) {
  const ring = p.o, holes = p.h; let best = 0, th = 0; const turn = new Map();
  ring.forEach((q, i) => { const n = ring[(i + 1) % ring.length], L = Math.hypot(n[0] - q[0], n[1] - q[1]); let t = Math.atan2(n[1] - q[1], n[0] - q[0]) % (Math.PI / 2); if (t < 0) t += Math.PI / 2; const k = Math.round(t / .05) % 31; const e = turn.get(k) || [0, t]; e[0] += L; turn.set(k, e); if (e[0] > best) { best = e[0]; th = e[1]; } });
  const c = Math.cos(th), s = Math.sin(th), U = q => [q[0] * c + q[1] * s, -q[0] * s + q[1] * c], W = q => [q[0] * c - q[1] * s, q[0] * s + q[1] * c], L = ring.map(U);
  const u0 = Math.min(...L.map(q => q[0])), u1 = Math.max(...L.map(q => q[0])), v0 = Math.min(...L.map(q => q[1])), v1 = Math.max(...L.map(q => q[1]));
  const size = a > 12000 ? 7 : a > 6000 ? 5 : a > 1200 ? 4 : 3, nu = Math.max(1, Math.round((u1 - u0) / size)), nv = Math.max(1, Math.round((v1 - v0) / size)), du = (u1 - u0) / nu, dv = (v1 - v0) / nv;
  const open = (x, z) => inside(x, z, ring) && !holes.some(h => inside(x, z, h)), H = new Float64Array(nu * nv).fill(NaN), hollow = new Uint8Array(nu * nv); const all = [], prof = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const v = []; let inn = 0, hole = 0; for (const f of [.2, .5, .8]) for (const g of [.2, .5, .8]) { const [x, z] = W([u0 + (i + f) * du, v0 + (j + g) * dv]); if (holes.some(h => inside(x, z, h))) hole++; if (!open(x, z)) continue; inn++; const d = toEdge(x, z, ring), y = roofY(x, z); if (d > .9 && Number.isFinite(y)) { v.push(y); prof.push([d, y]); } } const k = j * nu + i; if (hole > 4) hollow[k] = 1; if (inn && v.length) { H[k] = median(v); all.push(H[k]); } else if (inn) H[k] = Infinity; }
  if (all.length < 1 || prof.length < 5) return null;
  const mid = median(prof.map(q => q[1])), gm = ground[1]; if (!(mid - gm > 2.4)) return null;
  // A simple pitched roof climbs steadily from the gutters to the ridge.
  if (ring.length <= 8 && !holes.length && a < 900) {
    const ys = prof.map(q => q[1]).sort((m, n) => m - n), deep = Math.max(...prof.map(q => q[0])), out = median(prof.filter(q => q[0] < deep * .35).map(q => q[1])), top = median(prof.filter(q => q[0] > deep * .75).map(q => q[1])), n = prof.length, md = prof.reduce((t, q) => t + q[0], 0) / n, my = prof.reduce((t, q) => t + q[1], 0) / n;
    let sxy = 0, sxx = 0, syy = 0; for (const [d, y] of prof) { sxy += (d - md) * (y - my); sxx += (d - md) ** 2; syy += (y - my) ** 2; } const fit = sxy / Math.sqrt(sxx * syy || 1);
    if (top - out > 1 && top - out < 6 && fit > .5 && ys[ys.length * .97 | 0] - ys[ys.length * .1 | 0] < 9) { const rise = Math.min(6, (top - out) * 1.45); return [{ p, top: top + rise * .12, r: shape && shape !== 'flat' ? shape : 'hipped', rh: rise }]; }
  }
  const flat = top => [{ p, top, ...(shape ? { r: shape, rh: Math.min(4, Math.sqrt(a) * .2) } : {}) }]; if (all.length < 5 || shape && shape !== 'flat') return flat(mid);
  // Find the handful of levels this roof really has.
  let left = all.slice(), levels = []; const need = Math.max(1, all.length * .06);
  while (left.length >= need && levels.length < 7) { let b = [0, 0]; for (const y of left) { const n = left.filter(q => Math.abs(q - y) < 1.2); if (n.length > b[0]) b = [n.length, n.reduce((m, q) => m + q, 0) / n.length]; } if (b[0] < need * .6) break; levels.push(b[1]); left = left.filter(q => Math.abs(q - b[1]) > 1.7); }
  levels.sort((m, n) => m - n); for (let i = 1; i < levels.length; i++) if (levels[i] - levels[i - 1] < 1.9) { levels[i - 1] = (levels[i] + levels[i - 1]) / 2; levels.splice(i--, 1); }
  let lv = Int8Array.from(H, (y, k) => hollow[k] || Number.isNaN(y) ? -1 : y === Infinity ? -2 : levels.reduce((m, q, i) => Math.abs(q - y) < Math.abs(levels[m] - y) ? i : m, 0));
  const near = k => { const i = k % nu, j = k / nu | 0, o = []; for (const [m, n] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + m >= 0 && j + n >= 0 && i + m < nu && j + n < nv && lv[(j + n) * nu + i + m] >= 0) o.push(lv[(j + n) * nu + i + m]); return o; }, vote = o => { const t = {}; let m = o[0]; for (const q of o) { t[q] = (t[q] || 0) + 1; if (t[q] > t[m]) m = q; } return m; };
  for (let pass = 0; pass < 6; pass++) { const nx = lv.slice(); let ch = 0; lv.forEach((q, k) => { if (q === -1) return; const o = near(k); if (o.length && (q === -2 || pass < 2 && !o.includes(q))) { nx[k] = vote(o); ch++; } }); lv = nx; if (!ch) break; }
  // specks (a tree, a crane, a chimney) join whatever is round them; anything roomy or tall stays
  for (let pass = 0; pass < 3; pass++) { const seen = new Uint8Array(lv.length); for (let k = 0; k < lv.length; k++) { if (lv[k] < 0 || seen[k]) continue; const q = lv[k], comp = [k], rim = []; seen[k] = 1; for (let n = 0; n < comp.length; n++) { const i = comp[n] % nu, j = comp[n] / nu | 0; for (const [m, o] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + m, y = j + o, w = y * nu + x; if (x < 0 || y < 0 || x >= nu || y >= nv || lv[w] < 0) continue; if (lv[w] === q) { if (!seen[w]) { seen[w] = 1; comp.push(w); } } else rim.push(lv[w]); } } const m2 = comp.length * du * dv; if (!rim.length) continue; const to = vote(rim), step = Math.abs(levels[to] - levels[q]); if (comp.length < 2 && lv.length > 12 || m2 < 45 && step < 4 || m2 < a * .02 && step < 6) comp.forEach(w => lv[w] = to); } }
  const used = new Set([...lv].filter(q => q >= 0)); if (used.size < 1) return null; if (used.size === 1 && ![...lv].some(q => q === -2)) return flat(levels[[...used][0]]);
  const res = [], done = new Uint8Array(lv.length);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const k = j * nu + i, q = lv[k]; if (q < 0 || done[k]) continue; let w = 1, h = 1; const good = (x, y) => { const n = y * nu + x; return lv[n] === q && !done[n]; };
    while (i + w < nu && good(i + w, j)) w++; grow: while (j + h < nv) { for (let x = 0; x < w; x++) if (!good(i + x, j + h)) break grow; h++; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) done[(j + y) * nu + i + x] = 1;
    if (levels[q] - gm < 2.6) continue; // really a yard, not a roof
    let o = clip(L, [u0 + i * du, v0 + j * dv, u0 + (i + w) * du, v0 + (j + h) * dv]).map(W).map(z => z.map(r1)); o = o.filter((z, n) => { const y = o[(n + 1) % o.length]; return z[0] !== y[0] || z[1] !== y[1]; }); if (o.length < 3 || Math.abs(area(o)) < 3) continue; if (area(o) < 0 !== area(ring) < 0) o.reverse();
    const inner = o.flatMap((z, n) => { const y = o[(n + 1) % o.length]; return toEdge((z[0] + y[0]) / 2, (z[1] + y[1]) / 2, ring) > .35 ? [n] : []; });
    res.push({ p: { o, h: [] }, top: levels[q], inner });
  }
  return res.length ? res : null;
}
