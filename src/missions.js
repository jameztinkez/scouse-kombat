// The jobs. Each is a list of steps; the engine below runs them. No graphics.
//   go      get to a place (roof: up on the rooftops, room: inside a building and on which floor)
//   do      use a move n times (hook, zip, lamp, faith, counter, takedown)
//   grab    collect n things scattered over the rooftops round here
//   race    run a line of checkpoints before the clock runs out
//   chase   somebody's legging it: catch them
//   tail    follow somebody without being seen
//   gang    see off some lads (quiet: they haven't noticed you yet)
//   boss    the scrap itself, with minders if they've brought any
import { roofNear, streetNear } from './toys.js';
const hyp = Math.hypot;
export const JOBS = {
  moptop: { name: 'A HARD DAY\'S FLIGHT', brief: 'Mickey Mop-Top says he can outrun anyone in this city. Learn the ropes, then shut him up.', steps: [
    { do: 'go', at: [-262, -236], roof: 1, say: 'Get up on that roof. Sprint at a wall and you\'ll climb it.' }, { do: 'do', ev: 'hook', n: 3, say: 'Jump off and hold F or right mouse to swing. Let go at the front of the arc.' }, { do: 'do', ev: 'zip', n: 1, near: 'zip', say: 'Find a wire between two roofs and jump on to it.' }, { do: 'do', ev: 'faith', n: 1, near: 'leap', say: 'See the purple bins? Stand at the edge above them and jump. Trust the bins.' }, { do: 'boss', at: [-300, -168], say: 'Now go and sort Mickey out.' }] },
  molly: { name: 'MEATBALLS FROM HEAVEN', brief: 'Seagulls have had Molly\'s tea away. It\'s all over the dock roofs and she is not happy.', steps: [{ do: 'grab', n: 6, at: [-90, 170], r: 110, what: 'meatball', say: 'Get the meatballs back off the dock roofs.' }, { do: 'boss', at: [-54, 95], say: 'You\'ve touched them with your hands. She\'s fuming.' }] },
  tony: { name: 'RING WALK', brief: 'Tony\'s on in two and a half minutes and you\'ve got his gumshield.', steps: [{ do: 'race', pts: [[-60, 130], [-150, 200], [-190, 300], [-120, 400], [-67, 470]], time: 150, say: 'Get to the arena before the bell.' }, { do: 'gang', n: 3, at: [-67, 470], say: 'Security don\'t believe you.' }, { do: 'boss', at: [-67, 483], say: 'He says it\'s the wrong gumshield.' }] },
  steve: { name: 'THE 17:42 TO ORMSKIRK', brief: 'Metro Steve\'s late for his own train. Catch him before he announces anything.', steps: [{ do: 'chase', path: [[-59, -190], [20, -300], [22, -440], [-100, -440], [-59, -190]], say: 'He\'s off! Don\'t let him get away.' }, { do: 'boss', minders: 2, say: 'End of the line, Steve.' }] },
  cilla: { name: 'BLIND DATE', brief: 'Surprise Cilla\'s meeting somebody. Find out who. Do not get clocked.', steps: [{ do: 'tail', path: [[283, -427], [230, -430], [200, -520], [110, -600]], say: 'Follow her. Keep your distance, use the roofs or lose yourself in a crowd.' }, { do: 'gang', n: 4, quiet: 1, say: 'It was a set-up. Get the drop on them if you can.' }, { do: 'boss', say: 'Surprise, surprise.' }] },
  joe: { name: 'EXPENSES', brief: 'Big Mayor Joe\'s expenses file is upstairs in the Town Hall. The public has a right to know.', steps: [{ do: 'go', room: 'townhall', floor: 0, say: 'Get inside the Town Hall.' }, { do: 'gang', room: 'townhall', n: 3, quiet: 1, say: 'Take out the ushers. Quietly, if you can: creep up behind and press E.' }, { do: 'go', room: 'townhall', floor: 1, take: 'bill', say: 'The file\'s upstairs.' }, { do: 'go', at: [-7, -514], roof: 1, high: 1, say: 'Out and up. Read it out from the roof.' }, { do: 'boss', at: [28, -492], minders: 2, say: 'Forty grand on biscuits? He\'s not having that.' }] },
  paddy: { name: 'SCRAN RUN', brief: 'Paddy wants a Maccies. He wants it hot. He\'s in Liverpool ONE and you\'re not.', steps: [{ do: 'go', at: [430, -270], take: 'bag', say: 'Pick up the order on Church Street.' }, { do: 'race', pts: [[380, -200], [330, -120], [270, -80], [186, -85]], time: 85, say: 'Get it to him while it\'s hot.' }, { do: 'boss', at: [186, -85], say: 'You forgot the sweet and sour sauce.' }] },
  brian: { name: 'WHERE\'S ME BAT?', brief: 'Somebody\'s had Brian\'s bat away while he was in the bookies. It\'s in The Bevvy, upstairs.', steps: [{ do: 'go', room: 'dale', floor: 0, say: 'Have a look in The Bevvy.' }, { do: 'gang', room: 'dale', n: 4, say: 'Nobody\'s seen nothing. Ask again.' }, { do: 'go', room: 'dale', floor: 2, take: 'bat', say: 'It\'s on the top floor.' }, { do: 'boss', at: [194, -556], say: 'He\'s got his bat back. He wants to check it still works.' }] },
  bishop: { name: 'TOUGH CROWD', brief: 'John Bishopric\'s doing a rooftop gig. The hecklers have got out of hand.', steps: [{ do: 'go', at: [-70, -600], roof: 1, say: 'Get up to the gig.' }, { do: 'gang', n: 5, roof: 1, say: 'Shut the hecklers up.' }, { do: 'boss', at: [-33, -585], say: 'Now he says you stepped on his punchline.' }] },
  wayne: { name: 'BLUE CORNER', brief: 'Wayne Looney\'s kicked eight balls on to eight roofs. Remember the names of the roofs.', steps: [{ do: 'grab', n: 8, at: [110, -300], r: 130, what: 'football', say: 'Get the balls back.' }, { do: 'boss', at: [100, -255], minders: 2, say: 'He wants a kickabout. With your head.' }] },
  stevie: { name: 'THREE-NIL DOWN', brief: 'It\'s gone badly wrong at half-time. Stevie Gerrarded needs a comeback. From you.', steps: [{ do: 'gang', n: 3, at: [376, 68], say: 'One.' }, { do: 'gang', n: 4, say: 'Two.' }, { do: 'gang', n: 5, say: 'Three. Level.' }, { do: 'boss', at: [376, 68], say: 'Penalties.' }] },
  goblin: { name: 'TWENTY PEE', brief: 'Gummy the Alley Goblin has had your twenty pence and he is quick.', steps: [{ do: 'chase', path: [[90, -588], [194, -556], [230, -430], [130, -440], [22, -440], [90, -588]], fast: 1.08, say: 'Get your twenty pee back!' }, { do: 'boss', say: 'He\'s swallowed it. Shake him.' }] },
  squeezer: { name: 'A COLD HAND ON YOUR BICEP', brief: 'He only comes out after dark. He only wants to know what you bench.', night: 1, steps: [{ do: 'race', pts: [[-150, 80], [-100, 200], [-190, 280], [-130, 60]], time: 135, roof: 1, say: 'Leg it. Rooftops. Don\'t let him measure you.' }, { do: 'gang', n: 3, at: [-150, 40], say: 'His gym buddies want a word.' }, { do: 'boss', say: 'He\'s got the tape out.' }] },
  bella: { name: 'THE GLORY OF THE CITY', brief: 'Everyone\'s beaten. There\'s only Bella left, and she\'s at the top of the Liver Building.', steps: [{ do: 'go', room: 'liver', floor: 4, say: 'In the front door and up. All the way up.' }, { do: 'gang', room: 'liver', floor: 4, n: 4, say: 'She\'s got minders.' }, { do: 'go', at: [-290, -372], roof: 1, high: 1, say: 'Out of the window and on to the roof.' }, { do: 'boss', at: [-290, -372], roof: 1, say: 'If she flies away, the city falls. So don\'t let her fly away.' }] },
};
export class Mission {
  constructor(o, ctx) { Object.assign(this, ctx); this.o = o; this.job = JOBS[o.id]; this.i = -1; this.ev = []; this.done = false; this.spot = o.venue.pos; }
  emit(k, d = {}) { this.ev.push({ k, ...d }); }
  start() { this.next(); }
  place(st) { // where a step happens, on something you can stand on
    const s = this.space; if (st.room) { const r = this.rooms.find(q => q.id === st.room), k = st.floor || 0, [x, z] = r.world((r.u0 + r.u1) / 2, Math.min(6, r.sv - 1.5)); return { x, z, y: r.y0 + k * 4.2, room: r }; }
    const at = st.at || this.spot, p = st.roof ? (st.high ? this.high(at) : roofNear(s, ...at)) : streetNear(s, ...at, 40, 2); return { x: p[0], z: p[1], y: s.topY(...p) };
  }
  high(at) { let b = null; for (let x = at[0] - 22; x <= at[0] + 22; x++) for (let z = at[1] - 22; z <= at[1] + 22; z++) { const y = this.space.topY(x, z); if (y < 62 && y > this.space.groundY(x, z) + 8 && [2, 3.5].every(r => [0, 1, 2, 3, 4, 5, 6, 7].every(a => Math.abs(this.space.topY(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r) - y) < .5)) && (!b || y > b[2] + .5)) b = [x, z, y]; } return b || roofNear(this.space, ...at); }
  next() { this.i++; const st = this.st = this.job.steps[this.i]; if (!st) { this.done = true; this.emit('done'); return; } this.enter(); this.emit('step', { st }); }
  enter() { // (re)start the current step
    const st = this.st, s = this.space, sc = this.scrap; this.t = 0; this.n = 0; this.marks = []; this.time = null; this.runner = null; this.lost = 0; this.seen = 0; sc.clear(); this.boss = null;
    if (st.do === 'go') this.marks = [{ ...this.place(st), r: st.room ? 2.6 : 3.2 }];
    if (st.do === 'do') { const { p } = this.hero, list = st.near === 'zip' ? this.toys.zips.map(z => ({ x: z.a[0], y: z.a[1] - 2.7, z: z.a[2] })) : st.near === 'leap' ? this.toys.leaps.filter(l => l.y - l.to.y < 45).map(l => ({ x: l.from[0], y: l.y, z: l.from[1] })) : []; this.marks = list.sort((a, b) => hyp(a.x - p.x, a.z - p.z) - hyp(b.x - p.x, b.z - p.z)).slice(0, 2).map(m => ({ ...m, r: 0 })); }
    if (st.do === 'grab') { const got = []; let a = 1; for (let k = 0; got.length < st.n && k < 200; k++) { a += 2.39996; const q = st.r * Math.sqrt((k + 1) / (st.n * 1.6)) * .95, p = q < st.r * 1.3 && roofNear(s, st.at[0] + Math.cos(a) * q, st.at[1] + Math.sin(a) * q, 14); if (p && !s.wet(...p) && !got.some(g => hyp(g.x - p[0], g.z - p[1]) < 14)) got.push({ x: p[0], z: p[1], y: s.topY(...p) + .9, r: 2, item: st.what }); } this.marks = got; this.need = got.length; }
    if (st.do === 'race') { this.pts = st.pts.map((at, k) => ({ ...this.place({ at, roof: st.roof && k < st.pts.length - 1 }), r: 4.5 })); this.marks = [this.pts[0]]; this.time = st.time; }
    if (st.do === 'chase' || st.do === 'tail') { this.path = this.route(...st.path); const [x, z] = this.path[0], n = this.path[1] || [x, z]; this.runner = { x, z, y: s.topY(x, z), k: 0, yaw: Math.atan2(n[0] - x, n[1] - z), sp: 0, look: 0, pause: 3 }; this.emit('runner'); }
    if (st.do === 'gang') this.gang(st, st.n, this.place({ ...st, roof: st.roof && !st.high ? 1 : st.roof }));
    if (st.do === 'boss') { const p = this.place(st), o = this.o, f = this.boss = sc.add({ x: p.x, z: p.z, y: p.y, boss: true, hp: 230 * (o.stats.hp || 1) * (o.boss ? 1.5 : 1), power: 11 * (o.stats.power || 1), speed: 6 * (o.stats.speed || 1), block: .25 + (o.ai?.block || .4) * .4, def: o, look: o.look }); this.spot = [p.x, p.z]; if (st.minders) this.gang({}, st.minders, p, 3); this.emit('boss', { f }); }
  }
  gang(st, n, c, off = 0) { for (let k = 0; k < n; k++) { let q = c; for (let t = 0; t < 26; t++) { const a = k * 2.4 + t * 1.7 + off, r = 2.4 + (k % 3) * 1.5 - t * .05; let x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (c.room) { const f = c.room.floor(x, z, c.y + .3); if (Math.abs(f - c.y) < .2) { q = { x, z, y: f }; break; } } else if (Math.abs(this.space.topY(x, z) - c.y) < 1 && !this.space.wet(x, z)) { q = { x, z, y: this.space.topY(x, z) }; break; } } this.scrap.add({ x: q.x, z: q.z, y: q.y, room: c.room, kind: k, hp: 36, power: 7.5, yaw: k * 1.9, on: false, ...(st.quiet ? { beat: [[q.x, q.z], [q.x + Math.cos(k) * 4, q.z + Math.sin(k) * 4]] } : {}) }); } }
  get text() { const st = this.st; return st ? st.say : ''; }
  get count() { const st = this.st; if (!st) return ''; if (st.do === 'grab') return `${this.need - this.marks.length} / ${this.need}`; if (st.do === 'race') return `${this.n} / ${this.pts.length}`; if (st.do === 'do') return st.n > 1 ? `${this.n} / ${st.n}` : ''; if (st.do === 'gang') return `${this.scrap.foes.filter(f => f.dead).length} / ${this.scrap.foes.length}`; return ''; }
  fail(why) { if (this.failed) return; this.failed = 2.2; this.emit('fail', { why }); }
  // events: what the hero has just done, by name
  step(dt, did) {
    if (this.done) return; const st = this.st, { p } = this.hero; this.t += dt; if (this.failed) { if ((this.failed -= dt) <= 0) { this.failed = 0; this.emit('retry'); this.enter(); } return; }
    const at = m => hyp(m.x - p.x, m.z - p.z) < m.r && Math.abs(m.y - p.y) < 3;
    if (st.do === 'go') { if (at(this.marks[0]) && this.hero.state !== 'air') { if (st.take) this.emit('take', { what: st.take }); this.next(); } }
    else if (st.do === 'do') { this.n += did.filter(e => e === st.ev).length; if (this.n >= st.n) this.next(); }
    else if (st.do === 'grab') { const m = this.marks.findIndex(at); if (m >= 0) { this.marks.splice(m, 1); this.emit('got'); if (!this.marks.length) this.next(); } }
    else if (st.do === 'race') { this.time -= dt; const m = this.marks[0]; if (hyp(m.x - p.x, m.z - p.z) < m.r + 1.5 && p.y > m.y - 4) { this.n++; this.emit('got'); if (this.n >= this.pts.length) return this.next(); this.marks = [this.pts[this.n]]; } if (this.time <= 0) this.fail('TOO SLOW'); }
    else if (st.do === 'chase' || st.do === 'tail') this.follow(dt, st);
    else if (st.do === 'gang') { if (this.scrap.live.length === 0 && this.t > .5) { const f = this.scrap.foes.at(-1); if (f && !f.room) this.spot = [f.x, f.z]; this.wait = (this.wait || 0) + dt; if (this.wait > 1) { this.wait = 0; this.next(); } } }
    else if (st.do === 'boss' && this.boss.dead) { this.wait = (this.wait || 0) + dt; if (this.wait > 2.2) { this.wait = 0; this.next(); } }
  }
  follow(dt, st) {
    const r = this.runner, { p } = this.hero, d = hyp(r.x - p.x, r.z - p.z), run = st.do === 'chase'; r.pause -= dt; const n = this.path[r.k + 1];
    if (!n) { if (run) { r.k = 0; const q = this.path[0]; if (hyp(q[0] - r.x, q[1] - r.z) > 6) return this.fail('GOT AWAY'); } else { this.spot = [r.x, r.z]; return this.next(); } return; }
    const want = run ? (r.pause > 1.6 ? 0 : (d < 7 ? 9 : d < 24 ? 8 : 6.4) * (st.fast || 1) * Math.max(.82, 1 - this.t * .0035)) : r.pause > 0 ? 0 : 2.5; r.sp += (want - r.sp) * Math.min(1, dt * 5);
    let go = r.sp * dt; while (go > 0 && this.path[r.k + 1]) { const q = this.path[r.k + 1], x = q[0] - r.x, z = q[1] - r.z, L = hyp(x, z); if (L > .02) { const w = Math.atan2(x, z); r.yaw += Math.atan2(Math.sin(w - r.yaw), Math.cos(w - r.yaw)) * Math.min(1, dt * 9); } if (L > go) { r.x += x / L * go; r.z += z / L * go; go = 0; } else { r.x = q[0]; r.z = q[1]; go -= L; r.k++; if (!run && r.k % 5 === 4) { r.pause = 2.6; r.look = 1; } } }
    const y = this.space.topY(r.x, r.z), g = this.space.groundY(r.x, r.z); r.y += ((y - g < 2 ? y : g) - r.y) * Math.min(1, dt * 12);
    const face = !run && r.pause > 0 && r.look && r.pause < 2.1 ? r.yaw + Math.PI * Math.min(1, (2.1 - r.pause) * 3) * (r.pause > .35 ? 1 : 0) : r.yaw; r.face = face;
    if (run) { if (d < 2 && Math.abs(p.y - r.y) < 2.5) { this.spot = [r.x, r.z]; this.emit('caught'); return this.next(); } if (d > 85) { if ((this.lost += dt) > 5) this.fail('GOT AWAY'); } else this.lost = 0; }
    else { const a = Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - r.x, p.z - r.z) - face), Math.cos(Math.atan2(p.x - r.x, p.z - r.z) - face))), sees = !this.scrap.hidden && p.y - r.y < 5 && (d < 4 || d < 19 && a < .75); this.seen = Math.max(0, Math.min(1, this.seen + dt * (sees ? 1.1 : -.4))); if (this.seen >= 1) return this.fail('CLOCKED'); if (d > 65) { if ((this.lost += dt) > 6) this.fail('LOST HER'); } else this.lost = 0; }
  }
}
