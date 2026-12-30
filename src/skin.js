import * as THREE from 'three';
import { faceOf } from './sculpt.js';

// Surface types: what the light does, and the fine relief drawn procedurally in the shader.
const KIND = { plain: 0, skin: 1, cotton: 2, denim: 3, knit: 4, leather: 5, hair: 6, nylon: 7, sequin: 8, fleece: 9, copper: 10, tweed: 11, silk: 12, scale: 13 };
const ROUGH = { plain: .7, skin: .52, cotton: .9, denim: .88, knit: .95, leather: .42, hair: .46, nylon: .5, sequin: .3, fleece: 1, copper: .44, tweed: 1, silk: .38, scale: .5 };

const HEAD = `
varying vec3 vBind; varying vec3 vShade; uniform vec3 uTone; uniform vec4 uEye; uniform float uGrain;
float sh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float sn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(sh(i),sh(i+vec3(1,0,0)),f.x),mix(sh(i+vec3(0,1,0)),sh(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh(i+vec3(0,0,1)),sh(i+vec3(1,0,1)),f.x),mix(sh(i+vec3(0,1,1)),sh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vis(float freq){ return 1.-smoothstep(.18,.6,length(fwidth(vBind))*freq); }
float relief(vec3 p){
#if KIND==1
  return (sn(p*900.)*.6+sn(p*380.)*.5)*.00016*vis(500.);
#elif KIND==2
  return ((sin(p.x*2600.)*sin(p.y*2600.))*.00007*vis(420.)+sn(p*95.)*.0007*vis(95.));
#elif KIND==3
  return (sin((p.x+p.y+p.z)*2300.)*.0001*vis(366.)+sn(p*130.)*.0006*vis(130.));
#elif KIND==4
  { float a=p.x*150.+p.z*110.; return (abs(sin(a))*.0012+abs(sin(p.y*320.+step(0.,sin(a))*1.57))*.0005)*vis(60.); }
#elif KIND==5
  return (sn(p*330.)*.00035+sn(p*110.)*.0005)*vis(330.);
#elif KIND==6
  return (sn(vec3(atan(p.x,p.z+.02)*46.,p.y*9.,1.)*vec3(1.,1.,1.))*.0016+sn(vec3(p.x*620.,p.y*22.,p.z*620.))*.0009*vis(620.))*vis(120.);
#elif KIND==7
  return sn(p*vec3(60.,95.,60.))*.0009*vis(95.);
#elif KIND==9
  return (sn(p*210.)*.003+sn(p*480.)*.0014*vis(480.))*vis(210.);
#elif KIND==10
  return (sn(p*150.)*.0009+sn(p*45.)*.0012)*vis(150.);
#elif KIND==11
  return (sin((p.x+p.y)*1500.)*sin((p.x-p.y+p.z)*1500.)*.00022*vis(240.)+sn(p*400.)*.0004*vis(400.));
#elif KIND==12
  return sn(p*vec3(40.,14.,40.))*.0016*vis(40.);
#elif KIND==13
  return sn(p*200.)*.0011*vis(200.);
#else
  return 0.;
#endif
}
#ifdef PAINT
uniform sampler2D uPaint;
vec4 paint(vec2 uv,vec2 c){ return textureGrad(uPaint,uv,dFdx(c),dFdy(c)); }
#endif
`;
const COLOUR = `
  float ao=vShade.x; vec3 bp=vBind;
#ifdef FACE
  { vec3 q=bp-vec3(0.,1.545,.005); vec2 uv=vec2(q.x/.2+.5,(q.y+.02)/.29); vec3 t=texture2D(uPaint,uv).rgb; diffuseColor.rgb=mix(uTone,t,smoothstep(.005,.04,q.z)); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*uGrainCol,vShade.y); }
#elif defined(PAINT)
  { vec2 c=vec2((bp.x/1.36+.5)*.5,(bp.y-.62)/1.02); vec2 uv=c+vec2(bp.z<-.012?.5:0.,0.); diffuseColor.rgb=paint(uv,c).rgb; }
#endif
#if KIND==1
  diffuseColor.rgb*=.94+.12*sn(bp*38.); diffuseColor.r*=1.+.05*(sn(bp*90.)-.5);
  diffuseColor.rgb*=mix(vec3(.62,.44,.40),vec3(1.),smoothstep(.35,.95,ao));
#else
  diffuseColor.rgb*=mix(.42,1.,smoothstep(.35,.98,ao));
#endif
#if KIND==3
  diffuseColor.rgb*=.86+.3*sn(bp*vec3(40.,16.,40.)); diffuseColor.rgb*=1.+.16*sin((bp.x+bp.y+bp.z)*2300.)*vis(366.); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.03,.35*smoothstep(.45,.75,sn(bp*7.)));
#elif KIND==6
  { float s=sn(vec3(bp.x*420.,bp.y*16.,bp.z*420.)); float l=sn(vec3(atan(bp.x,bp.z+.02)*24.,bp.y*7.,4.)); diffuseColor.rgb*=.5+.62*l+.38*s; }
#elif KIND==10
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.20,.11),.55*smoothstep(.58,.8,sn(bp*26.)))*(.8+.4*sn(bp*70.));
#elif KIND==11
  diffuseColor.rgb*=.72+.5*sn(bp*420.)*(.6+.4*sn(bp*130.)); diffuseColor.rgb*=1.-.35*smoothstep(.93,1.,abs(sin(bp.x*75.)))-.3*smoothstep(.93,1.,abs(sin(bp.z*75.)));
#elif KIND==2||KIND==4||KIND==9
  diffuseColor.rgb*=.92+.14*sn(bp*55.);
#endif
`;
export function material(kind, colour, o = {}) {
  const c = new THREE.Color(colour);
  const m = new THREE.MeshStandardMaterial({ color: o.paint && o.face ? '#fff' : c, roughness: o.rough ?? ROUGH[kind], metalness: o.metal ?? (kind === 'copper' ? .62 : kind === 'sequin' ? .6 : 0) });
  if (o.ghost) { m.transparent = true; m.opacity = .66; m.emissive = c.clone(); m.emissiveIntensity = .3; }
  const defs = [`#define KIND ${KIND[kind]}`, o.paint ? '#define PAINT' : '', o.face ? '#define FACE\nuniform vec3 uGrainCol;' : ''].join('\n'), P = o.face || {};
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTone: { value: c }, uEye: { value: new THREE.Vector4(P.ex || 0, P.ey || 0, .0135, .0075 * (P.eye || 1)) }, uGrain: { value: 1 }, uGrainCol: { value: new THREE.Color(o.shave || '#b9b1ae') } }); if (o.paint) s.uniforms.uPaint = { value: o.paint };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 shade; varying vec3 vBind; varying vec3 vShade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind=position; vShade=shade;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + defs + HEAD).replace('#include <map_fragment>', COLOUR)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      #ifdef FACE
        { vec3 q=vBind-vec3(0.,1.545,.005); vec2 e=(vec2(abs(q.x),q.y)-uEye.xy)/uEye.zw; if(q.z>.04) roughnessFactor=mix(.07,roughnessFactor,smoothstep(.75,1.,length(e))); roughnessFactor*=1.-.22*smoothstep(.05,.09,q.z)*smoothstep(.035,.0,abs(q.x)); }
      #endif
      #if KIND==1
        roughnessFactor*=.86+.3*sn(vBind*160.);
      #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hh=relief(vBind); vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec3 r1=cross(py,normal), r2=cross(normal,px); float det=dot(px,r1); vec3 g=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2); normal=normalize(abs(det)*normal-g); }
      #if KIND==8
      { vec3 cell=floor(vBind*210.); vec3 j=vec3(sh(cell),sh(cell+7.),sh(cell+13.))-.5; normal=normalize(normal+j*.85*vis(120.)); }
      #endif`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #if KIND==2||KIND==3||KIND==4||KIND==9||KIND==11
        { float nv=1.-abs(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=(diffuseColor.rgb*.5+.02)*nv*nv*nv*.45; } // the soft edge of light on cloth
      #endif
      #if KIND==1
        { float nv=1.-abs(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=diffuseColor.rgb*vec3(.075,.022,.014)*(1.+1.6*nv*nv); }
      #endif`);
  };
  m.customProgramCacheKey = () => kind + (o.paint ? 'p' : '') + (o.face ? 'f' : '');
  return m;
}

