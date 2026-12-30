import '@fontsource/anton'; import '@fontsource/barlow-condensed/500.css'; import '@fontsource/barlow-condensed/600.css'; import '@fontsource/barlow-condensed/700.css'; import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, cut, cutaway, SUN, BOUNDS } from './world.js';
import { neonSign } from './landmarks.js';
import { buildFighter, makeItem, poseFight, poseRoam, sculptLook } from './fighter.js';
import { Match, Brain, noInput, SPECIAL_COST } from './combat.js';
import { PLAYERS, OPPONENTS, TITLE } from './roster.js';
import { People } from './people.js';
import { audio } from './audio.js';

const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#b3b1ad', .00052);
const cam = new THREE.PerspectiveCamera(55, 1, .1, 6000); cam.position.set(-520, 60, -120);
const hemi = new THREE.HemisphereLight('#c3d6f0', '#7d7060', .95), sun = new THREE.DirectionalLight('#ffe0b8', 3.7); scene.add(hemi, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05;
const key = new THREE.PointLight('#ffe6cc', 0, 26, 1.4), rim = new THREE.PointLight('#fff', 0, 22, 1.4); scene.add(key, rim);
let quality = 2; const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .5, 1.25); composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass());
function resize() { for (const t of [composer.renderTarget1, composer.renderTarget2]) { const n = quality === 2 ? 4 : 2; if (t.samples !== n) { t.samples = n; t.dispose(); } } const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, [1, 1.25, 1.5][quality]) * (quality ? 1 : .8); renderer.setPixelRatio(r); renderer.setSize(w, h, false); composer.setPixelRatio(r); composer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); bloom.enabled = quality > 0; }
addEventListener('resize', resize);
function shadows(x, z, r) { const c = sun.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; c.updateProjectionMatrix(); } sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(SUN, 200); sun.target.updateMatrixWorld(); }

// ---------- state ----------
const SAVE = 'scouse-kombat', save = (() => { try { return JSON.parse(localStorage.getItem(SAVE) || localStorage.getItem('liverpool-kombat')) || {}; } catch { return {}; } })();
save.beaten ||= []; const persist = () => localStorage.setItem(SAVE, JSON.stringify(save));
const RIVALS = OPPONENTS.filter(o => !o.boss), beat = o => save.beaten.includes(o.id), unlocked = o => !o.boss || RIVALS.every(beat);
let world, mode = 'loading', T = 0, me, meDef, people, crowd, scooter, wagon, mapArt; const npcs = {};
const pos = V3(-352, 0, -300), hero = { yaw: 0, speed: 0, camYaw: 0, pitch: .16, ride: false, safe: V3(-352, 0, -300), ambush: 25, dunk: 0, calm: 0 };
let tickN = false, near = null, fight = null, choice = 0, overlay = null;

const show = (...ids) => document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', ids.includes(s.id)));
let shoutT = 0; function shout(t, dur = 1.1, mid = false, voice = true) { const e = $('#shout'); e.className = mid ? 'mid' : ''; e.textContent = t; void e.offsetWidth; e.classList.add('on'); shoutT = dur; if (voice) audio.say(t); }
let toastT = 0; function toast(t, dur = 3) { $('#toast').textContent = t; $('#toast').classList.add('on'); toastT = dur; }
const fade = f => { $('#fade').classList.add('on'); setTimeout(() => { f(); setTimeout(() => $('#fade').classList.remove('on'), 60); }, 290); };

// ---------- input ----------
const down = new Set(), pressed = new Set(); let pad = {}, padPrev = {};
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; audio.start(); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(e.code)) e.preventDefault(); if (!e.repeat) pressed.add(e.code); down.add(e.code); });
addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear());
addEventListener('pointerdown', () => audio.start());
let drag = null; $('#view').addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; $('#view').setPointerCapture(e.pointerId); }); addEventListener('pointerup', () => drag = null);
addEventListener('pointermove', e => { if (!drag || mode !== 'roam') return; hero.camYaw -= (e.clientX - drag[0]) * .005; hero.pitch = clamp(hero.pitch + (e.clientY - drag[1]) * .003, -.12, 1.1); hero.calm = 1.5; drag = [e.clientX, e.clientY]; });
function readPad() { const g = navigator.getGamepads?.()[0] || [...(navigator.getGamepads?.() || [])].find(Boolean); padPrev = pad; pad = {}; if (!g) return; const d = v => Math.abs(v) > .25 ? v : 0; pad.x = d(g.axes[0] || 0) + (g.buttons[15]?.pressed ? 1 : 0) - (g.buttons[14]?.pressed ? 1 : 0); pad.y = d(g.axes[1] || 0) + (g.buttons[13]?.pressed ? 1 : 0) - (g.buttons[12]?.pressed ? 1 : 0); pad.rx = d(g.axes[2] || 0); pad.ry = d(g.axes[3] || 0); g.buttons.forEach((b, i) => pad['b' + i] = b.pressed); if (g.buttons.some(b => b.pressed)) audio.start(); }
const pb = i => pad['b' + i] && !padPrev['b' + i], hit = (...k) => k.some(c => pressed.has(c)), held = (...k) => k.some(c => down.has(c));
const ok = () => hit('Enter', 'Space', 'KeyE') || pb(0), back = () => hit('Escape') || pb(1);

// ---------- effects ----------
const fx = { bits: [], stars: [], n: 0 }; const dummy = new THREE.Object3D();
const spr = (draw, s = 256) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const starTex = spr((g, s) => { g.translate(s / 2, s / 2); for (const [r, c] of [[1, '#ff7a1a'], [.68, '#ffe08a'], [.4, '#fff']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = s / 2 * r * (i % 2 ? .46 : 1 - (i % 4) * .1); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } });
const blockTex = spr((g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#8fd6ffcc'); r.addColorStop(1, '#3a8cff00'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const fireTex = ['#ff4d4d', '#5b9dff', '#ffd23e', '#6dffb0'].map(c => spr((g, s) => { g.translate(s / 2, s / 2); g.lineCap = 'round'; for (let i = 0; i < 54; i++) { const a = i * 2.4, q = s / 2 * (.45 + (i * 7 % 11) / 20); const l = g.createLinearGradient(0, 0, Math.cos(a) * q, Math.sin(a) * q); l.addColorStop(0, c + '00'); l.addColorStop(.8, c); l.addColorStop(1, '#fff'); g.strokeStyle = l; g.lineWidth = 2.4; g.beginPath(); g.moveTo(Math.cos(a) * q * .3, Math.sin(a) * q * .3); g.lineTo(Math.cos(a) * q * .94, Math.sin(a) * q * .94); g.stroke(); } }));
const WORDS = ['WALLOP!', 'BOSH!', 'GERRIN!', 'LEATHERED!', 'OOF!', 'DECKED!', 'SMACK!', 'YER WHA?!'];
const wordTex = {}; const word = w => wordTex[w] ||= (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.font = '104px Anton, Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 18; g.lineJoin = 'round'; g.strokeStyle = '#15100c'; g.strokeText(w, 256, 84, 480); g.fillStyle = '#ffdf4d'; g.fillText(w, 256, 84, 480); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
let bitMesh; const BITS = 160;
function burst(x, y, z, n, col, v = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); fx.bits[fx.n++ % BITS] = { x, y, z, vx: Math.cos(a) * v * u, vy: (Math.random() * .9 + .2) * v, vz: Math.sin(a) * v * u, t: .5 + Math.random() * .5, c: new THREE.Color(col), s: .5 + Math.random() }; } }
function sprite(map, x, y, z, size, life, o = {}) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false, rotation: o.rot || 0, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.renderOrder = 20; s.position.set(x, y, z); scene.add(s); fx.stars.push({ s, t: 0, life, size, w: o.w || 1, up: o.up || 0 }); }
function updateFx(dt) {
  for (let i = 0; i < BITS; i++) { const b = fx.bits[i]; if (b && b.t > 0) { b.t -= dt; b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .02) { b.y = .02; b.vy *= -.35; b.vx *= .6; b.vz *= .6; } dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(b.t * 9, b.t * 7, 0); dummy.scale.setScalar(Math.min(1, b.t * 4) * b.s); bitMesh.setColorAt(i, b.c); } else dummy.scale.setScalar(0); dummy.updateMatrix(); bitMesh.setMatrixAt(i, dummy.matrix); }
  bitMesh.instanceMatrix.needsUpdate = true; if (bitMesh.instanceColor) bitMesh.instanceColor.needsUpdate = true;
  fx.stars = fx.stars.filter(p => { p.t += dt; const k = p.t / p.life; if (k >= 1) { scene.remove(p.s); p.s.material.dispose(); return false; } const s = p.size * (k < .25 ? .5 + k * 2 : 1 + k * .15); p.s.scale.set(s * p.w, s, 1); p.s.position.y += p.up * dt; p.s.material.opacity = k < .5 ? 1 : 2 - k * 2; return true; });
}

