import test from 'node:test';
import assert from 'node:assert/strict';
import { space } from './city.mjs';
import { makeRooms, PLACES } from '../src/rooms.js';
import { Runner } from '../src/runner.js';
const none = { mx: 0, mz: 0, lx: 0, ly: 0, lz: 1, cx: 0, cy: 0, cz: 0 }, DT = 1 / 60, rooms = makeRooms(space);
const walk = (r, room, u, v, secs = 9) => { for (let t = 0; t < secs; t += DT) { const [x, z] = room.world(u, v), dx = x - r.p.x, dz = z - r.p.z, d = Math.hypot(dx, dz); if (d < .35) return true; r.step(DT, { ...none, mx: dx / d, mz: dz / d }); } return false; };
test('every place on the list fits in a real building', () => { console.log(rooms.map(r => `${r.id} ${r.w}x${r.d}x${r.n} door ${r.dx | 0},${r.dz | 0}`).join(' | ')); assert.deepEqual(PLACES.map(p => p.id).filter(i => !rooms.some(r => r.id === i)), []); });
for (const room of rooms) test(`${room.id}: walk in, up every stair, and out of a window`, () => {
  const r = new Runner(space, { rooms }); r.place(room.dx, room.dz); assert.ok(walk(r, room, 0, 1.4), 'through the door'); assert.equal(r.room, room);
  const lane = room.sv - .7, a = room.su - .5, b = room.su + room.run + .5;
  assert.ok(walk(r, room, 0, 1.3), 'in'); 
  for (let k = 0; k < room.n - 1; k++) { const mid = room.lane(k), [from, to] = k % 2 ? [b, a] : [a, b]; if (!k) assert.ok(walk(r, room, 0, lane, 12), 'cross the room'); assert.ok(walk(r, room, from, lane, 12) , `to the foot of flight ${k}`); assert.ok(walk(r, room, from, mid), 'on to it'); assert.ok(walk(r, room, to, mid), 'up it'); assert.ok(Math.abs(r.p.y - (room.y0 + (k + 1) * 4.2)) < .4, `floor ${k + 1}: ${r.p.y - room.y0}`); assert.ok(walk(r, room, to, lane), 'off it'); }
  const w = room.openings.find(o => o.win === room.n - 1); assert.ok(walk(r, room, w.u, lane, 12)); assert.ok(walk(r, room, w.u, 1.2, 12), 'to the window'); const y = r.p.y; let low = y, out = false; for (let t = 0; t < 4; t += DT) { r.step(DT, { ...none, mx: room.nx, mz: room.nz, sprint: true }); low = Math.min(low, r.p.y); out ||= !r.room; } assert.ok(out, 'left the room'); assert.ok(low < y - 2 || r.state === 'climb' || r.p.y > y, 'out and down');
});
