// Street fighting: you against however many turn up. Attack, counter, take them by surprise. No graphics.
const hyp = Math.hypot, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const MOVES = { jab: { s: 5, a: 4, r: 9, d: 11 }, cross: { s: 6, a: 4, r: 10, d: 12 }, hook: { s: 7, a: 4, r: 11, d: 14 }, kick: { s: 9, a: 4, r: 14, d: 24 }, upper: { s: 7, a: 5, r: 15, d: 20 }, nut: { s: 6, a: 4, r: 12, d: 18 }, spin: { s: 6, a: 22, r: 10, d: 40 }, charge: { s: 8, a: 8, r: 14, d: 40 }, throw: { s: 10, a: 5, r: 12, d: 40 } };
const CHAIN = ['jab', 'cross', 'hook', 'upper'];

export class Foe {
  constructor(o) { Object.assign(this, { yaw: 0, vx: 0, vz: 0, state: 'idle', t: 0, dur: 0, aware: 0, on: false, home: [o.x, o.z], hp: 40, power: 9, speed: 5.4, boss: false, mx: 0, side: 0, y: 0, vy: 0, seen: 0, wait: Math.random() * .6 }, o); this.max = this.hp; this.dead = false; }
  set(s, dur = 0) { this.state = s; this.t = 0; this.dur = dur; }
  get busy() { return this.state !== 'idle'; }
}
export class Scrap {
  constructor(hero, stats = {}) { this.h = hero; this.stats = { power: 1, speed: 1, hp: 1, ...stats }; this.foes = []; this.ev = []; this.a = { state: 'idle', t: 0 }; this.chain = 0; this.chainT = 0; this.meter = 0; this.gap = 1; this.count = 0; this.countT = 0; this.guard = 0; this.want = 0; this.hidden = false; }
  emit(k, o = {}) { this.ev.push({ k, ...o }); }
  add(o) { const f = new Foe(o); f.y = o.y ?? this.surf(f.x, f.z, 1e3); this.foes.push(f); return f; }
  clear() { this.foes = []; this.a = { state: 'idle', t: 0 }; }
  surf(x, z, y, room) { return room ? room.floor(x, z, y) : this.h.s.topY(x, z); }
  get live() { return this.foes.filter(f => !f.dead); }
  get heat() { return this.live.some(f => f.on && hyp(f.x - this.h.p.x, f.z - this.h.p.z) < 14 && Math.abs(f.y - this.h.p.y) < 5); }
  busy() { return this.a.state !== 'idle'; }

  target(mx, mz, reach = 4.6) { const { p, yaw } = this.h, m = hyp(mx, mz), dx = m ? mx / m : Math.sin(yaw), dz = m ? mz / m : Math.cos(yaw); let b = null, bs = 1e9; for (const f of this.live) { if (f.state === 'ko' || Math.abs(f.y - p.y) > 1.8) continue; const x = f.x - p.x, z = f.z - p.z, d = hyp(x, z); if (d > reach) continue; const s = d - 2.2 * (x * dx + z * dz) / (d || 1) + (f.state === 'down' ? 3 : 0); if (s < bs) { bs = s; b = f; } } return b; }
  strike(name, f, mult = 1) { this.a = { state: 'attack', t: 0, name, m: MOVES[name], f, mult, hit: false, hits: new Set() }; this.emit('swing', { name }); }
  hurt(f, d, how = 'hit') { if (f.dead) return; const { p } = this.h, set = how === 'hit' && f.state === 'attack' && !f.landed && f.t > f.move.s * .35 || f.boss && how === 'hit' && (f.took = (f.took || 0) + 1) > 4 && f.state !== 'attack'; if (f.boss && f.took > 4) { f.took = 0; f.wait = 0; this.gap = Math.min(this.gap, .05); if (f.state === 'hit') f.set('idle'); } /* bosses only take so much before they swing back */ f.hp -= d; f.on = true; f.aware = 1; const L = hyp(f.x - p.x, f.z - p.z) || 1, k = how === 'launched' ? 7 : 2.4; f.vx = (f.x - p.x) / L * k; f.vz = (f.z - p.z) / L * k; if (f.hp <= 0) { f.hp = 0; f.dead = true; f.vy = how === 'quiet' ? 0 : 5; f.set(how === 'quiet' ? 'ko' : 'launched', 40); this.emit('ko', { f, how }); } else if (how === 'launched') { f.vy = 5.4; f.set('launched', 40); } else if (!set) f.set('hit', f.boss ? 15 : 22); /* once they've wound up, a jab won't stop it: counter or move */ this.meter = Math.min(100, this.meter + 9); this.count++; this.countT = 2.4; this.emit('hit', { f, d, how, big: d > 18 }); for (const o of this.live) if (hyp(o.x - f.x, o.z - f.z) < 12 && how !== 'quiet') { o.on = true; } }
  // Can we take this one before they know we're there?
  quiet() { const { p } = this.h; return this.live.find(f => !f.on && f.aware < .85 && Math.abs(f.y - p.y) < 1.5 && hyp(f.x - p.x, f.z - p.z) < 2.1); }