const rnd = s => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };
const hex = (c, f = 1, a) => { const k = new THREE.Color(c); const v = [k.r, k.g, k.b]; const q = new THREE.Color(...v); q.multiplyScalar(f); return a === undefined ? '#' + q.getHexString() : `rgba(${(Math.min(1, q.r) ** .4545 * 255) | 0},${(Math.min(1, q.g) ** .4545 * 255) | 0},${(Math.min(1, q.b) ** .4545 * 255) | 0},${a})`; };
const texture = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// Paints the face in metres, straight on: skin tone, eyes, brows, lips, stubble, make-up and wrinkles.
export function paintFace(L) {
  const P = faceOf(L), S = 5120, c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(.29 * S); const g = c.getContext('2d'), R = rnd(L.skin.charCodeAt(3) * 97 + (L.hair || '').length * 31 + 5);
  g.setTransform(S, 0, 0, -S, 512, c.height - .02 * S); g.lineCap = g.lineJoin = 'round'; g.fillStyle = L.skin; g.fillRect(-.1, -.02, .2, .29);
  const blob = (x, y, r, col, a, sy = 1) => { g.save(); g.translate(x, y); g.scale(1, sy); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, hex(col, 1, a)); q.addColorStop(1, hex(col, 1, 0)); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); g.restore(); };
  const both = f => { f(1); g.save(); g.scale(-1, 1); f(-1); g.restore(); }, line = (w, col, a, ...p) => { g.strokeStyle = hex(col, 1, a); g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); p.length === 6 ? g.quadraticCurveTo(p[2], p[3], p[4], p[5]) : g.lineTo(p[2], p[3]); g.stroke(); };
  const warm = L.goblin ? '#5c7a24' : L.ghost ? '#8fc0c4' : L.bird ? '#3e7a6c' : '#c4483a', dark = L.goblin ? '#2f3d12' : L.ghost ? '#4d7478' : '#5a2a1e';
  if (!L.bird) {
    for (let i = 0; i < 420; i++) blob((R() - .5) * .18, R() * .24, .002 + R() * .006, R() < .5 ? warm : dark, .035);
    both(() => { blob(.042, .098, .03, warm, L.female ? .34 : .24); blob(P.ex, P.ey - .012, .017, dark, .2 + P.age * .2, .6); blob(P.ex, P.ey + .006, .022, dark, .22, .6); }); blob(0, .102, .018, warm, .28); blob(0, .038, .02, warm, .14); blob(0, .19, .05, '#fff2dc', .10);
  }
  const E = P.eye, top = P.ey + .0105 * E * (1 - (P.lid || 0) * .45), smoky = L.smoky || 0;
  if (smoky) both(() => { blob(P.ex + .002, P.ey + .002, .026, '#0a0708', .95 * smoky, .62); blob(P.ex + .002, P.ey + .001, .02, '#0a0708', .9 * smoky, .6); });
  if (!L.bird) both(s => { // eyes
    const almond = () => { g.beginPath(); g.moveTo(P.ex - .0135, P.ey - .0022); g.quadraticCurveTo(P.ex - .003, top + .0042, P.ex + .0145, P.ey + .0012); g.quadraticCurveTo(P.ex + .003, P.ey - .0105 * E, P.ex - .0135, P.ey - .0022); };
    g.save(); almond(); g.clip(); g.fillStyle = L.goblin ? '#f3df4e' : L.ghost ? '#d9ffff' : '#ece6df'; g.fillRect(P.ex - .02, P.ey - .02, .04, .04); blob(P.ex - .0135, P.ey - .002, .005, '#c0605a', .5); const ix = P.ex - .0004 * s, iy = P.ey + .0004, ir = .0061; const q = g.createRadialGradient(ix, iy, .001, ix, iy, ir), col = L.eyes || '#5f7d8c'; q.addColorStop(0, hex(col, .55)); q.addColorStop(.6, hex(col, 1.25)); q.addColorStop(.86, hex(col, .8)); q.addColorStop(1, '#17120f'); g.fillStyle = q; g.beginPath(); g.arc(ix, iy, ir, 0, 7); g.fill();
    for (let i = 0; i < 26; i++) { const a = i * .2417, r1 = .0026, r2 = .0052; line(.0002, '#fff', .16, ix + Math.cos(a) * r1, iy + Math.sin(a) * r1, ix + Math.cos(a) * r2, iy + Math.sin(a) * r2); }
    g.fillStyle = '#060505'; g.beginPath(); if (L.goblin) g.ellipse(ix, iy, .0011, .0045, 0, 0, 7); else g.arc(ix, iy, .0026, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.36)'; g.beginPath(); g.moveTo(P.ex - .016, P.ey - .001); g.quadraticCurveTo(P.ex - .003, top + .0012, P.ex + .017, P.ey + .001); g.lineTo(P.ex + .017, P.ey + .02); g.lineTo(P.ex - .016, P.ey + .02); g.fill(); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(ix + .0018 * s, iy + .0021, .0009, 0, 7); g.fill(); g.restore();
    const lash = L.female ? 1 : .55, lw = .0009 + lash * .0009 + smoky * .0014; line(lw, L.female ? '#0b0807' : dark, .95, P.ex - .0137, P.ey - .002, P.ex - .003, top + .0045, P.ex + .015 + (L.female ? .0025 : 0), P.ey + .0014 + (L.female ? .0018 : 0)); line(.0006 + smoky * .0014, smoky ? '#0b0807' : dark, smoky ? .95 : .55, P.ex - .0125, P.ey - .0032, P.ex + .003, P.ey - .0108 * E, P.ex + .0145, P.ey + .0006);
    if (L.female) for (let i = 0; i < 13; i++) { const t = i / 12, x = P.ex - .009 + t * .024, y = P.ey + .0046 * E * Math.sin(.35 + t * 2.2) + .0012; line(.00055, '#0b0807', .95, x, y, x + (t - .3) * .0022, y + .0024, x + (t - .25) * .0056, y + .0042); }
    line(.0007, dark, .5, P.ex - .0125, P.ey + .0032, P.ex - .002, top + .0088, P.ex + .0165, P.ey + .0042); // lid crease
    // brows, hair by hair
    const sc = P.scowl ?? .5, bc = L.browCol || L.hairCol || dark; for (let i = 0; i < (L.female ? 130 : 260) * (.5 + P.brows * .5); i++) { const t = R(), x = P.ex - .02 + t * .04, y = P.brow - .0025 * sc * (1 - t) + Math.sin(t * 2.5 + .25) * .0042 + (R() - .5) * .0052 * P.brows * (1 - t * .55) - t * .001; line(.00045 + R() * .0003, bc, L.browA ?? (.55 + R() * .4), x, y, x + .0032 + R() * .002, y + .0016 * (1 - t * 1.7)); }
  });
  if (!L.bird && !L.goblin) { // mouth
    const m = P.mouth, lc = L.lipCol || (L.ghost ? '#7fa9ad' : '#a34a42'), k = P.lips, a = L.lipCol ? .92 : .5; g.fillStyle = hex(lc, .86, a); g.beginPath(); g.moveTo(-.0245, m); g.quadraticCurveTo(-.012, m + .0085 * k, -.0045, m + .0098 * k); g.quadraticCurveTo(0, m + .0068 * k, .0045, m + .0098 * k); g.quadraticCurveTo(.012, m + .0085 * k, .0245, m); g.quadraticCurveTo(0, m - .0018, -.0245, m); g.fill();
    g.fillStyle = hex(lc, 1.12, a); g.beginPath(); g.moveTo(-.0238, m - .0004); g.quadraticCurveTo(0, m - .0195 * k, .0238, m - .0004); g.quadraticCurveTo(0, m - .0025, -.0238, m - .0004); g.fill(); blob(0, m - .0062 * k, .007, '#ffe9df', .22, .4); line(.0011, '#2c0f0c', .9, -.0248, m + .0003, 0, m - .0016, .0248, m + .0003); both(() => blob(.0255, m, .004, dark, .5)); blob(0, m - .0165, .013, dark, .28, .4); line(.0007, dark, .16, -.0025, .09, -.0036, m + .011); line(.0007, dark, .16, .0025, .09, .0036, m + .011);
    both(() => { line(.0011, dark, .16 + P.age * .32, .0165, .096, .027, .086, .03, .066); });
  }
  if (L.goblin) { g.fillStyle = '#2a0d10'; g.beginPath(); g.ellipse(0, .058, .03, .009, 0, 0, 7); g.fill(); line(.003, '#c26a72', .9, -.026, .0625, 0, .066, .026, .0625); line(.003, '#c26a72', .9, -.024, .053, 0, .0495, .024, .053); both(() => { for (let i = 0; i < 6; i++) blob(.02 + R() * .05, .05 + R() * .14, .004, '#3c4f14', .6); }); }
  if (P.age > .2) { const a = P.age * .42; for (let i = 0; i < 4; i++) line(.0009, dark, a * .75, -.036, .176 + i * .0085, 0, .1805 + i * .0085 + (i % 2) * .001, .036, .176 + i * .0085); both(() => { for (let i = -1; i < 3; i++) line(.0007, dark, a, P.ex + .0185, P.ey - i * .002, P.ex + .024, P.ey - .001 - i * .0036, P.ex + .031, P.ey + .002 - i * .0065); line(.0009, dark, a, P.ex - .012, P.ey - .0115, P.ex + .002, P.ey - .0185, P.ex + .015, P.ey - .0105); line(.001, dark, a * .8, .0275, .058, .033, .05, .031, .04); }); }
  if ((P.scowl ?? .5) > .6) both(() => line(.0011, dark, .42, .0048, P.brow - .006, .0068, P.brow + .002, .0052, P.brow + .01));
  if (L.stubble) { const bc = L.beardCol || L.hairCol; for (let i = 0; i < 15000; i++) { const x = (R() - .5) * .19, y = R() * .125, ax = Math.abs(x), edge = .064 + ax * .62 + (ax > .058 ? (ax - .058) * 2.4 : 0), lip = Math.hypot(x / .029, (y - P.mouth) / .0135), tash = ax < .031 && y < .09 && y > .072; if (!(y < edge || tash) || lip < 1 || y > .088 && ax < .05) continue; g.fillStyle = hex(bc, .7, L.stubble * (.3 + R() * .5) * Math.min(1, (edge - y) * 90 + (tash ? .8 : 0))); g.fillRect(x, y, .00042, .00042 + L.stubble * .0007); } }
  if (L.freckles) for (let i = 0; i < 130; i++) blob((R() - .5) * .11, .085 + R() * .05, .0011, '#8a4a2a', .5);
  return texture(c);
}

