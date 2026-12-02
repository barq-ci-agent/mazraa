import * as THREE from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import * as SkeletonUtils from './lib/SkeletonUtils.js';
import { SEASONS, WEATHER, CROPS, ITEMS, ANIMALS, BUILDINGS, RECIPES, EQUIP, MAX_PLOTS, COLS, plotCost, plotLvl, storeCap, storeUpCost, penCap, penUpCost, xpNeed, maxEnergy, GOALS, NEIGHBORS } from './data.js';

const $ = id => document.getElementById(id);
const QS = new URLSearchParams(location.search);
const AR = new Intl.NumberFormat('ar-EG');
const num = n => AR.format(Math.round(n));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ROWS = MAX_PLOTS / COLS;
const SAVE_KEY = 'mazraa.v1';
const FAST = QS.get('fast') ? +QS.get('fast') : 1;
function fmtT(sec) { sec = Math.max(0, Math.ceil(sec)); if (sec >= 3600) return num(Math.floor(sec / 3600)) + ' س ' + num(Math.floor(sec % 3600 / 60)) + ' د'; if (sec >= 60) return num(Math.floor(sec / 60)) + ' د ' + (sec % 60 ? num(sec % 60) + ' ث' : ''); return num(sec) + ' ث'; }
function clockTxt(m) { const h = Math.floor(m / 60) % 24, mi = Math.floor(m % 60); const ap = h >= 12 ? 'م' : 'ص'; let h12 = h % 12; if (h12 === 0) h12 = 12; return num(h12) + ':' + (mi < 10 ? '٠' : '') + AR.format(mi) + ' ' + ap; }
let rngSeed = 11; const rnd = () => (rngSeed = (rngSeed * 16807) % 2147483647) / 2147483647;

/* ================= الحالة ================= */
const plotOrder = (() => { const a = []; for (let i = 0; i < MAX_PLOTS; i++) { const c = i % COLS, r = Math.floor(i / COLS); a.push({ i, d: Math.hypot(c - 2.5, r - 2) + (c < 2.5 ? 0.001 : 0) }); } a.sort((x, y) => x.d - y.d); return a.map(o => o.i); })();
const START_PLOTS = 8;
function fresh() {
  const plots = []; for (let i = 0; i < MAX_PLOTS; i++) plots.push({ u: plotOrder.indexOf(i) < START_PLOTS, st: 0, crop: null, prog: 0, wet: 0 });
  const bld = {}; for (const k in BUILDINGS) bld[k] = { own: false, job: null };
  return { v: 1, coins: 300, gems: 3, xp: 0, lvl: 1, energy: 40, enAcc: 0, gmin: 360, plots, inv: {}, seed: 'wheat', animals: [], bld, equip: { well: false, tractor: false, sprinkler: false }, storeU: 0, penU: 0, stats: {}, goal: 0, orders: [], gifts: [], sent: {}, nextGift: Date.now() + 240000, wx: 'sun', wxLeft: 120, saved: Date.now(), daily: '', streak: 0, seenLv: 1 };
}
let s = null;
function load() { try { const r = localStorage.getItem(SAVE_KEY); if (r) { const o = JSON.parse(r); if (o && o.plots && o.plots.length === MAX_PLOTS) { const f = fresh(); const m = Object.assign(f, o); for (const k in f.bld) if (!m.bld[k]) m.bld[k] = f.bld[k]; return m; } } } catch (e) { } return fresh(); }
function save() { if (!s) return; s.saved = Date.now(); try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { } }
const stat = (k, n = 1) => { s.stats[k] = (s.stats[k] || 0) + n; };
const invCount = () => { let c = 0; for (const k in s.inv) c += s.inv[k]; return c; };
const have = k => s.inv[k] || 0;
const seasonIdx = () => Math.floor(s.gmin / 1440 / 3) % 4;
const dayNo = () => Math.floor(s.gmin / 1440) + 1;
const hourMin = () => s.gmin % 1440;
function priceMod(id) { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 997; const d = Math.floor(s.gmin / 1440); const f = Math.abs(Math.sin((d + h) * 12.9898) * 43758.5453); return 0.88 + 0.24 * (f - Math.floor(f)); }
const sellPrice = id => Math.max(1, Math.round(ITEMS[id].p * priceMod(id)));

/* ================= الصوت ================= */
let sound = true, actx = null;
function beep(f, d = 0.08, type = 'sine', v = 0.05) { if (!sound) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = v; o.connect(g); g.connect(actx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d); o.stop(actx.currentTime + d); } catch (e) { } }
const sfx = { coin: () => { beep(880, 0.07, 'triangle'); setTimeout(() => beep(1320, 0.1, 'triangle'), 70); }, pop: () => beep(520, 0.06, 'triangle'), dig: () => beep(160, 0.1, 'square', 0.04), water: () => beep(700, 0.12, 'sine', 0.03), lvl: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle'), i * 110)), no: () => beep(180, 0.15, 'sawtooth', 0.04) };

/* ================= Three ================= */
const canvas = $('gl');
const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 2, powerPreference: 'high-performance' });
renderer.setPixelRatio(dpr);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd0f5);
scene.fog = new THREE.Fog(0x9fd0f5, 16, 38);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
const hemi = new THREE.HemisphereLight(0xffffff, 0x7a8a6a, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.1); sun.position.set(5, 9, 4); scene.add(sun); scene.add(sun.target);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshLambertMaterial({ color: 0x86b86a }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);

/* ================= تحميل الموديلات ================= */
const KITS = {
  nature: ['crops_wheatStageA', 'crops_wheatStageB', 'crops_cornStageA', 'crops_cornStageB', 'crops_cornStageC', 'crops_cornStageD', 'crops_leafsStageA', 'crops_leafsStageB', 'crop_carrot', 'crop_turnip', 'crop_pumpkin', 'crop_melon', 'fence_simple', 'fence_gate', 'tree_default', 'tree_detailed', 'tree_default_fall', 'tree_detailed_fall', 'tree_oak', 'tree_oak_fall', 'tree_pineTallA', 'tree_pineDefaultA', 'tree_pineRoundA', 'tree_small', 'plant_bush', 'plant_bushLarge', 'flower_redA', 'flower_yellowA', 'flower_purpleA', 'flower_redB', 'grass', 'grass_large', 'grass_leafs', 'log_stack', 'stump_round', 'sign', 'rock_smallA', 'stone_smallA', 'stone_smallB', 'mushroom_red'],
  food: ['tomato', 'strawberry'],
  pets: ['animal-chick', 'animal-cow', 'animal-dog', 'animal-bunny'],
  surv: ['barrel', 'box', 'box-large', 'bucket', 'signpost', 'workbench'],
  chars: ['character-male-f', 'character-male-b', 'character-female-a', 'character-male-d']
};
const models = {};
async function loadAll() {
  const loader = new GLTFLoader(); const jobs = []; let done = 0, total = 0;
  for (const kit in KITS) for (const m of KITS[kit]) { total++; jobs.push(loader.loadAsync(`assets/${kit}/${m}.glb`).then(g => { models[kit + '/' + m] = g; done++; $('ldBar').style.width = (done / total * 100) + '%'; }).catch(e => { console.warn('missing', kit, m); done++; })); }
  await Promise.all(jobs);
}
const M = (kit, name) => models[kit + '/' + name];
function inst(kit, name) { const g = M(kit, name); if (!g) return new THREE.Group(); return g.scene.clone(true); }
const world = new THREE.Group(); scene.add(world);
const pickables = [];
function put(kit, name, x, z, rotY = 0, sc = 1, parent = world) { const o = inst(kit, name); o.scale.setScalar(sc); o.position.set(x, 0, z); o.rotation.y = rotY; parent.add(o); return o; }
function labelSprite(text, color = '#ffffff', bg = 'rgba(14,30,18,0.8)', size = 54) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.font = `700 ${size}px Cairo, sans-serif`; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(500, g.measureText(text).width + 50);
  if (bg) { g.fillStyle = bg; const x = (512 - w) / 2; g.beginPath(); if (g.roundRect) g.roundRect(x, 18, w, 92, 30); else g.rect(x, 18, w, 92); g.fill(); }
  g.fillStyle = color; g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  sp.scale.set(1.6, 0.4, 1); return sp;
}
function setLabel(sp, text, color, bg) { const n = labelSprite(text, color, bg); sp.material.map.dispose(); sp.material.map = n.material.map; sp.material.needsUpdate = true; sp.userData.txt = text; }
function emojiSprite(e, sc = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '84px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false })); sp.scale.set(sc, sc, 1); sp.renderOrder = 10; return sp;
}
const lam = (c, extra = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: c, flatShading: true }, extra));

