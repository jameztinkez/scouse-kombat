import '@fontsource/anton'; import '@fontsource/barlow-condensed/500.css'; import '@fontsource/barlow-condensed/600.css'; import '@fontsource/barlow-condensed/700.css'; import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, SUN, NIGHT, BOUNDS } from './world.js';
import { buildFighter, makeItem, poseFight, poseRoam, sculptLook } from './fighter.js';
import { PLAYERS, OPPONENTS, TITLE } from './roster.js';
import { People } from './people.js';
import { audio } from './audio.js';
import { Runner } from './runner.js';
import { makeRooms } from './rooms.js';
import { makeToys, makeRoutes, streetNear } from './toys.js';
import { Scrap } from './scrap.js';
import { Mission, JOBS } from './missions.js';
import { Interiors } from './interiors.js';
import { drawKit, Rope, beam } from './kit.js';
import { poseMove } from './moves.js';

const $ = s => document.querySelector(s), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), hyp = Math.hypot, any = a => a[Math.random() * a.length | 0];
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// A phone or tablet: fingers, no mouse. ?touch in the address forces it, for trying things out.
const PHONE = matchMedia('(hover: none) and (pointer: coarse)').matches || /[?&]touch\b/.test(location.search); let touch = false;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#b3b1ad', .00052);
const cam = new THREE.PerspectiveCamera(55, 1, .1, 6000); cam.position.set(-520, 60, -120);
const hemi = new THREE.HemisphereLight('#c3d6f0', '#7d7060', .95), sun = new THREE.DirectionalLight('#ffe0b8', 3.7); scene.add(hemi, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.setScalar(PHONE ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05;
const key = new THREE.PointLight('#ffe0c0', 0, 16, 1.6), room1 = new THREE.PointLight('#ffe2bd', 0, 22, 1); scene.add(key, room1);
let quality = PHONE ? 1 : 2; const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .5, 1.25); composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass());
const LEVELS = PHONE ? [[.8, 0, 0], [1.1, 0, 0], [1.4, 2, 0], [1.7, 2, 1], [2, 2, 1]] : [[.75, 0, 0], [.9, 2, 0], [1, 2, 1], [1.2, 2, 1], [1.5, 4, 1]]; // sharpness, edge smoothing, glow
function resize() { const [most, smooth, glow] = LEVELS[quality]; for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== smooth) { t.samples = smooth; t.dispose(); } const w = innerWidth, h = innerHeight, q = quality ? Math.min(devicePixelRatio, most) : most; renderer.setPixelRatio(q); renderer.setSize(w, h, false); composer.setPixelRatio(q); composer.setSize(w, h); bloom.setSize(w * q / 2, h * q / 2); cam.aspect = w / h; cam.updateProjectionMatrix(); bloom.enabled = !!glow; }
addEventListener('resize', resize);
function shadows(x, y, z, r) { const c = sun.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 460; c.updateProjectionMatrix(); } const q = r / 1024 * 8; sun.target.position.set(Math.round(x / q) * q, Math.round(y / q) * q, Math.round(z / q) * q); sun.position.copy(sun.target.position).addScaledVector(SUN, 230); sun.target.updateMatrixWorld(); }
function night(on) { NIGHT.value = on ? 1 : 0; sun.intensity = on ? .42 : 3.7; sun.color.set(on ? '#9fb6ff' : '#ffe0b8'); hemi.intensity = on ? .42 : .95; hemi.color.set(on ? '#5a72b0' : '#c3d6f0'); scene.environmentIntensity = on ? .1 : .62; scene.fog.color.set(on ? '#0c1322' : '#b3b1ad'); }

// ---------- state ----------
const SAVE = 'scouse-kombat-2', save = (() => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } })();
save.beaten ||= []; save.views ||= []; const persist = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch { /* private window: just don't save */ } };
const ORDER = ['moptop', 'molly', 'steve', 'tony', 'wayne', 'paddy', 'brian', 'cilla', 'goblin', 'joe', 'bishop', 'stevie', 'squeezer', 'bella'], BY = Object.fromEntries(OPPONENTS.map(o => [o.id, o])), RIVALS = OPPONENTS.filter(o => !o.boss), beat = o => save.beaten.includes(o.id), unlocked = o => !o.boss || RIVALS.every(beat);
let world, space, rooms, toys, route, interiors, rope, mode = 'loading', T = 0, me, meDef, people, wagon, mapArt, r, scrap, job = null; const npcs = {}, lads = [];
const look = { yaw: -2.2, pitch: .12, d: 4.4, calm: 0, fov: 60 }, hero = { safe: [-352, -300], dunk: 0, stepT: 0, ropeK: 0, slow: 0, sync: 0, sneak: false, run: false, low: false, target: null, dead: 0, hide: 0 };
let choice = 0, overlay = null, tickN = false, near = null, snap = true, streetT = 0, frameN = 0; const PODIUM = V3(-352, 0, -300);

const show = (...ids) => document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', ids.includes(s.id)));
let shoutT = 0; function shout(t, dur = 1.1, voice = true) { const e = $('#shout'); e.className = 'mid'; e.textContent = t; void e.offsetWidth; e.classList.add('on'); shoutT = dur; if (voice) audio.say(t); }
let toastT = 0; function toast(t, dur = 3) { $('#toast').textContent = t; $('#toast').classList.add('on'); toastT = dur; }
let fading = 0; const fade = f => { $('#fade').classList.add('on'); fading = 1; setTimeout(() => { f(); setTimeout(() => { $('#fade').classList.remove('on'); fading = 0; }, 60); }, 290); };

// ---------- input ----------
const down = new Set(), pressed = new Set(); let pad = {}, padPrev = {}; const view = $('#view'), locked = () => document.pointerLockElement === view;
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey) return; audio.start(); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote'].includes(e.code)) e.preventDefault(); if (!e.repeat) pressed.add(e.code); down.add(e.code); });
addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => down.clear()); addEventListener('contextmenu', e => { if (e.target === view) e.preventDefault(); });
let drag = null; const lock = () => { if (touch || locked() || !view.requestPointerLock) return; try { view.requestPointerLock()?.catch?.(() => {}); } catch { /* not allowed here: dragging still works */ } };
view.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; audio.start(); if (mode !== 'play' || overlay) return; if (!locked()) { lock(); drag = [e.clientX, e.clientY]; if (e.pointerType === 'mouse' && e.button === 0) return; } const k = 'Mouse' + e.button; pressed.add(k); down.add(k); });
addEventListener('mousedown', e => { if (locked()) { const k = 'Mouse' + e.button; pressed.add(k); down.add(k); } }); addEventListener('mouseup', e => { down.delete('Mouse' + e.button); drag = null; });
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || mode !== 'play' || overlay) return; let x = 0, y = 0; if (locked()) { x = e.movementX; y = e.movementY; } else if (drag) { x = (e.clientX - drag[0]) * 1.8; y = (e.clientY - drag[1]) * 1.8; drag = [e.clientX, e.clientY]; } else return; if (Math.abs(x) > 400) return; look.yaw -= x * .0024; look.pitch = clamp(look.pitch + y * .002, -1.15, 1.3); look.calm = 2.5; });
document.addEventListener('pointerlockchange', () => { down.delete('Mouse0'); down.delete('Mouse2'); if (!locked() && mode === 'play' && !overlay && !fading) openPause(); });
function readPad() { const g = navigator.getGamepads?.()[0] || [...(navigator.getGamepads?.() || [])].find(Boolean); padPrev = pad; pad = {}; if (!g) return; const d = v => Math.abs(v) > .2 ? v : 0; pad.x = d(g.axes[0] || 0); pad.y = d(g.axes[1] || 0); pad.rx = d(g.axes[2] || 0); pad.ry = d(g.axes[3] || 0); g.buttons.forEach((b, i) => pad['b' + i] = b.pressed); if (g.buttons.some(b => b.pressed)) audio.start(); }
const pb = i => pad['b' + i] && !padPrev['b' + i], hit = (...k) => k.some(c => pressed.has(c)), held = (...k) => k.some(c => down.has(c)), ok = () => hit('Enter', 'Space', 'KeyE') || pb(0), back = () => hit('Escape') || pb(1);

