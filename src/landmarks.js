import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Hand-made details the map data can't give us.
export function buildLandmarks(scene, world, { cutaway, R, pairs }) {
  const { city } = world, anim = [], gy = (x, z) => world.groundY(x, z);
  const M = (c, o = {}) => cutaway(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o }));
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };

  // ---- Liver Building: four-faced clocks and the birds ----
  const face = document.createElement('canvas'); face.width = face.height = 256;
  {
    const g = face.getContext('2d'); g.translate(128, 128); g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.fill(); g.strokeStyle = '#1c1a18'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 120, 0, 7); g.stroke();
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); g.fillStyle = '#1c1a18'; g.fillRect(-4, -112, 8, 26); g.restore(); }
    const hand = (a, l, w) => { g.save(); g.rotate(a); g.fillRect(-w / 2, -l, w, l + 14); g.restore(); };
    const d = new Date(); hand((d.getHours() % 12 + d.getMinutes() / 60) * Math.PI / 6, 62, 12); hand(d.getMinutes() * Math.PI / 30, 96, 8);
  }
  const ft = new THREE.CanvasTexture(face); ft.colorSpace = THREE.SRGBColorSpace;
  const clockMat = cutaway(new THREE.MeshStandardMaterial({ map: ft, emissiveMap: ft, emissive: '#ffe2ae', emissiveIntensity: 0.9 }));
  for (const b of city.buildings.filter(b => b.m > 58 && b.m < 62 && b.h - b.m > 9 && b.h - b.m < 11 && b.o[0] > -345 && b.o[0] < -230 && b.o[1] < -320 && b.o[1] > -420)) {
    const p = pairs(b.o), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    p.map((q, i) => { const n = p[(i + 1) % p.length]; return { L: Math.hypot(n[0] - q[0], n[1] - q[1]), x: (q[0] + n[0]) / 2, z: (q[1] + n[1]) / 2 }; }).sort((a, c) => c.L - a.L).slice(0, 4).forEach(e => {
      const a = Math.atan2(e.x - cx, e.z - cz), r = Math.hypot(e.x - cx, e.z - cz) + .15;
      const m = add(new THREE.CircleGeometry(3.8, 40), clockMat, cx + Math.sin(a) * r, b.y + (b.m + b.h) / 2, cz + Math.cos(a) * r); m.rotation.y = a;
    });
  }
  const birdMat = M('#5fa394', { roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide });
  const bird = () => {
    const g = new THREE.Group(), G = [];
    G.push(new THREE.SphereGeometry(1, 14, 10).scale(.75, 1.25, .8).rotateX(.35).translate(0, 2.3, 0));
    G.push(new THREE.CylinderGeometry(.24, .42, 1.7, 8).rotateX(.25).translate(0, 3.9, .55));
    G.push(new THREE.SphereGeometry(.42, 10, 8).translate(0, 4.8, .85), new THREE.ConeGeometry(.17, .95, 6).rotateX(Math.PI / 2 + .2).translate(0, 4.75, 1.55));
    G.push(new THREE.ConeGeometry(.5, 1.7, 5).rotateX(-2.2).translate(0, 1.7, -1.2));
    for (const s of [-1, 1]) {
      G.push(new THREE.CylinderGeometry(.09, .12, 1.4, 6).translate(.35 * s, .7, .1));
      for (let i = 0; i < 6; i++) G.push(new THREE.BoxGeometry(.42, 2.2 - i * .16, .07).translate(0, .9, 0).rotateZ(-s * (.35 + i * .21)).translate(s * (.55 + i * .2), 2.8 - i * .05, -.2));
    }
    const merged = mergeGeometries(G.map(q => q.toNonIndexed())); const m = new THREE.Mesh(merged, birdMat); m.castShadow = true; g.add(m); return g;
  };
  // Bella watches the river, Bertie watches the city.
  [[-319.4, -354, -Math.PI / 2 - .4], [-258, -391, Math.PI / 2 - .4]].forEach(([x, z, r]) => { const b = bird(); b.position.set(x, world.topY(x, z), z); b.rotation.y = r; b.scale.setScalar(1.25); scene.add(b); });

  // ---- Wheel ----
  {
    const w = new THREE.Group(); w.position.set(38, 31 + gy(38, 471), 471); w.rotation.y = 0.25; scene.add(w);
    const spin = new THREE.Group(); w.add(spin);
    const white = M('#e9ecf2', { roughness: .4 }), glow = cutaway(new THREE.MeshStandardMaterial({ color: '#111', emissive: '#c02cff', emissiveIntensity: 2.4 }));
    for (const z of [-1.3, 1.3]) { add(new THREE.TorusGeometry(27, .28, 6, 84), white, 0, 0, z, spin); add(new THREE.TorusGeometry(25.6, .1, 5, 84), glow, 0, 0, z, spin); }
    const sp = []; for (let i = 0; i < 28; i++) sp.push(new THREE.CylinderGeometry(.06, .06, 27, 4).translate(0, 13.5, 0).rotateZ(i * Math.PI / 14)); add(mergeGeometries(sp), white, 0, 0, 0, spin);
    const pods = []; const pm = M('#dfe6ee', { roughness: .2, emissive: '#ffd79a', emissiveIntensity: .5 });
    for (let i = 0; i < 28; i++) { const p = add(new THREE.CapsuleGeometry(1, 1, 4, 8), pm, 0, 0, 0, w); pods.push(p); }
    for (const s of [-1, 1]) for (const z of [-3.2, 3.2]) { const leg = add(new THREE.CylinderGeometry(.35, .5, 33, 8).translate(0, -16, 0), white, 0, 0, z, w); leg.rotation.z = s * .38; }
    add(new THREE.CylinderGeometry(1.2, 1.2, 7, 16).rotateX(Math.PI / 2), white, 0, 0, 0, w);
    anim.push((dt, t) => { spin.rotation.z = t * .05; pods.forEach((p, i) => { const a = t * .05 + i * Math.PI / 14; p.position.set(Math.cos(a) * 28.6, Math.sin(a) * 28.6, 0); }); });
  }

  // ---- Royal Albert Dock: the red iron columns ----
  {
    const dock = city.water.map(w => pairs(w.o)).find(p => { const x = p.reduce((s, q) => s + q[0], 0) / p.length, z = p.reduce((s, q) => s + q[1], 0) / p.length; return Math.hypot(x + 78, z - 247) < 70; });
    const cols = [];
    if (dock) dock.forEach((p, i) => {
      const q = dock[(i + 1) % dock.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let d = 3; d < L - 1; d += 5.6) for (const s of [1, -1]) {
        const nx = (q[1] - p[1]) / L * s, nz = -(q[0] - p[0]) / L * s, x = p[0] + (q[0] - p[0]) * d / L, z = p[1] + (q[1] - p[1]) * d / L;
        if (!world.wet(x + nx * 1.5, z + nz * 1.5) && [2, 3, 5, 7].some(k => world.solid(x + nx * k, z + nz * k))) { cols.push([x + nx * .9, z + nz * .9]); break; }
      }
    });
    if (cols.length) {
      const g = mergeGeometries([new THREE.CylinderGeometry(.55, .6, 4.6, 14).translate(0, 2.3, 0), new THREE.CylinderGeometry(.8, .6, .4, 14).translate(0, 4.8, 0), new THREE.CylinderGeometry(.7, .8, .35, 14).translate(0, .17, 0)]);
      const m = new THREE.InstancedMesh(g, M('#b8361f', { roughness: .45 }), cols.length), o = new THREE.Object3D(); cols.forEach(([x, z], i) => { o.position.set(x, gy(x, z), z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.frustumCulled = false; scene.add(m);
    }
  }
  // Pump House chimney
  add(new THREE.CylinderGeometry(1, 1.6, 30, 16), M('#8e4636'), -44, 15 + gy(-44, 82), 82); world.block(-44, 82, 1.6, 30);

  // ---- The two cathedrals, on the ridge at either end of Hope Street ----
  {
    const st = M('#8c5548', { roughness: 1 }), a = new THREE.Group(); a.position.set(1215, 36, 567); a.rotation.y = .3; scene.add(a);
    add(new THREE.BoxGeometry(60, 45, 190), st, 0, 42, 0, a); add(new THREE.BoxGeometry(32, 80, 32), st, 0, 85, 0, a); add(new THREE.CylinderGeometry(13, 16, 14, 8), st, 0, 130, 0, a);
    for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) add(new THREE.ConeGeometry(2.4, 16, 6), st, x, 131, z, a);
    const c = new THREE.Group(); c.position.set(1507, 58, -245); scene.add(c); const wm = M('#d9d6d0');
    add(new THREE.ConeGeometry(48, 34, 16, 1), wm, 0, 27, 0, c); add(new THREE.CylinderGeometry(12, 13, 26, 16), M('#6a7fb0', { emissive: '#4060d0', emissiveIntensity: .5 }), 0, 50, 0, c);
    for (let i = 0; i < 16; i++) { const t = i * Math.PI / 8; add(new THREE.ConeGeometry(.9, 26, 4), wm, Math.cos(t) * 12.5, 75, Math.sin(t) * 12.5, c); const b = add(new THREE.BoxGeometry(1.6, 54, 1.6), wm, Math.cos(t) * 35, 20, Math.sin(t) * 35, c); b.rotation.set(Math.sin(t) * -.75, 0, Math.cos(t) * .75); }
  }

  // ---- A ferry, 'cross the Mersey ----
  {
    const f = new THREE.Group(); scene.add(f);
    const cols = ['#f4f1e8', '#e2432e', '#2456a8', '#f2c12e', '#17181c'];
    add(new THREE.BoxGeometry(11, 4, 44), M('#1b1c22'), 0, 0, 0, f); add(new THREE.BoxGeometry(10, 3.4, 34), M(cols[0]), 0, 3.7, 0, f); add(new THREE.BoxGeometry(8.4, 2.8, 22), M(cols[0], { emissive: '#ffcf8a', emissiveIntensity: .25 }), 0, 6.8, 1, f); add(new THREE.BoxGeometry(7, 2.6, 6), M(cols[0]), 0, 9.4, 7, f); add(new THREE.CylinderGeometry(1.5, 1.7, 6, 12), M(cols[1]), 0, 10, -3, f);
    for (let i = 0; i < 12; i++) { const s = add(new THREE.BoxGeometry(11.2, 1.5, 2), M(cols[i % 5]), 0, .5 + (i % 3), -20 + i * 3.6, f); s.rotation.x = .8; }
    anim.push((dt, t) => { const a = t * .012; f.position.set(-800 + Math.cos(a) * 330, -1.9 + Math.sin(t) * .15, -180 + Math.sin(a) * 520); f.rotation.y = Math.atan2(-Math.sin(a) * 330, Math.cos(a) * 520); f.rotation.z = Math.sin(t * .7) * .02; });
  }

  // ---- Seagulls. Guard your chips. ----
  {
    const body = new THREE.MeshStandardMaterial({ color: '#f5f3ee', side: THREE.DoubleSide, roughness: 1 }), N = 46;
    const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.16, 0, 0, .18, .8, .04, 0, .8, .04, 0, 0, 0, .18, .8, .04, .02], 3)); wing.computeVertexNormals();
    const b = new THREE.InstancedMesh(new THREE.SphereGeometry(.15, 6, 5).scale(.8, .7, 2.2), body, N), l = new THREE.InstancedMesh(wing, body, N), r = new THREE.InstancedMesh(wing, body, N);
    const spots = [[-330, -260], [-78, 247], [-180, 34], [190, -80], [-90, 450], [28, -500], [300, -400]];
    const gulls = Array.from({ length: N }, (_, i) => { const s = spots[i % spots.length]; return { x: s[0], z: s[1], r: 8 + R() * 45, y: gy(s[0], s[1]) + 12 + R() * 30, v: (.12 + R() * .22) * (R() < .5 ? -1 : 1), p: R() * 7 }; });
    const o = new THREE.Object3D(), q = new THREE.Object3D(); o.add(q);
    [b, l, r].forEach(m => { m.frustumCulled = false; scene.add(m); });
    anim.push((dt, t) => { gulls.forEach((g, i) => {
      const a = g.p + t * g.v; o.position.set(g.x + Math.cos(a) * g.r, g.y + Math.sin(t * .6 + g.p) * 2, g.z + Math.sin(a) * g.r); o.rotation.set(0, g.v > 0 ? -a : -a + Math.PI, g.v > 0 ? -.3 : .3); o.updateMatrix(); b.setMatrixAt(i, o.matrix);
      const flap = Math.sin(t * 9 + g.p * 5) * (.5 + .4 * Math.sin(t * .8 + g.p)); q.rotation.set(0, 0, flap); q.scale.set(1, 1, 1); o.updateMatrixWorld(true); l.setMatrixAt(i, q.matrixWorld); q.rotation.set(0, Math.PI, 0); q.rotation.z = flap; o.updateMatrixWorld(true); r.setMatrixAt(i, q.matrixWorld);
    }); b.instanceMatrix.needsUpdate = l.instanceMatrix.needsUpdate = r.instanceMatrix.needsUpdate = true; });
  }
  return { update: (dt, t) => anim.forEach(f => f(dt, t)) };
}

// A lit sign on two posts, used to dress each fight venue.
export function neonSign(text, colour, cutaway) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const g = c.getContext('2d');
  g.fillStyle = '#0b0a10'; g.fillRect(0, 0, 1024, 200); g.strokeStyle = colour; g.lineWidth = 8; g.strokeRect(12, 12, 1000, 176);
  let s = 130; do { g.font = `${s}px Anton, Impact, sans-serif`; s -= 4; } while (g.measureText(text).width > 940);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = colour; g.fillText(text, 512, 106); g.globalAlpha = .55; g.fillStyle = '#fff'; g.fillText(text, 512, 106);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const grp = new THREE.Group(), dark = cutaway(new THREE.MeshStandardMaterial({ color: '#1a1b20', metalness: .5, roughness: .5 }));
  const lit = cutaway(new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: t, emissiveIntensity: 1.35 }));
  const board = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, .25), [dark, dark, dark, dark, lit, lit]); board.position.y = 4.6; grp.add(board);
  for (const x of [-3.2, 3.2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 5.3, 8), dark); p.position.set(x, 2.65, 0); p.castShadow = true; grp.add(p); }
  return grp;
}