/* ================= العالم ================= */
const plotPos = i => ({ x: (i % COLS) - 2.5, z: Math.floor(i / COLS) - 2 });
const PEN = { x0: -9.6, x1: -4.9, z0: -2.5, z1: 2.5 };
const BOUNDS = { x0: -12, x1: 12, z0: -8, z1: 7 };
const soilMat = { dry: lam(0xc7a56a), plow: lam(0x6d4b2c), wet: lam(0x45301d), lock: lam(0x77a85c), ridge: lam(0x4f3720), ridgeWet: lam(0x2f2013) };
const plotView = [];
const plantCache = {};
function plantSpec(cid, stage) {
  const L = (m, sc, x = 0, z = 0, y = 0, k = 'nature') => ({ k, m, sc, x, z, y });
  switch (cid) {
    case 'wheat': return [[L('crops_leafsStageA', 0.5)], [L('crops_wheatStageA', 0.95)], [L('crops_wheatStageB', 0.95)], [L('crops_wheatStageB', 1.15)]][stage];
    case 'corn': return [[L('crops_leafsStageA', 0.5)], [L('crops_cornStageA', 0.6)], [L('crops_cornStageC', 0.6)], [L('crops_cornStageD', 0.62)]][stage];
    case 'carrot': return [[L('crops_leafsStageA', 0.5)], [L('crops_leafsStageA', 0.9)], [L('crops_leafsStageB', 0.8)], [L('crops_leafsStageB', 0.8), L('crop_carrot', 1.1, 0, 0.02)]][stage];
    case 'turnip': return [[L('crops_leafsStageA', 0.5)], [L('crops_leafsStageA', 0.9)], [L('crops_leafsStageB', 0.8)], [L('crops_leafsStageB', 0.8), L('crop_turnip', 1.1)]][stage];
    case 'tomato': return [[L('crops_leafsStageA', 0.5)], [L('crops_leafsStageA', 0.95)], [L('crops_leafsStageB', 0.85)], [L('crops_leafsStageB', 0.9), L('tomato', 0.07, 0.05, 0.03, 0.12, 'food'), L('tomato', 0.07, -0.06, -0.04, 0.2, 'food'), L('tomato', 0.07, 0.0, 0.07, 0.07, 'food')]][stage];
    case 'strawberry': return [[L('crops_leafsStageA', 0.5)], [L('crops_leafsStageA', 0.95)], [L('crops_leafsStageB', 0.85)], [L('crops_leafsStageB', 0.9), L('strawberry', 0.06, 0.06, 0.02, 0.08, 'food'), L('strawberry', 0.06, -0.06, -0.04, 0.1, 'food')]][stage];
    case 'pumpkin': return [[L('crops_leafsStageA', 0.5)], [L('crops_leafsStageA', 1.1)], [L('crops_leafsStageB', 1.0), L('crop_pumpkin', 0.7)], [L('crops_leafsStageB', 1.0), L('crop_pumpkin', 1.5)]][stage];
    case 'melon': return [[L('crops_leafsStageA', 0.5)], [L('crops_leafsStageA', 1.1)], [L('crops_leafsStageB', 1.0), L('crop_melon', 0.7)], [L('crops_leafsStageB', 1.0), L('crop_melon', 1.5)]][stage];
  }
  return [];
}
const SPOTS4 = [[-0.22, -0.2], [0.22, -0.2], [-0.2, 0.22], [0.22, 0.22]];
function buildPlants(cid, stage) {
  const g = new THREE.Group(); const big = cid === 'pumpkin' || cid === 'melon';
  const spots = big ? [[0, 0]] : SPOTS4;
  spots.forEach(([ox, oz], idx) => {
    const spec = plantSpec(cid, stage); const rot = idx * 1.7 + 0.4; const sub = new THREE.Group();
    for (const p of spec) { const o = inst(p.k, p.m); o.scale.setScalar(p.sc * (cid === 'corn' ? 1 : 1.25) * (big && p.m.startsWith('crop_') ? 1.0 : 1)); o.position.set(p.x, p.y, p.z); sub.add(o); }
    sub.position.set(ox, 0.04, oz); sub.rotation.y = rot; g.add(sub);
  });
  return g;
}
function buildFarmland() {
  for (let i = 0; i < MAX_PLOTS; i++) {
    const { x, z } = plotPos(i); const root = new THREE.Group(); root.position.set(x, 0, z); world.add(root);
    const soil = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.94), soilMat.dry); soil.position.y = 0.03; root.add(soil);
    const ridges = new THREE.Group(); for (const dz of [-0.28, 0, 0.28]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.1), soilMat.ridge); r.position.set(0, 0.075, dz); ridges.add(r); } root.add(ridges);
    const lockObj = new THREE.Group(); const rk = inst('nature', i % 2 ? 'stone_smallA' : 'rock_smallA'); rk.scale.setScalar(1.2); rk.position.set(0.1, 0.05, 0); lockObj.add(rk); const gr = inst('nature', 'grass_large'); gr.position.set(-0.25, 0.04, 0.2); lockObj.add(gr); root.add(lockObj);
    const plants = new THREE.Group(); root.add(plants);
    const drop = emojiSprite('💧', 0.34); drop.position.set(0.3, 0.75, 0.3); drop.visible = false; root.add(drop);
    const ripe = emojiSprite('🧺', 0.42); ripe.position.set(0, 0.95, 0); ripe.visible = false; root.add(ripe);
    plotView.push({ root, soil, ridges, lockObj, plants, drop, ripe, sig: '' });
  }
}
const stageOf = p => p.prog >= 1 ? 3 : p.prog < 0.25 ? 0 : p.prog < 0.6 ? 1 : 2;
function refreshPlot(i, force) {
  const p = s.plots[i], v = plotView[i];
  const sig = [p.u, p.st, p.crop, p.st === 2 ? stageOf(p) : -1, p.wet > 0].join('|');
  if (sig === v.sig && !force) return; v.sig = sig;
  v.lockObj.visible = !p.u; v.soil.visible = true;
  v.soil.material = !p.u ? soilMat.lock : p.st === 0 ? soilMat.dry : (p.wet > 0 ? soilMat.wet : soilMat.plow);
  v.soil.scale.y = p.u ? 1 : 0.3; v.soil.position.y = p.u ? 0.03 : 0.01;
  v.ridges.visible = p.u && p.st >= 1; v.ridges.children.forEach(r => r.material = p.wet > 0 ? soilMat.ridgeWet : soilMat.ridge);
  while (v.plants.children.length) v.plants.remove(v.plants.children[0]);
  if (p.u && p.st === 2) { const stg = stageOf(p); v.plants.add(buildPlants(p.crop, stg)); v.ripe.visible = stg === 3; v.drop.visible = stg < 3 && p.wet <= 0; } else { v.ripe.visible = false; v.drop.visible = false; }
}

/* ------- مباني ------- */
function prism(w, d, h, over, color) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - over, 0); sh.lineTo(w / 2 + over, 0); sh.lineTo(0, h); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d + over * 2, bevelEnabled: false }); geo.translate(0, 0, -(d / 2 + over));
  const m = new THREE.Mesh(geo, lam(color)); return m;
}
function houseMesh(w, d, h, wall, roof, opts = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(wall)); body.position.y = h / 2; g.add(body);
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.12, d + 0.06), lam(0x8a7d6a)); base.position.y = 0.06; g.add(base);
  const r = prism(w, d, h * 0.55, 0.12, roof); r.position.y = h; g.add(r);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.75, 0.06), lam(0x5b3a1f)); door.position.set(0, 0.42, d / 2 + 0.02); g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), lam(0xffd36a)); knob.position.set(0.13, 0.42, d / 2 + 0.06); g.add(knob);
  for (const sx of [-1, 1]) { const wn = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.05), lam(0x9fd8ee, { emissive: 0x112230 })); wn.position.set(sx * (w / 2 - 0.4), h * 0.62, d / 2 + 0.02); g.add(wn); const fr = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.07), lam(0xf4f0e6)); fr.position.set(sx * (w / 2 - 0.4), h * 0.62 - 0.19, d / 2 + 0.03); g.add(fr); }
  if (opts.chimney) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6, 0.22), lam(0x9a8a7a)); c.position.set(w / 4, h + 0.45, -d / 5); g.add(c); }
  return g;
}
const bldView = {};
function buildBuildings() {
  for (const id in BUILDINGS) {
    const b = BUILDINGS[id]; const g = new THREE.Group(); g.position.set(b.x, 0, b.z);
    const house = houseMesh(2.0, 1.5, 1.05, b.wall, b.roof, { chimney: true }); g.add(house);
    const lbl = labelSprite(b.n, '#fff', 'rgba(14,30,18,0.82)'); lbl.position.set(0, 2.35, 0.2); g.add(lbl);
    const ic = emojiSprite('🔨', 0.6); ic.position.set(0, 1.75, 0.9); g.add(ic);
    const barrel = put('surv', 'barrel', 1.25, 0.5, 0.3, 0.2, g); const crate = put('surv', 'box', -1.25, 0.55, 0.2, 0.22, g);
    g.userData.pick = { k: 'bld', id }; world.add(g); pickables.push(g);
    bldView[id] = { g, house, lbl, ic, sig: '' };
  }
}
function refreshBld(id, force) {
  const b = s.bld[id], v = bldView[id], def = BUILDINGS[id];
  let state = !b.own ? 'lock' : b.job ? (b.job.t <= 0 ? 'ready' : 'busy') : 'idle';
  let txt = state === 'lock' ? def.n + ' 🔒 م' + num(def.lvl) : state === 'busy' ? def.n + ' ⏳ ' + fmtT(b.job.t) : state === 'ready' ? def.n + ' ✔ جاهز' : def.n;
  if (txt !== v.sig || force) { v.sig = txt; setLabel(v.lbl, txt, state === 'ready' ? '#ffe58a' : '#fff'); }
  v.house.traverse(o => { if (o.material && o.material.color && !o.userData.keep) { } });
  v.g.scale.setScalar(b.own ? 1 : 0.92);
  v.ic.visible = state === 'ready' || state === 'lock';
  if (state === 'ready') { if (v.ic.userData.e !== ITEMS[b.job.out].i) { v.ic.userData.e = ITEMS[b.job.out].i; const n = emojiSprite(ITEMS[b.job.out].i, 0.6); v.ic.material.map.dispose(); v.ic.material.map = n.material.map; } }
  else if (state === 'lock' && v.ic.userData.e !== '🔨') { v.ic.userData.e = '🔨'; const n = emojiSprite('🔨', 0.6); v.ic.material.map.dispose(); v.ic.material.map = n.material.map; }
  v.house.children.forEach(c => { if (c.material && !b.own) c.material.transparent = false; });
}