// ---------- boot ----------
async function boot() {
  resize(); show('loading');
  // start sculpting people on other threads while the city goes up: the ones you see first go first
  for (const p of [...PLAYERS].sort((a, b) => (b.id === save.hero) - (a.id === save.hero))) sculptLook(p.look);
  world = await buildWorld(scene, (p, m) => { $('#loadbar').style.width = p * 100 + '%'; $('#loadmsg').textContent = m; });
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(world.sky.clone()); scene.environment = pm.fromScene(es, 0, 1, 5000).texture; scene.environmentIntensity = .62;
  bitMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .035, .05), new THREE.MeshStandardMaterial({ roughness: .4 }), BITS); bitMesh.frustumCulled = false; scene.add(bitMesh);
  for (const o of OPPONENTS) {
    const rig = buildFighter(o.look), [x, z] = o.venue.pos; rig.root.position.set(x, 0, z); rig.root.visible = false; scene.add(rig.root);
    const sign = neonSign(o.venue.name, o.venue.colour, cutaway), open = openAngle(x, z, o.venue.r + 1.5); sign.position.set(x + Math.cos(open) * (o.venue.r + 1.2), 0, z + Math.sin(open) * (o.venue.r + 1.2)); sign.rotation.y = -open - Math.PI / 2; if (o.venue.r > 5) scene.add(sign);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 130, 16, 1, true).translate(0, 65, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(o.venue.colour) } }, vertexShader: 'varying float h;void main(){h=position.y/130.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform vec3 c;void main(){gl_FragColor=vec4(c,.5*pow(1.-h,1.6));}' })); beam.position.set(x, 0, z); scene.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(o.venue.r - .12, o.venue.r + .06, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: o.venue.colour, transparent: true, opacity: .75 })); ring.position.set(x, .06, z); scene.add(ring);
    npcs[o.id] = { o, rig, beam, ring, x, z };
  }
  people = new People(scene, 130); crowd = new People(scene, 64); seedPeople();
  scooter = makeScooter(); wagon = makeWagon(); scene.add(scooter, wagon); mapArt = drawMap();
  $('#cards').innerHTML = ''; buildCards(); buildList(); goTitle(); requestAnimationFrame(loop);
}
// direction with the least open space: a good place for the sign, out of the way
function openAngle(x, z, r) { let best = 0, bs = 1e9; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; let free = 0; for (let d = r; d < r + 14; d++) { if (world.solid(x + Math.cos(a) * d, z + Math.sin(a) * d)) break; free++; } if (world.solid(x + Math.cos(a) * r, z + Math.sin(a) * r)) free += 30; if (free < bs) { bs = free; best = a; } } return best; }
function clearance(x, z, max = 9) { for (let r = .5; r <= max; r += .5) for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (world.solid(px, pz) || world.wet(px, pz)) return r - .5; } return max; }

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o });
function makeScooter() { const g = new THREE.Group(), a = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = true; g.add(q); }; a(new THREE.BoxGeometry(.2, .05, .95).translate(0, .14, -.05), M('#e8652b')); a(new THREE.CylinderGeometry(.03, .03, 1.05, 8).rotateX(-.16).translate(0, .66, .52), M('#1c1d22')); a(new THREE.CylinderGeometry(.022, .022, .56, 8).rotateZ(Math.PI / 2).translate(0, 1.17, .44), M('#1c1d22')); for (const z of [-.55, .6]) a(new THREE.CylinderGeometry(.11, .11, .05, 16).rotateZ(Math.PI / 2).translate(0, .11, z), M('#0b0b0c')); a(new THREE.SphereGeometry(.045, 8, 6).translate(0, 1.05, .52), M('#fff', { emissive: '#fff3cf', emissiveIntensity: 6 })); g.visible = false; return g; }
function makeWagon() { // the people carrier: only for champions
  const g = new THREE.Group(), a = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = true; g.add(q); }, red = M('#b3151c', { roughness: .25, metalness: .3 }), gl = M('#10151c', { roughness: .08 });
  a(new THREE.BoxGeometry(1.75, .72, 4.1).translate(0, .72, 0), red); a(new THREE.CylinderGeometry(1, 1.32, .66, 4, 1).rotateY(Math.PI / 4).scale(.86, 1, 1.5).translate(0, 1.38, -.28), gl); a(new THREE.BoxGeometry(1.24, .06, 2.1).translate(0, 1.72, -.28), red); for (const x of [-.82, .82]) for (const z of [-1.3, 1.3]) a(new THREE.CylinderGeometry(.33, .33, .22, 18).rotateZ(Math.PI / 2).translate(x, .33, z), M('#0b0b0c')); for (const x of [-.6, .6]) { a(new THREE.BoxGeometry(.34, .16, .06).translate(x, .82, 2.05), M('#fff', { emissive: '#fff2cc', emissiveIntensity: 5 })); a(new THREE.BoxGeometry(.26, .2, .06).translate(x, .86, -2.05), M('#400', { emissive: '#f21', emissiveIntensity: 3 })); }
  a(new THREE.CylinderGeometry(.2, .24, .16, 5, 1, true).translate(0, 1.84, -.2), M('#f2c14b', { metalness: .9, roughness: .2, side: THREE.DoubleSide })); g.visible = false; return g;
}
let walks = [];
function seedPeople() {
  walks = world.city.roads.filter(r => !r.a && r.k > 0 && r.p.length >= 4).map(r => { const L = Math.hypot(r.p.at(-2) - r.p[0], r.p.at(-1) - r.p[1]); return { p: r.p, L }; }).filter(w => w.L > 25);
  people.p.forEach(p => respawn(p, 200));
}
function respawn(p, far) { p.on = false; for (let i = 0; i < 14; i++) { const w = walks[Math.random() * walks.length | 0], k = (Math.random() * (w.p.length / 2 - 1) | 0) * 2, d = Math.hypot(w.p[k] - pos.x, w.p[k + 1] - pos.z); if (d > far || d < 12 && mode === 'roam') continue; Object.assign(p, { w: w.p, k, dir: Math.random() < .5 ? 1 : -1, x: w.p[k], z: w.p[k + 1], off: (Math.random() - .5) * 2.4, sp: 1 + Math.random() * .7, on: !world.solid(w.p[k], w.p[k + 1]) }); return; } }
function strollers(dt) { for (const p of people.p) { const d = Math.hypot(p.x - pos.x, p.z - pos.z); if (!p.w || d > 170 || !p.on) { if (Math.random() < .06) respawn(p, 130); continue; } const n = p.k + 2 * p.dir; if (n < 0 || n >= p.w.length) { p.dir *= -1; continue; } const tx = p.w[n] + p.off, tz = p.w[n + 1] + p.off, dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz); if (L < .5) { p.k = n; continue; } p.r += ang(Math.atan2(dx, dz), p.r) * Math.min(1, dt * 6); const nx = p.x + dx / L * p.sp * dt, nz = p.z + dz / L * p.sp * dt; if (world.solid(nx, nz)) { p.on = false; continue; } p.x = nx; p.z = nz; } }