  step(dt, i) {
    const h = this.h, { p } = h, F = dt * 60, foot = h.state === 'ground'; this.countT -= dt; if (this.countT < 0) this.count = 0; this.chainT -= dt; if (this.chainT < 0) this.chain = 0; this.guard -= dt; this.gap -= dt;
    const a = this.a; if (a.state === 'attack') {
      a.t += F * this.stats.speed; const m = a.m, f = a.f; if (f && !f.dead && a.t < m.s + m.a) { const dx = f.x - p.x, dz = f.z - p.z, d = hyp(dx, dz) || 1; h.yaw = turnTo(h.yaw, Math.atan2(dx, dz), Math.min(1, dt * 22)); if (d > 1.15 && a.name !== 'throw') { const s = Math.min(d - 1.1, 15 * dt), x = p.x + dx / d * s, z = p.z + dz / d * s; if (Math.abs(this.surf(x, z, p.y, h.room) - p.y) < .8) { p.x = x; p.z = z; } } }
      if (a.t >= m.s && a.t < m.s + m.a) { const wide = a.name === 'spin' || a.name === 'charge' || a.name === 'throw'; for (const o of this.live) { if (a.hits.has(o) || !wide && o !== f || Math.abs(o.y - p.y) > 1.8) continue; const d = hyp(o.x - p.x, o.z - p.z); if (d > (a.name === 'throw' ? 9 : wide ? 3.6 : 1.9)) continue; a.hits.add(o); if (o.boss && !o.busy && !wide && a.name !== 'kick' && Math.random() < o.block) { o.set('blockstun', 14); this.emit('block', { f: o }); continue; } this.hurt(o, m.d * this.stats.power * a.mult, wide || a.name === 'upper' || a.name === 'kick' && this.chain > 2 ? 'launched' : 'hit'); } }
      if (a.t > m.s + m.a + m.r) this.a = { state: 'idle', t: 0 };
    } else if (a.state === 'counter' || a.state === 'quiet') { a.t += F; if (a.t > (a.state === 'quiet' ? 34 : 26)) this.a = { state: 'idle', t: 0 }; }
    else if (a.state === 'hit') { a.t += F; if (a.t > 18) this.a = { state: 'idle', t: 0 }; }
    // the special cuts through your own punches and gets you out of a hiding; pressed a touch early, it waits
    const mid = this.a.state === 'attack' && ['spin', 'throw', 'charge'].includes(this.a.name); this.want -= dt;
    if (i.special && !mid) { if (this.meter >= 100) { this.want = .7; this.wanted = i.special; } else this.emit('empty'); }
    if (this.want > 0 && foot && h.hp > 0 && !mid && this.a.state !== 'counter' && this.a.state !== 'quiet') { this.want = 0; this.meter = 0; this.strike(this.wanted, this.target(i.mx, i.mz, 9)); this.guard = .8; this.emit('special'); }
    const free = this.a.state === 'idle' || this.a.state === 'attack' && this.a.t > this.a.m.s + this.a.m.a + 2;
    if (foot && free && h.hp > 0) {
      const q = i.use && this.quiet();
      if (q) { h.yaw = Math.atan2(q.x - p.x, q.z - p.z); this.a = { state: 'quiet', t: 0, f: q }; if (q.boss) this.hurt(q, 38, 'launched'); else this.hurt(q, 999, 'quiet'); this.emit('takedown', { f: q }); }
      else if (i.counter) { const c = this.live.find(f => f.state === 'attack' && !f.landed && hyp(f.x - p.x, f.z - p.z) < 3.4); if (c) { h.yaw = Math.atan2(c.x - p.x, c.z - p.z); this.a = { state: 'counter', t: 0, name: 'upper', m: MOVES.upper, f: c }; this.hurt(c, (c.boss ? 26 : 34) * this.stats.power, 'launched'); this.meter = Math.min(100, this.meter + 14); this.guard = .5; this.emit('counter', { f: c }); } else { this.guard = .38; this.emit('guard'); } }
      else if (i.heavy) this.strike('kick', this.target(i.mx, i.mz), 1.1); else if (i.hit) { this.strike(CHAIN[this.chain % 4], this.target(i.mx, i.mz)); this.chain++; this.chainT = 1.1; }
    }
    for (const f of this.foes) this.think(f, dt, F);
  }
  // who could we have off from up here? Whoever's nearest to where you're facing
  below(dx, dz) { const h = this.h, { p } = h; if (!['ground', 'climb', 'air', 'swing', 'zip'].includes(h.state) || h.hp <= 0) return null; let b = null, bs = 1e9; for (const f of this.live) { if (f.state === 'launched' || p.y - f.y < 2.6 || !h.leapOn(f)) continue; const x = f.x - p.x, z = f.z - p.z, s = hyp(x, z) - 2 * (x * dx + z * dz) / (hyp(x, z) || 1); if (s < bs) { bs = s; b = f; } } return b; }
  haveOff(f) { if (f.dead) return; this.guard = .7; this.hurt(f, f.boss ? 45 : 999, 'launched'); this.emit('takedown', { f, air: true }); }
  // you've dropped on somebody's head
  drop(hit) { if (hit < 7) return; const { p } = this.h, f = this.live.find(f => hyp(f.x - p.x, f.z - p.z) < 2.3 && Math.abs(f.y - p.y) < 1.6); if (f) this.haveOff(f); }

