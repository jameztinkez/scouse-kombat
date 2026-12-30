// Free running: how the hero moves over, up, off and between buildings. No graphics, so it can be tested.
const G = 20, REACH = .42, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), len = Math.hypot;
export const JOG = 6.2, SPRINT = 10.6, JUMP = 9.2;
const LAMP_H = 6;

export class Runner {
  constructor(space, toys = {}) {
    this.s = space; this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.yaw = 0; this.state = 'ground'; this.t = 0; this.hp = 100; this.room = null; this.ev = [];
    this.zips = toys.zips || []; this.lamps = toys.lamps || []; this.soft = toys.soft || []; this.leaps = toys.leaps || []; this.rooms = toys.rooms || []; this.coyote = 0; this.regrab = 0; this.roll = 0; this.sinceHurt = 9; this.combo = 0;
    this.lampBins = new Map(); for (const l of this.lamps) { const k = Math.floor(l.x / 8) * 4096 + Math.floor(l.z / 8); this.lampBins.get(k)?.push(l) ?? this.lampBins.set(k, [l]); }
  }
  emit(k, o = {}) { this.ev.push({ k, ...o }); }
  go(state, o = {}) { this.state = state; this.t = 0; Object.assign(this, o); }
  place(x, z, y) { Object.assign(this.p, { x, z, y: y ?? this.s.topY(x, z) }); Object.assign(this.v, { x: 0, y: 0, z: 0 }); this.room = null; this.go('ground'); }
  get speed() { return len(this.v.x, this.v.z); }
  // The surface under a point for somebody whose feet are at height y. Indoors that's a floor; in a doorway, the doorstep.
  surf(x, z, y) {
    for (const r of this.near) { const d = r.opening(x, z, y); if (d) return d.y; }
    if (this.room && this.room.local(x, z)[1] > -.6) return this.room.floor(x, z, y);
    return this.s.topY(x, z);
  }
  nearRooms() { this.near = this.rooms.filter(r => len(r.cx - this.p.x, r.cz - this.p.z) < 45); }
  // Which room are we in, having just moved?
  passThrough() { const { x, y, z } = this.p; if (this.room) { if (!this.room.inside(x, z)) { const o = this.room.opening(x, z, y); if (!o) { this.room = null; this.emit('out'); } } } else for (const r of this.near) if (r.inside(x, z) && y < r.y1 - .5 && y > r.y0 - 1) { this.room = r; this.emit('in', { room: r }); } }

  step(dt, i) {
    this.t += dt; this.regrab -= dt; this.roll -= dt; this.sinceHurt += dt; this.nearRooms(); if (this.sinceHurt > 5 && this.hp > 0) this.hp = Math.min(100, this.hp + 14 * dt);
    this['do_' + this.state](dt, i); this.passThrough();
    if (!this.room && this.s.wet(this.p.x, this.p.z) && this.p.y < -2.2) this.emit('splash');
  }
  turn(dx, dz, dt, k = 12) { if (dx || dz) { const w = Math.atan2(dx, dz), d = Math.atan2(Math.sin(w - this.yaw), Math.cos(w - this.yaw)); this.yaw += d * (1 - Math.exp(-k * dt)); } }

