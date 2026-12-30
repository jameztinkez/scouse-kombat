import test from 'node:test';
import assert from 'node:assert/strict';
import { sculpt, sculptCrowd } from '../src/sculpt.js';
import { PLAYERS, OPPONENTS } from '../src/roster.js';

for (const o of [...PLAYERS, ...OPPONENTS]) test(`${o.id} sculpts cleanly`, () => {
  const parts = sculpt(o.look, 2), names = parts.map(p => p.mat);
  for (const need of ['head', 'legs', 'top'].filter(n => !(n === 'legs' && o.look.legs === 'none') && !(n === 'top' && o.look.top === 'bare'))) assert.ok(names.includes(need), `missing ${need}`);
  if (o.look.hair !== 'none') assert.ok(names.includes('hair'));
  for (const p of parts) {
    const n = p.pos.length / 3; assert.ok(p.idx.length > 0, p.mat + ' is empty'); assert.ok(p.pos.every(Number.isFinite) && p.nor.every(Number.isFinite)); assert.ok(p.idx.every(i => i < n));
    for (let i = 0; i < n; i++) { const s = p.sw[i * 4] + p.sw[i * 4 + 1] + p.sw[i * 4 + 2] + p.sw[i * 4 + 3]; assert.ok(Math.abs(s - 1) < 1e-4); }
  }
});
test('crowd pieces exist', () => { const c = sculptCrowd({ build: 1, hair: 'short', top: 'jacket', legs: 'jeans', shoe: '#fff', skin: '#fff' }); for (const k of ['body', 'hips', 'arm', 'hand', 'leg', 'foot', 'head', 'hair']) assert.ok(c[k].idx.length > 30, k); });