function drawMap() { const c = document.createElement('canvas'), S = 1; c.width = BOUNDS.w * S; c.height = BOUNDS.h * S; const g = c.getContext('2d'); g.translate(-BOUNDS.x0, -BOUNDS.z0); const P = (f, cl) => { g.beginPath(); g.moveTo(f[0], f[1]); for (let i = 2; i < f.length; i += 2) g.lineTo(f[i], f[i + 1]); if (cl) g.closePath(); }; g.fillStyle = '#37333f'; g.fillRect(BOUNDS.x0, BOUNDS.z0, BOUNDS.w, BOUNDS.h); g.fillStyle = '#3f5a3a'; world.city.greens.forEach(o => { P(o.o, 1); g.fill(); }); g.fillStyle = '#2f5f86'; P([-4000, -1600, ...world.city.coast, -4000, 1600], 1); g.fill(); world.city.water.forEach(o => { P(o.o, 1); g.fill(); }); g.lineCap = g.lineJoin = 'round'; for (const k of [2, 1, 0]) for (const r of world.city.roads) if (r.k === k && !r.a) { P(r.p); g.strokeStyle = ['#d9d3c7', '#a79d95', '#5c5664'][k]; g.lineWidth = k === 2 ? 1.6 : r.w * .8; g.stroke(); } g.fillStyle = '#6f6877'; world.city.buildings.forEach(b => { if (!(b.m > 3)) { P(b.o, 1); g.fill(); } }); return c; }

// ---------- title and character select ----------
const camDir = V3(), roster = () => [...PLAYERS, ...OPPONENTS.filter(o => o.unlock && beat(o))]; let line = [];
function buildCards() { $('#cards').innerHTML = ''; $('#cards').style.setProperty('--n', roster().length); roster().forEach((p, i) => { const b = document.createElement('button'); b.className = 'card'; b.innerHTML = `<b>${p.name}</b><span>${p.tag || ''}</span><em>Special: ${p.special.name}</em>`; b.onmouseenter = () => pick(i); b.onclick = () => { pick(i); choose(); }; $('#cards').append(b); }); }
function pick(i) { if (mode !== 'select') return; const n = roster().length; choice = (i + n) % n; [...$('#cards').children].forEach((c, k) => c.classList.toggle('on', k === choice)); audio.play('ui'); }
function goTitle() { mode = 'title'; show('title'); $('#cont').style.display = save.hero ? '' : 'none'; $('#play').textContent = save.hero ? 'NEW FIGHTER' : 'START SCRAPPING'; }
$('#play').onclick = () => { audio.start(); fade(goSelect); }; $('#cont').onclick = () => { audio.start(); fade(() => begin(roster().find(p => p.id === save.hero) || PLAYERS[0])); };
const PODIUM = V3(-352, 0, -300);
function goSelect() { mode = 'select'; show('select'); audio.music('roam'); buildCards(); line.forEach(r => { scene.remove(r.root); r.dispose(); }); line = roster().map((p, i, a) => { const r = buildFighter(p.look); r.root.position.set(PODIUM.x + (i - (a.length - 1) / 2) * 1.35, 0, PODIUM.z); scene.add(r.root); return r; }); pick(0); }
function choose() { if (mode !== 'select') return; audio.play('bell'); const d = roster()[choice]; fade(() => begin(d)); }
function begin(def) {
  line.forEach(r => { scene.remove(r.root); r.dispose(); }); line = []; if (me) { scene.remove(me.root); me.dispose(); }
  meDef = def; me = buildFighter(def.look); scene.add(me.root); save.hero = def.id; persist(); if (save.at) pos.set(save.at[0], 0, save.at[1]); else pos.copy(PODIUM); if (world.solid(pos.x, pos.z) || world.wet(pos.x, pos.z)) pos.copy(PODIUM); hero.safe.copy(pos); hero.camYaw = -2.2; goRoam();
  if (!save.beaten.length) { toast('Follow the lights. Every one is somebody who thinks they\'re hard.', 5); }
}