  do_ground(dt, i) {
    const { p, v } = this, mag = Math.min(1, len(i.mx, i.mz)), top = (i.sprint ? SPRINT : i.sneak ? 2.6 : JOG) * mag, k = 1 - Math.exp(-(mag ? 9 : 13) * dt); v.x += (i.mx / (mag || 1) * top - v.x) * k; v.z += (i.mz / (mag || 1) * top - v.z) * k; v.y = 0; this.turn(i.mx, i.mz, dt);
    if (i.grabHit && this.takeZip(i, 2.4)) return;
    if (i.jumpHit) { if (this.leap(i) || this.takeZip(i, 1.9) || this.takePole()) return; return this.jump(i); }
    this.walk(dt, i);
  }
  walk(dt, i) {
    const { p, v } = this, sp = this.speed; if (sp < .05) { this.settle(dt, i); return; }
    const dx = v.x / sp, dz = v.z / sp, nx = p.x + v.x * dt, nz = p.z + v.z * dt, ah = this.surf(nx + dx * REACH, nz + dz * REACH, p.y) - p.y;
    if (ah > .7) { // something in the way
      if (this.room && ah < 1.75 && sp > 2.5) return this.vault(dx, dz, ah);
      if (!this.room && i.mx * dx + i.mz * dz > .3) { if (ah < 1.75 && sp > 2.5) return this.vault(dx, dz, ah); if (ah < 2.7 && (i.jump || i.sprint)) return this.mantle(dx, dz, ah); if (i.sprint || i.jump) { const w = this.s.wall(nx, nz, p.y + 1.2, 1.5); if (w && -(w.nx * dx + w.nz * dz) > .35) { this.emit('grab'); return this.stick(w, p.y + .9); } } }
      const w = !this.room && this.s.wall(nx, nz, p.y + .8, 1.2); let ox = v.x, oz = v.z; if (w) { const d = v.x * w.nx + v.z * w.nz; if (d < 0) { ox -= w.nx * d; oz -= w.nz * d; } }
      for (const [a, b] of [[ox, oz], [v.x, 0], [0, v.z]]) { const L = len(a, b); if (L < .2) continue; if (this.surf(p.x + a * dt + a / L * REACH, p.z + b * dt + b / L * REACH, p.y) - p.y <= .7 && this.surf(p.x + a * dt, p.z + b * dt, p.y) - p.y <= .7) { p.x += a * dt; p.z += b * dt; v.x = a; v.z = b; return this.settle(dt, i); } }
      v.x *= .2; v.z *= .2; return this.settle(dt, i);
    }
    const under = this.surf(nx, nz, p.y); if (under - p.y > .7) { v.x = v.z = 0; return; }
    // people don't stroll off roofs: only a sprint or a jump takes you over a big edge
    if (p.y - under > 2.6 && !i.sprint && !this.room) { for (const [a, b] of [[v.x, 0], [0, v.z]]) if (p.y - this.surf(p.x + a * dt * 2, p.z + b * dt * 2, p.y) < 1) { p.x += a * dt; p.z += b * dt; return this.settle(dt, i); } v.x = v.z = 0; this.edge = .3; return; }
    p.x = nx; p.z = nz; this.settle(dt, i);
  }
  settle(dt, i) { const y = this.surf(this.p.x, this.p.z, this.p.y), d = y - this.p.y; if (d < -.75) { this.coyote = .14; this.go('air'); this.v.y = 0; return; } this.p.y += d * (1 - Math.exp(-22 * dt)); if (Math.abs(d) < .02) this.p.y = y; }
  jump(i, vy = JUMP) { this.v.y = vy; const m = len(i.mx, i.mz), s = Math.max(this.speed, m ? 5 : 0); if (m) { this.v.x = i.mx / m * s; this.v.z = i.mz / m * s; } this.p.y += .05; this.emit('jump'); this.go('air', { coyote: 0 }); }
  vault(dx, dz, h) { const { p } = this, on = p.y + h; let far = null; for (let d = 1.4; d < 3.6; d += .4) { const y = this.surf(p.x + dx * d, p.z + dz * d, p.y); if (y < on - .6) { far = [d + .3, y]; break; } } const d = far ? far[0] : 1.2, y = far ? far[1] : on; this.emit('vault'); this.glide([p.x + dx * d, y, p.z + dz * d], far ? .42 : .3, Math.max(on + .15, y + .1), 'vault', { x: dx * Math.max(6.5, this.speed), y: 0, z: dz * Math.max(6.5, this.speed) }); }
  mantle(dx, dz, h) { const { p } = this; let d = .9; while (d < 2 && this.surf(p.x + dx * d, p.z + dz * d, p.y + h) < p.y + h - .8) d += .3; const y = this.surf(p.x + dx * d, p.z + dz * d, p.y + h); this.emit('mantle'); this.glide([p.x + dx * d, Math.min(y, p.y + h + .9), p.z + dz * d], .3 + Math.max(0, h) * .07, p.y + h + .12, 'mantle', { x: dx * 4, y: 0, z: dz * 4 }); }
  // a short scripted move over an obstacle: up to `peak`, then on to the target
  glide(to, dur, peak, look, after) { this.go('glide', { from: { ...this.p }, to, dur, peak, look, after }); }
  do_glide(dt) { const k = Math.min(1, this.t / this.dur), { from: f, to, peak } = this, up = Math.max(peak, f.y), a = k < .55 ? k / .55 : 1, b = k < .4 ? 0 : (k - .4) / .6, e = b * b * (3 - 2 * b); this.p.y = k < .55 ? f.y + (up - f.y) * Math.sin(a * Math.PI / 2) : up + (to[1] - up) * ((k - .55) / .45) ** 2; this.p.x = f.x + (to[0] - f.x) * e; this.p.z = f.z + (to[2] - f.z) * e; this.turn(to[0] - f.x, to[2] - f.z, dt, 20); if (k >= 1) { Object.assign(this.v, this.after); this.go('ground'); } }