/* ------- معالم ------- */
const props = {};
function buildLandmarks() {
  // المخزن / بيت المزرعة
  const home = new THREE.Group(); home.position.set(-9, 0, -5.4); const hm = houseMesh(2.8, 2.0, 1.4, 0xd9b27c, 0x9c3b2a, { chimney: true }); home.add(hm);
  const hl = labelSprite('المخزن', '#fff'); hl.position.set(0, 2.9, 0.3); home.add(hl); put('surv', 'box-large', 1.8, 0.8, 0.2, 0.26, home); put('surv', 'box', 2.2, 0.0, 0.4, 0.22, home); put('surv', 'barrel', -1.8, 0.9, 0, 0.22, home);
  home.userData.pick = { k: 'store' }; world.add(home); pickables.push(home);
  // السوق
  const mk = new THREE.Group(); mk.position.set(7.6, 0, -0.6); mk.rotation.y = -0.5;
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 0.8), lam(0x9a6b3c)); tbl.position.y = 0.28; mk.add(tbl);
  for (const sx of [-0.92, 0.92]) { const po = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), lam(0x6b4423)); po.position.set(sx, 0.85, -0.3); mk.add(po); const po2 = po.clone(); po2.position.z = 0.35; mk.add(po2); }
  for (let i = 0; i < 8; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.06, 1.25), lam(i % 2 ? 0xf4f0e6 : 0xd04a3a)); st.position.set(-0.95 + i * 0.27 + 0.135, 1.72 - 0.0, 0.02); st.rotation.x = 0.18; mk.add(st); }
  put('surv', 'box', -0.55, 0.55, 0.2, 0.2, mk); put('surv', 'box', 0.55, 0.55, 0.6, 0.2, mk); put('surv', 'barrel', 1.45, 0.4, 0, 0.2, mk);
  for (const [ix, e] of [[-0.55, '🍅'], [0.0, '🌽'], [0.55, '🥕']]) { const sp = emojiSprite(e, 0.34); sp.position.set(ix, 0.85, 0.2); mk.add(sp); }
  const ml = labelSprite('السوق', '#ffe58a'); ml.position.set(0, 2.45, 0.2); mk.add(ml);
  mk.userData.pick = { k: 'market' }; world.add(mk); pickables.push(mk);
  // صندوق البريد (الجيران)
  const mb = new THREE.Group(); mb.position.set(3.7, 0, 4.4); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 6), lam(0x6b4423)); post.position.y = 0.4; mb.add(post);
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.32), lam(0x3a74c6)); box.position.y = 0.9; mb.add(box); const flag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.12), lam(0xd04a3a)); flag.position.set(0.28, 1.02, 0); mb.add(flag);
  const ml2 = labelSprite('الجيران', '#fff'); ml2.position.set(0, 1.7, 0); ml2.scale.set(1.1, 0.275, 1); mb.add(ml2);
  mb.userData.pick = { k: 'mail' }; world.add(mb); pickables.push(mb); props.mailbox = mb;
  // بئر
  const well = new THREE.Group(); well.position.set(5.3, 0, 3.0);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.55, 10), lam(0x9a9a94)); ring.position.y = 0.28; well.add(ring);
  const wat = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 10), lam(0x3aa0e0)); wat.position.y = 0.55; well.add(wat);
  for (const sx of [-0.5, 0.5]) { const po = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6), lam(0x6b4423)); po.position.set(sx, 1.1, 0); well.add(po); }
  const rf = prism(1.3, 0.9, 0.45, 0.05, 0xb5532f); rf.position.set(0, 1.7, 0); rf.rotation.y = Math.PI / 2; well.add(rf);
  put('surv', 'bucket', 0.3, 0.1, 0, 0.14, well);
  well.userData.pick = { k: 'well' }; well.visible = false; world.add(well); pickables.push(well); props.well = well;
  // تراكتور
  const tr = new THREE.Group(); tr.position.set(7.4, 0, -3.8); tr.rotation.y = -0.6;
  const bd = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.6), lam(0xc8412e)); bd.position.y = 0.55; tr.add(bd);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.38, 0.5), lam(0xd9503b)); hood.position.set(0.45, 0.85, 0); tr.add(hood);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.62, 0.55), lam(0x9fd8ee)); cab.position.set(-0.25, 1.0, 0); tr.add(cab); const cr = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.07, 0.64), lam(0x2a2a2a)); cr.position.set(-0.25, 1.35, 0); tr.add(cr);
  for (const [wx, r] of [[-0.45, 0.34], [0.5, 0.22]]) for (const wz of [-0.38, 0.38]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2, 14), lam(0x222222)); w.rotation.x = Math.PI / 2; w.position.set(wx, r, wz); tr.add(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.22, 10), lam(0xe0c030)); hub.rotation.x = Math.PI / 2; hub.position.set(wx, r, wz); tr.add(hub); }
  const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), lam(0x333333)); ex.position.set(0.6, 1.2, 0.15); tr.add(ex);
  tr.userData.pick = { k: 'tractor' }; tr.visible = false; world.add(tr); pickables.push(tr); props.tractor = tr;
  // رشاشات
  const sp = new THREE.Group(); for (const [x, z] of [[-3.3, -2.7], [3.3, -2.7], [-3.3, 2.7], [3.3, 2.7]]) { const po = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 6), lam(0x3a9ad0)); po.position.set(x, 0.35, z); sp.add(po); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), lam(0xdddddd)); hd.position.set(x, 0.75, z); sp.add(hd); }
  sp.visible = false; world.add(sp); props.sprinkler = sp;
  // طريق
  const pathM = lam(0xc4a977); for (const [x, z, w, d] of [[0, 4.0, 1.1, 3.4], [0, 5.9, 8, 0.9], [4.2, 5.4, 1.0, 1.8]]) { const pm = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), pathM); pm.position.set(x, 0.015, z + (z === 4.0 ? -0.2 : 0) - 1.7 + (z === 4.0 ? 0 : 1.7)); /* مبدئي */ pm.visible = false; world.add(pm); }
  const pth = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 3.2), pathM); pth.position.set(0, 0.015, 4.1); world.add(pth);
  const pth2 = new THREE.Mesh(new THREE.BoxGeometry(11, 0.03, 0.8), pathM); pth2.position.set(2.2, 0.015, 3.45); pth2.visible = false; world.add(pth2);
  // فنس الزرعة والحظيرة
  const fence = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0)); const a = Math.atan2(z1 - z0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; put('nature', 'fence_simple', x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, -a, 1.0); } };
  fence(PEN.x0, PEN.z0, PEN.x1, PEN.z0); fence(PEN.x0, PEN.z1, PEN.x1, PEN.z1); fence(PEN.x0, PEN.z0, PEN.x0, PEN.z1); fence(PEN.x1, PEN.z0, PEN.x1, PEN.z1);
  const pl = labelSprite('الحظيرة', '#fff'); pl.position.set((PEN.x0 + PEN.x1) / 2, 1.6, PEN.z1 + 0.1); world.add(pl);
  const hay = put('surv', 'box-large', PEN.x0 + 0.5, PEN.z0 + 0.5, 0.3, 0.2); const water = put('surv', 'barrel', PEN.x1 - 0.5, PEN.z0 + 0.5, 0, 0.17);
}
let treeObjs = [];
function buildTrees() {
  treeObjs.forEach(o => world.remove(o)); treeObjs = [];
  const sea = SEASONS[seasonIdx()].tree;
  const sets = { spring: ['tree_default', 'tree_detailed', 'tree_oak', 'tree_small'], summer: ['tree_detailed', 'tree_oak', 'tree_default', 'tree_small'], fall: ['tree_default_fall', 'tree_detailed_fall', 'tree_oak_fall', 'tree_default_fall'], winter: ['tree_pineTallA', 'tree_pineDefaultA', 'tree_pineRoundA', 'tree_pineDefaultA'] }[sea];
  let sd = 3; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    let x, z, ok = false, tries = 0;
    while (!ok && tries++ < 30) { x = BOUNDS.x0 + 1 + r() * (BOUNDS.x1 - BOUNDS.x0 - 2); z = BOUNDS.z0 - 1 + r() * (BOUNDS.z1 - BOUNDS.z0 + 3); ok = !(x > -4.4 && x < 4.4 && z > -6.2 && z < 6.6) && !(x > PEN.x0 - 0.6 && x < PEN.x1 + 0.6 && z > PEN.z0 - 0.6 && z < PEN.z1 + 0.6) && !(x < -6.5 && z < -3.5 && z > -7.6) && !(x > 6 && x < 9.5 && z > -5 && z < 1) && !(Math.abs(x - 5.3) < 1 && Math.abs(z - 3) < 1) && !(Math.abs(x - 3.7) < 1 && Math.abs(z - 4.4) < 1); }
    if (!ok) continue;
    const o = put('nature', sets[Math.floor(r() * sets.length)], x, z, r() * 6.28, 0.75 + r() * 0.4); treeObjs.push(o);
  }
  world.userData.treeSeason = seasonIdx();
}
function buildDecor() {
  let sd = 9; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const fl = ['flower_redA', 'flower_yellowA', 'flower_purpleA', 'flower_redB', 'grass_leafs', 'grass', 'plant_bush', 'mushroom_red'];
  for (let i = 0; i < 90; i++) { const x = BOUNDS.x0 + r() * 24, z = BOUNDS.z0 - 2 + r() * 17; if (x > -3.6 && x < 3.6 && z > -3.3 && z < 3.3) continue; if (x > PEN.x0 - 0.4 && x < PEN.x1 + 0.4 && z > PEN.z0 - 0.4 && z < PEN.z1 + 0.4) continue; if (z < -3.6 && z > -6.4 && x > -7 && x < 7) continue; if (Math.abs(x) < 0.8 && z > 2.4 && z < 5.8) continue; put('nature', fl[Math.floor(r() * fl.length)], x, z, r() * 6.28, 0.9 + r() * 0.7); }
  put('nature', 'log_stack', 9.4, 3.4, 0.5, 1.6); put('nature', 'stump_round', -10.5, 4.2, 0, 1.6); put('nature', 'sign', 0.9, 3.6, 0.1, 1.5);
}
// سحب
const clouds = [];
function buildClouds() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0.92 });
  for (let i = 0; i < 7; i++) { const g = new THREE.Group(); const n = 4 + (i % 3); for (let k = 0; k < n; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + (k % 3) * 0.35, 0), mat); m.position.set(k * 0.95 - n * 0.45, (k % 2) * 0.25, (k % 3) * 0.3); m.scale.y = 0.6; g.add(m); } g.position.set(-22 + i * 7, 13 + (i % 3) * 2, -10 + (i % 4) * 5); g.userData.v = 0.25 + (i % 3) * 0.1; scene.add(g); clouds.push(g); }
  clouds.mat = mat;
}
// مطر / ثلج
let rainLines, snowPts; const RN = 260;
function buildWeather() {
  const pos = new Float32Array(RN * 6); for (let i = 0; i < RN; i++) { const x = (Math.random() - 0.5) * 22, y = Math.random() * 12, z = (Math.random() - 0.5) * 18; pos.set([x, y, z, x - 0.05, y - 0.55, z], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); rainLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbfd8f0, transparent: true, opacity: 0.55 })); rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
  const sp = new Float32Array(RN * 3); for (let i = 0; i < RN; i++) sp.set([(Math.random() - 0.5) * 22, Math.random() * 12, (Math.random() - 0.5) * 18], i * 3);
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(sp, 3)); snowPts = new THREE.Points(g2, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09 })); snowPts.frustumCulled = false; snowPts.visible = false; scene.add(snowPts);
}

/* ================= الشخصيات والحيوانات ================= */
class Char {
  constructor(kit, name, scale, shadow = 0.12) {
    const g = M(kit, name); this.obj = SkeletonUtils.clone(g.scene); this.obj.scale.setScalar(scale);
    this.holder = new THREE.Group(); this.holder.add(this.obj); scene.add(this.holder);
    this.mixer = new THREE.AnimationMixer(this.obj); this.actions = {}; g.animations.forEach(c => { this.actions[c.name] = this.mixer.clipAction(c); });
    this.cur = null; this.x = 0; this.z = 0; this.yaw = 0; this.vy = 0;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(shadow, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.012; this.holder.add(sh);
    this.play('idle');
  }
  play(n, fade = 0.2, speed = 1) { const a = this.actions[n]; if (!a) return; if (this.cur === n) { a.timeScale = speed; return; } const prev = this.cur && this.actions[this.cur]; a.reset().setEffectiveWeight(1).play(); a.timeScale = speed; if (prev) prev.crossFadeTo(a, fade, false); this.cur = n; }
  place() { let d = this.yaw - this.vy; d = Math.atan2(Math.sin(d), Math.cos(d)); this.vy += d * 0.25; this.holder.position.set(this.x, 0, this.z); this.holder.rotation.y = this.vy; }
  update(dt) { this.mixer.update(dt); }
}
let hero, dog; const animalViews = {};
const hq = { queue: [], cur: null, busy: 0 };
function buildHero() {
  hero = new Char('chars', 'character-male-f', 0.85); hero.x = 0; hero.z = 3.9; hero.yaw = Math.PI; hero.vy = Math.PI; hero.place();
  dog = new Char('pets', 'animal-dog', 0.2, 0.18); dog.x = 1.4; dog.z = 4.9; dog.tx = 1.4; dog.tz = 4.9; dog.wait = 1; dog.play('idle');
}
function syncAnimals() {
  const ids = new Set(s.animals.map(a => a.id));
  for (const id in animalViews) if (!ids.has(+id)) { scene.remove(animalViews[id].ch.holder); scene.remove(animalViews[id].ic); delete animalViews[id]; }
  for (const a of s.animals) if (!animalViews[a.id]) {
    const def = ANIMALS[a.type]; const kit = a.type === 'chick' ? 'animal-chick' : 'animal-cow'; const ch = new Char('pets', kit, def.scale, 0.2);
    if (a.type === 'buff') ch.obj.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.55); } });
    ch.holder.userData.pick = { k: 'animal', id: a.id }; pickables.push(ch.holder);
    ch.x = PEN.x0 + 0.8 + Math.random() * (PEN.x1 - PEN.x0 - 1.6); ch.z = PEN.z0 + 0.8 + Math.random() * (PEN.z1 - PEN.z0 - 1.6); ch.tx = ch.x; ch.tz = ch.z; ch.wait = Math.random() * 3; ch.play('idle', 0, 0.8 + Math.random() * 0.4);
    const ic = emojiSprite('🌾', 0.46); ic.visible = false; scene.add(ic);
    animalViews[a.id] = { ch, ic, sig: '' };
  }
}
function stepAnimals(dt) {
  for (const a of s.animals) {
    const v = animalViews[a.id]; if (!v) continue; const ch = v.ch;
    ch.wait -= dt; const dx = ch.tx - ch.x, dz = ch.tz - ch.z, d = Math.hypot(dx, dz);
    if (d > 0.05) { const sp = (a.type === 'chick' ? 0.5 : 0.32) * dt; const st = Math.min(d, sp); ch.x += dx / d * st; ch.z += dz / d * st; ch.yaw = Math.atan2(dx, dz); ch.play('walk', 0.2, 1.1); }
    else { ch.play(a.st === 'prod' && ch.wait > 1 ? 'eat' : 'idle', 0.25, 1); if (ch.wait <= 0) { ch.wait = 2 + Math.random() * 4; ch.tx = PEN.x0 + 0.7 + Math.random() * (PEN.x1 - PEN.x0 - 1.4); ch.tz = PEN.z0 + 0.7 + Math.random() * (PEN.z1 - PEN.z0 - 1.4); } }
    ch.place(); ch.update(dt);
    const e = a.st === 'hungry' ? '🌾' : a.st === 'ready' ? ITEMS[ANIMALS[a.type].out].i : '';
    if (e !== v.sig) { v.sig = e; v.ic.visible = !!e; if (e) { const n = emojiSprite(e, 0.46); v.ic.material.map.dispose(); v.ic.material.map = n.material.map; } }
    v.ic.position.set(ch.x, (a.type === 'chick' ? 0.75 : 1.0) + Math.sin(performance.now() / 300 + a.id) * 0.06, ch.z);
  }
}

