import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, Brain, MOVES, noInput, SPECIAL_COST } from '../src/combat.js';
import { PLAYERS, OPPONENTS } from '../src/roster.js';

const rng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const setup = (o = {}) => { const m = new Match(PLAYERS[0], OPPONENTS[0], o); while (m.phase !== 'fight') m.step(noInput(), noInput()); return m; };
const near = (m, d = .9) => { const [a, b] = m.f; b.x = a.x + d; b.z = a.z; m.face(); };
const press = (m, k, n, other = {}, hold = {}) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...m.step({ ...noInput(), ...hold, [k]: i === 0 }, { ...noInput(), ...other })); return ev; };

test('every opponent is a complete entry', () => {
  const ids = new Set();
  for (const o of [...PLAYERS, ...OPPONENTS]) { assert.ok(!ids.has(o.id)); ids.add(o.id); assert.ok(MOVES[o.special.kind], o.id); for (const k of ['power', 'speed', 'reach', 'hp']) assert.ok(o.stats[k] > .5 && o.stats[k] < 1.6); }
  for (const o of OPPONENTS) assert.ok(o.venue.pos.length === 2 && o.venue.r > 3 && o.intro && o.lose && o.win);
  assert.equal(OPPONENTS.filter(o => o.boss).length, 1);
});
test('a jab hurts, a blocked jab barely does', () => {
  let m = setup(); near(m); let hp = m.f[1].hp; assert.ok(press(m, 'punch', 20).some(e => e.type === 'hit')); const open = hp - m.f[1].hp;
  m = setup(); near(m); hp = m.f[1].hp; assert.ok(press(m, 'punch', 20, { block: true }).some(e => e.type === 'block')); assert.ok(hp - m.f[1].hp < open / 3);
});
test('sweep beats standing block, crouch block stops it, headbutt beats both', () => {
  let m = setup(); near(m); assert.ok(press(m, 'kick', 25, { block: true }, { down: true }).some(e => e.type === 'hit'));
  m = setup(); near(m); assert.ok(press(m, 'kick', 25, { block: true, down: true }, { down: true }).some(e => e.type === 'block'));
  m = setup(); near(m); assert.ok(press(m, 'nut', 25, { block: true }).some(e => e.type === 'hit' && e.move === 'nut'));
});
test('sidestepping slips a punch', () => {
  const m = setup(); near(m); const ev = [];
  for (let i = 0; i < 20; i++) ev.push(...m.step({ ...noInput(), punch: i === 0 }, { ...noInput(), dodge: i === 2 ? 1 : 0 }));
  assert.ok(ev.some(e => e.type === 'dodge')); assert.ok(!ev.some(e => e.type === 'hit'));
});
test('three-hit combo chains', () => {
  const m = setup(); near(m); let best = 0; for (let i = 0; i < 70; i++) for (const e of m.step({ ...noInput(), punch: i % 6 === 0 }, noInput())) if (e.type === 'hit' && e.i === 0) best = Math.max(best, e.combo); assert.ok(best >= 3, `combo ${best}`);
});
test('specials cost meter', () => {
  const m = setup(); m.f[0].meter = SPECIAL_COST; press(m, 'special', 5); assert.ok(m.f[0].meter < 5); 
});
test('winning the last round offers the finisher, which ends the match', () => {
  const m = setup({ rounds: 1 }); near(m); m.f[1].hp = 1; press(m, 'punch', 20); assert.equal(m.phase, 'finish');
  near(m); const ev = press(m, 'upper', 400); assert.ok(ev.some(e => e.type === 'finisher')); assert.equal(m.phase, 'end'); assert.equal(m.winner, 0);
});
function sim(sa, sb, seed, o = OPPONENTS[seed % OPPONENTS.length]) {
  const R = rng(seed + 11), m = new Match(PLAYERS[seed % 3], o, { arena: { x: 0, z: 0, r: o.venue.r } }), A = new Brain(0, sa, {}, R), B = new Brain(1, sb, o.ai, R);
  let n = 0; while (m.phase !== 'end' && n++ < 60 * 400) { m.step(m.phase === 'finish' ? { ...noInput(), mx: 1, punch: n % 9 === 0 } : A.think(m), B.think(m)); for (const f of m.f) assert.ok([f.x, f.z, f.y, f.hp].every(Number.isFinite)); }
  assert.equal(m.phase, 'end'); return { w: m.winner, s: n / 60 };
}
test('every match-up finishes, and skill matters', () => {
  let hi = 0, lo = 0, secs = 0; const N = 100;
  for (let i = 0; i < N; i++) { const r = sim(.95, .15, i); hi += r.w === 0; secs += r.s; lo += sim(.15, .95, i).w === 0; }
  console.log(`skilled P1 wins ${hi}%, unskilled P1 wins ${lo}%, mean match ${(secs / N).toFixed(0)}s`);
  assert.ok(hi > lo + 25);
});