// ---------- fingers ----------
// Left thumb: a stick that appears wherever it lands. Right thumb: drag to look. The buttons press the same keys the keyboard does.
const stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, R = 52; let lookId = null, lookAt = [0, 0]; const holds = new Map();
const sideways = () => touch && innerHeight > innerWidth && innerWidth < 700; // held upright: we ask them to turn it
function fingers(on) { if (touch === on) return; touch = on; document.body.classList.toggle('touch', on); if (!on) { drop(); stick.id = lookId = null; stick.x = stick.y = 0; } $('#select>.hint').textContent = on ? 'Tap to pick. Tap again to go' : 'A / D to choose, Enter to go'; $('#prompt').dataset.t = ''; if (job) jobUi(); }
function drop() { for (const k of holds.values()) down.delete(k); holds.clear(); document.querySelectorAll('#thumbs .in').forEach(b => b.classList.remove('in')); }
const words = t => { if (touch && t) for (const [a, b] of [[/<kbd>(E|Space)<\/kbd>/, '<kbd>Tap</kbd>'], ['hold F or right mouse', 'hold SWING'], ['and press E', 'and tap the message'], ['Sprint at a wall', 'Turn RUN on, go at a wall'], ['press O', 'tap SPECIAL'], ['Press Enter', 'Tap']]) t = t.replace(a, b); return t; };
function full() { if (!touch || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape'))?.catch(() => {}); } catch { /* iPhones don't: it plays fine in the browser */ } }
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' || e.pointerType === 'pen') fingers(true); }, true); addEventListener('keydown', () => fingers(false), true); addEventListener('touchend', () => audio.start());
view.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return; e.preventDefault(); if (mode === 'ending') pressed.add('Enter'); if (mode !== 'play' || overlay) return;
  if (e.clientX < innerWidth * .42 && stick.id === null) { Object.assign(stick, { id: e.pointerId, ox: Math.max(R + 14, e.clientX), oy: Math.min(innerHeight - R - 14, e.clientY) }); steer(e); } else if (lookId === null) { lookId = e.pointerId; lookAt = [e.clientX, e.clientY]; }
});
function steer(e) { let x = (e.clientX - stick.ox) / R, y = (e.clientY - stick.oy) / R; const m = hyp(x, y); if (m > 1) { x /= m; y /= m; } const s = m < .18 ? 0 : 1; stick.x = x * s; stick.y = y * s; const el = $('#stick'); el.classList.add('in'); el.style.left = stick.ox + 'px'; el.style.top = stick.oy + 'px'; el.firstChild.style.transform = `translate(${x * R}px,${y * R}px)`; }
addEventListener('pointermove', e => { if (e.pointerId === stick.id) steer(e); else if (e.pointerId === lookId) { if (mode === 'play' && !overlay) { look.yaw -= (e.clientX - lookAt[0]) * .0058; look.pitch = clamp(look.pitch + (e.clientY - lookAt[1]) * .0046, -1.15, 1.3); look.calm = 2; } lookAt = [e.clientX, e.clientY]; } });
const lift = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; const el = $('#stick'); el.classList.remove('in'); el.style.left = el.style.top = el.firstChild.style.transform = ''; } if (e.pointerId === lookId) lookId = null; if (holds.has(e.pointerId)) { down.delete(holds.get(e.pointerId)); holds.delete(e.pointerId); document.querySelectorAll(`#thumbs [data-p="${e.pointerId}"]`).forEach(b => b.classList.remove('in')); } };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('blur', () => { drop(); if (stick.id !== null) lift({ pointerId: stick.id }); lookId = null; });
$('#roam').addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'), k = b?.dataset.k; if (!k || !touch) return; e.preventDefault(); audio.start(); pressed.add(k); down.add(k); holds.set(e.pointerId, k); b.dataset.p = e.pointerId; b.classList.add('in'); });
addEventListener('contextmenu', e => { if (touch) e.preventDefault(); });
document.addEventListener('visibilitychange', () => { if (!touch) return; if (document.hidden && mode === 'play' && !overlay) openPause(); audio.sleep(document.hidden); });
const ABOUT = [['Space', 'Jump'], ['KeyF', 'Swing'], ['KeyQ', 'Hook'], ['KeyJ', 'Punch'], ['KeyC', 'Sneak']], SCRAP = [['KeyJ', 'Punch'], ['KeyK', 'Boot'], ['KeyL', 'Counter'], ['KeyO', 'Special'], ['Space', 'Jump']]; let offFeet = 0;
// which buttons matter right now
function thumbs(dt) {
  offFeet = r.state === 'ground' ? 0 : offFeet + dt; const fight = scrap.heat && offFeet < .6, held = r.state === 'climb' || r.state === 'zip' || r.state === 'lamp', b = [...$('#pad').children], near = q => hyp(q.x - r.p.x, q.z - r.p.z);
  (fight ? SCRAP : ABOUT).forEach(([k, t], n) => { if (k === 'KeyC' && held) t = 'Let go'; if (b[n].dataset.k !== k) b[n].dataset.k = k; if (b[n].textContent !== t) b[n].textContent = t; });
  const cls = (n, c, on) => b[n].classList.toggle(c, !!on); cls(1, 'dim', !fight && r.room); cls(2, 'dim', !fight && !hero.target); cls(2, 'now', fight && scrap.live.some(f => f.state === 'attack' && !f.landed && near(f) < 3.4)); cls(3, 'gone', !fight && !scrap.live.some(f => near(f) < 6 && Math.abs(f.y - r.p.y) < 2)); cls(3, 'dim', fight && scrap.meter < 100); cls(3, 'full', fight && scrap.meter >= 100); cls(4, 'lit', !fight && hero.low && !held); cls(5, 'lit', hero.run);
}

// ---------- effects ----------
const fx = { bits: [], stars: [], n: 0 }, dummy = new THREE.Object3D();
const spr = (draw, s = 256) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const starTex = spr((g, s) => { g.translate(s / 2, s / 2); for (const [r, c] of [[1, '#ff7a1a'], [.68, '#ffe08a'], [.4, '#fff']]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, q = s / 2 * r * (i % 2 ? .46 : 1 - (i % 4) * .1); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); } });
const blockTex = spr((g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#8fd6ffcc'); r.addColorStop(1, '#3a8cff00'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
const fireTex = ['#ff4d4d', '#5b9dff', '#ffd23e', '#6dffb0'].map(c => spr((g, s) => { g.translate(s / 2, s / 2); g.lineCap = 'round'; for (let i = 0; i < 54; i++) { const a = i * 2.4, q = s / 2 * (.45 + (i * 7 % 11) / 20); const l = g.createLinearGradient(0, 0, Math.cos(a) * q, Math.sin(a) * q); l.addColorStop(0, c + '00'); l.addColorStop(.8, c); l.addColorStop(1, '#fff'); g.strokeStyle = l; g.lineWidth = 2.4; g.beginPath(); g.moveTo(Math.cos(a) * q * .3, Math.sin(a) * q * .3); g.lineTo(Math.cos(a) * q * .94, Math.sin(a) * q * .94); g.stroke(); } }));
const glyph = (t, c) => spr((g, s) => { g.font = '200px Anton, Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 26; g.lineJoin = 'round'; g.strokeStyle = '#15100c'; g.strokeText(t, s / 2, s * .54); g.fillStyle = c; g.fillText(t, s / 2, s * .54); }); let iconTex;
const WORDS = ['WALLOP!', 'BOSH!', 'GERRIN!', 'LEATHERED!', 'OOF!', 'DECKED!', 'SMACK!', 'YER WHA?!'], wordTex = {}; const word = w => wordTex[w] ||= (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.font = '104px Anton, Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 18; g.lineJoin = 'round'; g.strokeStyle = '#15100c'; g.strokeText(w, 256, 84, 480); g.fillStyle = '#ffdf4d'; g.fillText(w, 256, 84, 480); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
let bitMesh; const BITS = 160;
function burst(x, y, z, n, col, v = 4, floor = r?.room ? r.p.y : space.topY(x, z)) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); fx.bits[fx.n++ % BITS] = { x, y, z, f: Math.min(y, floor), vx: Math.cos(a) * v * u, vy: (Math.random() * .9 + .2) * v, vz: Math.sin(a) * v * u, t: .5 + Math.random() * .5, c: new THREE.Color(col), s: .5 + Math.random() }; } }
function sprite(map, x, y, z, size, life, o = {}) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, fog: false, rotation: o.rot || 0, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.renderOrder = 20; s.position.set(x, y, z); scene.add(s); fx.stars.push({ s, t: 0, life, size, w: o.w || 1, up: o.up || 0 }); }
function updateFx(dt) {
  for (let i = 0; i < BITS; i++) { const b = fx.bits[i]; if (b && b.t > 0) { b.t -= dt; b.vy -= 11 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < b.f + .02) { b.y = b.f + .02; b.vy *= -.35; b.vx *= .6; b.vz *= .6; } dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(b.t * 9, b.t * 7, 0); dummy.scale.setScalar(Math.min(1, b.t * 4) * b.s); bitMesh.setColorAt(i, b.c); } else dummy.scale.setScalar(0); dummy.updateMatrix(); bitMesh.setMatrixAt(i, dummy.matrix); }
  bitMesh.instanceMatrix.needsUpdate = true; if (bitMesh.instanceColor) bitMesh.instanceColor.needsUpdate = true;
  fx.stars = fx.stars.filter(p => { p.t += dt; const k = p.t / p.life; if (k >= 1) { scene.remove(p.s); p.s.material.dispose(); return false; } const s = p.size * (k < .25 ? .5 + k * 2 : 1 + k * .15); p.s.scale.set(s * p.w, s, 1); p.s.position.y += p.up * dt; p.s.material.opacity = k < .5 ? 1 : 2 - k * 2; return true; });
  thrown = thrown.filter(q => { q.t -= dt; q.g.position.addScaledVector(q.v, dt); q.g.rotation.x += dt * 14; if (q.t > 0) return true; scene.remove(q.g); return false; });
}
let thrown = [];