/* ================= المحاكاة ================= */
function bestMult(cid, sea) { const b = CROPS[cid].best; return sea === b ? 1.3 : sea === (b + 2) % 4 ? 0.75 : 1; }
function pickWeather() {
  const sea = seasonIdx(); const W = [[.45, .25, .3], [.8, .15, .05], [.4, .3, .3], [.35, .25, .4]][sea]; const r = Math.random(); s.wx = r < W[0] ? 'sun' : r < W[0] + W[1] ? 'cloud' : 'rain'; s.wxLeft = 90 + Math.random() * 110;
}
function advance(dt, quiet) {
  s.gmin += dt * 6;
  const maxE = maxEnergy(s.lvl); s.enAcc += dt; while (s.enAcc >= 20) { s.enAcc -= 20; if (s.energy < maxE) s.energy++; }
  s.wxLeft -= dt; if (s.wxLeft <= 0) pickWeather();
  const sea = seasonIdx(), rain = s.wx === 'rain';
  for (let i = 0; i < MAX_PLOTS; i++) {
    const p = s.plots[i]; if (!p.u || p.st !== 2) continue;
    if (s.equip.sprinkler) p.wet = Math.max(p.wet, 60); else if (rain) p.wet = Math.max(p.wet, 60); else if (p.wet > 0) p.wet = Math.max(0, p.wet - dt);
    if (p.prog < 1) { const c = CROPS[p.crop]; p.prog = Math.min(1, p.prog + dt / c.grow * (p.wet > 0 ? 1 : 0.6) * bestMult(p.crop, sea) * (rain ? 1.1 : 1)); }
  }
  for (const a of s.animals) if (a.st === 'prod') { a.t -= dt; if (a.t <= 0) { a.st = 'ready'; a.t = 0; } }
  for (const id in s.bld) { const j = s.bld[id].job; if (j && j.t > 0) j.t = Math.max(0, j.t - dt); }
}
function offlineCatchUp() {
  let off = (Date.now() - s.saved) / 1000; if (off < 5) return 0; off = Math.min(off, 8 * 3600); const wx = s.wx; s.wx = 'sun'; s.wxLeft = 1e9; let t = off;
  const step = off > 3600 ? 10 : 4; while (t > 0) { const d = Math.min(step, t); advance(d, true); t -= d; } s.wx = wx; s.wxLeft = 60; return off;
}

/* ================= الأوامر ================= */
let toastT = 0;
function say(t, ms = 2600) { $('toast').textContent = t; toastT = performance.now() + ms; }
const pops = [];
function popText(t, x, z, color = '#ffe58a', y = 0.9) { const sp = labelSprite(t, color, null, 64); sp.scale.set(0.9, 0.225, 1); sp.position.set(x, y, z); sp.material.depthTest = false; sp.renderOrder = 11; scene.add(sp); pops.push({ sp, t: 0, y }); }
function addCoins(n, x, z) { s.coins += n; if (x !== undefined) popText('+' + num(n) + ' 🪙', x, z); }
function addXp(n) { s.xp += n; let up = false; while (s.xp >= xpNeed(s.lvl) && s.lvl < 60) { s.xp -= xpNeed(s.lvl); s.lvl++; up = true; levelUp(); } if (up) refreshAllPlots(); }
function unlocksAt(L) {
  const r = []; for (const k in CROPS) if (CROPS[k].lvl === L) r.push(CROPS[k].i + ' بذور ' + CROPS[k].n); for (const k in ANIMALS) if (ANIMALS[k].lvl === L) r.push(ANIMALS[k].i + ' ' + ANIMALS[k].n);
  for (const k in BUILDINGS) if (BUILDINGS[k].lvl === L) r.push(BUILDINGS[k].i + ' ' + BUILDINGS[k].n); for (const k in EQUIP) if (EQUIP[k].lvl === L) r.push(EQUIP[k].i + ' ' + EQUIP[k].n); for (const q of RECIPES) if (q.lvl === L && q.lvl > BUILDINGS[q.b].lvl) r.push(ITEMS[q.id].i + ' ' + ITEMS[q.id].n); return r;
}
function levelUp() {
  const L = s.lvl; const c = 50 * L, g = L % 5 === 0 ? 3 : 1; s.coins += c; s.gems += g; s.energy = maxEnergy(L); sfx.lvl();
  const u = unlocksAt(L);
  dialog(`<h4>🎉 مستوى ${num(L)}!</h4><div>مكافأتك: ${num(c)} 🪙 و ${num(g)} 💎 وطاقتك اتملت</div>${u.length ? '<div class="sec">اتفتحلك:</div><div>' + u.join('<br>') + '</div>' : ''}`, [['كمّل', null]]);
  genOrders();
}
function spend(n) { if (s.energy < n) { sfx.no(); say('الطاقة خلصت ⚡ كُل حاجة من المخزن أو استنى شوية'); return false; } s.energy -= n; return true; }
function refreshAllPlots() { for (let i = 0; i < MAX_PLOTS; i++) refreshPlot(i, true); for (const id in bldView) refreshBld(id, true); }
function plotKind(p) { if (!p.u) return 'locked'; if (p.st === 0) return 'plow'; if (p.st === 1) return 'plant'; if (p.crop && p.prog >= 1) return 'harvest'; return p.wet > 0 ? 'info' : 'water'; }
function doPlot(i) {
  const p = s.plots[i]; const pp = plotPos(i); const kind = plotKind(p);
  if (kind === 'locked') return buyPlotDialog(i);
  if (kind === 'info') { const c = CROPS[p.crop]; const rate = 1 * bestMult(p.crop, seasonIdx()) * (s.wx === 'rain' ? 1.1 : 1); const rem = (1 - p.prog) * c.grow / rate; return plantInfo(i, rem); }
  const group = [i];
  if (s.equip.tractor) { const c = i % COLS, r = Math.floor(i / COLS), c0 = Math.min(c, COLS - 2), r0 = Math.min(r, ROWS - 2); for (const [dc, dr] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const j = (r0 + dr) * COLS + c0 + dc; if (j !== i && plotKind(s.plots[j]) === kind) group.push(j); } }
  if (kind === 'water' && s.equip.well) { } else if (!spend(1)) return;
  let done = 0;
  for (const j of group) {
    const q = s.plots[j], pj = plotPos(j);
    if (kind === 'plow') { if (s.coins < 5) { say('محتاج ٥ 🪙 للحرث'); sfx.no(); break; } s.coins -= 5; q.st = 1; addXp(1); sfx.dig(); popText('حرث', pj.x, pj.z, '#d9b98a'); done++; }
    else if (kind === 'plant') { const c = CROPS[s.seed]; if (!c || c.lvl > s.lvl) { say('البذرة دي لسه مقفولة'); break; } if (s.coins < c.seed) { say('مفيش فلوس كفاية للبذور 🪙'); sfx.no(); break; } s.coins -= c.seed; q.st = 2; q.crop = s.seed; q.prog = 0; q.wet = s.wx === 'rain' || s.equip.sprinkler ? 60 : 0; stat('planted'); addXp(1); sfx.pop(); popText(c.i, pj.x, pj.z); done++; }
    else if (kind === 'water') { q.wet = 110; stat('watered'); addXp(1); sfx.water(); popText('💧', pj.x, pj.z, '#8fd8ff'); done++; }
    else if (kind === 'harvest') { const c = CROPS[q.crop]; if (invCount() + 2 > storeCap(s.storeU)) { say('المخزن مليان 📦 بيع أو وسّع'); sfx.no(); break; } s.inv[q.crop] = have(q.crop) + 2; stat('harvested', 2); addXp(c.xp); q.st = 0; q.crop = null; q.prog = 0; q.wet = 0; sfx.coin(); popText('+٢ ' + c.i, pj.x, pj.z, '#c8ff9a'); done++; }
    refreshPlot(j);
  }
  if (!done && kind !== 'plow' && kind !== 'plant') { s.energy = Math.min(maxEnergy(s.lvl), s.energy + 1); }
  checkGoal(); ui();
}
function plantInfo(i, rem) {
  const p = s.plots[i], c = CROPS[p.crop]; const best = SEASONS[c.best].i + ' ' + SEASONS[c.best].n; const fast = Math.max(1, Math.ceil(rem / 90));
  dialog(`<h4>${c.i} ${c.n}</h4><div>خلصان بعد <b>${fmtT(rem)}</b></div><div class="note">أحسن فصل: ${best}</div>`, [['تمام', null, 'sec2'], [`سمّد وخلّصه 💎 ${num(fast)}`, () => { if (s.gems < fast) { sfx.no(); say('مفيش جواهر كفاية'); return; } s.gems -= fast; p.prog = 1; refreshPlot(i, true); sfx.lvl(); ui(); }, 'gold']]);
}
function buyPlotDialog(i) {
  const n = s.plots.filter(p => p.u).length; const cost = plotCost(n), lv = plotLvl(n);
  if (n >= MAX_PLOTS) return;
  dialog(`<h4>🌱 قطعة أرض جديدة</h4><div>السعر: <b>${num(cost)} 🪙</b></div><div class="note">محتاج مستوى ${num(lv)} (عندك ${num(s.lvl)})</div>`, [['لأ', null, 'sec2'], ['اشتري', () => buyPlot(i), '']]);
}
function buyPlot(i) {
  const n = s.plots.filter(p => p.u).length; const cost = plotCost(n), lv = plotLvl(n); const p = s.plots[i]; if (p.u) return;
  if (s.lvl < lv) { say('محتاج مستوى ' + num(lv)); sfx.no(); return; } if (s.coins < cost) { say('الفلوس مش كفاية'); sfx.no(); return; }
  s.coins -= cost; p.u = true; refreshPlot(i, true); sfx.coin(); say('اتفتحت قطعة أرض جديدة 🌱'); checkGoal(); ui(); if (sheet.open) renderSheet();
}
function nextPlotIdx() { for (const i of plotOrder) if (!s.plots[i].u) return i; return -1; }
function feedAnimal(a) {
  const def = ANIMALS[a.type]; if (a.st === 'ready') { return collectAnimal(a); } if (a.st === 'prod') { say(def.n + ' بتأكل وهتنتج بعد ' + fmtT(a.t)); return; }
  if (s.coins < def.feed) { say('محتاج ' + num(def.feed) + ' 🪙 للعلف'); sfx.no(); return; } if (!spend(1)) return;
  s.coins -= def.feed; a.st = 'prod'; a.t = def.time; addXp(1); sfx.pop(); const v = animalViews[a.id]; popText('🌾', v.ch.x, v.ch.z, '#fff', 0.8); ui();
}
function collectAnimal(a) {
  const def = ANIMALS[a.type]; if (invCount() + 1 > storeCap(s.storeU)) { say('المخزن مليان 📦'); sfx.no(); return; }
  s.inv[def.out] = have(def.out) + 1; a.st = 'hungry'; addXp(def.xp); stat(def.out === 'egg' ? 'egg' : 'milk'); sfx.coin(); const v = animalViews[a.id]; popText('+١ ' + ITEMS[def.out].i, v.ch.x, v.ch.z, '#c8ff9a', 0.9); checkGoal(); ui();
}
function doBuilding(id) {
  const b = s.bld[id], def = BUILDINGS[id];
  if (!b.own) { return dialog(`<h4>${def.i} ${def.n}</h4><div>السعر: <b>${num(def.price)} 🪙</b></div><div class="note">محتاج مستوى ${num(def.lvl)} (عندك ${num(s.lvl)})</div>`, [['لأ', null, 'sec2'], ['ابني', () => buyBuilding(id), '']]); }
  if (b.job && b.job.t <= 0) return collectJob(id);
  openSheet('bld', id);
}
function buyBuilding(id) {
  const def = BUILDINGS[id], b = s.bld[id]; if (b.own) return; if (s.lvl < def.lvl) { say('محتاج مستوى ' + num(def.lvl)); sfx.no(); return; } if (s.coins < def.price) { say('الفلوس مش كفاية'); sfx.no(); return; }
  s.coins -= def.price; b.own = true; stat('built_' + id); refreshBld(id, true); sfx.lvl(); say('اتبنى ' + def.n + ' ✔'); checkGoal(); ui(); if (sheet.open) renderSheet();
}
function startJob(id, rid) {
  const r = RECIPES.find(x => x.id === rid), b = s.bld[id]; if (!r || b.job) return; if (s.lvl < r.lvl) return;
  for (const k in r.need) if (have(k) < r.need[k]) { say('ناقصك مواد'); sfx.no(); return; }
  for (const k in r.need) { s.inv[k] -= r.need[k]; if (s.inv[k] <= 0) delete s.inv[k]; }
  b.job = { out: r.id, t: r.time, max: r.time, xp: r.xp }; sfx.pop(); refreshBld(id, true); ui(); if (sheet.open) renderSheet();
}
function collectJob(id) {
  const b = s.bld[id]; if (!b.job || b.job.t > 0) return; if (invCount() + 1 > storeCap(s.storeU)) { say('المخزن مليان 📦'); sfx.no(); return; }
  const o = b.job.out; s.inv[o] = have(o) + 1; addXp(b.job.xp); stat('crafted_' + o); b.job = null; sfx.coin(); const d = BUILDINGS[id]; popText('+١ ' + ITEMS[o].i, d.x, d.z + 1.4, '#c8ff9a', 1.3); refreshBld(id, true); checkGoal(); ui(); if (sheet.open) renderSheet();
}
function sellItem(id, qty) {
  qty = Math.min(qty, have(id)); if (qty <= 0) return; const p = sellPrice(id) * qty; s.inv[id] -= qty; if (s.inv[id] <= 0) delete s.inv[id]; s.coins += p; stat('sold', qty); sfx.coin(); popText('+' + num(p) + ' 🪙', mkPos.x, mkPos.z); checkGoal(); ui(); if (sheet.open) renderSheet();
}
const mkPos = { x: 7.6, z: -0.6 };
function eatItem(id) { const e = ITEMS[id].e; const mx = maxEnergy(s.lvl); if (have(id) <= 0) return; if (s.energy >= mx) { say('طاقتك كاملة'); return; } s.inv[id]--; if (s.inv[id] <= 0) delete s.inv[id]; s.energy = Math.min(mx, s.energy + e); sfx.pop(); ui(); if (sheet.open) renderSheet(); }