// Paints cloth in metres: the front on the left half, the back on the right.
export function paintCloth(L) {
  const kind = L.paint; if (!kind) return null; const W = 2720, H = 1020, S = 1000, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), tr = L.trim || '#fff';
  g.fillStyle = L.topCol; g.fillRect(0, 0, W, H); const rel = col => col;
  for (const side of [0, 1]) {
    const cx = side ? 2040 : 680; g.save(); g.beginPath(); g.rect(side * 1360, 0, 1360, H); g.clip(); g.setTransform(S, 0, 0, -S, cx, H + 620); const seam = (w, a, ...p) => { g.strokeStyle = `rgba(0,0,0,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    const text = (t, x, y, h, col) => { g.save(); g.translate(x, y); g.scale(side ? -1 : 1, -1); g.font = `${h}px Anton, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.font = `100px Anton, Impact, sans-serif`; g.scale(h / 100, h / 100); g.fillText(t, 0, 0); g.restore(); };
    if (kind === 'kit') { if (side) { text(L.num, 0, 1.24, .26, rel(tr)); text(L.short2 || '', 0, 1.415, .055, rel(tr)); } else { text('SCRAP', 0, 1.27, .075, rel(tr)); g.fillStyle = rel(tr); g.beginPath(); g.arc(.09, 1.39, .02, 0, 7); g.fill(); text(L.num, -.09, 1.385, .045, rel(tr)); } seam(.004, .16, -.19, 1.44, -.15, 1.2, -.16, .9); seam(.004, .16, .19, 1.44, .15, 1.2, .16, .9); }
    if (kind === 'plaid') { const bar = (v, w, col, a, vert) => { g.globalAlpha = a; g.fillStyle = col; vert ? g.fillRect(v - w / 2, .6, w, 1.05) : g.fillRect(-.68, v - w / 2, 1.36, w); g.globalAlpha = 1; }; for (let v = -.7; v < 1.7; v += .078) for (const q of [true, false]) { bar(v, .036, '#1c1c22', .55, q); bar(v + .039, .005, '#fff4d8', .55, q); bar(v + .028, .0035, '#1c1c22', .6, q); } if (!side) { seam(.003, .5, .0, .9, .0, 1.5); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = .003; for (const x of [-.085, .085]) g.strokeRect(x - .042, 1.25, .084, .095); } }
    if (kind === 'denim') { g.lineWidth = .0022; const st = (...p) => { g.setLineDash([.004, .0025]); g.strokeStyle = rel('#d79a4e'); g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); g.setLineDash([]); }; for (const x of [-1, 1]) { st(x * .2, 1.37, x * .02, 1.37); st(x * .2, 1.363, x * .02, 1.363); st(x * .13, 1.36, x * .075, .97); st(x * .06, 1.36, x * .055, .97); if (!side) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x * .098 - .04, 1.27, .08, .09); g.strokeStyle = rel('#d79a4e'); g.strokeRect(x * .098 - .037, 1.273, .074, .084); } } seam(.005, .35, -.2, 1.367, .2, 1.367); }
    if (kind === 'zip') { if (!side) { seam(.008, .6, 0, .9, 0, 1.6); g.setLineDash([.003, .003]); g.strokeStyle = '#b9bcc2'; g.lineWidth = .003; g.beginPath(); g.moveTo(0, .9); g.lineTo(0, 1.6); g.stroke(); g.setLineDash([]); for (const x of [-1, 1]) seam(.006, .5, x * .17, 1.0, x * .1, 1.13); } seam(.004, .3, -.2, 1.4, .2, 1.4); }
    if (kind === 'stripes') for (let y = .85; y < 1.6; y += .056) { g.fillStyle = rel(tr); g.fillRect(-.7, y, 1.4, .026); }
    if (kind === 'print' && !side) { text(L.print, 0, 1.33, .085, rel(tr)); }
    g.restore();
  }
  return texture(c);
}