// ---------- boot ----------
// the lads: nobody in particular, always up for it
const LADS = [
  { skin: '#e0ab8b', eyes: '#5b7a92', hair: 'crop', hairCol: '#2d2119', stubble: .4, top: 'jacket', topCol: '#14161b', trim: '#e9e6df', legs: 'joggers', legCol: '#23262d', shoe: '#efece6', build: 1.04, face: { jaw: 1.05, scowl: .9 } },
  { skin: '#8d5a3e', eyes: '#3a2a1c', hair: 'short', hairCol: '#15100d', stubble: .3, top: 'jacket', topCol: '#4a5560', trim: '#c4121f', legs: 'joggers', legCol: '#17181c', shoe: '#d9d6cf', build: 1.12, muscle: 1.1, face: { jaw: 1.1, scowl: .7 } },
  { skin: '#ecc0a2', eyes: '#6b8a5c', hair: 'none', hairCol: '#8a5a30', shave: 1, stubble: .6, top: 'tee', topCol: '#7a1a24', legs: 'jeans', legCol: '#2c3d5c', shoe: '#1a1918', build: 1.2, fat: .5, face: { cheek: .6, scowl: 1.1, nose: 1.15 } },
];
async function boot() {
  resize(); show('loading'); await document.fonts?.load('40px Anton').catch(() => {});
  for (const p of [...PLAYERS].sort((a, b) => (b.id === save.hero) - (a.id === save.hero))) sculptLook(p.look); for (const l of LADS) sculptLook(l);
  world = await buildWorld(scene, (p, m) => { $('#loadbar').style.width = p * 92 + '%'; $('#loadmsg').textContent = m; }); space = world.space; const say = async (p, m) => { $('#loadbar').style.width = p + '%'; $('#loadmsg').textContent = m; await new Promise(q => setTimeout(q, 0)); };
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(world.sky.clone()); scene.environment = pm.fromScene(es, 0, 1, 5000).texture; scene.environmentIntensity = .62;
  await say(93, 'Propping the doors open'); rooms = makeRooms(space); interiors = new Interiors(scene, rooms, space); await say(95, 'Stringing up the wires'); toys = makeToys(space, rooms); route = makeRoutes(world.city, space); drawKit(scene, toys, space); rope = new Rope(scene); if (save.champ) rope.gold();
  await say(98, 'Winding everybody up'); r = new Runner(space, { ...toys, rooms, lamps: world.lamps }); scrap = new Scrap(r); PODIUM.y = space.topY(PODIUM.x, PODIUM.z);
  iconTex = { ask: glyph('?', '#ffe14d'), tell: glyph('!', '#ff2f20'), sleep: glyph('…', '#ffffff') };
  bitMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .035, .05), new THREE.MeshStandardMaterial({ roughness: .4 }), BITS); bitMesh.frustumCulled = false; scene.add(bitMesh);
  for (const o of OPPONENTS) { const rig = buildFighter(o.look), [x, z] = streetNear(space, ...o.venue.pos, 30, 1.4), y = space.topY(x, z), b = beam(o.venue.colour); rig.def = o; rig.root.position.set(x, y, z); rig.root.visible = false; b.position.set(x, y, z); scene.add(rig.root, b); npcs[o.id] = { o, rig, beam: b, x, y, z }; }
  for (let i = 0; i < 6; i++) { const rig = buildFighter(LADS[i % 3]); rig.root.visible = false; rig.def = {}; scene.add(rig.root); lads.push(rig); }
  marksGL = Array.from({ length: 8 }, () => { const g = new THREE.Group(), b = beam('#ffc533', .9, 60, .6); g.add(b); g.visible = false; scene.add(g); return g; }); icons = Array.from({ length: 8 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex.ask, transparent: true, depthTest: false, fog: false })); s.renderOrder = 21; s.visible = false; scene.add(s); return s; });
  for (const v of toys.views) { v.beam = beam('#ffe9a8', .5, 40, .75); v.beam.position.set(v.x, v.y, v.z); scene.add(v.beam); }
  $('#marks').innerHTML = Array(10).fill('<b><span></span></b>').join('');
  people = new People(scene, PHONE ? 76 : 130); seedPeople(); wagon = makeWagon(); scene.add(wagon); mapArt = drawMap(); buildCards(); goTitle(); requestAnimationFrame(loop);
}
let marksGL = [], icons = [];
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .5, ...o });
function makeWagon() { // the people carrier: only for champions
  const g = new THREE.Group(), a = (geo, m) => { const q = new THREE.Mesh(geo, m); q.castShadow = true; g.add(q); }, red = M('#b3151c', { roughness: .25, metalness: .3 }), gl = M('#10151c', { roughness: .08 });
  a(new THREE.BoxGeometry(1.75, .72, 4.1).translate(0, .72, 0), red); a(new THREE.CylinderGeometry(1, 1.32, .66, 4, 1).rotateY(Math.PI / 4).scale(.86, 1, 1.5).translate(0, 1.38, -.28), gl); a(new THREE.BoxGeometry(1.24, .06, 2.1).translate(0, 1.72, -.28), red); for (const x of [-.82, .82]) for (const z of [-1.3, 1.3]) a(new THREE.CylinderGeometry(.33, .33, .22, 18).rotateZ(Math.PI / 2).translate(x, .33, z), M('#0b0b0c')); for (const x of [-.6, .6]) { a(new THREE.BoxGeometry(.34, .16, .06).translate(x, .82, 2.05), M('#fff', { emissive: '#fff2cc', emissiveIntensity: 5 })); a(new THREE.BoxGeometry(.26, .2, .06).translate(x, .86, -2.05), M('#400', { emissive: '#f21', emissiveIntensity: 3 })); }
  a(new THREE.CylinderGeometry(.2, .24, .16, 5, 1, true).translate(0, 1.84, -.2), M('#f2c14b', { metalness: .9, roughness: .2, side: THREE.DoubleSide })); g.visible = !!save.champ; g.position.set(PODIUM.x + 2.6, PODIUM.y, PODIUM.z + .4); g.rotation.y = -.9; return g;
}

// ---------- people ----------
let walks = []; const GANGS = 36; // the first 36 stand about in fours: good to hide in
function seedPeople() { walks = world.city.roads.filter(q => !q.a && q.k > 0 && !q.v && q.p.length >= 4).map(q => ({ p: q.p, L: hyp(q.p.at(-2) - q.p[0], q.p.at(-1) - q.p[1]) })).filter(w => w.L > 25); people.p.forEach((p, i) => respawn(p, i, 200)); }
const feet = (x, z) => { const y = space.topY(x, z), g = space.groundY(x, z); return y - g < 1 ? y : null; };
function respawn(p, i, far) {
  p.on = false; if (i < GANGS && i % 4) return; const { x: px, z: pz } = r.p;
  for (let t = 0; t < 14; t++) { const w = any(walks), k = (Math.random() * (w.p.length / 2 - 1) | 0) * 2, x = w.p[k], z = w.p[k + 1], d = hyp(x - px, z - pz), y = feet(x, z); if (d > far || d < 25 && mode === 'play' || y === null || space.wet(x, z)) continue; if (i < GANGS) { for (let q = 0; q < 4; q++) { const m = people.p[i + q], a = q * 1.57 + i, mx = x + Math.cos(a) * .85, mz = z + Math.sin(a) * .85, my = feet(mx, mz); Object.assign(m, { x: mx, z: mz, y: my ?? y, r: Math.atan2(x - mx, z - mz), sp: 0, w: null, on: my !== null }); } return; } Object.assign(p, { w: w.p, k, dir: Math.random() < .5 ? 1 : -1, x, z, y, off: (Math.random() - .5) * 2.4, sp: 1 + Math.random() * .7, base: 0, on: true }); return; }
}
function strollers(dt) {
  const { p: h } = r, heat = scrap.heat; people.p.forEach((p, i) => {
    const d = hyp(p.x - h.x, p.z - h.z); if (d > 170 || !p.on) { if (Math.random() < .05) respawn(p, i, 140); if (!p.on) return; } p.cheer = i < GANGS && heat && d < 26 && !r.room ? 1 : 0; if (!p.w) { if (heat && d < 5) { p.x += (p.x - h.x) / d * 3 * dt; p.z += (p.z - h.z) / d * 3 * dt; p.y = feet(p.x, p.z) ?? p.y; } return; }
    if (d < 1 && r.speed > 7 && Math.abs(p.y - h.y) < 1.5) { p.off += 2; p.x += (p.x - h.x) / (d || 1); p.z += (p.z - h.z) / (d || 1); if (toastT <= 0) toast(any(['"Watch it, yer divvy!"', '"Get off the roof, Spider-Scouse!"', '"Me chips!"', '"There\'s stairs, y\'know!"']), 1.5); }
    const n = p.k + 2 * p.dir; if (n < 0 || n >= p.w.length) { p.dir *= -1; return; } const dx = p.w[n] + p.off - p.x, dz = p.w[n + 1] + p.off - p.z, L = hyp(dx, dz); if (L < .5) { p.k = n; return; } p.r += ang(Math.atan2(dx, dz), p.r) * Math.min(1, dt * 6); const s = p.sp * (heat && d < 14 ? 2.6 : 1) * dt, x = p.x + dx / L * s, z = p.z + dz / L * s, y = feet(x, z); if (y === null || space.wet(x, z)) { p.on = false; return; } p.x = x; p.z = z; p.y = damp(p.y, y, 14, dt); });
}
const inCrowd = () => { let n = 0; for (const p of people.p) if (p.on && hyp(p.x - r.p.x, p.z - r.p.z) < 2.6 && Math.abs(p.y - r.p.y) < 1.5) n++; return n >= 2; };

// ---------- title and character select ----------
const camDir = V3(), roster = () => [...PLAYERS, ...OPPONENTS.filter(o => o.unlock && beat(o))]; let line = [];
function buildCards() { $('#cards').innerHTML = ''; $('#cards').style.setProperty('--n', roster().length); roster().forEach((p, i) => { const b = document.createElement('button'); b.className = 'card'; b.innerHTML = `<b>${p.name}</b><span>${p.tag || ''}</span><em>Special: ${p.special.name}</em>`; b.onmouseenter = () => touch || pick(i); b.onclick = () => { if (touch && i !== choice) return pick(i); pick(i); choose(); }; $('#cards').append(b); }); }
function pick(i) { if (mode !== 'select') return; const n = roster().length; choice = (i + n) % n; [...$('#cards').children].forEach((c, k) => c.classList.toggle('on', k === choice)); audio.play('ui'); }
function goTitle() { if (job) endJob(); mode = 'title'; overlay = null; document.exitPointerLock?.(); show('title'); audio.wind(0); $('#cont').style.display = save.hero ? '' : 'none'; $('#play').textContent = save.hero ? 'NEW RUNNER' : 'GERRON WITH IT'; }
$('#play').onclick = () => { audio.start(); full(); fade(goSelect); }; $('#cont').onclick = () => { audio.start(); full(); lock(); fade(() => begin(roster().find(p => p.id === save.hero) || PLAYERS[0])); };
function goSelect() { mode = 'select'; show('select'); audio.music('roam'); buildCards(); if (me) me.root.visible = false; line.forEach(q => { scene.remove(q.root); q.dispose(); }); line = roster().map((p, i, a) => { const q = buildFighter(p.look), x = PODIUM.x + (i - (a.length - 1) / 2) * 1.35; q.root.position.set(x, space.topY(x, PODIUM.z), PODIUM.z); scene.add(q.root); return q; }); pick(0); }
function choose() { if (mode !== 'select') return; audio.play('bell'); lock(); const d = roster()[choice]; fade(() => begin(d)); }
function put(x, z, y, room) { r.place(x, z, y); r.nearRooms(); r.room = room || null; snap = true; }
function begin(def) {
  line.forEach(q => { scene.remove(q.root); q.dispose(); }); line = []; if (me) { scene.remove(me.root); me.dispose(); }
  meDef = def; me = buildFighter(def.look); me.def = def; scene.add(me.root); scrap.stats = { ...def.stats }; save.hero = def.id; persist();
  const at = save.at && !space.wet(...save.at) && !space.built(...save.at, 1) ? save.at : [PODIUM.x, PODIUM.z]; put(...at); r.hp = 100; hero.safe = [...at]; look.yaw = 2.5; look.pitch = .1; mode = 'play'; overlay = null; show('roam'); audio.music('roam'); tally(); keysHint();
  if (!save.beaten.length) toast('Follow the yellow marker to Mickey Mop-Top. He\'ll show you the ropes.', 6);
}
const keysHint = () => { $('#keys').innerHTML = (save.beaten.length ? [['H', 'help'], ['M', 'map']] : [['W A S D', 'move'], ['Shift', 'run / climb: on, off'], ['Space', 'jump'], ['F', 'swing'], ['Q', 'hook to ledge'], ['C', 'sneak: on, off / let go'], ['J K L', 'punch, boot, counter'], ['M', 'map'], ['H', 'help']]).map(([k, t]) => `<div>${t} <kbd>${k}</kbd></div>`).join(''); };
function tally() { const n = RIVALS.filter(beat).length; $('#tally b').textContent = save.champ ? 'THE HARD KNOCK' : `${n} / ${RIVALS.length} SORTED`; $('#tally span').textContent = `${save.views.length} / ${toys.views.length} viewpoints${save.champ ? '' : n === RIVALS.length ? '. Bella\'s waiting at the Liver Building' : ''}`; }

