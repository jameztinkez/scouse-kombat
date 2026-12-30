import test from 'node:test';
import assert from 'node:assert/strict';
import { space, city } from './city.mjs';
import { makeRooms } from '../src/rooms.js';
import { makeToys, makeRoutes } from '../src/toys.js';
import { Runner } from '../src/runner.js';
import { Scrap } from '../src/scrap.js';
import { Mission, JOBS } from '../src/missions.js';
import { OPPONENTS } from '../src/roster.js';
const none = { mx: 0, mz: 0, lx: 0, ly: 0, lz: 1, cx: 0, cy: 0, cz: 0 }, DT = 1 / 60, rooms = makeRooms(space), toys = makeToys(space, rooms), route = makeRoutes(city, space);
const world = () => { const hero = new Runner(space, { ...toys, rooms }), scrap = new Scrap(hero); hero.place(-352, -300); return { hero, scrap, space, rooms, toys, route }; };
test('there are plenty of toys', () => { console.log('zips', toys.zips.length, 'leaps', toys.leaps.length, 'views', toys.views.map(v => `${v.id} ${(v.y - space.groundY(v.x, v.z)).toFixed(0)}m`).join(', ')); assert.ok(toys.zips.length > 25); assert.ok(toys.leaps.length > 40); assert.equal(toys.views.length, 11); assert.ok(toys.views.every(v => v.leap)); });
test('every wire can be ridden end to end', () => { let bad = 0; for (const z of toys.zips) { const r = new Runner(space, { zips: [z] }); r.place(z.a[0], z.a[2]); r.p.y = z.a[1] - 2.2; r.go('air'); r.step(DT, { ...none, lx: z.d[0], lz: z.d[2] }); if (r.state !== 'zip') { bad++; continue; } for (let t = 0; t < 14 && r.state === 'zip'; t += DT) r.step(DT, none); if (Math.hypot(r.p.x - z.b[0], r.p.z - z.b[2]) > 4) bad++; } assert.equal(bad, 0); });
test('every leap of faith ends in the bins, unhurt', () => { for (const l of toys.leaps) { const r = new Runner(space, toys); r.place(...l.from); const dx = l.to.x - l.from[0], dz = l.to.z - l.from[1], d = Math.hypot(dx, dz); r.step(DT, { ...none, mx: dx / d, mz: dz / d, jumpHit: true }); assert.equal(r.state, 'dive', JSON.stringify(l)); for (let t = 0; t < 12 && r.state === 'dive'; t += DT) r.step(DT, none); assert.ok(Math.hypot(r.p.x - l.to.x, r.p.z - l.to.z) < 1); assert.equal(r.hp, 100); assert.ok(r.ev.some(e => e.faith)); } });
test('every opponent has a job', () => assert.deepEqual(OPPONENTS.map(o => o.id).filter(i => !JOBS[i]), []));
test('fighting back works: attacks, counters, surprise', () => {
  const { hero, scrap } = world(); for (let k = 0; k < 3; k++) scrap.add({ x: -350 + k, z: -298, on: true }); let counters = 0; for (let n = 0; n < 60 * 40 && scrap.live.length; n++) { hero.step(DT, none); const tell = scrap.foes.some(f => f.state === 'attack' && !f.landed && f.t > 14); scrap.step(DT, { ...none, hit: n > 90 && n % 18 === 0 && !tell, counter: tell && n % 6 === 0 }); counters += scrap.ev.filter(e => e.k === 'counter').length; scrap.ev.length = 0; } assert.equal(scrap.live.length, 0); assert.ok(counters > 0); assert.ok(hero.hp > 40, `${hero.hp}`);
  const w = world(), f = w.scrap.add({ x: -350, z: -300, yaw: Math.PI / 2 }); w.hero.place(-351.5, -300); w.scrap.step(DT, { ...none, use: true }); assert.ok(f.dead); assert.ok(w.scrap.ev.some(e => e.k === 'takedown'));
  const z = world(); for (let k = 0; k < 4; k++) z.scrap.add({ x: -350 + k, z: -298, on: true }); for (let n = 0; n < 60 * 60 && z.hero.hp > 0; n++) { z.hero.step(DT, none); z.scrap.step(DT, none); } assert.ok(z.hero.hp <= 0, 'standing still loses');
});
for (const o of OPPONENTS) test(`mission: ${o.id}`, () => {
  const w = world(), m = new Mission(o, w), { hero, scrap } = w; m.start(); const log = []; let guard = 0;
  const near = (x, z, y) => { hero.place(x, z); if (y !== undefined) hero.p.y = y; };
  while (!m.done && guard++ < 60 * 400) {
    const st = m.st; hero.hp = 100; let did = []; if (log.at(-1) !== st) { log.push(st); }
    if (st.do === 'go') { const k = m.marks[0]; if (k.room) { hero.place(k.x, k.z, k.y); hero.room = k.room; } else near(k.x, k.z, k.y); assert.ok(k.y < 70 && k.y > -3, `${st.say} at ${k.y}`); if (st.roof) assert.ok(k.y - space.groundY(k.x, k.z) > 4, 'on a roof'); else if (!st.room) assert.ok(k.y - space.groundY(k.x, k.z) < 1, 'on the street'); assert.ok(!space.wet(k.x, k.z)); }
    if (st.do === 'do') did = [st.ev]; if (st.do === 'grab') { if (!m.checked) { assert.equal(m.need, st.n, 'found enough roofs'); m.checked = 1; } const k = m.marks[0]; near(k.x, k.z, k.y - .5); }
    if (st.do === 'race') { const k = m.marks[0], len = m.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - m.pts[i].x, p.z - m.pts[i].z), 0); assert.ok(len / st.time < 8, `needs ${len / st.time} m/s`); near(k.x, k.z, k.y); }
    if (st.do === 'chase') { assert.ok(m.path.length > 6, `path ${m.path.length}`); if (m.t > 4) near(m.runner.x, m.runner.z, m.runner.y); } if (st.do === 'tail') { const a = m.runner.yaw; near(m.runner.x - Math.sin(a) * 26, m.runner.z - Math.cos(a) * 26); }
    if (st.do === 'gang' || st.do === 'boss') { assert.ok(scrap.foes.length); for (const f of scrap.live) { assert.ok(Number.isFinite(f.y) && f.y < 90, `foe at ${f.y}`); if (m.t > .6) scrap.hurt(f, 999, 'hit'); } }
    scrap.step(DT, none); m.step(DT, did); m.ev = m.ev.filter(e => { assert.notEqual(e.k, 'fail', `${st.do}: ${e.why}`); return false; });
  }
  assert.ok(m.done, `stuck on step ${m.i} (${m.st?.do})`); assert.equal(log.length, m.job.steps.length);
});
test('the special answers whenever the bar is full, and says so when it is not', () => {
  const go = (special, before, meter = 100) => {
    const { hero, scrap } = world(), f = scrap.add({ x: -350.4, z: -300, on: true, hp: 300 }), step = i => { hero.step(DT, { ...none, ...i }); scrap.step(DT, { ...none, ...i }); }; f.wait = 99; scrap.gap = 99;
    for (let i = 0; i < 20; i++) step({}); before({ scrap, step }); scrap.meter = meter; scrap.ev = []; step({ special }); for (let i = 0; i < 50; i++) step({}); return scrap.ev.map(e => e.k);
  };
  for (const k of ['spin', 'throw', 'charge']) {
    for (const [name, before] of Object.entries({
      idle() {}, 'mid-punch': ({ step }) => step({ hit: true }), 'mid-boot': ({ step }) => step({ heavy: true }), 'being hit': ({ scrap }) => { scrap.a = { state: 'hit', t: 0 }; }, 'in the air': ({ step }) => { step({ jump: true, jumpHit: true }); for (let i = 0; i < 25; i++) step({}); },
    })) assert.equal(go(k, before).filter(e => e === 'special').length, 1, `${k} while ${name}`);
    const ev = go(k, () => {}, 60); assert.ok(ev.includes('empty') && !ev.includes('special'));
  }
});
test('you can have them off from a roof, but not through a building', () => {
  let tried = 0, landed = 0, reach = 0; const spots = [[376, 68], [-150, 40], [194, -556], [22, -440], [-100, -455], [210, -322], [-67, 470]];
  for (const [sx, sz] of spots) {
    const { hero, scrap } = world(), f = scrap.add({ x: sx, z: sz, on: false, hp: 40 }); let ok = 0;
    for (let a = 0; a < 6.28; a += .13) for (let d = 2; d < 24; d += 1) {
      const x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d; if (space.topY(x, z) - f.y < 2.6 || space.topY(x, z) - f.y > 48) continue;
      hero.place(x, z); const g = scrap.below(0, 1); if (!g) continue; ok++; if (ok > 6) continue;
      tried++; hero.hp = 100; hero.ev = []; assert.ok(hero.pounce(g)); let clear = true; for (let t = 0; t < 2.5 && hero.state === 'pounce'; t += DT) { hero.step(DT, none); if (hero.p.y < space.topY(hero.p.x, hero.p.z) - .6) clear = false; }
      const hit = hero.ev.find(e => e.k === 'pounced'); if (hit && clear && hero.hp === 100 && Math.hypot(hero.p.x - f.x, hero.p.z - f.z) < 1.2) landed++;
    }
    if (ok) reach++;
    if (ok) { scrap.haveOff(f); assert.ok(f.dead); assert.ok(scrap.ev.some(e => e.k === 'takedown' && e.air)); assert.equal(scrap.below(0, 1), null); }
  }
  console.log('rooftop leaps', landed, 'of', tried, 'from', reach, 'of', spots.length, 'spots'); assert.ok(tried > 15 && reach >= 3); assert.equal(landed, tried);
  const { hero, scrap } = world(); scrap.add({ x: hero.p.x + 2, z: hero.p.z, on: true, hp: 40 }); assert.equal(scrap.below(1, 0), null); // same level: no leap
});
