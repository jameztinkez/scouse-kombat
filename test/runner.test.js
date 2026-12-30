import test from 'node:test';
import assert from 'node:assert/strict';
import { space, city } from './city.mjs';
import { Runner, makeZip } from '../src/runner.js';

const none = { mx: 0, mz: 0, lx: 0, ly: 0, lz: 1, cx: 0, cy: 0, cz: 0 }, DT = 1 / 60;
const run = (r, secs, input, until) => { for (let t = 0, n = 0; t < secs; t += DT, n++) { const i = { ...none, ...(typeof input === 'function' ? input(r, n) : input) }; r.step(DT, i); if (until?.(r)) return true; assert.ok([r.p.x, r.p.y, r.p.z].every(Number.isFinite), 'position stays a number'); } return false; };
// long, tall street walls with open ground in front
const walls = []; const seen = new Set(); for (const l of space.bins.values()) for (const w of l) { if (seen.has(w)) continue; seen.add(w); const x = (w.a[0] + w.b[0]) / 2, z = (w.a[1] + w.b[1]) / 2, g = space.groundY(x + w.nx * 2, z + w.nz * 2); if (w.L > 12 && w.y1 - g > 10 && w.y1 - g < 32 && w.y0 < g + 1 && Math.abs(x) < 600 && Math.abs(z) < 750 && [1.2, 3, 5, 7].every(d => Math.abs(space.topY(x + w.nx * d, z + w.nz * d) - g) < .7) && space.topY(x - w.nx, z - w.nz) > w.y1 - .5) walls.push({ w, x, z, g }); }
const pick = walls.filter((_, i) => i % Math.ceil(walls.length / 60) === 0);

test('the land rises from the river to the town', () => { assert.ok(space.groundY(22, -470) - space.groundY(-352, -300) > 6); assert.ok(walls.length > 200, `${walls.length} climbable walls`); });

