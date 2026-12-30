import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cutaway } from './world.js';

const COL = ['#c4121f', '#1746b0', '#15161a', '#e8e6df', '#2f5d46', '#d98e2b', '#6a4a8c', '#c4121f', '#1746b0', '#8a8f98', '#ff8fc0'], SKIN = ['#f0c4a4', '#e0a07c', '#a86f4a', '#6e4630', '#e9b896', '#c98d63'], HAIR = ['#20140d', '#5b4030', '#b98a45', '#8b857d', '#7a2f14', '#111'];
// Cheap little people: shoppers in the street and the crowd round a fight.
export class People {
  constructor(scene, n) {
    this.n = n; this.p = Array.from({ length: n }, () => ({ x: 0, z: 0, r: 0, sp: 0, ph: Math.random() * 7, s: .92 + Math.random() * .16, cheer: 0, on: false }));
    const mk = (g, cols) => { const m = new THREE.InstancedMesh(g, cutaway(new THREE.MeshStandardMaterial({ roughness: .85 })), n); for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(cols[Math.random() * cols.length | 0])); m.frustumCulled = false; m.castShadow = true; scene.add(m); return m; };
    const cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 9);
    this.body = mk(mergeGeometries([cyl(.2, .165, .5).scale(1, 1, .66).translate(0, 1.2, 0), new THREE.SphereGeometry(.2, 10, 6).scale(1, .5, .66).translate(0, 1.44, 0)]), COL);
    this.head = mk(mergeGeometries([new THREE.SphereGeometry(.115, 12, 9).scale(.95, 1.15, 1).translate(0, 1.68, 0), cyl(.05, .06, .12).translate(0, 1.53, 0)]), SKIN);
    this.hair = mk(new THREE.SphereGeometry(.124, 12, 7, 0, 7, 0, 1.7).rotateX(-.35).scale(.98, 1.12, 1.03).translate(0, 1.69, -.005), HAIR);
    this.legs = [mk(cyl(.085, .06, .92).translate(0, -.46, 0), ['#1c2233', '#2b2b30', '#3d4a63', '#15161a']), null]; this.legs[1] = mk(this.legs[0].geometry, ['#1c2233', '#2b2b30', '#3d4a63', '#15161a']);
    this.arms = [mk(cyl(.055, .045, .56).translate(0, -.27, 0), COL), mk(cyl(.055, .045, .56).translate(0, -.27, 0), COL)];
    for (let i = 0; i < n; i++) { const c = new THREE.Color(); this.legs[0].getColorAt(i, c); this.legs[1].setColorAt(i, c); this.body.getColorAt(i, c); this.arms.forEach(a => a.setColorAt(i, c)); }
    this.o = new THREE.Object3D(); this.k = new THREE.Object3D(); this.o.add(this.k); this.all = [this.body, this.head, this.hair, ...this.legs, ...this.arms];
  }
  update(dt, t) {
    const { o, k } = this;
    this.p.forEach((p, i) => {
      const w = p.sp > 0, a = w ? Math.sin(t * 7 * p.sp / 1.4 + p.ph) * .5 : 0, hop = p.cheer ? Math.abs(Math.sin(t * (5 + p.cheer * 3) + p.ph)) * .16 * p.cheer : w ? Math.abs(a) * .05 : 0;
      o.position.set(p.x, p.on ? hop : -50, p.z); o.rotation.set(0, p.r, 0); o.scale.setScalar(p.on ? p.s : .0001);
      const put = (m, x, y, z, rx, rz = 0) => { k.position.set(x, y, z); k.rotation.set(rx, 0, rz); o.updateMatrixWorld(true); m.setMatrixAt(i, k.matrixWorld); };
      put(this.body, 0, 0, 0, 0); this.head.setMatrixAt(i, k.matrixWorld); this.hair.setMatrixAt(i, k.matrixWorld);
      put(this.legs[0], .09, .95, 0, a); put(this.legs[1], -.09, .95, 0, -a);
      const up = p.cheer ? -2.4 - Math.sin(t * 6 + p.ph) * .4 * p.cheer : 0, one = p.ph > 3.5;
      put(this.arms[0], .235, 1.42, 0, p.cheer ? up : -a, .12); put(this.arms[1], -.235, 1.42, 0, p.cheer ? (one ? up : -1.5) : a, -.12);
    });
    this.all.forEach(m => m.instanceMatrix.needsUpdate = true);
  }
}
