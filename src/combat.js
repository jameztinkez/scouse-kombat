// Fight rules. No rendering in here: it runs at a fixed 60 steps a second,
// takes two sets of inputs and hands back events for the sound and visuals.

const F = 1 / 60;
// startup / active / recovery in frames; level decides how it can be blocked.
export const MOVES = {
  jab:    { s: 5,  a: 3, r: 9,  dmg: 4,  range: 1.25, level: 'high', stun: 15, push: 1.2, next: 'cross', step: .8 },
  cross:  { s: 6,  a: 3, r: 11, dmg: 5,  range: 1.35, level: 'high', stun: 17, push: 1.4, next: 'hook', step: 1.3 },
  hook:   { s: 9,  a: 4, r: 17, dmg: 9,  range: 1.35, level: 'high', stun: 24, push: 5, heavy: 1, step: 1.6 },
  low:    { s: 6,  a: 3, r: 10, dmg: 4,  range: 1.2,  level: 'mid',  stun: 14, push: 1.4, crouch: 1 },
  kick:   { s: 10, a: 4, r: 16, dmg: 9,  range: 1.65, level: 'mid',  stun: 21, push: 4.2, heavy: 1, step: .6 },
  sweep:  { s: 11, a: 4, r: 20, dmg: 7,  range: 1.6,  level: 'low',  down: 1, push: 1.5, crouch: 1 },
  upper:  { s: 9,  a: 5, r: 26, dmg: 14, range: 1.3,  level: 'mid',  launch: 6.6, push: 2.2, heavy: 1, step: .8 },
  air:    { s: 5,  a: 22, r: 4, dmg: 10, range: 1.5,  level: 'over', stun: 22, push: 4, heavy: 1, air: 1 },
  nut:    { s: 12, a: 3, r: 24, dmg: 12, range: 1.0,  level: 'grab', down: 1, push: 3.4, heavy: 1, step: 1.8 },
  throw:  { s: 17, a: 1, r: 22, special: 1 },
  charge: { s: 15, a: 24, r: 24, dmg: 16, range: 1.25, level: 'mid', launch: 5.4, push: 6, heavy: 1, special: 1, rush: 9 },
  spin:   { s: 11, a: 38, r: 20, dmg: 5, range: 1.95, level: 'mid', stun: 20, push: 1.6, special: 1, multi: 9, rush: 2, round: 1 },
};
export const SPECIAL_COST = 50;
const BUTTONS = ['nut', 'special', 'upper', 'kick', 'punch'];
export const noInput = () => ({ mx: 0, side: 0, up: false, down: false, block: false, punch: false, kick: false, upper: false, nut: false, special: false });

class Fighter {
  constructor(def, i) { this.def = def; this.i = i; this.maxHp = Math.round(100 * def.stats.hp); this.meter = 40; this.wins = 0; this.dmgScale = 1; }
  reset(x, z) {
    Object.assign(this, { x, z, y: 0, vx: 0, vz: 0, vy: 0, hp: this.maxHp, state: 'idle', t: 0, dur: 0, move: null, hit: 0, landed: false, fx: 1, fz: 0, mx: 0, side: 0, crouch: false, blocking: false, buf: null, bufT: 0, combo: 0, juggle: 0, evade: false, inv: 0 });
  }
  set(state, dur = 0) { this.state = state; this.t = 0; this.dur = dur; if (state !== 'attack') this.move = null; }
  get grounded() { return this.y <= 0; }
  get canAct() { return this.state === 'idle'; }
  get downed() { return this.state === 'launched' || this.state === 'down' || this.state === 'getup' || this.state === 'ko' || this.state === 'flying'; }
}