// ---------- jobs ----------
const nextUp = () => { const id = save.pin && !beat(BY[save.pin]) && unlocked(BY[save.pin]) ? save.pin : ORDER.find(i => !beat(BY[i]) && unlocked(BY[i])); return id && npcs[id]; };
function startJob(o) { near = null; job = new Mission(o, { space, rooms, toys, route, hero: r, scrap }); hero.from = null; if (job.job.night) night(true); shout(job.job.name, 1.8, false); audio.say(o.intro, .7, 1.05); toast(job.job.brief, 5.5); job.start(); jobUi(); }
function endJob(won) {
  const { o } = job; if (job.job.night) night(false); job = null; scrap.clear(); audio.music('roam'); lads.forEach(q => q.root.visible = false); $('#job').classList.remove('on'); $('#boss').classList.remove('on'); if (!won) return; const first = !beat(o); if (first) save.beaten.push(o.id); if (save.pin === o.id) delete save.pin; persist(); if (o.boss) return ending();
  audio.play('win'); shout('SORTED!', 1.8); const left = RIVALS.filter(q => !beat(q)).length; toast(`${o.short}: "${o.lose}"${first && o.unlock ? ` ${o.name} is now playable.` : ''} ${left ? left + ' to go.' : 'That\'s everybody. The Liver Building\'s next.'}`, 6); tally(); hero.after = 5;
}
const jobUi = () => { $('#job').classList.add('on'); $('#job b').textContent = job.job.name; $('#job p').textContent = words(job.text); };
function jobEvents() {
  for (const e of job.ev.splice(0)) {
    if (e.k === 'step') { hero.from = [r.p.x, r.p.z, r.p.y, r.room]; jobUi(); audio.play('ui'); } else if (e.k === 'got' || e.k === 'take') { audio.play('twinkle'); burst(r.p.x, r.p.y + 1.2, r.p.z, 24, '#ffd23e', 4); if (e.k === 'take') toast({ bill: 'Got the expenses. Page one: biscuits.', bag: 'One Maccies, still warm.', bat: 'Found Brian\'s bat. Put it down gently.' }[e.what] || 'Got it.'); }
    else if (e.k === 'caught') { shout('GOTCHA!', 1); audio.play('heavy'); hero.slow = .35; } else if (e.k === 'boss') { shout(any(['SCRAP!', 'ROUND ONE!', 'COME \'ED!']), 1); audio.play('bell'); audio.music('fight'); toast(`${job.o.short}: "${job.o.intro}"`, 4); }
    else if (e.k === 'fail') { shout(e.why, 1.6); audio.play('lose'); } else if (e.k === 'retry') { if (hero.from) put(...hero.from); toast('Go again.', 1.5); } else if (e.k === 'done') return endJob(true);
  }
}