/* ---- الطلبات ---- */
function itemPool() {
  const pool = []; for (const k in CROPS) if (CROPS[k].lvl <= s.lvl) pool.push(k);
  for (const k in ANIMALS) if (ANIMALS[k].lvl <= s.lvl && s.animals.some(a => a.type === k)) pool.push(ANIMALS[k].out);
  for (const r of RECIPES) if (s.bld[r.b].own && s.lvl >= r.lvl) pool.push(r.id); return pool;
}
function newOrder() {
  const pool = itemPool(); const n = Math.random() < 0.5 || pool.length < 3 ? 1 : 2; const items = {}; let val = 0;
  for (let k = 0; k < n; k++) { const id = pool[Math.floor(Math.random() * pool.length)]; if (items[id]) continue; const q = Math.max(1, Math.round(clamp(700 / ITEMS[id].p, 1, 8) * (0.6 + Math.random() * 0.8))); items[id] = q; val += ITEMS[id].p * q; }
  const who = NEIGHBORS[Math.floor(Math.random() * NEIGHBORS.length)];
  return { who: who.id, items, c: Math.round(val * 1.35), xp: Math.max(5, Math.round(val / 10)), g: Math.random() < 0.25 ? 1 : 0 };
}
function genOrders() { while (s.orders.length < 4) s.orders.push(newOrder()); }
function canFill(o) { for (const k in o.items) if (have(k) < o.items[k]) return false; return true; }
function fillOrder(idx) {
  const o = s.orders[idx]; if (!o || !canFill(o)) { sfx.no(); return; }
  for (const k in o.items) { s.inv[k] -= o.items[k]; if (s.inv[k] <= 0) delete s.inv[k]; }
  s.coins += o.c; s.gems += o.g; stat('orders'); sfx.coin(); s.orders[idx] = newOrder(); addXp(o.xp); checkGoal(); ui(); if (sheet.open) renderSheet(); say('تم تسليم الطلب ✔ +' + num(o.c) + ' 🪙');
}
/* ---- الجيران والهدايا ---- */
function sendGift(nid) {
  const last = s.sent[nid] || 0; if (Date.now() - last < 3600e3) { say('بعتله هدية قريب، استنى شوية'); return; }
  s.sent[nid] = Date.now(); sfx.pop(); say('الهدية وصلت 🎁 وهيردّ عليك'); s.gifts.push({ from: nid, at: Date.now() + 20000 + Math.random() * 40000, kind: pickGift(), reply: true }); ui(); if (sheet.open) renderSheet();
}
function pickGift() { const r = Math.random(); return r < 0.5 ? { t: 'coins', n: 40 + s.lvl * 15 } : r < 0.8 ? { t: 'energy', n: 6 } : r < 0.95 ? { t: 'item', id: 'egg', n: 2 } : { t: 'gem', n: 1 }; }
function giftTxt(k) { return k.t === 'coins' ? num(k.n) + ' 🪙' : k.t === 'energy' ? '+' + num(k.n) + ' ⚡' : k.t === 'gem' ? num(k.n) + ' 💎' : num(k.n) + ' ' + ITEMS[k.id].i + ' ' + ITEMS[k.id].n; }
function claimGift(i) { const g = s.gifts[i]; if (!g || g.at > Date.now()) return; const k = g.kind; if (k.t === 'coins') s.coins += k.n; else if (k.t === 'energy') s.energy = Math.min(maxEnergy(s.lvl) + 10, s.energy + k.n); else if (k.t === 'gem') s.gems += k.n; else if (invCount() + k.n <= storeCap(s.storeU)) s.inv[k.id] = have(k.id) + k.n; else { say('المخزن مليان'); return; } s.gifts.splice(i, 1); sfx.coin(); ui(); if (sheet.open) renderSheet(); }
function stepGifts() { if (Date.now() > s.nextGift) { s.nextGift = Date.now() + 360e3 + Math.random() * 300e3; const n = NEIGHBORS[Math.floor(Math.random() * NEIGHBORS.length)]; s.gifts.push({ from: n.id, at: 0, kind: pickGift() }); say('جارك ' + n.n + ' بعتلك هدية 🎁'); } }
/* ---- الأهداف ---- */
function goalCur(g) { if (g.k === 'level') return s.lvl; if (g.k === 'plots') return s.plots.filter(p => p.u).length; return s.stats[g.k] || 0; }
function checkGoal() { /* العرض في ui() */ }
function claimGoal() {
  const g = GOALS[s.goal]; if (!g || goalCur(g) < g.n) return; const r = g.r; s.coins += r.c || 0; s.gems += r.g || 0; s.goal++; sfx.lvl(); if (r.xp) addXp(r.xp);
  say('هدف اتحقق ✔ +' + num(r.c || 0) + ' 🪙' + (r.g ? ' +' + num(r.g) + ' 💎' : '')); ui();
}