export class Match {
  constructor(a, b, { arena = { x: 0, z: 0, r: 8 }, rounds = 2, time = 60, angle = 0, damage = [1, 1] } = {}) {
    this.f = [new Fighter(a, 0), new Fighter(b, 1)]; this.arena = arena; this.toWin = rounds; this.time = time; this.angle = angle; this.round = 0; this.ev = []; this.frame = 0;
    this.f[0].dmgScale = damage[0]; this.f[1].dmgScale = damage[1]; this.shots = []; this.winner = -1; this.nextRound();
  }
  emit(type, o = {}) { this.ev.push({ type, ...o }); }
  nextRound() {
    this.round++; const { x, z, r } = this.arena, d = Math.min(1.9, r * .45), c = Math.cos(this.angle), s = Math.sin(this.angle);
    this.f[0].reset(x - c * d, z - s * d); this.f[1].reset(x + c * d, z + s * d); this.shots = [];
    this.phase = 'ready'; this.pt = 0; this.clock = this.time; this.face(); this.emit('round', { n: this.round });
  }
  get dist() { return Math.hypot(this.f[1].x - this.f[0].x, this.f[1].z - this.f[0].z); }
  face() {
    const [a, b] = this.f; const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
    for (const [f, s] of [[a, 1], [b, -1]]) if (f.state === 'idle' || f.state === 'block' || f.state === 'step' || f.state === 'attack' && f.t <= f.move.s && !f.move.air) { f.fx = dx / L * s; f.fz = dz / L * s; }
  }
  step(inA, inB) {
    this.ev = []; this.frame++; this.pt++;
    const [a, b] = this.f, live = this.phase === 'fight', none = noInput();
    if (this.phase === 'ready') { if (this.pt === 80) this.emit('fight'); if (this.pt >= 105) { this.phase = 'fight'; this.pt = 0; } }
    if (live) { this.clock -= F; for (const f of this.f) f.meter = Math.min(100, f.meter + 3 * F); }
    this.control(a, b, live || this.phase === 'finish' ? inA : none); this.control(b, a, live ? inB : none);
    this.move(a); this.move(b); this.collide();
    this.attack(a, b); this.attack(b, a); this.projectiles(); this.face();
    this.referee();
    return this.ev;
  }
  control(f, o, inp) {
    f.t++; if (f.inv > 0) f.inv--; f.evade = false;
    if (f.bufT > 0) f.bufT--; else f.buf = null;
    for (const k of BUTTONS) if (inp[k]) { f.buf = k; f.bufT = 9; break; }
    f.mx = f.side = 0; f.blocking = false;
    switch (f.state) {
      case 'idle': {
        f.crouch = !!inp.down;
        if (f.buf) { const m = this.pick(f, inp); if (m) return this.start(f, m); }
        if (inp.block) { f.blocking = true; break; }
        if (inp.up) { f.vy = 6.4; f.y = .01; f.crouch = false; const v = 3.4 * inp.mx; f.vx = f.fx * v; f.vz = f.fz * v; f.set('jump'); this.emit('jump', { i: f.i }); break; }
        if (inp.dodge) { f.side = inp.dodge; f.sideDir = inp.dodge; f.set('step', 17); this.emit('step', { i: f.i }); break; }
        if (!f.crouch) { f.mx = inp.mx; f.side = inp.side; }
        break;
      }
      case 'step': f.side = f.sideDir; f.evade = f.t > 1 && f.t < 15; if (f.t >= f.dur) f.set('idle'); break;
      case 'jump': if (f.buf && f.t > 3 && f.buf !== 'special') { f.buf = null; f.move = MOVES.air; f.moveName = 'air'; f.state = 'attack'; f.t = 0; f.hit = 0; f.landed = false; this.emit('swing', { i: f.i, move: 'air' }); } break;
      case 'attack': {
        const m = f.move, end = m.s + m.a + m.r / f.def.stats.speed;
        if (f.landed && f.t > m.s + 2 && f.buf) {
          if (f.buf === 'punch' && m.next) { f.buf = null; this.start(f, m.next); return; }
          if (f.buf === 'special' && !m.special && !m.air && f.meter >= SPECIAL_COST) { f.buf = null; this.start(f, f.def.special.kind); return; }
        }
        if (f.moveName === 'throw' && f.t === m.s) this.launchShot(f, o);
        if (f.t >= end) f.set(m.air && f.y > 0 ? 'jump' : 'idle');
        break;
      }
      case 'hit': case 'blockstun': f.crouch = f.state === 'blockstun' && f.crouch; f.blocking = f.state === 'blockstun'; if (f.t >= f.dur) f.set('idle'); break;
      case 'down': if (f.t >= f.dur) { f.set('getup', 24); f.inv = 34; } break;
      case 'getup': if (f.t >= f.dur) { f.set('idle'); f.juggle = 0; } break;
    }
  }
  pick(f, inp) {
    const k = f.buf; f.buf = null;
    if (k === 'special') { if (f.meter < SPECIAL_COST) { if (f.i === 0) this.emit('nometer'); return null; } return f.def.special.kind; }
    if (k === 'punch') return inp.down ? 'low' : 'jab';
    if (k === 'kick') return inp.down ? 'sweep' : 'kick';
    return k;
  }
  start(f, name) {
    f.set('attack'); f.move = MOVES[name]; f.moveName = name; f.hit = 0; f.landed = false; f.crouch = !!f.move.crouch;
    if (f.move.special) { f.meter -= SPECIAL_COST; this.emit('special', { i: f.i, name: f.def.special.name }); }
    this.emit('swing', { i: f.i, move: name });
  }
  move(f) {
    const sp = f.def.stats.speed; let vx = 0, vz = 0;
    if (f.state === 'idle' || f.state === 'step') {
      const w = f.state === 'step' ? 0 : f.mx > 0 ? 3.1 * sp : 2.3 * sp, sd = f.state === 'step' ? 4.6 * sp : 2.2 * sp;
      vx = f.fx * f.mx * w - f.fz * f.side * sd; vz = f.fz * f.mx * w + f.fx * f.side * sd;
      f.vx *= .8; f.vz *= .8;
    } else if (f.state === 'attack' && !f.move.air) {
      const m = f.move; f.vx *= .8; f.vz *= .8;
      if (m.rush && f.t > m.s && f.t <= m.s + m.a && !(f.landed && !m.multi)) { vx = f.fx * m.rush; vz = f.fz * m.rush; }
      else if (m.step && f.t <= m.s + 1 && this.dist > .9) { vx = f.fx * m.step; vz = f.fz * m.step; }
    } else if (f.state !== 'jump' && !(f.move && f.move.air) && f.grounded) { f.vx *= .86; f.vz *= .86; }
    f.x += (vx + f.vx) * F; f.z += (vz + f.vz) * F;
    if (f.state === 'flying') { f.y += f.vy * F; f.vy -= 5 * F; return; }
    if (f.y > 0 || f.vy > 0) {
      f.vy -= (f.state === 'launched' ? 15 : 17.5) * F; f.y += f.vy * F;
      if (f.y <= 0) {
        f.y = 0; f.vy = 0;
        if (f.state === 'launched') { if (f.hp <= 0 && this.phase !== 'finish') f.set('ko'); else f.set('down', 34); this.emit('thud', { i: f.i }); }
        else if (f.state === 'jump' || f.move && f.move.air) { f.set('idle'); f.vx = f.vz = 0; this.emit('land', { i: f.i }); }
      }
    }
    const { x, z, r } = this.arena, d = Math.hypot(f.x - x, f.z - z);
    if (d > r) { f.x = x + (f.x - x) / d * r; f.z = z + (f.z - z) / d * r; }
  }
  collide() {
    const [a, b] = this.f; if (a.downed || b.downed || Math.abs(a.y - b.y) > 1.2) return;
    const d = this.dist, min = .72; if (d >= min) return;
    const nx = d > .001 ? (b.x - a.x) / d : a.fx, nz = d > .001 ? (b.z - a.z) / d : a.fz, p = (min - d) / 2;
    a.x -= nx * p; a.z -= nz * p; b.x += nx * p; b.z += nz * p;
  }
  attack(f, o) {
    const m = f.move; if (f.state !== 'attack' || !m || !m.dmg) return;
    const k = f.t - m.s; if (k < 0 || k >= m.a) return;
    if (m.multi ? k % m.multi !== 0 : f.hit) return;
    if (this.dist > m.range * f.def.stats.reach || Math.abs(f.y - o.y) > 1.5) return;
    if (this.strike(f, o, m, f.moveName)) f.hit++;
  }
  strike(f, o, m, name, shot) {
    if (o.inv > 0 || o.state === 'down' || o.state === 'getup' || o.state === 'ko' || o.state === 'flying') return false;
    if (o.evade && !m.round && !shot) { this.emit('dodge', { i: o.i }); return true; }
    if (m.level === 'high' && o.crouch && o.grounded && o.state !== 'dizzy') return false;
    if (m.level === 'low' && o.y > .25 || m.level === 'grab' && (o.y > .2 || o.state === 'launched')) return false;
    if (this.phase === 'finish') { if (f.i === 0) this.finisher(f, o); return true; }
    if (this.phase !== 'fight') return false;
    const p = { i: f.i, x: (f.x + o.x) / 2 + (o.x - f.x) * .2, z: (f.z + o.z) / 2 + (o.z - f.z) * .2, y: o.y + ({ high: 1.55, low: .25, over: 1.4, grab: 1.6 }[m.level] || 1.15), move: name, heavy: !!m.heavy };
    const base = m.dmg * f.def.stats.power * f.dmgScale, dx = f.fx, dz = f.fz;
    const guard = o.blocking && m.level !== 'grab' && (o.crouch ? m.level !== 'over' : m.level !== 'low');
    if (guard) {
      o.hp = Math.max(1, o.hp - base * .12); o.set('blockstun', 12); o.vx = dx * 3; o.vz = dz * 3; if (!shot) { f.vx = -dx * 1.6; f.vz = -dz * 1.6; }
      f.meter = Math.min(100, f.meter + 3); this.emit('block', p); return true;
    }
    const air = o.state === 'launched';
    if (o.state !== 'hit' && !air) f.combo = 0;
    f.combo++; const dmg = base * Math.pow(.86, f.combo - 1);
    o.hp = Math.max(0, o.hp - dmg); f.landed = true; f.meter = Math.min(100, f.meter + 7); o.meter = Math.min(100, o.meter + 5);
    o.vx = dx * m.push; o.vz = dz * m.push; o.crouch = false; o.lastLevel = m.level; o.heavyHit = !!m.heavy;
    if (o.hp <= 0) { o.vy = 4.6; o.y = Math.max(o.y, .02); o.vx = dx * 5; o.vz = dz * 5; o.set('launched'); }
    else if (m.launch || air) { o.juggle++; o.vy = air ? Math.max(2, 4.4 - o.juggle * .7) : m.launch; o.y = Math.max(o.y, .02); o.set('launched'); if (o.juggle > 3) o.inv = 60; }
    else if (m.down) { o.vy = 2.6; o.y = .02; o.juggle = 3; o.set('launched'); }
    else if (o.y > .1) { o.vy = 3; o.set('launched'); }
    else o.set('hit', m.stun);
    this.emit('hit', { ...p, dmg, combo: f.combo, ko: o.hp <= 0 }); return true;
  }
  launchShot(f, o) {
    const v = 9.5; this.shots.push({ i: f.i, item: f.def.special.item, x: f.x + f.fx * .7, z: f.z + f.fz * .7, y: 1.2, vx: f.fx * v, vz: f.fz * v, t: 0 }); this.emit('shot', { i: f.i });
  }
  projectiles() {
    for (const s of this.shots) {
      s.x += s.vx * F; s.z += s.vz * F; s.t++;
      const f = this.f[s.i], o = this.f[1 - s.i];
      if (Math.hypot(o.x - s.x, o.z - s.z) < .55 && o.y < 1 && !o.downed) {
        const ox = f.fx, oz = f.fz; f.fx = s.vx / 9.5; f.fz = s.vz / 9.5; // push along the shot's own path
        if (this.strike(f, o, { dmg: 13, level: 'mid', stun: 28, push: 4.5, heavy: 1 }, 'shot', true)) s.t = 999;
        f.fx = ox; f.fz = oz;
      }
      if (Math.hypot(s.x - this.arena.x, s.z - this.arena.z) > this.arena.r + 7) s.t = 999;
    }
    this.shots = this.shots.filter(s => s.t < 200);
  }
  finisher(f, o) {
    this.phase = 'finisher'; this.pt = 0; this.winner = 0; o.set('flying'); o.y = .1; o.vy = 27; o.vx = -52; o.vz = -5; this.emit('finisher', { i: f.i, x: o.x, z: o.z, y: 1.3 });
  }
  referee() {
    const [a, b] = this.f;
    if (this.phase === 'fight') {
      let w = -1;
      if (a.hp <= 0 || b.hp <= 0) w = a.hp <= 0 ? 1 : 0;
      else if (this.clock <= 0) { this.clock = 0; w = a.hp / a.maxHp >= b.hp / b.maxHp ? 0 : 1; this.emit('time'); }
      if (w < 0) return;
      this.shots = []; this.f[w].wins++; this.roundWinner = w; this.pt = 0; const L = this.f[1 - w];
      this.perfect = this.f[w].hp >= this.f[w].maxHp;
      if (this.f[w].wins >= this.toWin && w === 0) { this.phase = 'finish'; L.hp = 0; L.y = 0; L.vx = L.vy = L.vz = 0; L.set('dizzy'); this.emit('finishhim'); }
      else { this.phase = 'ko'; this.emit('ko', { w, perfect: this.perfect }); if (L.hp > 0) L.set('idle'); }
    } else if (this.phase === 'ko') {
      const W = this.f[this.roundWinner]; if (this.pt === 45) W.set('win');
      if (this.pt > 170) { if (W.wins >= this.toWin) { this.winner = this.roundWinner; this.phase = 'end'; this.emit('end', { w: this.winner }); } else this.nextRound(); }
    } else if (this.phase === 'finish') {
      if (this.pt > 420) { b.set('ko'); this.winner = 0; this.phase = 'finisher'; this.pt = 0; this.emit('ko', { w: 0 }); }
    } else if (this.phase === 'finisher') {
      if (this.pt === 60) a.set('win');
      if (this.pt > 300) { this.phase = 'end'; this.emit('end', { w: 0 }); }
    }
  }
}