// ---------- playing ----------
const TXT = { soft: ['Lovely. Someone\'s kebab.', 'The bins caught you. Trust the bins.', 'Smells like victory. And nappies.'], splash: ['You\'ve gone in the Mersey, soft lad.', 'Lovely. That\'ll be a tetanus jab.', 'Even the fish are embarrassed for you.'], fall: ['That\'s going to need more than a plaster.', 'Gravity one, you nil.'], fight: ['Battered. Have a brew and go again.', 'Lights out, lad.'] };
function heroEvents(did) {
  for (const e of r.ev.splice(0)) { did.push(e.faith ? 'faith' : e.k); const { x, y, z } = r.p;
    if (e.k === 'jump' || e.k === 'vault') audio.play('grab'); else if (e.k === 'grab' || e.k === 'ledge' || e.k === 'hop') audio.play('grab'); else if (e.k === 'hook') { audio.play('hook'); hero.ropeK = .001; hero.rope = e.a; } else if (e.k === 'nohook') { if (toastT <= 0) toast('Nothing to hook on to that way. Face a tall building.', 1.4); } else if (e.k === 'release') hero.ropeK = 0; else if (e.k === 'zip') audio.play('hook'); else if (e.k === 'lamp') { audio.play('grab'); }
    else if (e.k === 'land') { if (e.hit > 7) { audio.play(e.hit > 16 ? 'thud' : 'step'); scrap.drop(e.hit); if (e.hit > 13) burst(x, y + .1, z, 14, '#b8ada0', 3); } } else if (e.k === 'soft') { audio.play('bins'); hero.hide = .55; for (const c of ['#6a2a8c', '#17171b', '#e8e2d0']) burst(x, y + 1.1, z, 22, c, 6, y); if (e.faith && toastT <= 0) toast(any(TXT.soft), 2); } else if (e.k === 'pounced') { scrap.haveOff(e.f); hero.shake = .3; burst(x, y + .1, z, 18, '#b8ada0', 4); audio.play('thud'); } else if (e.k === 'dive') { hero.slow = .15; }
    else if (e.k === 'hurt') { audio.play('heavy'); burst(x, y + 1, z, 10, '#ffd9a0', 4); } else if (e.k === 'dead') { hero.dead = 2.4; hero.run = hero.low = false; shout(e.why === 'fall' ? 'SPLAT!' : 'BATTERED!', 1.8); audio.play('lose'); toast(any(TXT[e.why] || TXT.fight), 3); } else if (e.k === 'splash' && hero.dunk <= 0) { hero.dunk = 1.6; audio.play('splash'); burst(x, -1.5, z, 70, '#cfe6f2', 9, -3); toast(any(TXT.splash)); }
    else if (e.k === 'in') { $('#street span').textContent = e.room.name; $('#street small').textContent = 'INSIDE'; streetT = 1; }
  }
  for (const e of scrap.ev.splice(0)) { did.push(e.k); const f = e.f;
    if (e.k === 'swing') audio.play('swing'); else if (e.k === 'hit') { audio.play(e.big || e.how !== 'hit' ? 'heavy' : 'hit'); hero.slow = Math.max(hero.slow, e.big ? .07 : .035); const y = f.y + 1.35; sprite(starTex, f.x, y, f.z, e.big ? 1.1 : .7, .2, { rot: Math.random() * 6 }); burst(f.x, y, f.z, e.big ? 16 : 8, '#fff3c8', 4, f.y); if (e.big && Math.random() < .5) sprite(word(any(WORDS)), f.x, f.y + 2.3, f.z, .5, .8, { w: 3.2, up: .7 }); hero.shake = e.big ? .22 : .1; if (scrap.meter >= 100 && !hero.full) { hero.full = 1; toast(words(`${meDef.special.name}: press O`), 2.5); } }
    else if (e.k === 'counter') { hero.slow = .3; shout('NOT TODAY', .6, false); sprite(starTex, f.x, f.y + 1.4, f.z, 1.5, .3); audio.play('special'); } else if (e.k === 'block') { const q = e.me ? r.p : f; audio.play('block'); sprite(blockTex, q.x, q.y + 1.3, q.z, 1, .18, { add: 1 }); } else if (e.k === 'tell') audio.play('tell'); else if (e.k === 'spotted') { audio.play('spot'); audio.music('fight'); } else if (e.k === 'thud') audio.play('thud'); else if (e.k === 'takedown') { hero.slow = .25; if (!e.air) audio.play('block'); shout(e.air ? 'HAVE IT, YOU SAUSAGE!' : 'NIGHT NIGHT', e.air ? 1.4 : .8, !!e.air); }
    else if (e.k === 'empty') { audio.play('block'); toast(`${meDef.special.name} needs a full blue bar. Land hits and counters to fill it.`, 2); }
    else if (e.k === 'special') { hero.full = 0; audio.play('special'); shout(meDef.special.name, 1); if (meDef.special.kind === 'throw') { const g = makeItem(meDef.special.item); g.position.set(r.p.x, r.p.y + 1.3, r.p.z); g.scale.setScalar(1.5); scene.add(g); thrown.push({ g, t: .6, v: V3(Math.sin(r.yaw) * 17, 0, Math.cos(r.yaw) * 17) }); } } else if (e.k === 'ko' && !scrap.live.length) { hero.slow = .45; audio.cheer(.35, 1.5); } }
}
function control(dt) {
  const turn = (held('ArrowLeft') ? 1 : 0) - (held('ArrowRight') ? 1 : 0) - (pad.rx || 0) * 1.3, tilt = (held('ArrowDown') ? 1 : 0) - (held('ArrowUp') ? 1 : 0) + (pad.ry || 0); if (turn || tilt) { look.yaw += turn * 2.4 * dt; look.pitch = clamp(look.pitch + tilt * 1.6 * dt, -1.15, 1.3); look.calm = 1.6; }
  const ix = (held('KeyD') ? 1 : 0) - (held('KeyA') ? 1 : 0) + (pad.x || 0) + stick.x, iz = (held('KeyW') ? 1 : 0) - (held('KeyS') ? 1 : 0) - (pad.y || 0) - stick.y, m = Math.max(1, hyp(ix, iz)), s = Math.sin(look.yaw), c = Math.cos(look.yaw), heat = scrap.heat, ground = r.state === 'ground', cp = Math.cos(look.pitch), rmb = held('Mouse2'), rmbHit = hit('Mouse2'), fight = heat && ground;
  if (hit('ShiftLeft', 'ShiftRight') || pb(7)) { hero.run = !hero.run; hero.low = false; } if ((hit('KeyC') || pb(1)) && ground) { hero.low = !hero.low; if (hero.low) hero.run = false; } if (heat && !hero.heat) hero.low = false; hero.heat = heat; // no point tiptoeing once they've seen you
  const i = { mx: (s * iz - c * ix) / m, mz: (c * iz + s * ix) / m, sprint: hero.run, sneak: hero.low, jump: held('Space') || pad.b0, jumpHit: hit('Space') || pb(0), swing: held('KeyF') || rmb || pad.b6, swingHit: hit('KeyF') || rmbHit && !fight || pb(6), grabHit: hit('KeyQ') || pb(4), drop: hit('KeyC') || pb(1), lx: s * cp, ly: -Math.sin(look.pitch), lz: c * cp, cx: cam.position.x, cy: cam.position.y, cz: cam.position.z };
  Object.assign(i, { hit: hit('KeyJ', 'Mouse0') || pb(2), heavy: hit('KeyK', 'Mouse1') || pb(5), counter: hit('KeyL') || rmbHit && fight || pb(3) && fight, use: hit('KeyE') || pb(3) && !fight, special: (hit('KeyO') || pb(10)) && meDef.special.kind }); hero.sneak = i.sneak && ground; hero.moving = m && (ix || iz);
  // if nobody's steering the camera, let it drift round behind you
  if (look.calm > 0) look.calm -= dt; else if (r.speed > 2 && !locked() && !heat && r.state !== 'climb' && iz >= 0) look.yaw += ang(r.yaw, look.yaw) * (1 - Math.exp(-(r.state === 'ground' ? 1 : 1.7) * dt)); return i;
}
function play(dt) {
  if (hit('KeyM') || pb(8)) return openMap(); if (hit('KeyH')) return openHelp(); if (hit('Escape') || pb(9)) return openPause();
  if (hero.slow > 0) { hero.slow -= dt; dt *= .22; } hero.after -= dt; const { p } = r, did = [];
  if (hero.dunk > 0) { hero.dunk -= dt; me.root.visible = false; if (hero.dunk <= 0) { put(...hero.safe); r.hp = Math.max(40, r.hp); } return follow(dt); }
  if (hero.dead > 0) { hero.dead -= dt; if (hero.dead <= 0) { r.hp = 100; if (job) { job.failed = 0; if (hero.from) put(...hero.from); job.enter(); scrap.a = { state: 'idle', t: 0 }; } else put(...streetNear(space, p.x, p.z, 80, 1.5)); } }
  if (hero.sync > 0) return syncing(dt);
  const i = control(dt); if (hero.dead > 0) Object.assign(i, { mx: 0, mz: 0, jumpHit: 0, swingHit: 0, grabHit: 0, hit: 0, heavy: 0 });
  const busy = scrap.busy() && r.state === 'ground'; if (busy) { i.mx *= .15; i.mz *= .15; i.jumpHit = i.jumpHit && scrap.a.state !== 'hit'; }
  if (hero.dead <= 0) { interact(i); if (i.swingHit && r.state === 'ground' && !r.room) { r.jump(i, 8.5); r.hook(i); i.swingHit = false; } if (i.grabHit && hero.target && !r.room && ['ground', 'air', 'climb', 'swing', 'zip'].includes(r.state)) { r.reel(hero.target); i.grabHit = false; } }
  if (job && job.boss && r.hp > 0) r.sinceHurt = Math.min(r.sinceHurt, 4);
  const n = dt > .02 ? 2 : 1; for (let k = 0; k < n; k++) { r.step(dt / n, k ? { ...i, jumpHit: false, swingHit: false, grabHit: false, drop: false } : i); }
  hero.hidden = r.state === 'ground' && (r.speed < 4 && inCrowd() || toys.soft.some(b => hyp(b.x - p.x, b.z - p.z) < 1.6 && p.y < b.y + 1.5 && r.speed < 1)); scrap.hidden = hero.hidden; scrap.step(dt, i); heroEvents(did);
  if (job) { job.step(dt, did); jobEvents(); } if (mode !== 'play') return;
  if (r.state === 'ground' && !r.room && !space.wet(p.x, p.z) && p.y - space.groundY(p.x, p.z) < 1.5 && Math.random() < .1) { hero.safe = [p.x, p.z]; if (!job) save.at = [p.x, p.z]; }
  if (r.state === 'ground' && r.speed > 2.8 && (hero.stepT -= dt * r.speed) < 0) { hero.stepT = 2.5; audio.play('step'); } audio.wind(r.state === 'ground' || r.state === 'climb' ? 0 : hyp(r.v.x, r.v.y, r.v.z), r.state === 'zip'); if (!scrap.live.some(f => f.on) && !job?.boss) audio.music('roam');
  hero.hide -= dt; me.root.visible = !(hero.hide > 0); poseMove(me, r, scrap, dt, hero.sneak); follow(dt); drawRope(dt); if (++frameN % 3 === 0) hero.target = !r.room && !scrap.heat && ['ground', 'air', 'climb', 'swing'].includes(r.state) ? r.aim(i) : null; hud(dt);
}
function interact(i) {
  const { p } = r, ground = r.state === 'ground'; near = null; let txt = '', col = '#ffb52b'; const quiet = ground && scrap.quiet();
  const under = hero.under = !quiet && !r.room && scrap.live.length ? scrap.below(Math.sin(look.yaw), Math.cos(look.yaw)) : null;
  if (quiet) { txt = '<kbd>E</kbd> Night night'; }
  else if (under) { txt = '<kbd>E</kbd> Have them off'; col = '#ff4a35'; if (i.use) { i.use = 0; hero.under = null; r.pounce(under); } }
  else if (ground) {
    const v = toys.views.find(v => !save.views.includes(v.id) && hyp(v.x - p.x, v.z - p.z) < 3.2 && Math.abs(v.y - p.y) < 2.5), h = rooms.find(q => hyp(q.hatch[0] - p.x, q.hatch[1] - p.z) < 2.1 && (r.room === q && r.room.level(p.y) === q.n - 1 || !r.room && Math.abs(p.y - q.roof) < 3)), n = !job && !(hero.after > 0) && Object.values(npcs).find(n => hyp(n.x - p.x, n.z - p.z) < 3.6 && Math.abs(n.y - p.y) < 2);
    if (v) { txt = `<b>${v.name}</b><kbd>E</kbd> Take in the view`; if (i.use) { i.use = 0; hero.sync = 5.2; hero.view = v; audio.play('view'); } }
    else if (h) { txt = r.room ? '<kbd>E</kbd> Up to the roof' : `<b>${h.name}</b><kbd>E</kbd> Down through the hatch`; if (i.use) { i.use = 0; audio.play('grab'); const inside = !!r.room; fade(() => { if (inside) { const [x, z] = roofBy(h); put(x, z); } else put(h.hatch[0], h.hatch[1], h.y0 + (h.n - 1) * 4.2, h); }); } }
    else if (n) { near = n; const o = n.o; col = o.venue.colour; txt = `<b>${o.name}</b>${unlocked(o) ? `${JOBS[o.id].brief}<br><kbd>E</kbd> ${beat(o) ? 'Do it again' : 'Go on then'}` : `She won't come down until you've sorted the other ${RIVALS.filter(q => !beat(q)).length}.`}`; if (i.use && unlocked(o)) { i.use = 0; startJob(o); return; } }
    else { const l = toys.leaps.find(l => hyp(l.from[0] - p.x, l.from[1] - p.z) < l.r && Math.abs(p.y - l.y) < 3); if (l) txt = '<kbd>Space</kbd> Leap. Towards the flag. Trust the bins'; }
  }
  const pr = $('#prompt'); pr.classList.toggle('on', !!txt); txt = words(txt); if (txt && pr.dataset.t !== txt) { pr.innerHTML = txt; pr.dataset.t = txt; pr.dataset.k = txt.includes('Leap.') ? 'Space' : txt.includes('<kbd>') ? 'KeyE' : ''; } pr.style.setProperty('--c', col);
}
const roofBy = h => { for (let q = 1.6; q < 5; q += .4) for (let a = 0; a < 6.28; a += .5) { const x = h.hatch[0] + Math.cos(a) * q, z = h.hatch[1] + Math.sin(a) * q; if (Math.abs(space.topY(x, z) - h.roof) < .5) return [x, z]; } return h.hatch; };
// climb it, look at it, own it
function syncing(dt) { hero.sync -= dt; const k = 1 - hero.sync / 5.2, a = look.yaw + Math.PI + k * 6.0, { x, y, z } = r.p, d = 5 + Math.sin(k * Math.PI) * 11; poseRoam(me, 0, dt); me.root.position.set(x, y, z); cam.position.set(x + Math.sin(a) * d, y + 2.2 + Math.sin(k * Math.PI) * 5, z + Math.cos(a) * d); cam.lookAt(x, y + 1.3, z); shadows(x, y, z, 80); if (hero.sync <= 0) { const v = hero.view; save.views.push(v.id); persist(); v.beam.visible = false; tally(); shout('BOSS VIEW', 1.4, false); toast(`${v.name}: this bit's on your map now. You can get the bus here. ${v.leap ? 'Purple flag: leap when ready.' : ''}`, 4.5); r.hp = 100; snap = true; } }