// ---------- roaming ----------
function goRoam() { mode = 'roam'; show('roam'); audio.music('roam'); cut.uCut.value = 0; near = null; crowd.p.forEach(p => p.on = false); me.root.visible = true; me.root.rotation.set(0, hero.yaw, 0); key.intensity = rim.intensity = 0; tally(); shadows(pos.x, pos.z, 60); hero.ambush = Math.max(hero.ambush, 25); cam.fov = 60; cam.updateProjectionMatrix(); $('#ridename').textContent = save.champ ? 'glory wagon' : 'scooter'; snap = true; }
function tally() { const n = RIVALS.filter(beat).length; $('#tally b').textContent = save.champ ? 'THE HARD KNOCK' : `${n} / ${RIVALS.length} BATTERED`; $('#tally span').textContent = save.champ ? `Officially ${TITLE}` : n === RIVALS.length ? 'Bella\'s waiting at the Liver Building' : `${RIVALS.length - n} to go before the boss`; }
let snap = true, streetT = 0; const camAt = V3(), alleys = /Hackins Hey|Leather Lane|Eberle Street|Sweeting Street|Tempest Hey|Hockenhall Alley|Drury Lane|Cheapside|Rainford Gardens|Temple Court|Harrington Street|Alley|Lane$|Hey$/;
function roam(dt) {
  if (hit('KeyM') || pb(8)) return openMap(); if (hit('KeyH')) return help();
  if (hit('Escape')) return fade(goTitle);
  if (hero.dunk > 0) { hero.dunk -= dt; me.root.visible = hero.dunk < .1; if (hero.dunk <= 0) { pos.copy(hero.safe); hero.speed = 0; snap = true; } else return roamCam(dt); }
  const turn = (held('ArrowLeft') ? 1 : 0) - (held('ArrowRight') ? 1 : 0) - (pad.rx || 0); if (turn) { hero.camYaw += turn * 2.4 * dt; hero.calm = 1; } if (pad.ry) hero.pitch = clamp(hero.pitch + pad.ry * dt, -.12, 1.1);
  const ix = (held('KeyD') ? 1 : 0) - (held('KeyA') ? 1 : 0) + (pad.x || 0), iz = (held('KeyW', 'ArrowUp') ? 1 : 0) - (held('KeyS', 'ArrowDown') ? 1 : 0) - (pad.y || 0), mag = Math.min(1, Math.hypot(ix, iz));
  hero.ride = !!((held('ShiftLeft', 'ShiftRight') || pad.b7) && (mag > 0 || hero.speed > 6)); const top = hero.ride ? (save.champ ? 24 : 14) : 5.6; hero.speed = damp(hero.speed, mag * top, hero.ride ? 2.2 : 9, dt);
  if (mag > .1) { const want = Math.atan2(ix, iz) * -1 + hero.camYaw; hero.yaw += ang(want, hero.yaw) * (1 - Math.exp(-(hero.ride ? 5 : 11) * dt)); if (hero.calm > 0) hero.calm -= dt; else hero.camYaw += ang(hero.yaw, hero.camYaw) * (1 - Math.exp(-(hero.ride ? 1.9 : .8) * dt)) * (iz > 0 ? 1 : .25); }
  const vx = Math.sin(hero.yaw) * hero.speed * dt, vz = Math.cos(hero.yaw) * hero.speed * dt, R = hero.ride && save.champ ? 1.1 : .45;
  const clear = (x, z) => !world.solid(x + R, z) && !world.solid(x - R, z) && !world.solid(x, z + R) && !world.solid(x, z - R);
  if (clear(pos.x + vx, pos.z + vz)) { pos.x += vx; pos.z += vz; } else if (clear(pos.x + vx, pos.z)) { pos.x += vx; hero.speed *= .97; } else if (clear(pos.x, pos.z + vz)) { pos.z += vz; hero.speed *= .97; } else { hero.speed *= .6; if (!clear(pos.x, pos.z)) for (let r = .5; r < 12; r += .5) { let done = 0; for (let a = 0; a < 6.28; a += .5) if (clear(pos.x + Math.cos(a) * r, pos.z + Math.sin(a) * r)) { pos.x += Math.cos(a) * r; pos.z += Math.sin(a) * r; done = 1; break; } if (done) break; } }
  if (world.wet(pos.x, pos.z)) { audio.play('splash'); burst(pos.x, -1, pos.z, 50, '#cfe6f2', 8); toast(['You\'ve gone in the Mersey, soft lad.', 'Lovely. That\'ll be a tetanus jab.', 'Even the fish are embarrassed for you.'][Math.random() * 3 | 0]); hero.dunk = 1.5; return; }
  if (!world.wet(pos.x + Math.sin(hero.yaw) * 3, pos.z + Math.cos(hero.yaw) * 3) && Math.random() < .1 && ![0, 1, 2, 3].some(i => world.wet(pos.x + [3, -3, 0, 0][i], pos.z + [0, 0, 3, -3][i]))) hero.safe.copy(pos);
  for (const p of people.p) { const d = Math.hypot(p.x - pos.x, p.z - pos.z); if (p.on && d < 1 && hero.speed > 7) { p.off += 2; p.x += (p.x - pos.x) / (d || 1); p.z += (p.z - pos.z) / (d || 1); if (toastT <= 0) toast(['"Watch it, yer divvy!"', '"Get on the road!"', '"Me chips!"'][Math.random() * 3 | 0], 1.5); } }
  const wag = !!(hero.ride && save.champ); me.root.position.set(pos.x, hero.ride && !wag ? .17 : 0, pos.z); me.root.rotation.set(0, hero.yaw, 0); me.root.visible = !wag; poseRoam(me, hero.speed, dt, hero.ride ? 'ride' : 'walk');
  scooter.visible = hero.ride && !wag; wagon.visible = wag; for (const v of [scooter, wagon]) { v.position.set(pos.x, 0, pos.z); v.rotation.y = hero.yaw; } if (scooter.visible) { scooter.position.x += Math.sin(hero.yaw) * .12; scooter.position.z += Math.cos(hero.yaw) * .12; }
  roamCam(dt); shadows(pos.x, pos.z, 60); key.position.set(cam.position.x, cam.position.y + 1.2, cam.position.z); key.intensity = 9; key.color.set('#ffe0c0');
  // who's nearby
  near = null; for (const n of Object.values(npcs)) { const d = Math.hypot(n.x - pos.x, n.z - pos.z); if (d < 5.2) near = n; }
  const pr = $('#prompt'); pr.classList.toggle('on', !!near); if (near) { const o = near.o, t = `<b>${o.name}</b>${unlocked(o) ? `“${o.intro}”<br><kbd>E</kbd> ${beat(o) ? 'Batter them again' : 'Have a go'}` : `She won't get off her perch until you've battered the other ${RIVALS.filter(r => !beat(r)).length}.`}`; if (pr.dataset.t !== t) { pr.innerHTML = t; pr.dataset.t = t; } pr.style.setProperty('--c', o.venue.colour); if (ok() && unlocked(o)) return startFight(o, o.venue.pos[0], o.venue.pos[1], o.venue.r); }
  if ((streetT -= dt) <= 0) { streetT = .3; const s = world.nearestStreet(pos.x, pos.z); hero.street = s; if (s.name) $('#street span').textContent = s.name; save.at = [pos.x, pos.z]; }
  ambushes(dt); drawMini();
}
function roamCam(dt) {
  const wag = hero.ride && save.champ, want = wag ? 9.5 : hero.ride ? 6.2 : 4.3, h = wag ? 2.2 : 1.62, cp = Math.cos(hero.pitch), dx = -Math.sin(hero.camYaw) * cp, dz = -Math.cos(hero.camYaw) * cp, dy = Math.sin(hero.pitch);
  let d = .6; for (; d < want; d += .25) if (world.heightAt(pos.x + dx * d, pos.z + dz * d) > h + dy * d - .2 && world.solid(pos.x + dx * d, pos.z + dz * d)) break; d = Math.max(.9, d - .35); hero.d = snap ? d : d < hero.d ? d : damp(hero.d, d, 4, dt); snap = false;
  camAt.set(pos.x, h, pos.z); cam.position.set(pos.x + dx * hero.d, Math.max(.35, h + dy * hero.d), pos.z + dz * hero.d); cam.lookAt(camAt.x + Math.sin(hero.camYaw) * 2, h + .1, camAt.z + Math.cos(hero.camYaw) * 2); const fov = 60 + (hero.ride ? hero.speed * .7 : 0); if (Math.abs(cam.fov - fov) > .1) { cam.fov = damp(cam.fov, fov, 4, dt); cam.updateProjectionMatrix(); }
}
function ambushes(dt) {
  hero.ambush -= dt; if (hero.ambush > 0 || near || overlay) return; const g = npcs.goblin.o, s = npcs.squeezer.o, st = hero.street;
  if (st && alleys.test(st.name) && st.dist < 5 && Math.random() < dt * (beat(g) ? .05 : .7)) return ambush(g, 'SOMETHING STIRS IN THE BINS');
  if (save.beaten.length >= 3 && Math.random() < dt * (beat(s) ? .002 : .016) && clearance(pos.x, pos.z) >= 6) ambush(s, 'A COLD HAND ON YOUR BICEP');
}
function ambush(o, msg) {
  let best = [0, pos.x, pos.z]; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = i * .14, x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r, c = clearance(x, z); if (c > best[0] + .3) best = [c, x, z]; } if (best[0] < 1.5) return;
  hero.ambush = 90; audio.play('ambush'); shout(msg, 1.4, true, false); startFight(o, best[1], best[2], clamp(best[0], 2.2, o.venue.r));
}
const mini = $('#mini').getContext('2d');
function drawMini() { const S = 200, k = .85; mini.save(); mini.clearRect(0, 0, 220, 220); mini.translate(110, 110); mini.rotate(hero.camYaw + Math.PI); mini.scale(k, k); mini.drawImage(mapArt, -pos.x + BOUNDS.x0, -pos.z + BOUNDS.z0); mini.scale(1 / k, 1 / k); for (const n of Object.values(npcs)) { if (beat(n.o) && !n.o.boss) continue; let x = (n.x - pos.x) * k, z = (n.z - pos.z) * k; const d = Math.hypot(x, z), m = 98; if (d > m) { x *= m / d; z *= m / d; } mini.fillStyle = n.o.venue.colour; mini.strokeStyle = '#15120f'; mini.lineWidth = 3; mini.beginPath(); mini.arc(x, z, d > m ? 5 : 8, 0, 7); mini.stroke(); mini.fill(); } mini.restore(); mini.save(); mini.translate(110, 110); mini.rotate(hero.camYaw - hero.yaw); mini.fillStyle = '#fff'; mini.strokeStyle = '#c4121f'; mini.lineWidth = 4; mini.beginPath(); mini.moveTo(0, -12); mini.lineTo(9, 9); mini.lineTo(0, 4); mini.lineTo(-9, 9); mini.closePath(); mini.stroke(); mini.fill(); mini.restore(); }

