import * as THREE from 'three';
import { cutaway } from './world.js';
import { sculptPeople } from './fighter.js';

const COL = ['#8f1a22', '#1f3f80', '#1b1d22', '#cfcbc0', '#2f4d3e', '#a8772f', '#4b3a5e', '#5d6168', '#3a3f4a', '#7a8088', '#b4707f', '#5b4a3a'], SKIN = ['#e6b799', '#d99c7a', '#9c6547', '#5e3d2b', '#deae90', '#bd865c'], HAIR = ['#20140d', '#4b3426', '#a67c40', '#8b857d', '#6d2c16', '#121010'], LEGS = ['#1c2436', '#26272c', '#364560', '#17181c', '#5a5348'], SHOES = ['#d9d6cf', '#1a1918', '#4a3222'];
const M = { build: 1, skin: '#fff', legs: 'jeans', shoe: '#fff' };
// Four body types share the street, each drawn in one go: shoppers, and the crowd round a fight.
const TYPES = [{ ...M, hair: 'short', top: 'jacket' }, { ...M, build: .88, female: 1, hair: 'waves', top: 'jacket', legs: 'skinny' }, { ...M, build: 1.12, fat: .5, hair: 'crop', top: 'tee' }, { ...M, build: .9, female: 1, hair: 'fringe', top: 'knit', legs: 'skinny' }];
const EMPTY = new THREE.BufferGeometry(); EMPTY.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); EMPTY.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));

export class People {
  constructor(scene, n) {
    this.n = n; this.p = Array.from({ length: n }, () => ({ x: 0, z: 0, r: 0, sp: 0, ph: Math.random() * 7, s: .92 + Math.random() * .14, cheer: 0, on: false }));
    const pick = a => new THREE.Color(a[Math.random() * a.length | 0]), mat = r => cutaway(new THREE.MeshStandardMaterial({ roughness: r })), cloth = mat(.92), skin = mat(.6), hair = mat(.55);
    this.groups = TYPES.map((look, g) => {
      const c = Math.ceil((n - g) / TYPES.length), mk = m => { const q = new THREE.InstancedMesh(EMPTY, m, c); q.frustumCulled = false; q.castShadow = true; q.receiveShadow = true; scene.add(q); return q; };
      const G = { body: mk(cloth), hips: mk(cloth), head: mk(skin), hair: mk(hair), leg: [mk(cloth), mk(cloth)], foot: [mk(cloth), mk(cloth)], arm: [mk(cloth), mk(cloth)], hand: [mk(skin), mk(skin)] };
      const [w0, w1] = [new THREE.Color('#fff'), G]; for (const m of Object.values(w1).flat()) m.setColorAt(0, w0); // whoever is in view is packed in from slot 0, clothes and all
      G.wear = Array.from({ length: c }, () => ({ top: pick(COL), leg: pick(LEGS), sk: pick(SKIN), sh: pick(SHOES), hr: pick(HAIR) })); G.is = [[G.body, 'top'], ...G.arm.map(m => [m, 'top']), [G.hips, 'leg'], ...G.leg.map(m => [m, 'leg']), ...G.foot.map(m => [m, 'sh']), [G.head, 'sk'], ...G.hand.map(m => [m, 'sk']), [G.hair, 'hr']];
      sculptPeople(look, 2.9).then(r => {
        const geo = (p, flip) => { const b = new THREE.BufferGeometry(), pos = p.pos.slice(), nor = p.nor.slice(), idx = p.idx.slice(); if (flip) { for (let i = 0; i < pos.length; i += 3) { pos[i] *= -1; nor[i] *= -1; } for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } } b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); b.setIndex(new THREE.BufferAttribute(idx, 1)); return b; };
        for (const k of ['body', 'hips', 'head', 'hair']) G[k].geometry = geo(r[k]); for (const k of ['leg', 'foot', 'arm', 'hand']) { G[k][0].geometry = geo(r[k]); G[k][1].geometry = geo(r[k], true); }
      });
      for (const m of [G.hair, G.hips, ...G.arm, ...G.hand, ...G.foot]) m.castShadow = false; G.all = G.is.map(q => q[0]); G.sw = look.female ? .15 : .178; return G;
    });
    this.all = this.groups.flatMap(G => G.all); this.o = new THREE.Object3D(); this.k = new THREE.Object3D(); this.o.add(this.k);
  }
  update(dt, t, seen = () => true) {
    const { o, k } = this, T = TYPES.length; for (const G of this.groups) G.n = 0;
    this.p.forEach((p, n) => {
      if (!p.on || !seen(p)) return; const G = this.groups[n % T], W = G.wear[n / T | 0], i = G.n++; for (const [m, c] of G.is) m.setColorAt(i, W[c]);
      const w = p.sp > 0, a = w ? Math.sin(t * 7 * p.sp / 1.4 + p.ph) * .5 : 0, hop = p.cheer ? Math.abs(Math.sin(t * (5 + p.cheer * 3) + p.ph)) * .16 * p.cheer : w ? Math.abs(a) * .05 - .02 : 0;
      o.position.set(p.x, hop + (p.y || 0), p.z); o.rotation.set(0, p.r, 0); o.scale.setScalar(p.s);
      const put = (ms, x, y, z, rx, rz = 0) => { k.position.set(x, y, z); k.rotation.set(rx, 0, rz); o.updateMatrixWorld(true); for (const m of ms) m.setMatrixAt(i, k.matrixWorld); };
      put([G.body, G.hips, G.head, G.hair], 0, 0, 0, 0);
      put([G.leg[0], G.foot[0]], .09, .93, 0, a); put([G.leg[1], G.foot[1]], -.09, .93, 0, -a);
      const up = p.cheer ? -2.4 - Math.sin(t * 6 + p.ph) * .4 * p.cheer : 0, one = p.ph > 3.5;
      put([G.arm[0], G.hand[0]], G.sw, 1.438, 0, p.cheer ? up : -a, .1); put([G.arm[1], G.hand[1]], -G.sw, 1.438, 0, p.cheer ? (one ? up : -1.5) : a, -.1);
    });
    for (const G of this.groups) for (const m of G.all) { m.count = G.n; m.visible = G.n > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }
}
