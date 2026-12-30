// Turns the raw OpenStreetMap extract into the compact city file the game loads.
//   refresh raw data:  curl --data-urlencode "data@tools/query.overpassql" https://overpass-api.de/api/interpreter -o data/osm-raw.json
//   refresh heights:   tools/fetch-lidar.sh
//   then:              npm run map
// World space: metres, x = east, z = south, origin near the Strand.
import { readFileSync, writeFileSync } from 'node:fs';
import { readTiff, sampler } from './lidar.mjs';
import { landGrid, roofZones } from './relief.mjs';

const LAT0 = 53.4025, LON0 = -2.9915, KX = 66375, KZ = 111290;
const raw = JSON.parse(readFileSync(new URL('../data/osm-raw.json', import.meta.url)));
const r1 = v => Math.round(v * 10) / 10;
const xy = p => [r1((p.lon - LON0) * KX), r1(-(p.lat - LAT0) * KZ)];
const num = s => { const n = parseFloat(s); return Number.isFinite(n) ? n : undefined; };

function clean(pts) {
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.15) out.push(p);
  }
  while (out.length > 1 && Math.hypot(out[0][0] - out.at(-1)[0], out[0][1] - out.at(-1)[1]) < 0.15) out.pop();
  return out;
}
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
const orient = (r, pos) => (area(r) > 0) === pos ? r : r.slice().reverse();
const centre = r => { const xs = r.map(p => p[0]), zs = r.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; };
function inside([x, z], r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
// Stitch relation member ways into closed rings.
function rings(members, role) {
  const segs = members.filter(m => m.geometry && (m.role || 'outer') === role).map(m => m.geometry.filter(Boolean).map(xy));
  const out = [];
  const eq = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3;
  while (segs.length) {
    let ring = segs.shift();
    for (let guard = 0; guard < 500 && !eq(ring[0], ring.at(-1)); guard++) {
      const i = segs.findIndex(s => eq(s[0], ring.at(-1)) || eq(s.at(-1), ring.at(-1)));
      if (i < 0) break;
      let s = segs.splice(i, 1)[0];
      if (!eq(s[0], ring.at(-1))) s = s.slice().reverse();
      ring = ring.concat(s.slice(1));
    }
    ring = clean(ring);
    if (ring.length > 2) out.push(ring);
  }
  return out;
}
function polys(e) {
  if (e.type === 'way') {
    const r = clean((e.geometry || []).map(xy));
    return r.length > 2 ? [{ o: orient(r, true), h: [] }] : [];
  }
  const inner = rings(e.members || [], 'inner').map(r => orient(r, false));
  return rings(e.members || [], 'outer').map(o => ({ o: orient(o, true), h: inner.filter(i => inside(centre(i), o) || inside(i[0], o)) }));
}

// Heights OSM doesn't know, from general knowledge of the skyline.
const HEIGHT = {
  24611033: 51.5, 6524513: 31, 60261716: 14,
  24611026: 32, 157514651: 21, 157514652: 21, 30200331: 19, 60925835: 36, 30987367: 52, 68577874: 45, 439035510: 18,
  656966991: 20, 656966993: 18, 85413004: 9, 666971930: 30, 31294497: 26, 279397155: 26, 60982687: 18, 5099086: 24,
  85994236: 40, 208576100: 36, 82283307: 26, 80605113: 48, 9077286: 26, 3637474: 27,
};
const STONE = { 24611033: '#d2c9ba', 24611026: '#cfc8b8', 6524513: '#c9c8bf', 60261716: '#cdbf9f', 5099086: '#cdbf9f' };
const BRICK = new Set([157514651, 157514652, 30200331, 85413004, 85994236]);
const hash = n => { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const inBox = ([x, z], a, b, c, d) => x > a && x < b && z > c && z < d;

const SHAPES = new Set(['dome', 'onion', 'pyramidal', 'cone', 'gabled', 'hipped', 'round', 'skillion', 'half-hipped', 'mansard', 'gambrel']);
const els = raw.elements;
const buildings = [], roads = [], water = [], greens = [], piers = [];
for (const e of els) { const t = e.tags || {}; if (t.natural === 'water' || t.waterway === 'dock') for (const p of polys(e)) water.push({ o: p.o.flat(), ...(p.h.length ? { i: p.h.map(r => r.flat()) } : {}) }); }
const coast = els.find(e => e.tags?.natural === 'coastline').geometry.map(xy).filter(p => p[1] > -1600 && p[1] < 1600);
// Measured heights. The two metre nudge is what best lines the survey up with the mapped walls.
const dsm = sampler(readTiff(new URL('../data/lidar/dsm.tif', import.meta.url)), 0, 2), dtm = sampler(readTiff(new URL('../data/lidar/dtm.tif', import.meta.url)), 0, 2);
const land = landGrid(dtm, water, coast), roofY = (x, z) => dsm(x, z) - land.ref; let measured = 0, guessed = 0;
const parts = [];

for (const e of els) {
  const t = e.tags || {};
  if (!t['building:part'] || t['building:part'] === 'no') continue;
  const h = num(t.height) ?? (num(t['building:levels']) ? num(t['building:levels']) * 3.4 : undefined);
  if (!h) continue; // shop units without a height add nothing in 3D
  const m = num(t.min_height) ?? (num(t['building:min_level']) || 0) * 3.4;
  if (h <= m || m > 98 && h === 104) continue; // the Liver Birds themselves are modelled by hand
  for (const p of polys(e)) parts.push({ e, t, p, h, m, a: Math.abs(area(p.o)), c: centre(p.o) });
}

const push = (p, o) => buildings.push({ o: p.o.flat(), ...(p.h.length ? { i: p.h.map(r => r.flat()) } : {}), ...o });
const usedParts = new Set();

for (const e of els) {
  const t = e.tags || {};
  if (!t.building || t.building === 'no' || t.building === 'roof' && !t.name) continue;
  if (t.location === 'underground' || num(t.layer) < 0) continue;
  if (/Wheel Of Liverpool/i.test(t.name || '')) continue; // hand-built landmark
  for (const p of polys(e)) {
    const a = Math.abs(area(p.o)), c = centre(p.o);
    if (a < 6) continue;
    const mine = parts.filter(q => q.e !== e && (inside(q.p.o[0], p.o) || inside(q.c, p.o)));
    const g0 = land.around(p.o); for (const q of mine) q.y = g0;
    const cover = mine.filter(q => q.m < 1.5).reduce((s, q) => s + q.a, 0) / a;
    if (cover > 0.45 && mine.some(q => q.h > 12 || cover > 0.8)) { mine.forEach(q => usedParts.add(q)); continue; }
    const r = hash(e.id);
    let h = HEIGHT[e.id] ?? num(t.height) ?? (num(t['building:levels']) ? num(t['building:levels']) * 3.4 + 1 : undefined);
    if (!h) {
      const base = a < 60 ? 4 : a < 200 ? 11 : a < 700 ? 15 : 17;
      h = base + r * (a < 60 ? 2 : 8);
      if (inBox(c, -260, 330, -720, -240) && a > 200) h += 6; // the commercial district is taller
    }
    const old = inBox(c, -260, 420, -830, -330);
    const l1 = inBox(c, 90, 470, -330, 200);
    let s = BRICK.has(e.id) ? 1 : l1 ? (r < 0.45 ? 2 : r < 0.75 ? 0 : 1) : old ? (r < 0.62 ? 0 : r < 0.86 ? 1 : 2) : (r < 0.55 ? 1 : r < 0.8 ? 2 : 0);
    if (/hotel|office|retail/.test(t.building) && r > 0.5 && !BRICK.has(e.id)) s = 2;
    if (STONE[e.id]) s = 0;
    if (inBox(c, -240, 60, 130, 430)) s = 1; // Royal Albert Dock is all brick
    const shop = (l1 || old || inBox(c, 330, 763, -520, -150)) && a > 70;
    const base = { s, y: g0[0], ...(STONE[e.id] ? { c: STONE[e.id] } : {}), ...(t.name ? { n: t.name } : {}), id: e.id }, shape = SHAPES.has(t['roof:shape']) ? t['roof:shape'] : undefined;
    const relief = HEIGHT[e.id] && mine.length > 5 ? null : roofZones(p, a, roofY, g0, shape);
    if (relief) {
      measured++; for (const z of relief) push(z.p, { ...base, h: r1(z.top - g0[0]), ...(z.r ? { r: z.r, rh: r1(z.rh) } : {}), ...(z.inner?.length ? { q: z.inner } : {}), ...(shop && !STONE[e.id] && z.top - g0[0] > 6 ? { g: 1 } : {}) });
    } else {
      guessed++; h += g0[1] - g0[0]; let k = shape; if (!k && !HEIGHT[e.id] && s !== 2 && p.o.length <= 7 && !p.h.length && a < 500 && h < 22 && a > 60) k = 'hipped';
      push(p, { ...base, h: r1(h), ...(k ? { r: k, rh: num(t['roof:height']) ?? r1(2 + r * 1.6) } : {}), ...(shop && !STONE[e.id] && h > 7 ? { g: 1 } : {}) });
    }
  }
}
for (const q of parts) {
  const t = q.t, own = t.building && !usedParts.has(q);
  if (own) continue; // already emitted as a building
  const k = SHAPES.has(t['roof:shape']) ? t['roof:shape'] : undefined;
  const stone = /^#/.test(t['building:colour'] || '') ? t['building:colour'] : undefined;
  const y = q.y || land.around(q.p.o), up = y[1] - y[0];
  push(q.p, {
    y: y[0], h: r1(q.h + up), ...(q.m ? { m: r1(q.m + up) } : {}), s: q.h - q.m > 9 && q.a > 60 ? 0 : 3,
    ...(k ? { r: k, rh: num(t['roof:height']) ?? r1(Math.min(q.h - q.m, Math.sqrt(q.a) * 0.4)) } : {}),
    ...(t['roof:direction'] && num(t['roof:direction']) !== undefined ? { rd: num(t['roof:direction']) } : {}),
    ...(stone ? { c: stone } : {}), ...(/^#/.test(t['roof:colour'] || '') ? { rc: t['roof:colour'] } : {}),
  });
}

const WIDTH = { trunk: 11, primary: 10, secondary: 9, tertiary: 8, residential: 6.5, unclassified: 6.5, living_street: 6, service: 4, trunk_link: 6, primary_link: 6, pedestrian: 7, footway: 2.6, cycleway: 2.4, path: 2, steps: 3 };
for (const e of els) {
  const t = e.tags || {};
  if (e.type !== 'way' || !e.geometry) continue;
  if (t.highway && WIDTH[t.highway]) {
    if (t.tunnel && t.tunnel !== 'building_passage' || num(t.layer) < 0 || t.indoor === 'yes' || num(t.level) > 0) continue;
    const p = clean(e.geometry.map(xy)); if (p.length < 2) continue;
    const isArea = t.area === 'yes';
    const lanes = num(t.lanes);
    const kind = /footway|path|steps|cycleway/.test(t.highway) ? 2 : t.highway === 'pedestrian' ? 1 : 0, small = t.highway === 'service';
    roads.push({ p: p.flat(), w: num(t.width) > 1.5 && num(t.width) < 30 ? num(t.width) : t.service === 'alley' ? 3 : kind === 0 && lanes ? r1(lanes * 3.2 + (lanes < 2 ? 1 : 0)) : WIDTH[t.highway], k: kind, ...(isArea ? { a: 1 } : {}), ...(t.name ? { n: t.name } : {}), ...(t.oneway === 'yes' ? { o: 1 } : {}), ...(small ? { v: 1 } : {}), ...(lanes > 1 ? { l: lanes } : {}), ...(t.footway === 'crossing' ? { x: 1 } : {}), ...(t.highway === 'steps' ? { st: 1 } : {}) });
  }
  if (t.man_made === 'pier') {
    const p = clean(e.geometry.map(xy)), closed = e.geometry.length > 3 && e.geometry[0].lat === e.geometry.at(-1).lat && e.geometry[0].lon === e.geometry.at(-1).lon;
    piers.push({ p: p.flat(), ...(closed ? { a: 1 } : {}) });
  }
}
for (const e of els) {
  const t = e.tags || {};
  if (/^(park|garden)$/.test(t.leisure || '') || t.landuse === 'grass') for (const p of polys(e)) greens.push({ o: p.o.flat() });
}

const city = { attribution: '© OpenStreetMap contributors (ODbL). Heights © Environment Agency copyright and/or database right (OGL v3)', land: land.head, buildings, roads, water, greens, piers, coast: coast.flat() };
writeFileSync(new URL('../public/city.json', import.meta.url), JSON.stringify(city)); writeFileSync(new URL('../public/land.bin', import.meta.url), Buffer.from(land.bytes().buffer));
console.log('roofs measured', measured, 'guessed', guessed);
console.log(Object.fromEntries(Object.entries(city).map(([k, v]) => [k, v.length])), (JSON.stringify(city).length / 1024 | 0) + ' KB', 'parts used', usedParts.size, 'of', parts.length);