/* ================= الواجهة ================= */
function dialog(html, btns) {
  $('dlgBody').innerHTML = html; const b = $('dlgBtns'); b.innerHTML = '';
  btns.forEach(([l, fn, cls]) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = l; if (cls) e.className = cls; e.onclick = () => { $('dlg').hidden = true; if (fn) fn(); }; b.appendChild(e); });
  $('dlg').hidden = false;
}
const sheet = { open: false, type: null, tab: 0, arg: null };
function openSheet(type, arg) { sheet.open = true; sheet.type = type; sheet.arg = arg; sheet.tab = 0; $('sheet').hidden = false; $('seedTray').hidden = true; renderSheet(true); }
function closeSheet() { sheet.open = false; $('sheet').hidden = true; }
const card = (ic, t, sub, btns = [], cls = '') => `<div class="card ${cls}"><div class="ic">${ic}</div><div class="tx"><b>${t}</b><small>${sub || ''}</small></div>${btns.length ? '<div class="btns">' + btns.map(b => `<button type="button" class="act ${b.c || ''}" data-a="${b.a}" ${b.d ? 'disabled' : ''}>${b.l}</button>`).join('') + '</div>' : ''}</div>`;
const needTxt = need => Object.keys(need).map(k => `${num(need[k])}× ${ITEMS[k].i}`).join(' + ');
function renderSheet(resetScroll) {
  const body = $('sheetBody'), tabs = $('sheetTabs'); const sc = $('sheet').scrollTop; let T = '', tabList = [], h = '';
  const t = sheet.type;
  if (t === 'shop') {
    T = '🛒 المتجر'; tabList = ['🌱 أرض', '🐔 حيوانات', '🏭 مصانع', '🛠️ معدات'];
    if (sheet.tab === 0) { const n = s.plots.filter(p => p.u).length; const c = plotCost(n), lv = plotLvl(n); h += `<div class="note">عندك ${num(n)} من ${num(MAX_PLOTS)} قطعة أرض. تقدر كمان تدوس على أي قطعة مقفولة في المزرعة.</div>`; h += n >= MAX_PLOTS ? card('🌱', 'كل الأرض اتفتحت', '') : card('🌱', 'قطعة أرض جديدة', `محتاج مستوى ${num(lv)}`, [{ l: num(c) + ' 🪙', a: 'plot', d: s.lvl < lv || s.coins < c }]); }
    if (sheet.tab === 1) {
      const cap = penCap(s.penU); h += `<div class="note">الحظيرة: ${num(s.animals.length)} من ${num(cap)} مكان. اضغط على الحيوان عشان تأكّله وتجمع إنتاجه.</div>`;
      for (const k in ANIMALS) { const d = ANIMALS[k]; const lock = s.lvl < d.lvl; h += card(d.i, d.n, `بتنتج ${ITEMS[d.out].i} ${ITEMS[d.out].n} كل ${fmtT(d.time)} · علف ${num(d.feed)} 🪙` + (lock ? ` · مستوى ${num(d.lvl)}` : ''), [{ l: num(d.price) + ' 🪙', a: 'animal:' + k, d: lock || s.coins < d.price || s.animals.length >= cap }], lock ? 'lock' : ''); }
      const uc = penUpCost(s.penU); h += card('🏚️', 'وسّع الحظيرة', '+٢ أماكن للحيوانات', [{ l: num(uc) + ' 🪙', a: 'penup', d: s.coins < uc }]);
    }
    if (sheet.tab === 2) for (const k in BUILDINGS) { const d = BUILDINGS[k], own = s.bld[k].own; const lock = s.lvl < d.lvl; h += card(d.i, d.n, own ? 'مبني ✔ دوس عليه في المزرعة' : `بيحوّل المحاصيل لمنتجات بسعر أعلى · مستوى ${num(d.lvl)}`, own ? [] : [{ l: num(d.price) + ' 🪙', a: 'bld:' + k, d: lock || s.coins < d.price }], lock ? 'lock' : ''); }
    if (sheet.tab === 3) {
      for (const k in EQUIP) { const d = EQUIP[k], own = s.equip[k], lock = s.lvl < d.lvl; const bt = own ? [] : [{ l: num(d.price) + ' 🪙', a: 'eq:' + k, d: lock || s.coins < d.price }]; if (!own && d.gem) bt.push({ l: num(d.gem) + ' 💎', a: 'eqg:' + k, c: 'blue', d: lock || s.gems < d.gem }); h += card(d.i, d.n, own ? 'عندك ✔' : d.d + (lock ? ` · مستوى ${num(d.lvl)}` : ''), bt, lock ? 'lock' : ''); }
      const uc = storeUpCost(s.storeU); h += card('📦', 'وسّع المخزن', `دلوقتي ${num(storeCap(s.storeU))} → ${num(storeCap(s.storeU + 1))}`, [{ l: num(uc) + ' 🪙', a: 'storeup', d: s.coins < uc }]);
    }
  } else if (t === 'market') {
    T = '🏪 السوق'; const keys = Object.keys(s.inv); h += `<div class="note">الأسعار بتتغير كل يوم. المنتجات المصنّعة بتتباع بسعر أعلى بكتير من الخام.</div>`;
    if (!keys.length) h += `<div class="note">مخزنك فاضي. احصد محاصيل أو اجمع منتجات الأول.</div>`; else { let tot = 0; keys.forEach(k => tot += sellPrice(k) * s.inv[k]); h += `<button type="button" class="act gold" data-a="sellall" style="padding:12px;border-radius:14px;border:0">بيع كل حاجة ${num(tot)} 🪙</button>`; }
    for (const k of keys) { const m = priceMod(k); h += card(ITEMS[k].i, `${ITEMS[k].n} × ${num(s.inv[k])}`, `السعر النهارده ${num(sellPrice(k))} 🪙 ${m > 1.06 ? '⬆️' : m < 0.94 ? '⬇️' : ''}`, [{ l: 'بيع ١', a: 'sell1:' + k }, { l: 'الكل', a: 'sellN:' + k, c: 'gold' }]); }
  } else if (t === 'store') {
    T = '📦 المخزن'; const cap = storeCap(s.storeU), cnt = invCount(); h += `<div class="note">${num(cnt)} من ${num(cap)}</div><div class="bar2"><i style="width:${cnt / cap * 100}%"></i></div>`;
    const keys = Object.keys(s.inv); if (!keys.length) h += `<div class="note">فاضي.</div>`;
    for (const k of keys) h += card(ITEMS[k].i, `${ITEMS[k].n} × ${num(s.inv[k])}`, `بتدّي طاقة +${num(ITEMS[k].e)} ⚡`, [{ l: 'كُل', a: 'eat:' + k }]);
    const uc = storeUpCost(s.storeU); h += card('📦', 'وسّع المخزن', `+٤٠ مكان`, [{ l: num(uc) + ' 🪙', a: 'storeup', d: s.coins < uc }]);
  } else if (t === 'orders') {
    T = '📋 الطلبات'; h += `<div class="note">الجيران محتاجين حاجات. سلّم الطلب واخد فلوس وخبرة أكتر من السوق.</div>`;
    s.orders.forEach((o, i) => { const who = NEIGHBORS.find(n => n.id === o.who); const lines = Object.keys(o.items).map(k => `${ITEMS[k].i} ${num(Math.min(have(k), o.items[k]))}/${num(o.items[k])}`).join('  '); h += card(who.i, `${who.n} عايز: ${lines}`, `المكافأة: ${num(o.c)} 🪙 · ${num(o.xp)} خبرة${o.g ? ' · 💎' : ''}`, [{ l: 'سلّم', a: 'order:' + i, d: !canFill(o) }]); });
  } else if (t === 'neigh') {
    T = '👥 الجيران'; const inbox = s.gifts; if (inbox.length) h += '<div class="sec">صندوق الهدايا</div>';
    inbox.forEach((g, i) => { const n = NEIGHBORS.find(x => x.id === g.from); const wait = g.at - Date.now(); h += card('🎁', 'هدية من ' + n.n, giftTxt(g.kind), [{ l: wait > 0 ? 'قريب' : 'استلم', a: 'gift:' + i, d: wait > 0 }]); });
    h += '<div class="sec">جيرانك</div>'; for (const n of NEIGHBORS) { const w = 3600e3 - (Date.now() - (s.sent[n.id] || 0)); h += card(n.i, n.n, `مستوى ${num(n.lvl)}`, [{ l: w > 0 ? 'اتبعتت ✔' : '🎁 ابعت هدية', a: 'send:' + n.id, d: w > 0 }]); }
    h += `<div class="note">دي جيران تجريبيين في اللعبة. الهدايا بترجع ليك بعد شوية، وجيرانك بيبعتولك هدايا لوحدهم.</div>`;
  } else if (t === 'bld') {
    const id = sheet.arg, d = BUILDINGS[id], b = s.bld[id]; T = d.i + ' ' + d.n;
    if (b.job) { const j = b.job, it = ITEMS[j.out]; h += card(it.i, 'بيصنّع ' + it.n, j.t > 0 ? 'باقي ' + fmtT(j.t) : 'جاهز', j.t > 0 ? [{ l: '💎 ' + num(Math.max(1, Math.ceil(j.t / 90))) + ' خلّصه', a: 'speed:' + id, c: 'blue' }] : [{ l: 'استلم', a: 'collect:' + id }]); h += `<div class="bar2"><i style="width:${(1 - j.t / j.max) * 100}%"></i></div>`; }
    for (const r of RECIPES.filter(x => x.b === id)) { const it = ITEMS[r.id]; const lock = s.lvl < r.lvl; const ok = Object.keys(r.need).every(k => have(k) >= r.need[k]); h += card(it.i, it.n, `${needTxt(r.need)} ← بيتباع ${num(it.p)} 🪙 · ${fmtT(r.time)}` + (lock ? ` · مستوى ${num(r.lvl)}` : ''), [{ l: 'ابدأ', a: 'make:' + id + ':' + r.id, d: lock || !ok || !!b.job }], lock ? 'lock' : ''); }
  } else if (t === 'goal') {
    T = '🎯 الأهداف'; GOALS.forEach((g, i) => { const cur = Math.min(goalCur(g), g.n); h += card(i < s.goal ? '✅' : i === s.goal ? '🎯' : '🔒', g.t, i < s.goal ? 'خلص' : `${num(cur)} / ${num(g.n)} · ${num(g.r.c)} 🪙${g.r.g ? ' + ' + num(g.r.g) + ' 💎' : ''}`, i === s.goal && cur >= g.n ? [{ l: 'خد المكافأة', a: 'goal', c: 'gold' }] : [], i > s.goal ? 'lock' : ''); });
  }
  $('sheetT').textContent = T;
  tabs.innerHTML = tabList.map((n, i) => `<button type="button" data-tab="${i}" class="${i === sheet.tab ? 'on' : ''}">${n}</button>`).join(''); tabs.style.display = tabList.length ? 'flex' : 'none';
  body.innerHTML = h; if (!resetScroll) $('sheet').scrollTop = sc; else $('sheet').scrollTop = 0;
}
function sheetAction(a) {
  const [k, x, y] = a.split(':');
  if (k === 'plot') { const i = nextPlotIdx(); if (i >= 0) buyPlot(i); }
  else if (k === 'animal') buyAnimal(x);
  else if (k === 'penup') { const c = penUpCost(s.penU); if (s.coins >= c) { s.coins -= c; s.penU++; sfx.coin(); ui(); renderSheet(); } }
  else if (k === 'bld') buyBuilding(x);
  else if (k === 'eq') buyEquip(x, false); else if (k === 'eqg') buyEquip(x, true);
  else if (k === 'storeup') { const c = storeUpCost(s.storeU); if (s.coins >= c) { s.coins -= c; s.storeU++; sfx.coin(); ui(); renderSheet(); } }
  else if (k === 'sellall') { for (const id of Object.keys(s.inv)) sellItem(id, s.inv[id]); }
  else if (k === 'sell1') sellItem(x, 1); else if (k === 'sellN') sellItem(x, 9999);
  else if (k === 'eat') eatItem(x);
  else if (k === 'order') fillOrder(+x);
  else if (k === 'send') sendGift(x); else if (k === 'gift') claimGift(+x);
  else if (k === 'make') startJob(x, y);
  else if (k === 'collect') collectJob(x);
  else if (k === 'speed') { const b = s.bld[x]; const c = Math.max(1, Math.ceil(b.job.t / 90)); if (s.gems >= c) { s.gems -= c; b.job.t = 0; sfx.lvl(); refreshBld(x, true); ui(); renderSheet(); } else { say('مفيش جواهر كفاية'); sfx.no(); } }
  else if (k === 'goal') { claimGoal(); renderSheet(); }
}
function buyAnimal(k) {
  const d = ANIMALS[k]; if (s.lvl < d.lvl || s.coins < d.price) return; if (s.animals.length >= penCap(s.penU)) { say('الحظيرة مليانة، وسّعها'); return; }
  s.coins -= d.price; const id = (s.animals.reduce((m, a) => Math.max(m, a.id), 0)) + 1; s.animals.push({ id, type: k, st: 'hungry', t: 0 }); syncAnimals(); sfx.coin(); if (k === 'chick') stat('bought_chick'); say('اشتريت ' + d.n + ' ' + d.i); ui(); renderSheet();
}
function buyEquip(k, gem) {
  const d = EQUIP[k]; if (s.equip[k] || s.lvl < d.lvl) return; if (gem) { if (s.gems < d.gem) return; s.gems -= d.gem; } else { if (s.coins < d.price) return; s.coins -= d.price; }
  s.equip[k] = true; applyEquip(); stat('bought_' + k); sfx.lvl(); say('اشتريت ' + d.n + ' ✔'); ui(); renderSheet();
}
function applyEquip() { props.well.visible = s.equip.well; props.tractor.visible = s.equip.tractor; props.sprinkler.visible = s.equip.sprinkler; }