// ---------- the big map ----------
const MB = { x: -560, z: -850, w: 1100, h: 1360 };
function buildList() { $('#list').innerHTML = ''; for (const o of OPPONENTS) { const li = document.createElement('li'), b = document.createElement('button'); b.style.setProperty('--c', o.venue.colour); b.innerHTML = `<i></i><b class="${beat(o) ? 'done' : ''}">${unlocked(o) ? o.short : '???'}</b><span>${o.venue.short}</span>`; b.onclick = () => { const [x, z] = o.venue.pos, a = openAngle(x, z, 6) + Math.PI; closeOverlay(); fade(() => { let q = 6; while (q > 1 && (world.solid(x + Math.cos(a) * q, z + Math.sin(a) * q) || world.wet(x + Math.cos(a) * q, z + Math.sin(a) * q))) q -= .5; pos.set(x + Math.cos(a) * q, 0, z + Math.sin(a) * q); hero.safe.copy(pos); hero.yaw = hero.camYaw = Math.atan2(-Math.cos(a), -Math.sin(a)); hero.speed = 0; snap = true; hero.ambush = 20; people.p.forEach(p => respawn(p, 120)); toast(`Off the bus at ${o.venue.short}. Cheers, driver.`, 2); }); }; li.append(b); $('#list').append(li); } }
function openMap() { overlay = 'map'; toastT = 0; $('#toast').classList.remove('on'); buildList(); show('map'); const c = $('#big'); c.width = MB.w; c.height = MB.h; c.getContext('2d').drawImage(mapArt, BOUNDS.x0 - MB.x, BOUNDS.z0 - MB.z); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '600 19px "Barlow Condensed"'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#1c1826'; for (const [t, x, z] of [['RIVER MERSEY', -470, 150], ['Dale Street', 300, -695], ['The Strand', -120, -340], ['Lord Street', 210, -322], ['Water Street', -110, -455]]) { g.strokeText(t, x - MB.x, z - MB.z); g.fillText(t, x - MB.x, z - MB.z); } $('#pins').innerHTML = ''; const pin = (x, z, c2, n, cls) => { const i = document.createElement('i'); i.style.cssText = `left:${(x - MB.x) / MB.w * 100}%;top:${(z - MB.z) / MB.h * 100}%;--c:${c2}`; i.dataset.n = n; i.className = cls; $('#pins').append(i); }; OPPONENTS.forEach(o => pin(...o.venue.pos, o.venue.colour, o.venue.short.replace(/ \(.*/, ''), beat(o) ? 'done' : '')); pin(pos.x, pos.z, '#fff', 'You', 'me'); audio.play('ui'); }
function help() { overlay = 'help'; $('#help').classList.add('on'); }
function closeOverlay() { overlay = null; $('#help').classList.remove('on'); show(mode === 'roam' ? 'roam' : 'fight'); audio.play('ui'); }

// ---------- fighting ----------
const shotMesh = new Map();
function startFight(o, x, z, r, again = false) {
  audio.start(); near = null; const lvl = o.boss ? 1 : clamp(save.beaten.filter(b => b !== o.id).length / (RIVALS.length - 1), 0, 1), skill = .18 + lvl * .74;
  let angle = Math.atan2(z - pos.z, x - pos.x); if (r < 5) { let L = 0; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 12; let d = 0; for (const s of [1, -1]) for (let q = .5; q < 12; q += .5) { if (world.solid(x + Math.cos(a) * q * s, z + Math.sin(a) * q * s)) break; d++; } if (d > L) { L = d; angle = a; } } }
  { const c = Math.cos(angle) * 6, q = Math.sin(angle) * 6; if (world.heightAt(x - q, z + c) > world.heightAt(x + q, z - c)) angle += Math.PI; } // film from the open side, challenger on the left
  mode = 'vs'; toastT = 0; $('#toast').classList.remove('on'); const n = npcs[o.id]; $('#prompt').classList.remove('on'); scooter.visible = wagon.visible = false; hero.ride = false; hero.speed = 0;
  fight = { o, n, r, x, z, m: new Match(meDef, o, { arena: { x, z, r }, angle, damage: [1.02, .62 + lvl * .42] }), ai: new Brain(1, skill, o.ai), acc: 0, stop: 0, slow: 0, t: 0, side: V3(-Math.sin(angle), 0, Math.cos(angle)), look: V3(x, 1.1, z), shake: 0, fly: null, hp: [1, 1], done: false, args: [o, x, z, r] };
  me.root.visible = n.rig.root.visible = true; me.yaw = Math.atan2(Math.cos(angle), Math.sin(angle)); n.rig.yaw = me.yaw + Math.PI;
  crowd.p.forEach((p, i) => { const a = i / crowd.n * Math.PI * 2 + Math.random() * .1, q = r + 1.1 + (i % 3) * .85 + Math.random() * .4, cx = x + Math.cos(a) * q, cz = z + Math.sin(a) * q; Object.assign(p, { x: cx, z: cz, r: Math.atan2(x - cx, z - cz), sp: 0, cheer: .4 + Math.random() * .5, base: .3 + Math.random() * .5, on: !world.solid(cx, cz) && !world.wet(cx, cz) && !(o.ambush && !n.home) }); });
  if (o.ambush) crowd.p.forEach((p, i) => p.on = p.on && i % 4 === 0);
  show('vs'); $('#vs .l b').textContent = meDef.name; $('#vs .l small').textContent = 'The challenger'; $('#vs .r b').textContent = o.short; $('#vs .r small').textContent = o.venue.name; $('#vs q').textContent = o.intro; audio.music('fight'); audio.cheer(.25, 1.5); if (again) fight.t = 2.2; else audio.play('bell');
  $('.hp.a .nm').textContent = meDef.short || meDef.name; $('.hp.b .nm').textContent = o.short; $('.mt.a span').textContent = meDef.special.name; $('.mt.b span').textContent = o.special.name; for (const s of ['a', 'b']) $(`.hp.${s} .pips`).innerHTML = '<i></i><i></i>'; shadows(x, z, Math.max(9, r + 5));
  rim.color.set(o.venue.colour); cam.fov = 42; cam.updateProjectionMatrix();
}
function readFight(f, o) { // screen directions become towards / away
  const i = noInput(), rx = cam.matrixWorld.elements[0], rz = cam.matrixWorld.elements[2], s = Math.sign((o.x - f.x) * rx + (o.z - f.z) * rz) || 1; const h = (held('KeyD', 'ArrowRight') || pad.x > .4 ? 1 : 0) - (held('KeyA', 'ArrowLeft') || pad.x < -.4 ? 1 : 0); i.mx = h * s;
  i.up = hit('KeyW', 'ArrowUp', 'Space') || pad.y < -.6 && !(padPrev.y < -.6); i.down = held('KeyS', 'ArrowDown') || pad.y > .5; i.block = held('KeyL') || pad.b5; i.punch = hit('KeyJ') || pb(2); i.kick = hit('KeyK') || pb(0); i.upper = hit('KeyU') || pb(3); i.nut = hit('KeyI') || pb(1); i.special = hit('KeyO') || pb(7);
  const into = Math.sign(-f.fz * (f.x - cam.position.x) + f.fx * (f.z - cam.position.z)) || 1, q = (held('KeyQ') || pad.b4 ? 1 : 0) - (held('KeyE') || pad.b6 ? 1 : 0); i.side = q * into; i.dodge = (hit('KeyQ') || pb(4) ? 1 : hit('KeyE') || pb(6) ? -1 : 0) * into; return i;
}
let queued = null;
function fightStep(dt) {
  const F = fight, m = F.m; F.t += dt;
  if (hit('KeyH')) return help();
  if (mode === 'vs') { poseFight(me, m.f[0], dt); poseFight(F.n.rig, m.f[1], dt); if (F.t > 4 || F.t > .5 && (ok() || hit('KeyJ', 'KeyK'))) { mode = 'fight'; show('fight'); F.t = 0; shout('ROUND 1', 1.1, true); pressed.clear(); } return fightCam(dt); }
  if (hit('Escape')) { mode = 'result'; F.quit = true; return result(false); }
  const inp = readFight(m.f[0], m.f[1]); queued ||= noInput(); for (const k of ['punch', 'kick', 'upper', 'nut', 'special', 'up']) queued[k] ||= inp[k]; queued.dodge ||= inp.dodge; const live = { ...inp }; for (const k of ['punch', 'kick', 'upper', 'nut', 'special', 'up', 'dodge']) live[k] = queued[k];
  if (F.stop > 0) F.stop -= dt; else { const rate = F.slow > 0 ? .28 : 1; F.slow -= dt; F.acc = Math.min(F.acc + dt * rate, .1); let first = true; while (F.acc >= 1 / 60) { F.acc -= 1 / 60; const ev = m.step(first ? live : { ...inp, punch: 0, kick: 0, upper: 0, nut: 0, special: 0, up: 0, dodge: 0 }, F.ai.think(m)); if (first) queued = null; first = false; ev.forEach(events); if (F.stop > 0 || F.done) break; } }
  const g = F.stop > 0 ? dt * .12 : F.slow > 0 ? dt * .35 : dt; if (!(F.fly && F.fly.gone)) poseFight(F.n.rig, m.f[1], g); poseFight(me, m.f[0], g); drawShots(dt); fightCam(dt); hud();
  if (F.fly) { F.fly.t += dt; if (F.fly.t > 1.15) { const u = F.fly.t - 1.15, rt = F.n.rig.root; rt.position.set(-318 - u * 150 - u * u * 60, 74 + u * 26 - u * u * 7, -262 + u * 12); rt.rotation.set(-u * 9, -Math.PI / 2, u * 2); rt.scale.setScalar(5); } if (F.fly.t > 1.3 && !F.fly.said) { F.fly.said = 1; shout('SENT TO BIRKENHEAD!', 2.8, true); $('#shout').classList.add('low'); } if (F.fly.t > 3.4 && !F.fly.gone) { F.fly.gone = 1; F.n.rig.root.visible = false; const p = F.n.rig.root.position; sprite(blockTex, p.x, p.y, p.z, 90, 1, { add: 1 }); audio.play('twinkle'); audio.cheer(.5, 2); } }
  if (F.done && mode === 'fight') { mode = 'result'; result(m.winner === 0); }
}
function events(e) {
  const F = fight, n = Math.random;
  switch (e.type) {
    case 'round': F.ai.guard = 0; if (e.n > 1) shout(`ROUND ${e.n}`, 1.1, true); $('#clock').textContent = 60; break;
    case 'fight': shout('GO \'ED!', .7); audio.play('bell'); audio.cheer(.3); break;
    case 'swing': audio.play('swing'); break; case 'special': audio.play('special'); toast(e.name, 1); break;
    case 'hit': { const h = e.heavy; audio.play(h ? 'heavy' : 'hit'); sprite(starTex, e.x, e.y, e.z, h ? 1.15 : .6, h ? .24 : .15, { rot: n() * 6 }); burst(e.x, e.y, e.z, h ? 12 : 4, h ? '#fff' : '#d9ecf5', h ? 4.5 : 2.6); F.stop = h ? .085 : .035; F.shake = Math.max(F.shake, h ? .16 : .04); if (h && (n() < .4 || e.ko)) sprite(word(WORDS[n() * WORDS.length | 0]), e.x, e.y + .75, e.z, .46, .8, { w: 3.2, up: .5 }); if (h) audio.cheer(.22, .4); if (e.combo > 1) { const c = $(`.combo.${'ab'[e.i]}`); c.textContent = `${e.combo} HIT${e.combo > 3 ? ' BATTERING' : ''}`; c.classList.add('on'); clearTimeout(c.t); c.t = setTimeout(() => c.classList.remove('on'), 900); } if (e.ko) { F.slow = 1.1; F.shake = .3; audio.cheer(.5, 1.6); } break; }
    case 'block': audio.play('block'); sprite(blockTex, e.x, e.y, e.z, .7, .16, { add: 1 }); break;
    case 'thud': audio.play('thud'); { const p = F.m.f[e.i]; burst(p.x, .1, p.z, 8, '#8f867c', 2.2); F.shake = Math.max(F.shake, .1); } break;
    case 'dodge': toast('SLIPPED IT', .6); break; case 'nometer': toast(`Need half a meter for ${meDef.special.name}`, 1); break; case 'time': shout('TIME!', 1); break;
    case 'finishhim': shout('FINISH \'IM, LA!', 2, true); audio.cheer(.45, 3); break;
    case 'finisher': audio.play('heavy'); audio.play('launch'); sprite(starTex, e.x, e.y, e.z, 2.6, .4); burst(e.x, e.y, e.z, 40, '#ffe08a', 8); F.slow = .55; F.shake = .5; F.fly = { t: 0 }; $('#shout').classList.remove('on'); break;
    case 'ko': shout(e.w === 0 ? (e.perfect ? 'PROPER BATTERED!' : 'BOSS THA!') : 'YER DONE, LAD', 2, true); audio.say(e.w === 0 ? 'boss that' : 'you are done, lad'); break;
    case 'end': F.done = true; break;
  }
}
function drawShots(dt) { const live = new Set(fight ? fight.m.shots : []); for (const s of live) { let g = shotMesh.get(s); if (!g) { g = makeItem(s.item); shotMesh.set(s, g); scene.add(g); } g.position.set(s.x, s.y, s.z); g.rotation.set(s.item === 'feather' ? 0 : T * 11, Math.atan2(s.vx, s.vz), 0); } for (const [s, g] of shotMesh) if (!live.has(s)) { burst(s.x, s.y, s.z, 6, '#fff', 2); scene.remove(g); shotMesh.delete(s); } }
const look = V3();
function fightCam(dt) {
  const F = fight, [a, b] = F.m.f, fly = F.fly && F.fly.t > .35; let dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  if (!fly || !F.last) { let nx = -dz, nz = dx; if (nx * F.side.x + nz * F.side.z < 0) { nx = -nx; nz = -nz; } if (!F.fly) { F.side.x = damp(F.side.x, nx, 5, dt); F.side.z = damp(F.side.z, nz, 5, dt); F.side.normalize(); } }
  let mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, y = 1.12 + Math.max(a.y, F.fly ? 0 : b.y) * .3, dist = clamp(3.3 + d * .72, 4.3, 7.4), h = 1.45, sx = F.side.x, sz = F.side.z;
  if (mode === 'vs') { const q = Math.min(1, F.t / 4), an = (1 - q) * 1.7, c = Math.cos(an), s = Math.sin(an); [sx, sz] = [sx * c - sz * s, sx * s + sz * c]; dist = 8.2 - q * 3; h = 3.2 - q * 1.7; }
  const W = F.m.phase === 'ko' && F.m.pt > 45 ? F.m.f[F.m.roundWinner] : null; if (W) { mx = W.x; mz = W.z; dist = 3.4; }
  const air = F.fly && F.fly.t > 1.15 && (F.fly.t < 4.6); $('#fight').style.opacity = air ? 0 : '';
  if (air) { const p = F.n.rig.root.position; cam.position.set(-452, 60, -176); look.lerp(V3(p.x, p.y, p.z), F.fly.air ? 1 - Math.exp(-9 * dt) : 1); F.fly.air = 1; cam.lookAt(look); cut.uCut.value = 0; if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); } F.camP = null; return; }
  if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } if (F.fly && F.fly.air) F.fly.home = 1;
  if (F.fly && F.fly.home) { mx = a.x; mz = a.z; y = 1.25; look.set(mx, y, mz); F.look.copy(look); F.shake = 0; dist = 3.6; } else if (fly) { mx = a.x; mz = a.z; const p = F.n.rig.root.position; sx = .93; sz = .36; dist = 4.4; h = 1.3; look.lerp(V3(p.x, Math.max(1.4, p.y), p.z), 1 - Math.exp(-7 * dt)); } if (!fly) look.set(damp(F.look.x, mx, 10, dt), damp(F.look.y, y, 8, dt), damp(F.look.z, mz, 10, dt));
  F.look.copy(look); const target = V3(mx + sx * dist, h, mz + sz * dist); F.camP ||= target.clone(); F.camP.lerp(target, 1 - Math.exp(-(fly ? 5 : 11) * dt)); cam.position.copy(F.camP);
  F.shake = Math.max(0, F.shake - dt * .9); if (F.shake > 0 && !matchMedia('(prefers-reduced-motion:reduce)').matches) { cam.position.x += (Math.random() - .5) * F.shake * .5; cam.position.y += (Math.random() - .5) * F.shake * .5; } cam.lookAt(look);
  cut.uCut.value = 1; cut.uCutFocus.value.set(mx, 1, mz); cut.uCutMargin.value = 1.5;
  key.position.set(mx + sx * 3.4, 3.6, mz + sz * 3.4); key.intensity = 9; key.color.set('#fff0dd'); rim.position.set(mx - sx * 4, 3.4, mz - sz * 4); rim.intensity = 14;
  crowd.p.forEach(p => { p.cheer = damp(p.cheer, p.base + (F.slow > 0 || F.fly ? 1 : 0), 4, dt); });
}
function hud() { const F = fight; F.m.f.forEach((f, i) => { const s = 'ab'[i], v = clamp(f.hp / f.maxHp, 0, 1), h = $(`.hp.${s}`); h.querySelector('.v').style.transform = h.querySelector('.lag').style.transform = `scaleX(${v})`; h.classList.toggle('low', v < .25); [...h.querySelectorAll('.pips i')].forEach((p, k) => p.classList.toggle('on', k < f.wins)); const m = $(`.mt.${s}`); m.querySelector('i').style.width = f.meter + '%'; m.classList.toggle('rdy', f.meter >= SPECIAL_COST); }); $('#clock').textContent = Math.ceil(F.m.clock); }
function result(won) {
  const { o } = fight, first = won && !beat(o); if (first) { save.beaten.push(o.id); persist(); } audio.music(null); audio.play(won ? 'win' : 'lose'); if (won && o.boss) return ending();
  $('#result h2').textContent = won ? 'SORTED' : fight.quit ? 'DID ONE' : 'BATTERED'; $('#result q').textContent = won ? o.lose : o.win; const left = RIVALS.filter(r => !beat(r)).length;
  $('#result p').textContent = won ? (first && o.unlock ? `${o.name} is now a playable fighter. ` : '') + (left ? `${left} left before you can face the boss.` : 'That\'s everybody. The Liver Building\'s next.') : 'Get up, dust yourself off, have a brew.';
  const nav = $('#result nav'); nav.innerHTML = ''; const btn = (t, f, alt) => { const b = document.createElement('button'); b.textContent = t; if (alt) b.className = 'alt'; b.onclick = f; nav.append(b); return b; }; if (won) btn('BACK TO THE STREETS', leave); else { btn('GO AGAIN', () => { const a = fight.args; endFight(); startFight(...a, true); }); btn('WALK AWAY', leave, 1); } show('result'); pressed.clear();
}
function endFight() { const F = fight; drawShotsClear(); F.n.rig.root.position.set(F.n.x, 0, F.n.z); F.n.rig.root.rotation.set(0, 0, 0); F.n.rig.root.scale.setScalar(1); F.n.rig.root.visible = true; $('#fight').style.opacity = ''; pos.set(F.m.f[0].x, 0, F.m.f[0].z); fight = null; queued = null; }
function drawShotsClear() { for (const [, g] of shotMesh) scene.remove(g); shotMesh.clear(); }
function leave() { if (mode !== 'result') return; mode = 'wait'; fade(() => { endFight(); goRoam(); hero.ambush = 60; }); }