const from = V3(), want = V3();
function follow(dt) {
  const { p, state } = r, air = state !== 'ground' && state !== 'glide', sp = hyp(r.v.x, r.v.y, r.v.z), inside = r.room, h = hero.sneak ? 1.25 : 1.6; let max = inside ? 3.1 : state === 'swing' || state === 'zip' ? 6.6 : state === 'dive' || state === 'pounce' ? 8 : air ? 5.4 : scrap.heat ? 5.4 : 4.2 + Math.min(1, r.speed / 11) * .9;
  hero.eye = snap ? p.y + h : damp(hero.eye ?? p.y + h, p.y + h, state === 'ground' ? 14 : 22, dt); if (Math.abs(hero.eye - p.y - h) > 2.2) hero.eye = p.y + h + Math.sign(hero.eye - p.y - h) * 2.2; const cp = Math.cos(look.pitch), sx = -Math.cos(look.yaw), sz = Math.sin(look.yaw), off = inside ? .3 : .45; let dx = -Math.sin(look.yaw) * cp, dz = -Math.cos(look.yaw) * cp, dy = Math.sin(look.pitch); from.set(p.x + sx * off, hero.eye, p.z + sz * off); if (state === 'climb') { from.x += r.w.w.nx * 1.1; from.z += r.w.w.nz * 1.1; }
  const free = (x, y, z, slim) => { if (inside) return inside.inside(x, z, .3) && y > p.y + .25 && y < inside.ceil(p.y) + (inside.onStairs(...inside.local(p.x, p.z)) ? 1.6 : -.12) && !inside.solid.some(b => { const [u, v] = inside.local(x, z); return b.k === inside.level(p.y) && Math.abs(u - b.u) < b.w / 2 + .2 && Math.abs(v - b.v) < b.d / 2 + .2 && y < inside.y0 + b.k * 4.2 + b.h + .2; }); if (slim) return y > space.topY(x, z) + .1; return y > space.topY(x, z) + .25 && y > space.topY(x + .25, z) + .1 && y > space.topY(x - .25, z) + .1 && y > space.topY(x, z + .25) + .1 && y > space.topY(x, z - .25) + .1; };
  if (!free(from.x, from.y, from.z)) from.set(p.x, hero.eye, p.z); const reach = lift => { const a = clamp(look.pitch + lift, -1.4, 1.4), c = Math.cos(a), X = -Math.sin(look.yaw) * c, Y = Math.sin(a), Z = -Math.cos(look.yaw) * c; let d = .3; for (; d < max; d += .2) if (!free(from.x + X * d, from.y + Y * d, from.z + Z * d, d < 1)) break; return Math.max(.35, Math.min(max, d) - .2); };
  let d = reach(0), lift = 0; if (d < (state === 'pounce' ? 5 : 1.9) && !inside) for (const q of state === 'pounce' ? [.5, .8, 1.1, 1.4] : [.35, .65, .95, 1.25]) { const e = reach(q); if (e > d + .5) { d = e; lift = q; if (e > (state === 'pounce' ? 5 : 2.6)) break; } } look.lift = snap ? lift : damp(look.lift || 0, lift, state === 'pounce' ? 18 : 7, dt); // back against a wall: look over the top instead
  if (look.lift > .02) { const a = clamp(look.pitch + look.lift, -1.4, 1.4), c = Math.cos(a); dx = -Math.sin(look.yaw) * c; dy = Math.sin(a); dz = -Math.cos(look.yaw) * c; d = reach(look.lift); } look.d = snap ? d : d < look.d ? damp(look.d, d, 30, dt) : damp(look.d, d, 3.5, dt); if (look.d > d + .8) look.d = d; snap = false;
  const stay = state === 'pounce' && d < 2.5; if (!stay) cam.position.set(from.x + dx * look.d, from.y + dy * look.d, from.z + dz * look.d); if (hero.shake > 0) { hero.shake -= dt; cam.position.x += (Math.random() - .5) * hero.shake * .4; cam.position.y += (Math.random() - .5) * hero.shake * .4; } want.set(cam.position.x - dx * 10, cam.position.y - dy * 10, cam.position.z - dz * 10); if (stay) want.set(p.x, p.y + 1, p.z); cam.lookAt(want); if (state === 'swing') cam.rotateZ(clamp((r.v.x * sx + r.v.z * sz) * -.006, -.12, .12));
  const fov = inside ? 68 : 60 + clamp(sp - 6, 0, 24) * .85; if (Math.abs(cam.fov - fov) > .1) { cam.fov = damp(cam.fov, fov, 4, dt); cam.updateProjectionMatrix(); } if (me) for (const m of me.body.children) if (m.isMesh) m.visible = stay || look.d > .75;
  shadows(p.x, p.y, p.z, 72); key.position.set(cam.position.x, cam.position.y + 1, cam.position.z); key.intensity = damp(key.intensity, NIGHT.value ? 16 : inside ? 5 : 7, 5, dt); room1.intensity = damp(room1.intensity, inside ? 9 : 0, 6, dt); if (inside) room1.position.set(inside.cx, inside.ceil(p.y) - 1.7, inside.cz);
}
const hand = V3();
function drawRope(dt) { const on = r.state === 'swing' || r.state === 'reel'; if (on) hero.ropeK = Math.min(1, hero.ropeK + dt * 9); if (!on || !me.loaded) return rope.draw(hand, hand, 0); me.j.haL.getWorldPosition(hand); rope.draw(hand, r.state === 'swing' ? r.at : { x: r.target.x, y: r.target.y + .1, z: r.target.z }, Math.max(.05, hero.ropeK)); }

// ---------- everybody else ----------
function cast(dt) {
  cam.getWorldDirection(camDir); const seen = (x, y, z) => { const dx = x - cam.position.x, dz = z - cam.position.z, d = hyp(dx, y - cam.position.y, dz); return d < 7 || d < 95 && dx * camDir.x + (y - cam.position.y) * camDir.y + dz * camDir.z > 0; }, playing = mode === 'play', used = new Set(); let L = 0, I = 0; icons.forEach(s => s.visible = false);
  if (playing) for (const f of scrap.foes) {
    const rig = f.boss ? npcs[job.o.id].rig : lads[L++]; if (!rig) continue; used.add(rig); rig.root.visible = seen(f.x, f.y, f.z); if (!rig.root.visible) continue;
    if (!f.on && f.state === 'idle') { rig.root.position.set(f.x, f.y, f.z); rig.root.rotation.set(0, f.yaw, 0); rig.yaw = f.yaw; poseRoam(rig, f.mx ? 1.5 : 0, dt); } else poseFight(rig, { state: f.state, moveName: f.moveName, move: f.move, t: f.t, dur: f.dur, fx: Math.sin(f.yaw), fz: Math.cos(f.yaw), x: f.x, y: f.y, z: f.z, def: rig.def, mx: f.mx, side: f.side }, dt);
    const tell = f.state === 'attack' && !f.landed, aw = !f.on && f.aware > .05; if ((tell || aw) && I < icons.length && !f.dead) { const s = icons[I++]; s.visible = true; s.material.map = tell ? iconTex.tell : iconTex.ask; s.material.opacity = tell ? 1 : .3 + f.aware * .7; s.position.set(f.x, f.y + 2.35 * (rig.look.scale || 1), f.z); s.scale.setScalar(tell ? .75 + Math.sin(T * 30) * .1 : .3 + f.aware * .4); }
  }
  const run = playing && job?.runner && ['chase', 'tail'].includes(job.st?.do) ? job.runner : null; if (run) { const rig = npcs[job.o.id].rig; used.add(rig); rig.root.visible = seen(run.x, run.y, run.z); rig.root.position.set(run.x, run.y, run.z); rig.root.rotation.set(0, run.face ?? run.yaw, 0); poseRoam(rig, run.sp, dt, 'walk'); if (job.st.do === 'tail' && job.seen > .03 && I < icons.length) { const s = icons[I++]; s.visible = true; s.material.map = job.seen > .7 ? iconTex.tell : iconTex.ask; s.material.opacity = .4 + job.seen * .6; s.position.set(run.x, run.y + 2.4, run.z); s.scale.setScalar(.4 + job.seen * .5); } }
  for (const q of lads) if (!used.has(q)) q.root.visible = false;
  for (const n of Object.values(npcs)) { n.beam.visible = playing && !job && !beat(n.o) && unlocked(n.o); if (used.has(n.rig)) continue; const v = n.rig.root.visible = playing && !job && seen(n.x, n.y, n.z); if (!v) continue; const f = hyp(n.x - r.p.x, n.z - r.p.z) < 14, w = f ? Math.atan2(r.p.x - n.x, r.p.z - n.z) : Math.sin(T * .2 + n.x) * 2; n.rig.root.rotation.set(0, n.rig.root.rotation.y + ang(w, n.rig.root.rotation.y) * Math.min(1, dt * 4), 0); n.rig.root.position.set(n.x, n.y, n.z); poseRoam(n.rig, 0, dt, 'walk', f); }
  for (const v of toys.views) v.beam.visible = playing && !job && !save.views.includes(v.id);
}