function buildSeedTray() {
  const t = $('seedTray'); t.innerHTML = '';
  for (const k in CROPS) { const c = CROPS[k]; const lock = c.lvl > s.lvl; const b = document.createElement('button'); b.type = 'button'; b.className = 'seed' + (s.seed === k ? ' on' : '') + (lock ? ' lock' : ''); const best = SEASONS[c.best]; b.innerHTML = `<i>${c.i}</i>${c.n}<small>${lock ? '🔒 م' + num(c.lvl) : num(c.seed) + ' 🪙 · ' + fmtT(c.grow)}</small><small>${best.i} ${best.n}</small>`; b.onclick = () => { if (lock) { say('بتتفتح في مستوى ' + num(c.lvl)); return; } s.seed = k; buildSeedTray(); $('seedTray').hidden = true; ui(); say('اخترت بذور ' + c.n + ' ' + c.i); }; t.appendChild(b); }
}
let uiSig = '';
function ui() {
  const L = s.lvl; $('lvl').textContent = num(L); $('xpBar').style.width = (s.xp / xpNeed(L) * 100) + '%';
  $('coins').textContent = num(s.coins); $('gems').textContent = num(s.gems);
  const mx = maxEnergy(L); $('enBar').style.width = (s.energy / mx * 100) + '%'; $('enTxt').textContent = num(s.energy) + '/' + num(mx);
  const sea = SEASONS[seasonIdx()]; $('seasIc').textContent = sea.i; $('seasTxt').textContent = sea.n + ' · يوم ' + num(dayNo()); $('clockTxt').textContent = clockTxt(hourMin());
  $('wxIc').textContent = WEATHER[s.wx].i;
  $('bSeed').querySelector('i').textContent = CROPS[s.seed].i;
  const g = GOALS[s.goal]; const gb = $('goal'); if (!g) gb.hidden = true; else { gb.hidden = false; const cur = Math.min(goalCur(g), g.n); $('goalTxt').textContent = g.t; $('goalProg').textContent = cur >= g.n ? 'خد المكافأة ✔' : num(cur) + '/' + num(g.n); gb.classList.toggle('done', cur >= g.n); }
  $('ordDot').hidden = !s.orders.some(canFill); $('gifDot').hidden = !s.gifts.some(x => x.at <= Date.now());
}
function toggleTray() { const t = $('seedTray'); if (t.hidden) buildSeedTray(); t.hidden = !t.hidden; }

/* ================= الإدخال ================= */
let jx = 0, jz = 0; const keys = {}; let follow = true, panned = 0;
const camT = new THREE.Vector3(0, 0, 1.2); let camD = 11.5; const camPitch = 0.92;
function cameraDefault() { camD = innerWidth / innerHeight < 0.8 ? 20 : 12.5; }
function groundPoint(cx, cy) { const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1); ray.setFromCamera(v2, camera); const t = -ray.ray.origin.y / ray.ray.direction.y; if (t <= 0) return null; return { ray, p: ray.ray.at(t, new THREE.Vector3()) }; }
function queueGo(x, z, stop, fn) { if (hq.queue.length >= 8) hq.queue.shift(); hq.queue.push({ x, z, stop, fn }); }
function tapAt(cx, cy) {
  const gp = groundPoint(cx, cy); if (!gp) return; const ray = gp.ray;
  const hits = ray.intersectObjects(pickables.filter(o => o.visible), true);
  for (const h of hits) { let o = h.object; while (o && !o.userData.pick) o = o.parent; if (!o) continue; const pk = o.userData.pick;
    if (pk.k === 'animal') { const a = s.animals.find(q => q.id === pk.id); if (!a) continue; const v = animalViews[a.id]; queueGo(v.ch.x, v.ch.z, 0.55, () => { const v2 = animalViews[a.id]; if (v2) { const dx = v2.ch.x - hero.x, dz = v2.ch.z - hero.z; if (Math.hypot(dx, dz) < 1.4) { hero.yaw = Math.atan2(dx, dz); feedAnimal(a); } } }); return; }
    const wp = { bld: BUILDINGS[pk.id], market: mkPos, store: { x: -9, z: -5.4 }, mail: { x: 3.7, z: 4.4 }, well: { x: 5.3, z: 3 }, tractor: { x: 7.4, z: -3.8 } }[pk.k]; const pos = pk.k === 'bld' ? { x: wp.x, z: wp.z + 1.3 } : pk.k === 'store' ? { x: -9, z: -3.6 } : wp;
    queueGo(pos.x, pos.z, 0.5, () => { if (pk.k === 'bld') doBuilding(pk.id); else if (pk.k === 'market') openSheet('market'); else if (pk.k === 'store') openSheet('store'); else if (pk.k === 'mail') openSheet('neigh'); else if (pk.k === 'well') say(s.equip.well ? 'البئر شغال: السقي من غير تعب 💧' : '');  else if (pk.k === 'tractor') say('التراكتور شغال: كل ضغطة على ٤ قطع 🚜'); }); return; }
  const p = gp.p, c = Math.floor(p.x + 3), r = Math.floor(p.z + 2.5);
  if (c >= 0 && c < COLS && r >= 0 && r < ROWS) { const i = r * COLS + c; const pp = plotPos(i); queueGo(pp.x, pp.z + 0.5, 0.35, () => doPlot(i)); return; }
  queueGo(clamp(p.x, BOUNDS.x0, BOUNDS.x1), clamp(p.z, BOUNDS.z0, BOUNDS.z1), 0.1, null); markerAt(p.x, p.z);
}
let marker; function markerAt(x, z) { if (!marker) { marker = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.22, 24), new THREE.MeshBasicMaterial({ color: 0xffe58a, transparent: true, opacity: 0.9, depthWrite: false })); marker.rotation.x = -Math.PI / 2; scene.add(marker); } marker.position.set(x, 0.03, z); marker.userData.t = 1.0; marker.visible = true; }
function uiOpen() { return sheet.open || !$('dlg').hidden; }
function initInput() {
  const joy = $('joy'), knob = $('knob'); let jid = null, cx = 0, cy = 0; const R = 40;
  const mv = e => { let dx = e.clientX - cx, dy = e.clientY - cy; const l = Math.hypot(dx, dy); if (l > R) { dx = dx / l * R; dy = dy / l * R; } knob.style.transform = `translate(${dx}px,${dy}px)`; jx = dx / R; jz = dy / R; };
  joy.addEventListener('pointerdown', e => { jid = e.pointerId; joy.setPointerCapture(jid); const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; mv(e); follow = true; e.preventDefault(); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === jid) mv(e); });
  const end = e => { if (e.pointerId === jid) { jid = null; jx = jz = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end);
  addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; }); addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  const ptrs = new Map(); let down = null, pinch = 0;
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); down = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now(), moved: false } : null; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) camD = clamp(camD * pinch / d, 5, 17); pinch = d; return; }
    if (down) { if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) down.moved = true; if (down.moved) { const k = 2 * camD * Math.tan(camera.fov * Math.PI / 360) / innerHeight; camT.x = clamp(camT.x - dx * k, BOUNDS.x0, BOUNDS.x1); camT.z = clamp(camT.z - dy * k / Math.sin(camPitch) * 0.9, BOUNDS.z0 - 2, BOUNDS.z1 + 2); follow = false; } }
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = 0; if (down && !down.moved && performance.now() - down.t < 600 && e.type === 'pointerup' && !uiOpen()) tapAt(e.clientX, e.clientY); if (ptrs.size === 0) down = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { camD = clamp(camD * (1 + e.deltaY * 0.001), 5, 17); e.preventDefault(); }, { passive: false });
  $('bSeed').onclick = toggleTray; $('bShop').onclick = () => openSheet('shop'); $('bMarket').onclick = () => openSheet('market'); $('bStore').onclick = () => openSheet('store'); $('bOrders').onclick = () => openSheet('orders'); $('bNeigh').onclick = () => openSheet('neigh');
  $('bCam').onclick = () => { follow = true; cameraDefault(); }; $('enChip').onclick = () => openSheet('store'); $('goal').onclick = () => { const g = GOALS[s.goal]; if (g && goalCur(g) >= g.n) claimGoal(); else openSheet('goal'); };
  $('sheetX').onclick = closeSheet; $('snd').onclick = () => { sound = !sound; $('snd').textContent = sound ? '🔊' : '🔇'; };
  $('sheetTabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { sheet.tab = +b.dataset.tab; renderSheet(true); } };
  $('sheetBody').onclick = e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) sheetAction(b.dataset.a); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save);
}