  think(f, dt, F) {
    const h = this.h, { p } = h, dx = p.x - f.x, dz = p.z - f.z, d = hyp(dx, dz) || 1, dy = p.y - f.y, level = Math.abs(dy) < 1.7; f.t += F; f.mx = f.side = 0;
    // gravity and shoves
    const move = (x, z) => { const y = this.surf(x, z, f.y, f.room); if (y - f.y < .8 && y - f.y > (f.state === 'launched' ? -60 : -1.2) && !(f.room && y > 300) && !h.s.wet(x, z)) { f.x = x; f.z = z; return true; } return false; };
    if (f.vx || f.vz) { move(f.x + f.vx * dt, f.z + f.vz * dt); const k = Math.exp(-(f.state === 'launched' ? 1.2 : 7) * dt); f.vx *= k; f.vz *= k; if (hyp(f.vx, f.vz) < .1) f.vx = f.vz = 0; }
    const g = this.surf(f.x, f.z, f.y, f.room); if (f.vy || f.y > g + .05) { f.vy -= 20 * dt; f.y += f.vy * dt; if (f.y <= g) { f.y = g; f.vy = 0; if (f.state === 'launched') { f.set(f.dead ? 'ko' : 'down', f.boss ? 24 : 44); this.emit('thud', { f }); } } } else f.y += (g - f.y) * Math.min(1, dt * 16);
    if (f.dead) { if (f.state !== 'launched') f.state = 'ko'; return; }
    if (['hit', 'blockstun', 'down', 'getup'].includes(f.state)) { if (f.t > f.dur) f.set(f.state === 'down' ? 'getup' : 'idle', 16); return; } if (f.state === 'launched') return;
    if (f.state === 'attack') { const m = f.move; f.yaw = turnTo(f.yaw, Math.atan2(dx, dz), Math.min(1, dt * (f.t < m.s ? 9 : 2))); if (f.t > m.s * .55 && f.t < m.s + 2 && d > 1.2 && level) move(f.x + dx / d * 5 * dt, f.z + dz / d * 5 * dt); if (!f.landed && f.t > m.s) { f.landed = true; if (d < 2 && level && h.hp > 0) { if (this.guard > 0 || h.state === 'glide' || h.roll > 0) { this.emit('block', { me: true }); } else { h.hurt(f.power, 'fight'); if (h.state === 'ground') { this.a = { state: 'hit', t: 0 }; h.v.x = dx / d * 4; h.v.z = dz / d * 4; } this.chain = 0; this.emit('ouch', { f }); } } } if (f.t > m.s + m.a + m.r) f.set('idle'); return; }
    if (!f.on) { // minding their own business, eyes open
      const see = this.sees(f, d, dy); f.aware = Math.max(0, Math.min(1, f.aware + (see ? dt * (see * 1.5) : -dt * .35))); if (f.aware >= 1) { f.on = true; this.emit('spotted', { f }); for (const o of this.live) if (hyp(o.x - f.x, o.z - f.z) < 14 && Math.abs(o.y - f.y) < 4) { o.on = true; o.aware = 1; } return; }
      if (f.aware > .3) f.yaw = turnTo(f.yaw, Math.atan2(dx, dz), dt * 2.5); else if (f.beat) { const [bx, bz] = f.beat[f.leg || 0], x = bx - f.x, z = bz - f.z, L = hyp(x, z); if (L < .6 || f.stuck > 1.5) { f.leg = ((f.leg || 0) + 1) % f.beat.length; f.stuck = 0; f.pause = 1.6; } else if ((f.pause = (f.pause || 0) - dt) < 0) { f.yaw = turnTo(f.yaw, Math.atan2(x, z), dt * 5); if (move(f.x + x / L * 1.5 * dt, f.z + z / L * 1.5 * dt)) f.mx = .4; else f.stuck = (f.stuck || 0) + dt; } } else f.yaw += Math.sin(f.t * .013 + f.home[0]) * dt * .7;
      return;
    }
    if (h.hp <= 0) return; f.yaw = turnTo(f.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8)); f.wait -= dt;
    const swinging = this.live.filter(o => o.state === 'attack' && !o.landed).length, mine = !swinging && this.gap <= 0 && f.wait <= 0 && d < 5 && level && h.state !== 'glide', pack = this.live.filter(o => o.on), k = pack.indexOf(f);
    if (mine && d < 2.3) { const hard = f.boss; f.move = { s: hard ? 30 : 38, a: 4, r: 22 }; f.moveName = ['cross', 'hook', 'kick', 'nut'][Math.random() * 4 | 0]; f.landed = false; f.set('attack'); f.wait = hard ? .5 : 1.4 + Math.random(); this.gap = hard ? .75 : 1.05; this.emit('tell', { f }); return; }
    // close in if it's your go, otherwise spread out round the edge
    const ring = mine ? 1.2 : 2.5 + (k % 2) * .7, ang = Math.atan2(f.x - p.x, f.z - p.z) + (d < 6 && !mine ? Math.sin(f.t * .01 + k * 2.4) * .5 : 0), tx = p.x + Math.sin(ang) * ring, tz = p.z + Math.cos(ang) * ring; let x = tx - f.x, z = tz - f.z; for (const o of pack) if (o !== f) { const ox = f.x - o.x, oz = f.z - o.z, q = hyp(ox, oz) || .1; if (q < 1.3) { x += ox / q * (1.3 - q) * 2.5; z += oz / q * (1.3 - q) * 2.5; } }
    const L = hyp(x, z); if (L > .25) { const s = Math.min(L * 3, d > 5 ? f.speed : 2.6) * dt; if (move(f.x + x / L * s, f.z + z / L * s) || move(f.x + Math.sign(x) * s, f.z) || move(f.x, f.z + Math.sign(z) * s)) f.mx = d > 5 ? 2 : 1; else if (!level || d > 5) f.lost = (f.lost || 0) + dt; } if (d < 40 && level) f.lost = 0; if (f.lost > 9 && !f.boss) { f.on = false; f.aware = 0; f.lost = 0; }
  }
  // how clearly does this one see you, 0 to 1
  sees(f, d, dy) { const h = this.h; if (this.hidden || d > 20 || dy > 7 || dy < -4 || !!f.room !== !!h.room) return 0; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(h.p.x - f.x, h.p.z - f.z) - f.yaw), Math.cos(Math.atan2(h.p.x - f.x, h.p.z - f.z) - f.yaw))); const near = d < 1.6 && h.speed > 3.5; if (a > 1 && !near) return 0; if (!f.room) { const r = h.s.ray(f.x, f.y + 1.6, f.z, (h.p.x - f.x) / d, (dy) / d, (h.p.z - f.z) / d, d - .6, .6); if (r) return 0; } const fast = h.speed > 8 ? 1.35 : h.speed < 3 ? .55 : 1; return Math.max(.12, 1 - d / 20) * fast; }
}