// ---------- on-screen bits ----------
const items = new Map(), P = V3();
function hud(dt) {
  const { p } = r; $('#hp i').style.width = r.hp + '%'; $('#hp').classList.toggle('low', r.hp < 35); $('#hurt').style.opacity = clamp((60 - r.hp) / 60, 0, .85) + (r.sinceHurt < .3 ? .25 : 0); $('#meter i').style.width = scrap.meter + '%'; $('#meter').classList.toggle('full', scrap.meter >= 100); $('#combo').textContent = scrap.count > 2 ? `${scrap.count} HITS` : ''; $('#see').textContent = [hero.run ? 'Running' : hero.low ? 'Sneaking' : '', hero.hidden && 'Hidden'].filter(Boolean).join(' · ');
  const b = job?.boss; $('#boss').classList.toggle('on', !!b); if (b) { $('#boss b').textContent = job.o.name; $('#boss i').style.width = b.hp / b.max * 100 + '%'; } if (job) { const e = $('#job em'), t = job.time !== null ? `${Math.max(0, job.time).toFixed(1)}s   ${job.count}` : job.count; if (e.textContent !== t) e.textContent = t; e.classList.toggle('low', job.time !== null && job.time < 12); }
  // marks: a light in the world and a pointer on the glass
  const list = []; if (job) { const st = job.st; if (st) { for (const m of job.marks) list.push({ x: m.x, y: m.y, z: m.z, item: m.item, gl: 1, n: m.room ? m.room.name : '' }); if (job.runner && ['chase', 'tail'].includes(st.do)) list.push({ x: job.runner.x, y: job.runner.y + 2.2, z: job.runner.z, c: job.o.venue.colour, n: job.o.short }); if (st.do === 'gang' || st.do === 'boss') for (const f of scrap.live) if (!list.some(q => hyp(q.x - f.x, q.z - f.z) < 12) || f.boss) { if (hyp(f.x - p.x, f.z - p.z) > 9) list.push({ x: f.x, y: f.y + 2.3, z: f.z, c: '#ff4a35', n: f.boss ? job.o.short : '' }); } } }
  else { const n = nextUp(); if (n) list.push({ x: n.x, y: n.y + 2.4, z: n.z, c: n.o.venue.colour, n: n.o.short }); const v = toys.views.filter(v => !save.views.includes(v.id)).sort((a, c) => hyp(a.x - p.x, a.z - p.z) - hyp(c.x - p.x, c.z - p.z))[0]; if (v && hyp(v.x - p.x, v.z - p.z) < 260) list.push({ x: v.x, y: v.y + 2, z: v.z, c: '#ffe9a8', n: v.name }); }
  marksGL.forEach((g, i) => { const m = list.filter(q => q.gl)[i]; g.visible = !!m; if (!m) return; g.position.set(m.x, m.y, m.z); if (m.item) { if (!items.has(i) || items.get(i).kind !== m.item) { items.get(i)?.g.removeFromParent(); const q = makeItem(m.item); q.scale.setScalar(2); g.add(q); items.set(i, { kind: m.item, g: q }); } items.get(i).g.visible = true; items.get(i).g.position.y = Math.sin(T * 3 + i) * .15; items.get(i).g.rotation.y = T * 2; } else if (items.has(i)) items.get(i).g.visible = false; });
  const W = innerWidth, H = innerHeight; [...$('#marks').children].forEach((e, i) => { const m = list[i]; if (!m) { e.style.display = 'none'; return; } P.set(m.x, m.y + (m.gl ? 1.8 : 0), m.z).project(cam); let x = P.x, y = P.y; if (P.z > 1) { x = -x; y = -Math.abs(y) - 1; } const k = Math.max(Math.abs(x) / .87, y > 0 ? y / .8 : -y / (touch ? .12 : .5), 1); x /= k; y /= k; e.style.display = 'block'; e.style.setProperty('--c', m.c || '#ffc533'); e.style.transform = `translate(${(x * .5 + .5) * W}px,${(-y * .5 + .5) * H}px)`; const d = Math.round(hyp(m.x - p.x, m.z - p.z)), up = Math.round(m.y - p.y), t = `${m.n ? m.n + ' ' : ''}${d} m${Math.abs(up) > 5 ? (up > 0 ? ' ▲' : ' ▼') : ''}`; if (e.firstChild.textContent !== t) e.firstChild.textContent = t; });
  const u = hero.under, t = u || hero.target, q = $('#reticle'); q.classList.toggle('have', !!u); q.firstChild.textContent = u ? 'E' : 'Q'; if (t) { P.set(t.x, t.y + (u ? 1 : .2), t.z).project(cam); q.style.display = P.z < 1 ? 'block' : 'none'; q.style.transform = `translate(${(P.x * .5 + .5) * W}px,${(-P.y * .5 + .5) * H}px)`; } else q.style.display = 'none';
  if ((streetT -= dt) <= 0) { streetT = .35; if (r.room) { $('#street small').textContent = 'INSIDE'; $('#street span').textContent = r.room.name; } else { const s = world.nearestStreet(p.x, p.z), up = p.y - space.groundY(p.x, p.z) > 6; $('#street small').textContent = up ? 'ABOVE' : 'CITY OF LIVERPOOL'; $('#street span').textContent = s.name || area(p); } } drawMini(list); if (touch) thumbs(dt);
}
const area = p => { let b = null, d = 150; for (const v of [...toys.views.map(v => [v.x, v.z, v.name]), ...rooms.map(q => [q.ox, q.oz, q.name]), [-120, 180, 'Royal Albert Dock'], [-60, 180, 'Royal Albert Dock'], [-67, 483, 'Echo Arena'], [-300, -200, 'Pier Head'], [190, -80, 'Chavasse Park']]) { const e = hyp(v[0] - p.x, v[1] - p.z); if (e < d) { d = e; b = v[2]; } } return b || (p.x < -200 ? 'The Waterfront' : 'Liverpool'); };
const mini = $('#mini').getContext('2d');
function drawMini(list) { const { x: px, z: pz } = r.p, k = .85; mini.save(); mini.clearRect(0, 0, 220, 220); mini.translate(110, 110); mini.rotate(look.yaw + Math.PI); mini.scale(k, k); mini.drawImage(mapArt, -px + BOUNDS.x0, -pz + BOUNDS.z0); mini.scale(1 / k, 1 / k); const dot = (X, Z, c, s, edge) => { let x = (X - px) * k, z = (Z - pz) * k; const d = hyp(x, z), m = 98; if (d > m) { if (!edge) return; x *= m / d; z *= m / d; } mini.fillStyle = c; mini.strokeStyle = '#15120f'; mini.lineWidth = 3; mini.beginPath(); mini.arc(x, z, d > m ? s * .7 : s, 0, 7); mini.stroke(); mini.fill(); }; if (!job) for (const n of Object.values(npcs)) if (!beat(n.o) && unlocked(n.o)) dot(n.x, n.z, n.o.venue.colour, 7); for (const q of rooms) dot(q.ox, q.oz, '#7fd6b0', 4); for (const f of scrap.live) if (f.on || f.aware > 0) dot(f.x, f.z, '#ff4a35', 5); for (const m of list) dot(m.x, m.z, m.c || '#ffc533', 8, 1); mini.restore(); mini.save(); mini.translate(110, 110); mini.rotate(look.yaw - r.yaw); mini.fillStyle = '#fff'; mini.strokeStyle = '#c4121f'; mini.lineWidth = 4; mini.beginPath(); mini.moveTo(0, -12); mini.lineTo(9, 9); mini.lineTo(0, 4); mini.lineTo(-9, 9); mini.closePath(); mini.stroke(); mini.fill(); mini.restore(); }
function drawMap() { const c = document.createElement('canvas'); c.width = BOUNDS.w; c.height = BOUNDS.h; const g = c.getContext('2d'); g.translate(-BOUNDS.x0, -BOUNDS.z0); const P = (f, cl) => { g.beginPath(); g.moveTo(f[0], f[1]); for (let i = 2; i < f.length; i += 2) g.lineTo(f[i], f[i + 1]); if (cl) g.closePath(); }; g.fillStyle = '#37333f'; g.fillRect(BOUNDS.x0, BOUNDS.z0, BOUNDS.w, BOUNDS.h); g.fillStyle = '#3f5a3a'; world.city.greens.forEach(o => { P(o.o, 1); g.fill(); }); g.fillStyle = '#2f5f86'; P([-4000, -1600, ...world.city.coast, -4000, 1600], 1); g.fill(); world.city.water.forEach(o => { P(o.o, 1); g.fill(); }); g.lineCap = g.lineJoin = 'round'; for (const k of [2, 1, 0]) for (const q of world.city.roads) if (q.k === k && !q.a) { P(q.p); g.strokeStyle = q.v ? '#5c5664' : ['#d9d3c7', '#a79d95', '#5c5664'][k]; g.lineWidth = k === 2 || q.v ? 1.6 : q.w * .8; g.stroke(); } world.city.buildings.forEach(b => { if (!(b.m > 3)) { const v = 86 + Math.min(70, b.h * 1.6) | 0; g.fillStyle = `rgb(${v},${v - 6},${v + 10})`; P(b.o, 1); g.fill(); } }); g.strokeStyle = '#ffc51f'; g.lineWidth = 1.2; g.setLineDash([4, 3]); for (const z of toys.zips) { g.beginPath(); g.moveTo(z.a[0], z.a[2]); g.lineTo(z.b[0], z.b[2]); g.stroke(); } return c; }