  do_air(dt, i) {
    const { p, v } = this; if (this.coyote > 0) { this.coyote -= dt; if (i.jumpHit) return this.jump(i); }
    const m = len(i.mx, i.mz); if (m) { const s = this.speed, a = 15 * dt; v.x += i.mx * a; v.z += i.mz * a; const n = this.speed, lim = Math.max(s, 9); if (n > lim) { v.x *= lim / n; v.z *= lim / n; } }
    v.y = Math.max(-48, v.y - (v.y < 0 ? G * 1.12 : i.jump || v.y > JUMP ? G : G * 1.35) * dt); const sp0 = this.speed; if (sp0 > 34) { v.x *= 34 / sp0; v.z *= 34 / sp0; } this.turn(v.x, v.z, dt, 7);
    if (i.swingHit && this.hook(i)) return; if (this.regrab < 0) { if (this.takeZip(i, 1.7) || this.takeLamp(i)) return; }
    this.fly(dt, i);
  }
  // move through the air, meeting walls and floors on the way
  fly(dt, i) {
    const { p, v } = this, n = Math.max(1, Math.ceil(len(v.x, v.y, v.z) * dt / .35)), h = dt / n;
    for (let k = 0; k < n; k++) {
      const sp = this.speed, dx = sp ? v.x / sp : 0, dz = sp ? v.z / sp : 0, nx = p.x + v.x * h, nz = p.z + v.z * h, y = p.y + v.y * h, ah = this.surf(nx + dx * REACH, nz + dz * REACH, p.y);
      if (this.room) { const c = this.room.ceil(p.y); if (y + 1.8 > c && v.y > 0) v.y = 0; }
      if (ah > p.y + .35 && sp > .1 && ah > y + .2) { const up = ah - p.y;
        if (!this.room && up < 2.35 && v.y < 6 && this.regrab < .15) { this.emit('ledge'); return this.mantle(dx, dz, up); }
        const w = !this.room && this.s.wall(nx, nz, p.y + 1, 1.6), square = w ? -(dx * w.nx + dz * w.nz) : 0, push = this.state === 'swing' || sp > 12 ? square > .72 : i.mx * dx + i.mz * dz > .15 || i.jump || i.swing || sp > 9; if (w && push && this.regrab < 0) { this.emit('grab'); const boost = Math.min(3.2, sp * .18); this.stick(w, p.y); this.runUp = boost; return; }
        if (w) { const d = v.x * w.nx + v.z * w.nz; if (d < 0) { v.x -= w.nx * d * 1.1; v.z -= w.nz * d * 1.1; } } else { v.x *= -.1; v.z *= -.1; } p.y = y; const g = this.surf(p.x, p.z, p.y); if (p.y <= g) return this.land(g, i); continue; }
      p.x = nx; p.z = nz; const g = this.surf(nx, nz, p.y); if (v.y <= 0 && y <= g + .02) return this.land(g, i); p.y = Math.max(y, v.y > 0 && g > y ? g : y);
    }
  }
  land(g, i) {
    const hit = -this.v.y, { p, v } = this; p.y = g; const soft = this.soft.find(b => len(b.x - p.x, b.z - p.z) < b.r + .8); this.go('ground');
    if (soft) { this.emit('soft', { b: soft }); v.x = v.z = 0; } else if (hit > 28) { this.hurt((hit - 28) * 5.2, 'fall'); v.x *= .3; v.z *= .3; } if (!soft && hit > 14 && this.hp > 0) { this.roll = .5; } this.emit('land', { hit }); v.y = 0;
  }
  hurt(d, why) { this.hp = Math.max(0, this.hp - d); this.sinceHurt = 0; this.emit('hurt', { d, why }); if (this.hp <= 0) this.emit('dead', { why }); }

