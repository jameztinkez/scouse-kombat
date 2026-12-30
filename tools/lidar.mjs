// Reads the Environment Agency 1 m height rasters (uncompressed float GeoTIFF) and samples them in world metres.
//   dsm.tif = rooftops and trees, dtm.tif = bare ground. Fetch both with tools/fetch-lidar.sh
import { readFileSync } from 'node:fs';
import { toGrid } from './osgb.mjs';
export function readTiff(url) {
  const b = readFileSync(url), le = b.toString('latin1', 0, 2) === 'II', u16 = o => le ? b.readUInt16LE(o) : b.readUInt16BE(o), u32 = o => le ? b.readUInt32LE(o) : b.readUInt32BE(o), f32 = o => le ? b.readFloatLE(o) : b.readFloatBE(o), f64 = o => le ? b.readDoubleLE(o) : b.readDoubleBE(o);
  const d = u32(4), T = {}; for (let i = 0; i < u16(d); i++) { const o = d + 2 + i * 12, tag = u16(o), type = u16(o + 2), n = u32(o + 4), z = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8 }[type] || 1, at = n * z > 4 ? u32(o + 8) : o + 8; T[tag] = Array.from({ length: Math.min(n, 1e5) }, (_, k) => type === 3 ? u16(at + k * 2) : type === 4 ? u32(at + k * 4) : type === 12 ? f64(at + k * 8) : b[at + k]); }
  const w = T[256][0], h = T[257][0], data = new Float32Array(w * h);
  if (T[322]) { const tw = T[322][0], th = T[323][0], nx = Math.ceil(w / tw); T[324].forEach((o, i) => { const tx = i % nx * tw, ty = (i / nx | 0) * th; for (let y = 0; y < th && ty + y < h; y++) for (let x = 0; x < tw && tx + x < w; x++) data[(ty + y) * w + tx + x] = f32(o + (y * tw + x) * 4); }); }
  else { const rows = T[278][0]; T[273].forEach((o, i) => { for (let y = 0; y < rows && i * rows + y < h; y++) for (let x = 0; x < w; x++) data[(i * rows + y) * w + x] = f32(o + (y * w + x) * 4); }); }
  const s = T[33550], tp = T[33922], m = T[34264]; return { w, h, data, scale: s || m, tie: tp, E0: tp ? tp[3] - tp[0] * s[0] : m[3], N0: tp ? tp[4] + tp[1] * s[1] : m[7] };
}
const LAT0 = 53.4025, LON0 = -2.9915, KX = 66375, KZ = 111290;
// The grid is all but linear over a mile and a half, so one affine fit does.
const g = (x, z) => toGrid(LAT0 - z / KZ, LON0 + x / KX), O = g(0, 0), X = g(1000, 0), Z = g(0, 1000);
export const world2grid = (x, z) => [O[0] + (X[0] - O[0]) * x / 1000 + (Z[0] - O[0]) * z / 1000, O[1] + (X[1] - O[1]) * x / 1000 + (Z[1] - O[1]) * z / 1000];
export function sampler(r, dx = 0, dz = 0) { return (x, z) => { const [E, N] = world2grid(x + dx, z + dz), i = Math.floor(E - r.E0), j = Math.floor(r.N0 - N); if (i < 0 || j < 0 || i >= r.w || j >= r.h) return NaN; const v = r.data[j * r.w + i]; return v > -50 && v < 500 ? v : NaN; }; }