// ---------- map, help, pause ----------
const MB = { x: -560, z: -850, w: 1100, h: 1360 };
function buildList() { $('#list').innerHTML = ''; for (const id of ORDER) { const o = BY[id], li = document.createElement('li'), b = document.createElement('button'); b.style.setProperty('--c', o.venue.colour); b.innerHTML = `<i></i><b class="${beat(o) ? 'done' : ''}">${unlocked(o) ? o.short : '???'}</b><span>${beat(o) ? 'Sorted' : o.venue.short}</span>`; b.onclick = () => { save.pin = o.id; persist(); closeOverlay(); toast(`Marked: ${o.short}.`, 1.6); }; li.append(b); $('#list').append(li); } }
function openMap() {
  overlay = 'map'; document.exitPointerLock?.(); toastT = shoutT = 0; $('#toast').classList.remove('on'); $('#shout').classList.remove('on'); buildList(); show('map'); const c = $('#big'); c.width = MB.w; c.height = MB.h; const g = c.getContext('2d'); g.drawImage(mapArt, BOUNDS.x0 - MB.x, BOUNDS.z0 - MB.z);
  { const f = document.createElement('canvas'); f.width = MB.w; f.height = MB.h; const q = f.getContext('2d'); q.fillStyle = '#15101fd9'; q.fillRect(0, 0, MB.w, MB.h); q.globalCompositeOperation = 'destination-out'; const hole = (x, z, R) => { const e = q.createRadialGradient(x - MB.x, z - MB.z, R * .6, x - MB.x, z - MB.z, R); e.addColorStop(0, '#000'); e.addColorStop(1, '#0000'); q.fillStyle = e; q.fillRect(0, 0, MB.w, MB.h); }; hole(r.p.x, r.p.z, 110); for (const v of toys.views) if (save.views.includes(v.id)) hole(v.x, v.z, 270); g.drawImage(f, 0, 0); }
  g.fillStyle = '#fff'; g.font = '600 19px "Barlow Condensed"'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#1c1826'; for (const [t, x, z] of [['RIVER MERSEY', -470, 150], ['Dale Street', 300, -695], ['The Strand', -120, -340], ['Lord Street', 210, -322], ['Water Street', -110, -455]]) { g.strokeText(t, x - MB.x, z - MB.z); g.fillText(t, x - MB.x, z - MB.z); }
  $('#pins').innerHTML = ''; const pin = (x, z, col, n, cls, f) => { const i = document.createElement('i'); i.style.cssText = `left:${(x - MB.x) / MB.w * 100}%;top:${(z - MB.z) / MB.h * 100}%;--c:${col}`; i.dataset.n = n; i.className = cls; if (f) i.onclick = f; $('#pins').append(i); };
  for (const v of toys.views) { const on = save.views.includes(v.id); pin(v.x, v.z, on ? '#ffd23e' : '#777', on ? v.name : '', 'view ' + (on ? 'on' : 'off'), on && !job ? () => { closeOverlay(); fade(() => { put(v.x, v.z); r.hp = 100; toast(`Off the bus at ${v.name}. Don't ask how it got up here.`, 2.5); }); } : null); } for (const n of Object.values(npcs)) if (unlocked(n.o) && !beat(n.o)) pin(n.x, n.z, n.o.venue.colour, n.o.short, ''); pin(r.p.x, r.p.z, '#fff', 'You', 'me'); audio.play('ui');
}
function openHelp() { overlay = 'help'; document.exitPointerLock?.(); show('help'); } function openPause() { if (overlay) return; overlay = 'pause'; down.clear(); audio.wind(0); document.exitPointerLock?.(); show('pause'); $('#pause [data-a=quit]').style.display = job ? '' : 'none'; }
function closeOverlay() { overlay = null; show('roam'); pressed.clear(); lock(); }
$('#pause nav').onclick = e => { const a = e.target.dataset?.a; if (!a) return; audio.play('ui'); if (a === 'resume') closeOverlay(); else if (a === 'help') openHelp(); else if (a === 'map') openMap(); else if (a === 'music') { save.quiet = !save.quiet; persist(); tunes(); } else if (a === 'sound') e.target.textContent = audio.toggle() ? 'ALL SOUND: OFF' : 'ALL SOUND: ON'; else if (a === 'quit') { endJob(); closeOverlay(); toast('Dropped it. They\'ll still be there.', 2); } else fade(goTitle); };

for (const b of document.querySelectorAll('.shut')) b.onclick = () => { audio.play('ui'); closeOverlay(); };
if (PHONE) fingers(true);

const tunes = () => { audio.tunes(!save.quiet); $('#pause [data-a=music]').textContent = save.quiet ? 'MUSIC: OFF' : 'MUSIC: ON'; }; tunes();

// ---------- glory ----------
let endT = 0, endI = -1; const SCRIPT = [[0, 'BELLA\'S DOWN!', 'The whole waterfront goes quiet'], [3.2, 'DO YOU KNOW WHO I AM?', 'you ask the crowd'], [6, 'WHO?', 'shouts the crowd'], [8, 'WHO?!', 'shouts Birkenhead'], [10, 'I\'M THE HARD KNOCK!', 'you tell them'], [12.8, TITLE + '!', 'roars every last one of them'], [18, 'THE GLORY WAGON IS YOURS', 'And a golden rope to go with it. Press Enter to get back on the roofs.']];
function ending() { fade(() => { mode = 'ending'; endT = 0; endI = -1; show('ending'); document.exitPointerLock?.(); save.champ = true; persist(); rope.gold(); rope.draw(hand, hand, 0); audio.music('fight'); audio.wind(0); put(PODIUM.x, PODIUM.z); cam.fov = 70; cam.updateProjectionMatrix(); me.root.visible = true; me.spin = 0; people.p.forEach((p, i) => { const on = i < 64, a = Math.PI * (.95 + 1.1 * i / 64), q = 4 + (i % 4) * 1.1; p.x = PODIUM.x + Math.cos(a) * q; p.z = PODIUM.z + Math.sin(a) * q; const y = feet(p.x, p.z); p.y = y ?? 0; p.r = Math.atan2(PODIUM.x - p.x, PODIUM.z - p.z); p.cheer = 1.3; p.sp = 0; p.w = null; p.on = on && y !== null; }); wagon.visible = true; }); }
function endStep(dt) {
  endT += dt; const nx = SCRIPT.findLastIndex(s => endT >= s[0]); if (nx !== endI) { endI = nx; $('#lines').innerHTML = `${SCRIPT[nx][1]}<small>${words(SCRIPT[nx][2])}</small>`; audio.say(SCRIPT[nx][1], nx === 2 || nx === 3 ? 1.2 : .5); audio.cheer(.5, 2); if (nx === 5) audio.play('win'); }
  const { x, y, z } = PODIUM; poseFight(me, { state: 'win', fx: 0, fz: 1, x, y, z, t: 0 }, dt); const a = Math.min(endT, 18) * .022 - .95; cam.position.set(x + Math.sin(a) * 6.2, y + .55, z + Math.cos(a) * 6.2); cam.lookAt(x, y + 2.5, z); shadows(x, y, z, 16);
  key.position.set(x + 2, y + 3.5, z + 4); key.intensity = 30; if (Math.random() < dt * 2.6) { sprite(any(fireTex), x - 10 + Math.random() * 110, y + 40 + Math.random() * 45, z - 45 - Math.random() * 50, 26 + Math.random() * 20, 1.3, { add: 1, rot: Math.random() * 6, up: -3 }); audio.play('thud'); }
  if (endT > 18 && ok()) { fade(() => { people.p.forEach(p => { p.on = false; p.cheer = 0; }); put(PODIUM.x, PODIUM.z); mode = 'play'; show('roam'); audio.music('roam'); tally(); }); mode = 'wait'; }
}

// ---------- loop ----------
let last = performance.now(), slowFrames = 0, frames = 0, bumps = 0;
const lens = f => { if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); } };
function update(dt) {
  T += dt; readPad(); if (hit('KeyN')) toast(audio.toggle() ? 'Sound off' : 'Sound on', 1); if (shoutT > 0 && (shoutT -= dt) <= 0) $('#shout').classList.remove('on'); if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on');
  if (overlay) { if (back() || overlay === 'map' && hit('KeyM') || overlay === 'help' && hit('KeyH') || pb(9)) closeOverlay(); }
  else if (mode === 'title') { const a = T * .035 + 2.6; cam.position.set(-250 + Math.sin(a) * 330, 72 + Math.sin(T * .1) * 14, -250 + Math.cos(a) * 330); cam.lookAt(-215, 38, -300); lens(50); shadows(-250, 5, -300, 190); if (hit('Enter')) (save.hero ? $('#cont') : $('#play')).click(); }
  else if (mode === 'select') { if (hit('KeyD', 'ArrowRight') || pb(15)) pick(choice + 1); if (hit('KeyA', 'ArrowLeft') || pb(14)) pick(choice - 1); if (hit('Enter', 'KeyE') || pb(0)) choose(); const { x, y, z } = PODIUM; line.forEach((q, i) => { const s = i === choice; q.root.position.z = damp(q.root.position.z, z + (s ? .7 : 0), 7, dt); if (s) poseFight(q, { state: 'idle', x: q.root.position.x, y, z: q.root.position.z, fx: .3, fz: 1, mx: 0, side: 0, t: 0 }, dt); else { poseRoam(q, 0, dt); q.root.rotation.y = 0; q.yaw = 0; } }); cam.position.set(x + Math.sin(T * .3) * .25, y + 1.4, z + 1.2 + line.length * 1.02 * Math.max(1, 1.68 / cam.aspect)); cam.lookAt(x, y + .72, z); lens(42); shadows(x, y, z, 12); key.position.set(x + 1, y + 3, z + 4.5); key.intensity = 14; }
  else if (mode === 'play') play(dt); else if (mode === 'ending') endStep(dt);
  if (!overlay) { cast(dt); if (mode !== 'ending') strollers(dt); if (mode === 'select') for (const p of people.p) if (hyp(p.x - PODIUM.x, p.z - PODIUM.z - 4) < 15) p.on = false; people.update(dt, T, p => { const dx = p.x - cam.position.x, dy = p.y - cam.position.y, dz = p.z - cam.position.z, d = hyp(dx, dy, dz), f = dx * camDir.x + dy * camDir.y + dz * camDir.z; return d < 9 || d < 115 && f > d * .45; }); }
  interiors.update(mode === 'play' ? r.p : { x: 1e5, z: 0 });
  sun.shadow.autoUpdate = false; if (mode !== 'play' || (tickN = !tickN)) sun.shadow.needsUpdate = true; // shadows refresh every other frame
  updateFx(dt); world.update(dt, T, cam); pressed.clear();
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); if (window.__hold || sideways()) return; update(dt); composer.render();
  frames++; if (document.visibilityState === 'visible' && raw < .5 && raw > .0215) slowFrames++; if (frames > 90) { if (slowFrames > 45 && quality > 0) { quality--; resize(); if (bumps) bumps = 2; } else if (slowFrames < 3 && quality < (PHONE ? 3 : 4) && bumps < 2) { bumps++; quality++; resize(); } frames = slowFrames = 0; }
}
if (import.meta.env.DEV) window.__lk = { get s() { return { mode, r, look, hero, save, job, scrap, near, quality, T, npcs, me, cam, world, toys, rooms, interiors, people, scene, overlay }; }, info: () => renderer.info, put, begin: id => begin([...PLAYERS, ...OPPONENTS].find(p => p.id === id)), level: q => { quality = q; resize(); }, job: id => { if (job) endJob(); startJob(BY[id]); }, night, ending, press: k => pressed.add(k), down, adv: (s, keys = [], each) => { for (let t = 0, n = 0; t < s; t += 1 / 60, n++) { keys.forEach(k => { down.add(k); if (n === 0) pressed.add(k); }); each?.(n); update(1 / 60); } keys.forEach(k => down.delete(k)); composer.render(); }, render: () => composer.render() };
boot().catch(e => { console.error(e); $('#loadmsg').textContent = 'It\'s gone wrong: ' + e.message; });