// ---------- glory ----------
let endT = 0, endI = -1; const SCRIPT = [[0, 'BELLA\'S DOWN!', 'The whole waterfront goes quiet'], [3.2, 'DO YOU KNOW WHO I AM?', 'you ask the crowd'], [6, 'WHO?', 'shouts the crowd'], [8, 'WHO?!', 'shouts Birkenhead'], [10, 'I\'M THE HARD KNOCK!', 'you tell them'], [12.8, TITLE + '!', 'roars every last one of them'], [18, 'THE GLORY WAGON IS YOURS', 'Hold Shift while roaming to drive it. Press Enter to take it for a spin.']];
function ending() { mode = 'ending'; endT = 0; endI = -1; show('ending'); drawShotsClear(); save.champ = true; persist(); fight.n.rig.root.visible = false; audio.music('fight'); pos.copy(PODIUM); me.root.position.copy(pos); cut.uCut.value = 0; crowd.p.forEach((p, i) => { const a = Math.PI * (.95 + 1.1 * i / crowd.n), q = 4 + (i % 4) * 1.1; p.x = pos.x + Math.cos(a) * q; p.z = pos.z + Math.sin(a) * q; p.r = Math.atan2(pos.x - p.x, pos.z - p.z); p.base = 1.3; p.cheer = 1.3; p.on = !world.solid(p.x, p.z); }); wagon.visible = true; wagon.position.set(pos.x + 2.6, 0, pos.z + .4); wagon.rotation.y = -.9; shadows(pos.x, pos.z, 16); }
function endStep(dt) {
  endT += dt; const nx = SCRIPT.findLastIndex(s => endT >= s[0]); if (nx !== endI) { endI = nx; $('#lines').innerHTML = `${SCRIPT[nx][1]}<small>${SCRIPT[nx][2]}</small>`; audio.say(SCRIPT[nx][1], nx === 2 || nx === 3 ? 1.2 : .5); audio.cheer(.5, 2); if (nx === 5) audio.play('win'); }
  poseFight(me, { state: 'win', fx: 0, fz: 1, x: pos.x, y: 0, z: pos.z, t: 0 }, dt); const a = Math.min(endT, 18) * .022 - .95; cam.position.set(pos.x + Math.sin(a) * 6.2, .55, pos.z + Math.cos(a) * 6.2); cam.lookAt(pos.x, 2.5, pos.z); if (cam.fov !== 70) { cam.fov = 70; cam.updateProjectionMatrix(); }
  key.position.set(pos.x + 2, 3.5, pos.z + 4); key.intensity = 30; rim.intensity = 0; if (Math.random() < dt * 2.6) { const x = pos.x - 10 + Math.random() * 110, y = 40 + Math.random() * 45, z = pos.z - 45 - Math.random() * 50; sprite(fireTex[Math.random() * 4 | 0], x, y, z, 26 + Math.random() * 20, 1.3, { add: 1, rot: Math.random() * 6, up: -3 }); audio.play('thud'); }
  if (endT > 18 && ok()) { fade(() => { endFight(); pos.copy(PODIUM); goRoam(); }); mode = 'wait'; }
}