test('sprinting at a building climbs it and gets you on the roof', () => {
  let ok = 0; const bad = []; for (const { w, x, z, g } of pick) { const r = new Runner(space); r.place(x + w.nx * 6, z + w.nz * 6); if (run(r, 16, { mx: -w.nx, mz: -w.nz, sprint: true }, r => r.state === 'ground' && r.p.y > w.y1 - 1.2)) ok++; else bad.push([x | 0, z | 0, r.state, r.p.y.toFixed(1), w.y1.toFixed(1)]); }
  assert.ok(ok / pick.length > .93, `${ok} of ${pick.length} ` + JSON.stringify(bad.slice(0, 8)));
});
test('jogging never walks you off a roof, sprinting does', () => {
  let safe = 0, off = 0; for (const { w, x, z } of pick) { const r = new Runner(space); r.place(x - w.nx * 1.5, z - w.nz * 1.5); const y = r.p.y; run(r, 1.5, { mx: w.nx, mz: w.nz }); if (r.p.y > y - 2.7) safe++; const q = new Runner(space); q.place(x - w.nx * 1.5, z - w.nz * 1.5); if (run(q, 5, { mx: w.nx, mz: w.nz, sprint: true }, r => r.p.y < y - 6)) off++; }
  assert.ok(safe / pick.length > .95, `safe ${safe}`); assert.ok(off / pick.length > .9, `off ${off}`);
});
test('a running jump clears an alley, a standing one does not clear a street', () => { const r = new Runner(space); r.place(-352, -300); r.v.x = 10.6; const x0 = r.p.x; run(r, 2, (r, n) => ({ mx: 1, sprint: true, jump: true, jumpHit: n === 0 }), r => r.state === 'ground' && r.t > 0 && r.p.x > x0 + 2); assert.ok(r.p.x - x0 > 7.5 && r.p.x - x0 < 13, `${r.p.x - x0}`); });
test('falls: a short one is a roll, a big one hurts, a soft landing saves you', () => {
  const drop = (h, soft) => { const r = new Runner(space, { soft: soft ? [{ x: -352, z: -300, r: 2 }] : [] }); r.place(-352, -300); r.p.y += h; r.go('air'); run(r, 6, {}, r => r.state === 'ground'); return r; };
  assert.equal(drop(9).hp, 100); assert.ok(drop(35).hp < 90); assert.equal(drop(35, true).hp, 100); assert.ok(drop(90).ev.some(e => e.k === 'dead'));
});
test('the hook finds something and swings you down the street without hitting the floor', () => {
  let hooked = 0, tried = 0, far = 0; const spots = walls.filter((_, i) => i % Math.ceil(walls.length / 40) === 0);
  for (const { w, x, z } of spots) { const tx = -w.nz, tz = w.nx, r = new Runner(space); r.place(x + w.nx * 4, z + w.nz * 4); r.p.y += 9; r.go('air'); r.v.x = tx * 9; r.v.z = tz * 9; tried++; const x0 = r.p.x, z0 = r.p.z; let got = 0; run(r, 6, (r, n) => ({ mx: tx, mz: tz, lx: tx, ly: .1, lz: tz, swing: n % 80 < 62, swingHit: n % 80 === 2 }), r => { if (r.state === 'swing') got = 1; return false; }); hooked += got; if (got && Math.hypot(r.p.x - x0, r.p.z - z0) > 12) far++; }
  assert.ok(hooked / tried > .75, `hooked ${hooked} of ${tried}`); assert.ok(far / hooked > .6, `far ${far} of ${hooked}`);
});
test('the hook can pull you up to a roof you look at', () => {
  let ok = 0, n = 0; for (const { w, x, z, g } of pick) { if (w.y1 - g > 22) continue; const r = new Runner(space); r.place(x + w.nx * 5, z + w.nz * 5); const ex = r.p.x, ey = r.p.y + 1.7, ez = r.p.z, dx = x - ex, dy = w.y1 - .3 - ey, dz = z - ez, d = Math.hypot(dx, dy, dz), t = r.aim({ ...none, cx: ex, cy: ey, cz: ez, lx: dx / d, ly: dy / d, lz: dz / d }); n++; if (!t) continue; r.reel(t); run(r, 4, {}, r => r.state === 'ground'); if (r.p.y > w.y1 - 1.5) ok++; }
  assert.ok(ok / n > .8, `${ok} of ${n}`);
});
test('wires and lamp posts carry you', () => {
  const y = space.groundY(-352, -300), zip = makeZip([-352, y + 12, -300], [-352, y + 6, -250]), r = new Runner(space, { zips: [zip], lamps: [{ x: -340, y, z: -300 }] }); r.place(-352, -299); r.p.y = y + 10; r.go('air'); assert.ok(run(r, 1, { lz: 1 }, r => r.state === 'zip')); assert.ok(run(r, 8, { lz: 1 }, r => r.p.z > -254));
  r.place(-341.2, -300); assert.ok(run(r, 3, (r, n) => ({ mx: 1, jumpHit: n === 0 }), r => r.state === 'lamp')); assert.ok(run(r, 2, { mx: 1 }, r => r.state === 'air' && r.p.y > y + 7), 'flung off the lamp');
});
test('ten minutes of mashing buttons never gets stuck or falls through the world', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, r = new Runner(space); r.place(22, -470); let a = 0, i = {}; for (let n = 0; n < 36000; n++) { if (n % 25 === 0) { a += (rnd() - .5) * 2; i = { mx: Math.sin(a), mz: Math.cos(a), lx: Math.sin(a), ly: .2, lz: Math.cos(a), sprint: rnd() < .7, jump: rnd() < .5, jumpHit: rnd() < .4, swing: rnd() < .5, drop: rnd() < .04 }; i.swingHit = i.swing && rnd() < .6; } else i.jumpHit = i.swingHit = false; r.step(DT, { ...none, ...i }); r.ev.length = 0; r.hp = 100; if (Math.abs(r.p.x) > 640 || Math.abs(r.p.z) > 790 || space.wet(r.p.x, r.p.z)) r.place(22, -470); assert.ok(r.p.y > space.groundY(r.p.x, r.p.z) - 3.2, `fell through at ${r.p.x},${r.p.z} ${r.state}`); assert.ok(r.p.y < 260); }
});