  // ---- walls ----
  stick(w, y) { const { p } = this; this.runUp = 0; this.go('climb', { w }); this.pin(w); p.y = Math.max(y, this.s.groundY(p.x, p.z)); Object.assign(this.v, { x: 0, y: 0, z: 0 }); }
  pin(w) { const { p } = this, q = w.w, tx = (q.b[0] - q.a[0]) / q.L, tz = (q.b[1] - q.a[1]) / q.L, u = clamp((p.x - q.a[0]) * tx + (p.z - q.a[1]) * tz, 0, q.L); p.x = q.a[0] + tx * u + q.nx * REACH; p.z = q.a[1] + tz * u + q.nz * REACH; this.u = u; }
  do_climb(dt, i) {
    const { p } = this, q = this.w.w, n = [q.nx, q.nz], tx = -n[1], tz = n[0], up = -(i.mx * n[0] + i.mz * n[1]), side = i.mx * tx + i.mz * tz; this.turn(-n[0], -n[1], dt, 16);
    if (i.drop) { this.regrab = .45; this.v.x = n[0] * 2; this.v.z = n[1] * 2; this.v.y = 0; return this.go('air'); }
    if (i.swingHit) { this.v.x = n[0] * 5; this.v.z = n[1] * 5; this.v.y = 4; p.x += n[0] * .4; p.z += n[1] * .4; this.go('air'); this.regrab = .35; this.hook(i); return; }
    if (i.jumpHit) { if (up > .4) { this.runUp = 2.6; this.emit('hop'); } else { const m = len(i.mx, i.mz), ax = m ? i.mx / m : n[0], az = m ? i.mz / m : n[1], out = ax * n[0] + az * n[1]; this.regrab = .3; const dx = ax + n[0] * (out < .3 ? .6 : 0), dz = az + n[1] * (out < .3 ? .6 : 0); this.v.x = dx * 8; this.v.z = dz * 8; p.x += n[0] * .3; p.z += n[1] * .3; this.v.y = JUMP; this.emit('jump'); return this.go('air'); } }
    const pace = i.sprint ? 5.4 : 3.8; let vy = up > .15 ? up * pace : up < -.15 ? up * pace * 1.5 : 0; if (this.runUp > 0) { vy = Math.max(vy, 8.5); this.runUp -= 8.5 * dt; } this.v.y = vy; this.climbSide = Math.abs(side) > .2 ? side : 0; p.y += vy * dt;
    const g = this.s.topY(p.x, p.z); if (p.y <= g) { p.y = g; if (up < 0) return this.go('ground'); }
    if (this.climbSide) { const a = side * pace * .8 * dt, x = p.x + tx * a, z = p.z + tz * a; let w = this.s.wall(x, z, p.y + 1, .75);
      if (this.s.topY(x + tx * Math.sign(side) * .35, z + tz * Math.sign(side) * .35) > p.y + .5) { const c = this.s.wall(x + tx * Math.sign(side) * .3, z + tz * Math.sign(side) * .3, p.y + 1, 1); if (c && Math.abs(c.nx * n[0] + c.nz * n[1]) < .9) w = c; else w = null; } // into a corner
      if (!w) { const rx = p.x + tx * Math.sign(side) * .75 - n[0] * .75, rz = p.z + tz * Math.sign(side) * .75 - n[1] * .75, c = this.s.wall(rx, rz, p.y + 1, 1); if (c && c.nx * tx * Math.sign(side) + c.nz * tz * Math.sign(side) > .3) { p.x = rx; p.z = rz; this.w = c; this.pin(c); } } else if (this.s.topY(w.w.nx * .1 + x, w.w.nz * .1 + z) < p.y + .6) { p.x = x; p.z = z; this.w = w; this.pin(w); } }
    // over the top?
    const above = this.s.topY(p.x - this.w.w.nx * .95, p.z - this.w.w.nz * .95); if (above - p.y < 1.35 && vy >= 0 && (vy > 0 || above < p.y + .6)) { this.emit('ledge'); return this.mantle(-this.w.w.nx, -this.w.w.nz, Math.max(.1, above - p.y)); }
    if (this.w.w.y1 < p.y + .6 && above > p.y + 1.35) { const c = this.s.wall(p.x, p.z, p.y + 1.6, 1.8); if (c) { this.w = c; this.pin(c); } else if (vy > 0) return this.mantle(-n[0], -n[1], Math.min(3, above - p.y)); }
  }