// ---------- loop ----------
let last = performance.now(), slowFrames = 0, frames = 0, bumps = 0;
function update(dt) {
  T += dt; readPad(); if (hit('KeyN')) toast(audio.toggle() ? 'Sound off' : 'Sound on', 1); if (shoutT > 0 && (shoutT -= dt) <= 0) $('#shout').classList.remove('on'); if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on');
  if (overlay) { if (back() || hit('KeyM', 'KeyH') || pb(8)) closeOverlay(); }
  else if (mode === 'title') { const a = T * .035 + 2.6; cam.position.set(-250 + Math.sin(a) * 330, 62 + Math.sin(T * .1) * 14, -250 + Math.cos(a) * 330); cam.lookAt(-215, 38, -300); if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); } cut.uCut.value = 0; shadows(-250, -300, 190); if (hit('Enter')) (save.hero ? $('#cont') : $('#play')).click(); }
  else if (mode === 'select') { if (hit('KeyD', 'ArrowRight') || pb(15)) pick(choice + 1); if (hit('KeyA', 'ArrowLeft') || pb(14)) pick(choice - 1); if (hit('Enter', 'KeyE') || pb(0)) choose(); line.forEach((r, i) => { const s = i === choice; r.root.position.z = damp(r.root.position.z, PODIUM.z + (s ? .7 : 0), 7, dt); if (s) poseFight(r, { state: 'idle', x: r.root.position.x, y: 0, z: r.root.position.z, fx: .3, fz: 1, mx: 0, side: 0, t: 0 }, dt); else { poseRoam(r, 0, dt); r.root.rotation.y = 0; r.yaw = 0; } }); cam.position.set(PODIUM.x + Math.sin(T * .3) * .25, 1.4, PODIUM.z + 1.2 + line.length * 1.02 * Math.max(1, 1.68 / cam.aspect)); cam.lookAt(PODIUM.x, .72, PODIUM.z); if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } shadows(PODIUM.x, PODIUM.z, 12); key.position.set(PODIUM.x + 1, 3, PODIUM.z + 4.5); key.intensity = 14; }
  else if (mode === 'roam') roam(dt); else if (mode === 'vs' || mode === 'fight') fightStep(dt); else if (mode === 'result' || mode === 'wait') { if (mode === 'wait') ; else if (ok() && document.activeElement?.tagName !== 'BUTTON') $('#result nav button')?.click(); else if (back()) $('#result nav').lastChild?.click(); if (fight) { poseFight(me, fight.m.f[0], dt); if (fight.n.rig.root.visible) poseFight(fight.n.rig, fight.m.f[1], dt); fightCam(dt); } } else if (mode === 'ending') endStep(dt);
  cam.getWorldDirection(camDir); for (const n of Object.values(npcs)) { const inF = fight && fight.n === n, gone = n.o.ambush && beat(n.o); n.beam.visible = !fight && !beat(n.o) && unlocked(n.o); if (n.o.boss && save.champ) n.beam.visible = false; n.ring.visible = (!fight || inF && fight.x === n.x) && unlocked(n.o); if (inF || mode === 'ending') continue; const d = Math.hypot(n.x - cam.position.x, n.z - cam.position.z); n.rig.root.visible = !fight && !gone && !(mode === 'select' && Math.hypot(n.x - PODIUM.x, n.z - PODIUM.z) < 25 && n.z > PODIUM.z - 12) && (d < 6 || d < 85 && (n.x - cam.position.x) * camDir.x + (n.z - cam.position.z) * camDir.z > 0); if (n.rig.root.visible && !overlay) { const f = Math.hypot(n.x - pos.x, n.z - pos.z) < 14, w = f ? Math.atan2(pos.x - n.x, pos.z - n.z) : Math.sin(T * .2 + n.x) * 2; n.rig.root.rotation.y += ang(w, n.rig.root.rotation.y) * Math.min(1, dt * 4); n.rig.root.position.set(n.x, 0, n.z); poseRoam(n.rig, 0, dt, 'walk', f); } }
  if (!overlay && !fight) strollers(dt); if (mode === 'select') for (const p of people.p) if (Math.hypot(p.x - PODIUM.x, p.z - PODIUM.z - 4) < 15) p.on = false; people.all.forEach(m => m.visible = !fight); if (!fight) people.update(dt, T); const cw = !!fight; crowd.all.forEach(m => m.visible = cw); if (cw) crowd.update(dt, T);
  sun.shadow.autoUpdate = false; if (mode !== 'roam' || (tickN = !tickN)) sun.shadow.needsUpdate = true; // walking about, shadows refresh every other frame
  updateFx(dt); world.update(dt, T, cam); pressed.clear();
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); if (window.__hold) return; update(dt); composer.render();
  frames++; if (document.visibilityState === 'visible' && raw < .5 && raw > .027) slowFrames++; if (frames > 150) { if (mode !== 'loading') { if (slowFrames > 105 && quality > 0) { quality--; resize(); } else if (slowFrames < 4 && quality < 2 && bumps < 2) { bumps++; quality++; resize(); } } frames = slowFrames = 0; }
}
if (import.meta.env.DEV) window.__lk = { get s() { return { mode, pos, hero, save, fight, near, quality, T, npcs, me, cam, world, choice }; }, info: () => renderer.info, go: (x, z, y = 0) => { pos.set(x, 0, z); hero.camYaw = hero.yaw = y; snap = true; }, fight: id => { const o = OPPONENTS.find(q => q.id === id); if (fight) endFight(); pos.set(o.venue.pos[0] - 3, 0, o.venue.pos[1]); startFight(o, ...o.venue.pos, o.venue.r); }, begin: id => begin([...PLAYERS, ...OPPONENTS].find(p => p.id === id)), adv: (s, keys = []) => { for (let t = 0; t < s; t += 1 / 60) { keys.forEach(k => { down.add(k); if (t === 0) pressed.add(k); }); update(1 / 60); } keys.forEach(k => down.delete(k)); composer.render(); }, ambush, ending: () => { fight || window.__lk.fight('bella'); ending(); }, OPPONENTS, cam, press: k => pressed.add(k), render: () => composer.render() };
boot().catch(e => { console.error(e); $('#loadmsg').textContent = 'It\'s gone wrong: ' + e.message; });