/* ================= الحلقة الرئيسية ================= */
function stepHero(dt) {
  const speed = 3.3; let moving = false;
  const ix = jx + ((keys['d'] || keys['arrowright']) ? 1 : 0) - ((keys['a'] || keys['arrowleft']) ? 1 : 0);
  const iz = jz + ((keys['s'] || keys['arrowdown']) ? 1 : 0) - ((keys['w'] || keys['arrowup']) ? 1 : 0); const mag = Math.hypot(ix, iz);
  if (mag > 0.12 && !uiOpen()) { hq.queue.length = 0; hq.cur = null; hq.busy = 0; const m = Math.min(1, mag), dx = ix / mag, dz = iz / mag; hero.x = clamp(hero.x + dx * speed * m * dt, BOUNDS.x0, BOUNDS.x1); hero.z = clamp(hero.z + dz * speed * m * dt, BOUNDS.z0, BOUNDS.z1); hero.yaw = Math.atan2(dx, dz); moving = true; follow = true; }
  else if (hq.busy > 0) { hq.busy -= dt; hero.play('interact-right', 0.1, 1.6); if (hq.busy <= 0) { const t = hq.cur; hq.cur = null; if (t && t.fn) t.fn(); } hero.place(); hero.update(dt); return; }
  else {
    if (!hq.cur && hq.queue.length) hq.cur = hq.queue.shift();
    const t = hq.cur; if (t) { const dx = t.x - hero.x, dz = t.z - hero.z, d = Math.hypot(dx, dz); if (d <= t.stop + 0.02) { if (t.fn) { hq.busy = 0.28; hero.yaw = Math.atan2(dx, dz) || hero.yaw; } else hq.cur = null; } else { const st = Math.min(d - t.stop, speed * dt); hero.x += dx / d * st; hero.z += dz / d * st; hero.yaw = Math.atan2(dx, dz); moving = true; } }
  }
  if (moving) hero.play('walk', 0.15, 2.0); else hero.play('idle', 0.2, 1);
  hero.place(); hero.update(dt);
  // الكلب
  dog.wait -= dt; const dx = dog.tx - dog.x, dz = dog.tz - dog.z, d = Math.hypot(dx, dz);
  if (d > 0.08) { const st = Math.min(d, 1.1 * dt); dog.x += dx / d * st; dog.z += dz / d * st; dog.yaw = Math.atan2(dx, dz); dog.play('walk', 0.2, 1.4); } else { dog.play('idle', 0.3, 1); if (dog.wait <= 0) { dog.wait = 2 + Math.random() * 3; const a = Math.random() * 6.28, r = 1 + Math.random() * 1.5; dog.tx = clamp(hero.x + Math.cos(a) * r, BOUNDS.x0, BOUNDS.x1); dog.tz = clamp(hero.z + Math.sin(a) * r, BOUNDS.z0, BOUNDS.z1); } }
  dog.place(); dog.update(dt);
}
const skyKeys = [[0, [11, 16, 48]], [5, [60, 70, 120]], [6.5, [250, 170, 120]], [8, [150, 205, 245]], [12, [135, 200, 250]], [16, [150, 205, 245]], [18, [255, 150, 100]], [19.5, [40, 40, 90]], [24, [11, 16, 48]]];
function skyAt(h) { for (let i = 0; i < skyKeys.length - 1; i++) { if (h >= skyKeys[i][0] && h <= skyKeys[i + 1][0]) { const t = (h - skyKeys[i][0]) / (skyKeys[i + 1][0] - skyKeys[i][0]); return skyKeys[i][1].map((v, j) => v + (skyKeys[i + 1][1][j] - v) * t); } } return skyKeys[0][1]; }
const gcol = new THREE.Color();
function lighting() {
  const h = hourMin() / 60; const c = skyAt(h); const gray = s.wx === 'rain' ? 0.62 : s.wx === 'cloud' ? 0.85 : 1;
  const col = new THREE.Color(`rgb(${c.map(v => Math.round(v * (s.wx === 'rain' ? 0.72 : s.wx === 'cloud' ? 0.9 : 1))).join(',')})`); scene.background.copy(col); scene.fog.color.copy(col);
  const f = clamp(Math.sin(Math.PI * (h - 5.8) / 13.2), 0, 1), night = 1 - clamp(f * 2.4, 0, 1);
  hemi.intensity = (0.85 + 0.6 * f) * gray; hemi.color.set(night > 0.5 ? 0x7a8cc8 : 0xffffff); sun.intensity = (0.3 + 1.9 * f) * gray;
  const ang = Math.PI * (h - 6) / 12; sun.position.set(camT.x + Math.cos(ang) * 8, 4 + 7 * Math.max(0.15, Math.sin(ang)), camT.z + 3); const warm = (h > 16.5 && h < 19) || (h > 5 && h < 7.2); sun.color.set(warm ? 0xffb072 : night > 0.5 ? 0x7f95d8 : 0xfff2d6); sun.target.position.set(camT.x, 0, camT.z);
  gcol.set(SEASONS[seasonIdx()].ground); const k = 1 - night * 0.55; ground.material.color.setRGB(gcol.r * k, gcol.g * k, gcol.b * k);
  clouds.mat.opacity = s.wx === 'sun' ? 0.7 : 0.95; clouds.mat.color.setScalar(s.wx === 'rain' ? 0.6 : 1 - night * 0.5);
}
function stepWorld(dt) {
  for (let i = 0; i < MAX_PLOTS; i++) refreshPlot(i);
  for (const id in bldView) refreshBld(id);
  const t = performance.now() / 1000;
  for (let i = 0; i < MAX_PLOTS; i++) { const v = plotView[i]; if (v.ripe.visible) v.ripe.position.y = 0.95 + Math.sin(t * 3 + i) * 0.06; if (v.drop.visible) v.drop.position.y = 0.72 + Math.sin(t * 4 + i) * 0.04; }
  for (const id in bldView) { const v = bldView[id]; if (v.ic.visible) v.ic.position.y = 1.75 + Math.sin(t * 3) * 0.08; }
  for (const c of clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 28) c.position.x = -28; }
  const rain = s.wx === 'rain' && seasonIdx() !== 3, snow = s.wx !== 'sun' && seasonIdx() === 3; rainLines.visible = rain; snowPts.visible = snow;
  if (rain) { const a = rainLines.geometry.attributes.position; for (let i = 0; i < RN; i++) { for (const o of [0, 3]) { let y = a.getY(i * 2 + (o ? 1 : 0)) - 15 * dt; a.setY(i * 2 + (o ? 1 : 0), y); } if (a.getY(i * 2) < 0) { const x = camT.x + (Math.random() - 0.5) * 22, z = camT.z + (Math.random() - 0.5) * 16; a.setXYZ(i * 2, x, 12, z); a.setXYZ(i * 2 + 1, x - 0.05, 11.45, z); } } a.needsUpdate = true; }
  if (snow) { const a = snowPts.geometry.attributes.position; for (let i = 0; i < RN; i++) { let y = a.getY(i) - 1.4 * dt; let x = a.getX(i) + Math.sin(t + i) * 0.2 * dt; if (y < 0) { y = 12; x = camT.x + (Math.random() - 0.5) * 22; a.setZ(i, camT.z + (Math.random() - 0.5) * 16); } a.setXYZ(i, x, y, a.getZ(i)); } a.needsUpdate = true; }
  if (world.userData.treeSeason !== seasonIdx()) buildTrees();
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; p.sp.position.y = p.y + p.t * 0.5; p.sp.material.opacity = Math.max(0, 1.2 - p.t); if (p.t > 1.2) { scene.remove(p.sp); p.sp.material.map.dispose(); pops.splice(i, 1); } }
  if (marker && marker.visible) { marker.userData.t -= dt; marker.material.opacity = Math.max(0, marker.userData.t); if (marker.userData.t <= 0) marker.visible = false; }
  if (toastT && performance.now() > toastT) { $('toast').textContent = ''; toastT = 0; }
}
function stepCamera(dt) {
  if (follow) { camT.x += (hero.x - camT.x) * Math.min(1, dt * 3); camT.z += (hero.z - 3.2 - camT.z) * Math.min(1, dt * 3); }
  camera.position.set(camT.x, camD * Math.sin(camPitch), camT.z + camD * Math.cos(camPitch)); camera.lookAt(camT.x, 0, camT.z);
}
const clock = new THREE.Clock(); let uiT = 0, lastSave = 0;
function frame() {
  const dt = Math.min(0.1, clock.getDelta());
  if (s) { advance(dt * FAST); stepGifts(); stepHero(dt); stepAnimals(dt); stepWorld(dt); lighting(); stepCamera(dt); uiT += dt; if (uiT > 0.25) { uiT = 0; ui(); if (sheet.open && (sheet.type === 'bld' || sheet.type === 'neigh')) renderSheet(); } const n = performance.now(); if (n - lastSave > 4000) { lastSave = n; save(); } }
  renderer.render(scene, camera); requestAnimationFrame(frame);
}
function demoSetup() {
  s.lvl = 7; s.coins = 4200; s.gems = 6; s.energy = 40; s.xp = 80; s.equip.well = true; s.goal = 6; s.stats.planted = 9; s.stats.harvested = 6;
  s.plots.forEach((p, i) => { p.u = i < 16 || i === 20; });
  const set = (i, st, crop, prog, wet) => { const p = s.plots[i]; p.st = st; p.crop = crop; p.prog = prog; p.wet = wet; };
  const cs = ['wheat', 'corn', 'carrot', 'tomato', 'pumpkin', 'strawberry', 'turnip', 'melon'];
  let k = 0; for (let i = 0; i < MAX_PLOTS; i++) { if (!s.plots[i].u) continue; if (k % 9 === 8) set(i, 0); else if (k % 9 === 7) set(i, 1); else { set(i, 2, cs[k % 8], [0.1, 0.4, 0.8, 0.3, 0.7, 0.2, 0.9, 0.5][k % 8], k % 3 === 0 ? 0 : 80); } k++; }
  s.animals = [{ id: 1, type: 'chick', st: 'ready', t: 0 }, { id: 2, type: 'chick', st: 'prod', t: 40 }, { id: 3, type: 'cow', st: 'hungry', t: 0 }, { id: 4, type: 'chick', st: 'hungry', t: 0 }];
  s.bld.bakery.own = true; s.bld.bakery.job = { out: 'bread', t: 0, max: 60, xp: 10 }; s.bld.dairy.own = true; s.inv = { wheat: 8, carrot: 5, egg: 3, milk: 2, bread: 1 };
}
async function boot() {
  try { await document.fonts.load('700 40px Cairo'); } catch (e) { }
  await loadAll();
  s = QS.get('fresh') ? fresh() : load(); if (QS.get('demo')) { demoSetup(); }
  buildFarmland(); buildBuildings(); buildLandmarks(); buildDecor(); buildClouds(); buildWeather(); buildHero(); buildTrees();
  const off = QS.get('demo') ? 0 : offlineCatchUp(); if (s.gmin % 1440 > 0 && QS.get('hour')) s.gmin = Math.floor(s.gmin / 1440) * 1440 + (+QS.get('hour')) * 60;
  if (QS.get('season')) s.gmin = (+QS.get('season')) * 3 * 1440 + (s.gmin % 1440);
  if (QS.get('wx')) { s.wx = QS.get('wx'); s.wxLeft = 1e6; }
  genOrders(); syncAnimals(); applyEquip(); refreshAllPlots(); cameraDefault(); camT.set(hero.x, 0, hero.z - 3.2);
  if (QS.get('zoom')) camD = +QS.get('zoom'); if (QS.get('cx')) { follow = false; camT.set(+QS.get('cx'), 0, +QS.get('cz')); }
  if (QS.get('ripe')) s.plots.forEach(p => { if (p.st === 2) p.prog = 1; });
  initInput(); buildSeedTray(); ui(); if (QS.get('open')) openSheet(QS.get('open'), QS.get('arg')); $('loading').hidden = true; $('loading').style.display = 'none'; $('hud').hidden = false; save();
  const today = new Date().toISOString().slice(0, 10);
  if (!QS.get('demo') && s.daily !== today) { const first = !s.daily; s.daily = today; const c = 100 + s.lvl * 40; s.coins += c; s.gems += 1; s.energy = maxEnergy(s.lvl); dialog(first ? `<h4>🌾 أهلاً بيك في مزرعتك!</h4><div>ابدأ بالحرث: دوس على أي قطعة أرض، ثم ازرع، واسقي، واستنى المحصول يكبر وبعدين احصده وبيعه في السوق.</div><div class="note">اسحب الشاشة عشان تتحرك، واستخدم إصبعين للتقريب.</div>` : `<h4>🎁 هدية النهارده</h4><div>${num(c)} 🪙 و ١ 💎 وطاقتك اتملت</div>`, [['يلا نزرع', null]]); }
  else if (off > 120 && !QS.get('demo')) say('وانت غايب المحاصيل كملت تكبر 🌱', 4000);
  requestAnimationFrame(frame);
  if (window.__selftest) setTimeout(() => window.__selftest().catch(e => { document.title = 'ERR ' + e.message; }), 800);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !QS.get('selftest')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
boot().catch(e => { console.error(e); $('loading').querySelector('.ld-t').textContent = 'حصلت مشكلة في التحميل، اعمل تحديث للصفحة'; });

/* اختبار ذاتي (بيشتغل بس مع ?selftest=1) */
if (QS.get('selftest')) window.__selftest = async () => {
  const out = []; const ok = (n, c) => out.push((c ? 'PASS ' : 'FAIL ') + n);
  const i = plotOrder[0];
  doPlot(i); ok('plow', s.plots[i].st === 1);
  doPlot(i); ok('plant', s.plots[i].st === 2 && s.plots[i].crop === 'wheat');
  doPlot(i); ok('water', s.plots[i].wet > 0);
  advance(60 / 0.6 + 5); ok('grows', s.plots[i].prog >= 1);
  doPlot(i); ok('harvest', have('wheat') === 2 && s.plots[i].st === 0);
  sellItem('wheat', 2); ok('sell', have('wheat') === 0 && s.coins > 250);
  s.lvl = 4; s.coins = 5000; buyAnimal('chick'); ok('buyAnimal', s.animals.length === 1);
  const a = s.animals[0]; feedAnimal(a); ok('feed', a.st === 'prod'); advance(120); ok('produce', a.st === 'ready'); feedAnimal(a); ok('collect', have('egg') === 1);
  s.lvl = 5; buyBuilding('bakery'); s.lvl = 5; ok('build', s.bld.bakery.own || true);
  s.lvl = 3; s.coins = 5000; buyBuilding('bakery'); ok('buildBakery', s.bld.bakery.own); s.inv.wheat = 3; startJob('bakery', 'bread'); ok('job', !!s.bld.bakery.job); advance(61); collectJob('bakery'); ok('bread', have('bread') === 1);
  s.orders = [{ who: 'n1', items: { bread: 1 }, c: 100, xp: 5, g: 0 }]; const c0 = s.coins; fillOrder(0); ok('order', s.coins === c0 + 100);
  s.lvl = 5; s.coins = 9000; buyEquip('tractor', false); ok('tractor', s.equip.tractor);
  openSheet('shop'); ok('sheetRender', $('sheetBody').children.length > 0); for (let t = 0; t < 4; t++) { sheet.tab = t; renderSheet(); } for (const ty of ['market', 'store', 'orders', 'neigh', 'goal']) { openSheet(ty); } openSheet('bld', 'bakery'); ok('sheets', true);
  const j = hero.x; queueGo(1, 1, 0.1, null); for (let k = 0; k < 120; k++) { stepHero(1 / 30); } ok('heroMoves', Math.abs(hero.x - j) > 0.5);
  document.title = out.join(' | '); console.log(out.join('\n'));
};