  // ---- grappling hook ----
  // Somewhere good to swing from: high, ahead, on the face of a real building.
  anchor(i) {
    const { p, v } = this, L = len(i.lx, i.lz) || 1; let fx = i.lx / L, fz = i.lz / L; const m = len(i.mx, i.mz); if (m) { fx = fx * .45 + i.mx / m * .55; fz = fz * .45 + i.mz / m * .55; } const base = Math.atan2(fx, fz); let best = null, bs = -1e9;
    for (const a of [0, .18, -.18, .38, -.38, .6, -.6, .85, -.85]) for (const e of [.2, .35, .55, .75, .95, 1.15]) {
      const ce = Math.cos(e), dx = Math.sin(base + a) * ce, dz = Math.cos(base + a) * ce, r = this.s.ray(p.x, p.y + 1.6, p.z, dx, Math.sin(e), dz, 66, .7); if (!r || r.top > 350) continue; const y = Math.min(r.top + .1, r.y + 9), rise = y - p.y, d = len(r.x - p.x, rise, r.z - p.z); if (rise < 4.5) continue;
      const s = -Math.abs(d - 24) * .06 - Math.abs(a) * 1.5 - Math.abs(rise / d - .72) * 2 + (rise > 10 ? .4 : 0); if (s > bs) { bs = s; best = { x: r.x, y, z: r.z }; }
    }
    return best;
  }
  hook(i) {
    const at = this.anchor(i); if (!at) { this.emit('nohook'); return false; } const { p, v } = this;
    // The hook's in a wall at the side of the street, but you want to go down the street: swing as if it were nearly overhead.
    const mi = len(i.mx, i.mz), li = len(i.lx, i.lz) || 1, tx = mi ? i.mx / mi : i.lx / li, tz = mi ? i.mz / mi : i.lz / li, ax = at.x - p.x, az = at.z - p.z, al = ax * tx + az * tz, keep = .22, fwd = Math.max(al, 9), a = { x: p.x + tx * fwd + (ax - tx * al) * keep, y: at.y, z: p.z + tz * fwd + (az - tz * al) * keep }; this.at = at; let L = len(a.x - p.x, a.y - p.y - 1.4, a.z - p.z);
    const mid = Math.max(this.s.topY(p.x + (a.x - p.x) * .5, p.z + (a.z - p.z) * .5), this.s.groundY(a.x, a.z)); this.short = clamp(a.y - mid - 3.2, 6, L); // keep your feet off the traffic
    const m = len(a.x - p.x, a.z - p.z) || 1; const push = Math.max(0, 12 - this.speed); v.x += (a.x - p.x) / m * push * .6; v.z += (a.z - p.z) / m * push * .6; v.y = Math.max(v.y, -14); this.go('swing', { a, L }); this.emit('hook', { a: at }); this.combo++; return true;
  }
  do_swing(dt, i) {
    const { p, v, a } = this; if (!i.swing || i.jumpHit) { const b = 1.05; v.x *= b; v.z *= b; v.y = Math.max(v.y, 0) * 1.05 + (i.jumpHit ? 7 : 4.2); this.regrab = .12; this.emit('release'); return this.go('air'); }
    v.y -= G * dt; const m = len(i.mx, i.mz); if (m) { v.x += i.mx * 11 * dt; v.z += i.mz * 11 * dt; } const sp = len(v.x, v.y, v.z); if (sp < 30) { v.x += v.x / (sp || 1) * 4 * dt; v.z += v.z / (sp || 1) * 4 * dt; } else { v.x *= 30 / sp; v.y *= 30 / sp; v.z *= 30 / sp; }
    this.L += (this.short - this.L) * (1 - Math.exp(-2.4 * dt)); const ox = p.x, oy = p.y, oz = p.z, nx = p.x + v.x * dt, ny = p.y + v.y * dt, nz = p.z + v.z * dt; let rx = nx - a.x, ry = ny + 1.4 - a.y, rz = nz - a.z; const d = len(rx, ry, rz);
    if (d > this.L) { rx /= d; ry /= d; rz /= d; const out = v.x * rx + v.y * ry + v.z * rz; if (out > 0) { v.x -= rx * out; v.y -= ry * out; v.z -= rz * out; } const pull = Math.min(14, (d - this.L) / dt * .5); v.x -= rx * pull * dt * 6; v.y -= ry * pull * dt * 6; v.z -= rz * pull * dt * 6; p.x = nx - rx * Math.min(d - this.L, 20 * dt + v.x * 0); const ty = ny - ry * Math.min(d - this.L, 20 * dt); p.z = nz - rz * Math.min(d - this.L, 20 * dt); p.y = ty; const w = { x: p.x, y: p.y, z: p.z }; p.x = ox; p.y = oy; p.z = oz; const vx = v.x, vy = v.y, vz = v.z; v.x = (w.x - ox) / dt; v.y = (w.y - oy) / dt; v.z = (w.z - oz) / dt; const st = this.state; this.fly(dt, i); if (this.state === st) { v.x = vx; v.y = vy; v.z = vz; } }
    else this.fly(dt, i);
    { const q = this.speed; if (q > 31) { v.x *= 31 / q; v.z *= 31 / q; } } this.turn(v.x, v.z, dt, 8); if (this.state === 'swing' && (this.t > 6 || p.y > a.y + 1)) { v.y += 4; this.emit('release'); this.go('air'); }
  }
  // What would the hook pull us to if we fired along this line of sight? Ledges, roofs and lamp posts count.
  aim(i, max = 62) {
    const { p } = this, ox = i.cx, oy = i.cy, oz = i.cz; let lamp = null, ls = .985; for (const l of this.lampsNear(p.x, p.z, 26)) { const dx = l.x - ox, dy = l.y + LAMP_H - oy, dz = l.z - oz, d = len(dx, dy, dz), c = (dx * i.lx + dy * i.ly + dz * i.lz) / d; if (c > ls && len(l.x - p.x, l.z - p.z) > 3) { ls = c; lamp = { x: l.x, y: l.y + LAMP_H, z: l.z, lamp: l }; } } if (lamp) return lamp;
    for (const e of [0, .05, .1, -.05, .16, -.1, .24]) { const c = Math.cos(e), s = Math.sin(e), h = len(i.lx, i.lz) || 1, dy = i.ly * c + h * s, k = (h * c - i.ly * s) / h, r = this.s.ray(ox, oy, oz, i.lx * k, dy, i.lz * k, max, .5); if (!r || r.top > 350 || this.s.wet(r.x, r.z)) continue; if (r.top - r.y > 7) continue; let x = r.x + i.lx / h * .9, z = r.z + i.lz / h * .9, y = this.s.topY(x, z); if (y < r.top - 1.5) { x = r.x + i.lx / h * .4; z = r.z + i.lz / h * .4; y = this.s.topY(x, z); } if (len(x - p.x, y - p.y, z - p.z) < 5 || y - p.y < -14 || y < p.y + 1 && len(x - p.x, z - p.z) < 7) continue; if (y - this.s.groundY(x, z) > 2.4 && this.clear(x, y, z)) return { x, y, z }; }
    return null;
  }
  clear(x, y, z) { const { p } = this, d = len(x - p.x, y + 1 - p.y - 1.6, z - p.z), r = this.s.ray(p.x, p.y + 1.6, p.z, (x - p.x) / d, (y + 1.2 - p.y - 1.6) / d, (z - p.z) / d, d - 2.2, .5); return !r || r.top - r.y < 4.5 && r.t > d - 9; }
  reel(t) { const d = len(t.x - this.p.x, t.y - this.p.y, t.z - this.p.z); this.go('reel', { from: { ...this.p }, target: t, dur: clamp(d / 27, .28, 2.2), d }); this.emit('hook', { a: { x: t.x, y: t.y + .2, z: t.z } }); }
  do_reel(dt, i) { const { from: f, target: t, p } = this, k = Math.min(1, this.t / this.dur), e = k * k * (1.6 - .6 * k); p.x = f.x + (t.x - f.x) * e; p.z = f.z + (t.z - f.z) * e; p.y = Math.max(f.y + (t.y - f.y) * e + Math.sin(k * Math.PI) * Math.min(3, this.d * .07) + (k > .7 ? (k - .7) * 1.2 : 0), 0 + this.s.topY(p.x, p.z)); this.turn(t.x - f.x, t.z - f.z, dt, 16); if (k >= 1) { this.emit('release'); if (t.lamp) return this.spinLamp(t.lamp, i); const m = len(t.x - f.x, t.z - f.z) || 1; if (i.jump) { this.v.x = (t.x - f.x) / m * 12; this.v.z = (t.z - f.z) / m * 12; this.v.y = 9.5; this.regrab = .1; this.emit('jump'); return this.go('air'); } p.y = this.s.topY(p.x, p.z); this.v.x = (t.x - f.x) / m * 5; this.v.z = (t.z - f.z) / m * 5; this.v.y = 0; this.go('ground'); this.emit('land', { hit: 5 }); } }

