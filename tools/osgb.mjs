// Latitude/longitude (WGS84) to British National Grid, good to a few metres, then nudged to fit by build-map.
const rad = Math.PI / 180;
export function toGrid(lat, lon) {
  let a = 6378137, b = 6356752.3142, e2 = 1 - b * b / (a * a), f = lat * rad, l = lon * rad, v = a / Math.sqrt(1 - e2 * Math.sin(f) ** 2);
  const x = v * Math.cos(f) * Math.cos(l), y = v * Math.cos(f) * Math.sin(l), z = v * (1 - e2) * Math.sin(f);
  const s = 1 + 20.4894e-6, s3 = rad / 3600, rx = -.1502 * s3, ry = -.2470 * s3, rz = -.8421 * s3;
  const X = -446.448 + x * s - y * rz + z * ry, Y = 125.157 + x * rz + y * s - z * rx, Z = -542.060 - x * ry + y * rx + z * s;
  a = 6377563.396; b = 6356256.909; e2 = 1 - b * b / (a * a); const p = Math.hypot(X, Y); f = Math.atan2(Z, p * (1 - e2));
  for (let i = 0; i < 8; i++) { v = a / Math.sqrt(1 - e2 * Math.sin(f) ** 2); f = Math.atan2(Z + e2 * v * Math.sin(f), p); } l = Math.atan2(Y, X);
  const F0 = .9996012717, f0 = 49 * rad, l0 = -2 * rad, n = (a - b) / (a + b), sf = Math.sin(f), cf = Math.cos(f), t2 = Math.tan(f) ** 2;
  v = a * F0 / Math.sqrt(1 - e2 * sf * sf); const r = a * F0 * (1 - e2) / (1 - e2 * sf * sf) ** 1.5, h2 = v / r - 1, d = f - f0, q = f + f0, L = l - l0;
  const M = b * F0 * ((1 + n + 1.25 * n * n + 1.25 * n ** 3) * d - (3 * n + 3 * n * n + 21 / 8 * n ** 3) * Math.sin(d) * Math.cos(q) + (15 / 8 * n * n + 15 / 8 * n ** 3) * Math.sin(2 * d) * Math.cos(2 * q) - 35 / 24 * n ** 3 * Math.sin(3 * d) * Math.cos(3 * q));
  const N = M - 100000 + v / 2 * sf * cf * L ** 2 + v / 24 * sf * cf ** 3 * (5 - t2 + 9 * h2) * L ** 4;
  const E = 400000 + v * cf * L + v / 6 * cf ** 3 * (v / r - t2) * L ** 3 + v / 120 * cf ** 5 * (5 - 18 * t2 + t2 * t2 + 14 * h2 - 58 * t2 * h2) * L ** 5;
  return [E, N];
}