// ---- The opponent's brain: produces the same inputs a player would. ----
export class Brain {
  constructor(i, skill, ai = {}, rnd = Math.random) { this.i = i; this.skill = skill; this.ai = { aggro: .6, block: .5, prefer: 'punch', ...ai }; this.rnd = rnd; this.wait = 20; this.plan = noInput(); this.guard = 0; this.seen = null; }
  think(m) {
    const me = m.f[this.i], foe = m.f[1 - this.i], R = this.rnd, d = m.dist, out = { ...this.plan, punch: false, kick: false, upper: false, nut: false, special: false, dodge: 0, up: false };
    if (m.phase !== 'fight') return noInput();
    // react once to each incoming attack
    if (foe.state === 'attack' && this.seen !== foe.move + foe.t0 && foe.t === Math.round(3 + (1 - this.skill) * 5) && d < 2.6) {
      if (R() < this.ai.block * (.35 + this.skill * .9)) { this.guard = 16 + R() * 12; this.low = foe.move.level === 'low' && R() < .3 + this.skill * .6; if (foe.move.level === 'grab' || R() < .15) { out.dodge = R() < .5 ? -1 : 1; this.guard = 0; } }
    }
    const shot = m.shots.find(s => s.i !== this.i && Math.hypot(s.x - me.x, s.z - me.z) < 3);
    if (shot && !this.shotSeen) { this.shotSeen = true; if (R() < .3 + this.skill * .6) { if (R() < .5) out.dodge = R() < .5 ? -1 : 1; else this.guard = 24; } }
    if (!shot) this.shotSeen = false;
    if (this.guard > 0) { this.guard--; return { ...noInput(), block: true, down: this.low, dodge: out.dodge }; }
    if (me.state === 'attack' && me.landed && me.move.next && R() < .10 + this.skill * .3) { out.punch = true; return out; }
    if (foe.state === 'launched' && d < 1.4 && R() < this.skill * .12) { out[R() < .5 ? 'kick' : 'punch'] = true; return out; }
    if (--this.wait > 0) return out;
    this.wait = 7 + R() * (30 - this.skill * 20); const p = this.plan = noInput(), go = this.ai.aggro * (.6 + this.skill * .5);
    if (foe.state === 'down' || foe.state === 'getup') { p.mx = d < 1.8 ? -1 : 0; p.side = R() < .4 ? (R() < .5 ? 1 : -1) : 0; return { ...p }; }
    const special = me.meter >= SPECIAL_COST && R() < .12 + this.skill * .25, kind = me.def.special.kind;
    if (d > 2.1) {
      if (special && (kind !== 'spin') && d < 6) return { ...p, special: true };
      p.mx = R() < .55 + go * .45 ? 1 : 0; p.side = R() < .3 ? (R() < .5 ? 1 : -1) : 0;
      if (R() < .07 && d < 3.4) return { ...p, up: true, mx: 1 };
      return { ...p };
    }
    if (me.y > 0) return { ...p, kick: true };
    if (R() < go) {
      if (special && d < 2) return { ...p, special: true };
      const r = R();
      if (foe.blocking && r < .5) return r < .25 ? { ...p, nut: true, mx: 1 } : { ...p, down: true, kick: true };
      if (r < .42) { if (d > 1.3) { p.mx = 1; this.wait = 4; return { ...p }; } return { ...p, [this.ai.prefer]: true }; }
      if (r < .6) return { ...p, kick: true };
      if (r < .72) return { ...p, down: true, kick: true };
      if (r < .82 && d < 1.3) return { ...p, upper: true };
      if (r < .9 && d < 1.1) return { ...p, nut: true };
      return { ...p, punch: true };
    }
    if (R() < .35) return { ...p, dodge: R() < .5 ? 1 : -1 };
    p.mx = R() < .6 ? -1 : 0; p.block = p.mx === 0 && R() < .5; return { ...p };
  }
}