  // ---- wires ----
  takeZip(i, reach) {
    const { p, v } = this, hx = p.x, hy = p.y + 2, hz = p.z; let best = null, bd = reach; for (const z of this.zips) { const t = clamp(((hx - z.a[0]) * z.d[0] + (hy - z.a[1]) * z.d[1] + (hz - z.a[2]) * z.d[2]), .3, z.L - .3), d = len(hx - z.a[0] - z.d[0] * t, hy - z.a[1] - z.d[1] * t, hz - z.a[2] - z.d[2] * t); if (d < bd) { bd = d; best = { z, t }; } } if (!best) return false;
    const z = best.z, want = this.speed > 2 ? v.x * z.d[0] + v.z * z.d[2] : i.lx * z.d[0] + i.lz * z.d[2], end = best.t < 2 ? 1 : best.t > z.L - 2 ? -1 : 0, dir = end || (want >= 0 ? 1 : -1); this.go('zip', { zip: z, u: best.t, dir, zs: Math.max(8, this.speed) }); this.emit('zip'); return true;
  }
  do_zip(dt, i) { const z = this.zip, down = -z.d[1] * this.dir, { p, v } = this; this.zs = clamp(this.zs + (down * G * .9 + (this.zs < 13 ? 5 : -.8)) * dt, 7, 27); this.u += this.zs * this.dir * dt; const u = clamp(this.u, 0, z.L), sag = Math.sin(u / z.L * Math.PI) * z.L * .012; p.x = z.a[0] + z.d[0] * u; p.y = z.a[1] + z.d[1] * u - 2 - sag; p.z = z.a[2] + z.d[2] * u; v.x = z.d[0] * this.zs * this.dir; v.y = z.d[1] * this.zs * this.dir; v.z = z.d[2] * this.zs * this.dir; this.turn(v.x, v.z, dt, 14); const end = this.dir < 0 ? this.u <= .6 : this.u >= z.L - .6; if (end || i.jumpHit || i.drop) { if (end) { v.x = Math.sign(v.x) * Math.min(9, Math.abs(v.x)); v.z = Math.sign(v.z) * Math.min(9, Math.abs(v.z)); v.y = 5; p.y += .4; } else v.y = i.drop ? 0 : 7.5; this.regrab = .5; this.emit('release'); this.go('air'); } }

  // ---- lamp posts ----
  lampsNear(x, z, r) { const o = [], n = Math.ceil(r / 8), I = Math.floor(x / 8), J = Math.floor(z / 8); for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) for (const l of this.lampBins.get((I + a) * 4096 + J + b) || []) if (len(l.x - x, l.z - z) < r) o.push(l); return o; }
  takeLamp(i) { const { p } = this; for (const l of this.lampsNear(p.x, p.z, 1.7)) { const h = p.y + 2 - l.y - LAMP_H; if (h > -1.1 && h < 1.6) { this.spinLamp(l, i); return true; } } return false; }
  spinLamp(l, i) { const m = len(this.v.x, this.v.z) || 1, dx = this.speed > 1 ? this.v.x / m : Math.sin(this.yaw), dz = this.speed > 1 ? this.v.z / m : Math.cos(this.yaw); this.go('lamp', { l, sx: dx, sz: dz }); this.emit('lamp'); this.combo++; }
  do_lamp(dt, i) { // round the arm like a gymnast, then off
    const { p, l } = this, m = len(i.mx, i.mz), k = this.t / .46, a = -.6 + k * 4.4; if (m) { this.sx += (i.mx / m - this.sx) * 6 * dt; this.sz += (i.mz / m - this.sz) * 6 * dt; const n = len(this.sx, this.sz) || 1; this.sx /= n; this.sz /= n; } p.x = l.x + this.sx * Math.sin(a) * 1.3; p.z = l.z + this.sz * Math.sin(a) * 1.3; p.y = l.y + LAMP_H - 1 - Math.cos(a) * 1.3; this.turn(this.sx, this.sz, dt, 18); this.spin = a;
    if (i.drop) { this.regrab = .6; this.v.x = this.v.z = 0; this.v.y = 0; return this.go('air'); } if (k >= 1) { p.x = l.x + this.sx * .6; p.z = l.z + this.sz * .6; p.y = l.y + LAMP_H + .2; Object.assign(this.v, { x: this.sx * 13, y: 10.5, z: this.sz * 13 }); this.regrab = .45; this.emit('release'); this.go('air'); } }
  takePole() { const { p } = this, l = this.lampsNear(p.x, p.z, 1.6)[0]; if (!l || p.y > l.y + 2) return false; this.go('pole', { l }); this.emit('grab'); return true; }
  do_pole(dt, i) { const { p, l } = this; p.x += (l.x - Math.sin(this.yaw) * .32 - p.x) * 14 * dt; p.z += (l.z - Math.cos(this.yaw) * .32 - p.z) * 14 * dt; p.y += 7.5 * dt; if (i.drop) return this.go('air'); if (p.y > l.y + LAMP_H - 1.7) this.spinLamp(l, i); }

  // ---- leap of faith ----
  leap(i) { const { p } = this, m = len(i.mx, i.mz), fx = m ? i.mx / m : Math.sin(this.yaw), fz = m ? i.mz / m : Math.cos(this.yaw); for (const l of this.leaps) { if (len(l.from[0] - p.x, l.from[1] - p.z) > l.r || p.y < l.y - 4) continue; const dx = l.to.x - p.x, dz = l.to.z - p.z, d = len(dx, dz) || 1; if ((dx * fx + dz * fz) / d < .25) continue; const y1 = this.s.topY(l.to.x, l.to.z); this.go('dive', { from: { ...p }, to: [l.to.x, y1, l.to.z], b: l.to, dur: 1.1 + Math.sqrt(2 * Math.max(4, p.y - y1) / G) * .95 }); this.yaw = Math.atan2(dx, dz); this.emit('dive'); return true; } return false; }
  // off the roof and on to somebody's head. The arc has to clear the building, so you need to be near the edge
  leapOn(f) {
    const { p } = this, d = len(f.x - p.x, f.z - p.z), drop = p.y - f.y; if (this.room || f.room || drop < 2.6 || drop > 48 || d > Math.min(24, 5 + drop)) return null; const hop = 2.2;
    for (let k = .08; k < .97; k += .04) if (this.s.topY(p.x + (f.x - p.x) * k, p.z + (f.z - p.z) * k) > p.y + hop * 4 * k * (1 - k) - drop * k * k + .15) return null; return { d, drop, hop };
  }
  pounce(f) { const a = this.leapOn(f); if (!a) return false; if (this.state === 'swing') this.emit('release'); this.go('pounce', { from: { ...this.p }, f, hop: a.hop, dur: clamp(Math.sqrt(2 * a.drop / G) * .95, .5, 1.7) }); this.v.x = this.v.z = 0; this.emit('jump'); return true; }
  do_pounce(dt) {
    const { p, from: a, f } = this, k = Math.min(1, this.t / this.dur), y = p.y; p.x = a.x + (f.x - a.x) * k; p.z = a.z + (f.z - a.z) * k; p.y = a.y + this.hop * 4 * k * (1 - k) + (f.y - a.y) * k * k; this.v.y = (p.y - y) / dt; this.turn(f.x - a.x, f.z - a.z, dt, 16);
    if (k >= 1) { p.x -= Math.sin(this.yaw) * .5; p.z -= Math.cos(this.yaw) * .5; p.y = this.s.topY(p.x, p.z); Object.assign(this.v, { x: 0, y: 0, z: 0 }); this.go('ground'); this.emit('pounced', { f }); }
  }
  do_dive(dt) { const { p, from: f, to } = this, k = Math.min(1, this.t / this.dur), e = 1 - (1 - k) ** 1.6; p.x = f.x + (to[0] - f.x) * e; p.z = f.z + (to[2] - f.z) * e; const up = 2.4, q = k * this.dur, d = this.dur, g = 2 * (f.y - to[1] + up * 2) / (d * d); p.y = f.y + up * 2 * k - .5 * g * q * q; if (k >= 1) { p.y = to[1]; Object.assign(this.v, { x: 0, y: 0, z: 0 }); this.go('ground'); this.emit('soft', { b: this.b, faith: true }); } }
}
export function makeZip(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = len(dx, dy, dz); return { a, b, L, d: [dx / L, dy / L, dz / L] }; }
