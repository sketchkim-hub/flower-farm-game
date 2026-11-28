// 꽃길농장 — 화훼 절화 농장 게임 (Three.js + Blender GLB 에셋)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  SEASONS, DAYS_PER_SEASON, WEEKDAYS, FLOWERS, FLOWER_KEYS, QUALITY, TOOLS, PASSIVES, ACTIVES, ORDER_CLIENTS, xpForLevel,
} from './data.js';
import { buildWorld, setupLights, heightAt, FIELD, GREENHOUSE, SPOTS } from './world.js';

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'flowerfarm-save-v1';
const DAY_SECONDS = 300; // 06:00 → 26:00 를 실제 5분에

// ───────────── 렌더러 · 장면 ─────────────
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const SKY = { day: new THREE.Color('#BFE6FF'), dusk: new THREE.Color('#FFB98A'), night: new THREE.Color('#1D2747') };
scene.background = SKY.day.clone();
scene.fog = new THREE.Fog(SKY.day.clone(), 60, 140);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 400);
const lights = setupLights(scene);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

// ───────────── 게임 상태 ─────────────
function freshState() {
  const passives = Object.fromEntries(Object.keys(PASSIVES).map((k) => [k, 0]));
  return {
    day: 0, minutes: 360, gold: 300, xp: 0, level: 1, sp: 1,
    stamina: 100, water: 20, tool: 0, seedIdx: 0,
    seeds: { tulip: 6, rose: 3, gerbera: 3 }, fert: 3,
    bag: {}, cooler: {}, bouquets: [],
    passives, actives: { rain: false, bloom: false, swift: false }, usedToday: {},
    weather: 'sun', market: {}, orders: [], plots: [], stats: { harvested: 0, sold: 0 },
  };
}
let S = freshState();

const P = (k) => S.passives[k];
const maxStamina = () => 100 + P('stamina') * 25;
const maxWater = () => (P('irrigation') >= 3 ? 40 : 20);
const season = () => Math.floor(S.day / DAYS_PER_SEASON) % 4;
const ghUnlocked = () => [0, 6, 10, 10][P('greenhouse')];

// ───────────── 에셋 로드 ─────────────
const loader = new GLTFLoader();
// 기본은 GLB. 바이너리를 못 올리는 호스팅에서는 window.MODEL_EXT = 'gltf.json' (버퍼를 base64로 넣은 glTF)
const MODEL_EXT = window.MODEL_EXT || 'glb';
const load = (f) => new Promise((res, rej) => loader.load(`./models/${f}.${MODEL_EXT}`, (g) => res(g.scene), undefined, rej));
const assets = {};
let farmer, lantern, joints = {};
const plotVis = []; // 인덱스별 { soil, plant, key }
let cursor;

async function init() {
  try {
    [assets.farmer, assets.flowers, assets.env] = await Promise.all([load('farmer'), load('flowers'), load('environment')]);
  } catch (e) {
    $('loadmsg').textContent = '모델을 불러오지 못했습니다: ' + e.message;
    return;
  }
  assets.env.traverse((m) => { if (m.isMesh && m.material.transparent) m.material.depthWrite = false; });
  const { colliders, animated } = buildWorld(scene, assets);
  world.colliders = colliders;
  world.animated = animated;

  farmer = assets.farmer.getObjectByName('Farmer') || assets.farmer;
  farmer.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  for (const n of ['LegL', 'LegR', 'ArmL', 'ArmR', 'Head', 'Body']) joints[n] = farmer.getObjectByName(n);
  scene.add(farmer);
  lantern = new THREE.PointLight('#FFC873', 0, 9, 1.6);
  lantern.position.set(0, 1.6, 0.4);
  farmer.add(lantern);

  cursor = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 4, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
  cursor.rotation.x = -Math.PI / 2;
  cursor.geometry.rotateZ(Math.PI / 4);
  scene.add(cursor);

  createPlots();
  if (!loadGame()) newGame();
  rebuildAllPlots();
  buildToolbar();
  updateHud();
  $('loading').remove();
  $('hud').hidden = false;
  requestAnimationFrame(loop);
}

// ───────────── 밭 ─────────────
function createPlots() {
  S.plots = [];
  for (let r = 0; r < FIELD.rows; r++) {
    for (let c = 0; c < FIELD.cols; c++) {
      S.plots.push(blankPlot(FIELD.x + c * FIELD.gap, FIELD.z + r * FIELD.gap, 0, false));
    }
  }
  // 온실 베드: 2줄 × 5칸 (베드 윗면 높이 0.62)
  const zs = [2.0, 0.8, -0.4, -1.6, -2.8];
  let gi = 0;
  for (const z of zs) for (const x of [-1.6, 1.6]) {
    const p = blankPlot(GREENHOUSE.x + x, GREENHOUSE.z + z, 0.62, true);
    p.tilled = true;
    p.ghIndex = gi++;
    S.plots.push(p);
  }
}
function blankPlot(x, z, y, gh) {
  return { x, z, y, gh, ghIndex: -1, tilled: false, sp: null, growth: 0, stage: 0, budAge: 0, watered: false, fert: false, missed: 0, wilted: false };
}
const plotLocked = (p) => p.gh && p.ghIndex >= ghUnlocked();

const soilGeo = new THREE.BoxGeometry(1.12, 0.08, 1.12);
const ghSoilGeo = new THREE.BoxGeometry(1.2, 0.03, 1.08);
const SOIL = {
  grass: new THREE.MeshLambertMaterial({ color: '#7DB65C' }),
  dry: new THREE.MeshLambertMaterial({ color: '#8A6243' }),
  wet: new THREE.MeshLambertMaterial({ color: '#553826' }),
};
const WILT = new THREE.MeshLambertMaterial({ color: '#8C6B3F', flatShading: true });
const FERT_MAT = new THREE.MeshLambertMaterial({ color: '#E8E1C8' });

function rebuildAllPlots() {
  S.plots.forEach((_, i) => refreshPlot(i, true));
}
function refreshPlot(i, force = false) {
  const p = S.plots[i];
  let v = plotVis[i];
  if (!v) {
    v = plotVis[i] = { soil: new THREE.Mesh(p.gh ? ghSoilGeo : soilGeo, SOIL.dry), plant: null, key: '', fert: null };
    v.soil.position.set(p.x, p.y + (p.gh ? 0.0 : 0.04), p.z);
    v.soil.receiveShadow = true;
    scene.add(v.soil);
  }
  v.soil.visible = !plotLocked(p);
  v.soil.material = !p.tilled ? SOIL.grass : p.watered ? SOIL.wet : SOIL.dry;
  v.soil.scale.y = p.tilled ? 1 : 0.3;
  const key = p.sp ? `${p.sp}_${p.stage}${p.wilted ? 'w' : ''}` : '';
  if (key !== v.key || force) {
    if (v.plant) scene.remove(v.plant);
    v.plant = null;
    if (p.sp) {
      const src = assets.flowers.getObjectByName(`${p.sp}_${p.stage}`);
      v.plant = src.clone(true);
      v.plant.traverse((m) => {
        if (m.isMesh) {
          m.castShadow = true;
          if (p.wilted) m.material = WILT;
        }
      });
      if (p.wilted) v.plant.scale.set(1, 0.7, 1);
      v.plant.position.set(p.x, p.y + 0.05, p.z);
      v.plant.scale.multiplyScalar(1.25);
      v.plant.rotation.y = ((i * 1.7) % 6.28);
      scene.add(v.plant);
    }
    v.key = key;
  }
  if (p.fert && p.sp && !v.fert) {
    v.fert = new THREE.Mesh(new THREE.CircleGeometry(0.45, 10), FERT_MAT);
    v.fert.rotation.x = -Math.PI / 2;
    v.fert.position.set(p.x, p.y + 0.09, p.z);
    scene.add(v.fert);
  } else if ((!p.fert || !p.sp) && v.fert) {
    scene.remove(v.fert);
    v.fert = null;
  }
}

// ───────────── 플레이어 · 입력 ─────────────
const world = { colliders: [], animated: {} };
const player = { pos: new THREE.Vector3(0, 0, 7), yaw: Math.PI, vel: new THREE.Vector3(), walk: 0, act: 0, actKind: '' };
const cam = { yaw: 0, pitch: 0.72, dist: 12, target: new THREE.Vector3() };
const keys = new Set();
const stick = { x: 0, y: 0 };
let panelOpen = false;

addEventListener('keydown', (e) => {
  if (e.repeat && !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
  if (e.code === 'Escape') { closePanel(); return; }
  if (panelOpen) {
    if (['KeyK', 'KeyB', 'KeyH'].includes(e.code)) closePanel();
    return;
  }
  keys.add(e.code);
  const d = e.code.match(/^Digit([1-5])$/);
  if (d) selectTool(+d[1] - 1);
  if (e.code === 'Space') { e.preventDefault(); useTool(); }
  if (e.code === 'KeyE') interact();
  if (e.code === 'BracketLeft') cycleSeed(-1);
  if (e.code === 'BracketRight' || e.code === 'Tab') { e.preventDefault(); cycleSeed(1); }
  if (e.code === 'KeyZ') castActive('rain');
  if (e.code === 'KeyX') castActive('bloom');
  if (e.code === 'KeyC') castActive('swift');
  if (e.code === 'KeyK') openSkills();
  if (e.code === 'KeyB') openBag();
  if (e.code === 'KeyH') openHelp();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// 카메라: 드래그로 회전, 휠로 줌
let drag = null;
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') drag = { x: e.clientX, y: e.clientY }; });
addEventListener('pointerup', () => (drag = null));
addEventListener('pointermove', (e) => {
  if (!drag) return;
  cam.yaw -= (e.clientX - drag.x) * 0.006;
  cam.pitch = Math.min(1.25, Math.max(0.3, cam.pitch + (e.clientY - drag.y) * 0.004));
  drag = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('wheel', (e) => { cam.dist = Math.min(22, Math.max(5, cam.dist + e.deltaY * 0.01)); }, { passive: true });

// 터치 조이스틱
{
  const el = $('stick'), knob = $('knob');
  let id = null, cx = 0, cy = 0;
  el.addEventListener('pointerdown', (e) => {
    id = e.pointerId; el.setPointerCapture(id);
    const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const l = Math.hypot(dx, dy), m = 45;
    if (l > m) { dx *= m / l; dy *= m / l; }
    stick.x = dx / m; stick.y = dy / m;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = () => { id = null; stick.x = stick.y = 0; knob.style.transform = ''; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  $('tUse').addEventListener('click', () => useTool());
  $('tAct').addEventListener('click', () => interact());
  // 두 손가락 드래그 대신: 화면 빈 곳 한 손가락 드래그로 카메라 회전
  let tid = null, tx = 0;
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { tid = e.pointerId; tx = e.clientX; } });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerId === tid) { cam.yaw -= (e.clientX - tx) * 0.008; tx = e.clientX; } });
  canvas.addEventListener('pointerup', () => (tid = null));
}

function collide(pos) {
  const R = 0.35;
  for (const c of world.colliders) {
    if (c.r !== undefined) {
      const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + R;
      if (d < m && d > 1e-4) { pos.x = c.x + (dx / d) * m; pos.z = c.z + (dz / d) * m; }
    } else {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const ox = c.hw + R - Math.abs(dx), oz = c.hd + R - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) pos.x += Math.sign(dx || 1) * ox; else pos.z += Math.sign(dz || 1) * oz;
      }
    }
  }
  const r = Math.hypot(pos.x, pos.z);
  if (r > 42) pos.multiplyScalar(42 / r);
}

function updatePlayer(dt) {
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  ix += stick.x; iz += stick.y;
  const len = Math.hypot(ix, iz);
  const moving = len > 0.1 && !panelOpen && player.act <= 0;
  if (moving) {
    ix /= Math.max(len, 1); iz /= Math.max(len, 1);
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
    const wx = ix * c + iz * s, wz = -ix * s + iz * c;
    const speed = S.stamina <= 0 ? 2.6 : 4.6;
    player.pos.x += wx * speed * dt * Math.min(len, 1);
    player.pos.z += wz * speed * dt * Math.min(len, 1);
    const target = Math.atan2(wx, wz);
    let d = target - player.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    player.yaw += d * Math.min(1, dt * 12);
    player.walk += dt * 9;
  } else {
    player.walk *= 0.85;
  }
  collide(player.pos);
  const inGH = Math.abs(player.pos.x - GREENHOUSE.x) < 3 && Math.abs(player.pos.z - GREENHOUSE.z) < 4;
  player.pos.y = heightAt(player.pos.x, player.pos.z) + (inGH ? 0.25 : 0);
  farmer.position.copy(player.pos);
  farmer.rotation.y = player.yaw;

  // 걷기 · 작업 모션 (관절 회전)
  const sw = moving ? Math.sin(player.walk) : 0;
  joints.LegL.rotation.x = sw * 0.7;
  joints.LegR.rotation.x = -sw * 0.7;
  joints.ArmL.rotation.x = -sw * 0.6;
  joints.ArmR.rotation.x = sw * 0.6;
  joints.Body.position.y = 0.78 + (moving ? Math.abs(Math.cos(player.walk)) * 0.04 : Math.sin(performance.now() / 600) * 0.008);
  joints.Head.rotation.z = Math.sin(performance.now() / 900) * 0.04;
  if (player.act > 0) {
    player.act -= dt;
    const t = 1 - player.act / 0.45;
    const swing = Math.sin(t * Math.PI);
    if (player.actKind === 'hoe') { joints.ArmR.rotation.x = -2.6 * (1 - t) + 0.3; joints.ArmL.rotation.x = joints.ArmR.rotation.x; joints.Body.rotation.x = swing * 0.3; }
    else if (player.actKind === 'can') { joints.ArmR.rotation.x = -1.2; joints.ArmR.rotation.z = -swing * 0.3; joints.Body.rotation.x = 0.15; }
    else { joints.ArmR.rotation.x = -1.3 * swing; joints.Body.rotation.x = swing * 0.45; }
  } else {
    joints.Body.rotation.x *= 0.8;
    joints.ArmR.rotation.z *= 0.8;
  }
}

function targetPlot() {
  const fx = player.pos.x + Math.sin(player.yaw) * 1.0;
  const fz = player.pos.z + Math.cos(player.yaw) * 1.0;
  let best = -1, bd = 0.95;
  S.plots.forEach((p, i) => {
    const d = Math.hypot(p.x - fx, p.z - fz);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

// ───────────── 도구 사용 ─────────────
function selectTool(i) {
  S.tool = i;
  buildToolbar();
}
function cycleSeed(dir) {
  const owned = FLOWER_KEYS.filter((k) => (S.seeds[k] || 0) > 0);
  const list = owned.length ? owned : FLOWER_KEYS;
  const cur = list.indexOf(FLOWER_KEYS[S.seedIdx]);
  S.seedIdx = FLOWER_KEYS.indexOf(list[(cur + dir + list.length) % list.length]);
  selectTool(1);
  const k = FLOWER_KEYS[S.seedIdx];
  toast(`${FLOWERS[k].icon} ${FLOWERS[k].name} 씨앗 (${S.seeds[k] || 0}개)`);
}

function spend(n) {
  if (S.stamina < n) { toast('😵 너무 지쳤어요. 집에서 쉬세요'); return false; }
  S.stamina -= n;
  return true;
}
function animate(kind) { player.act = 0.45; player.actKind = kind; }

function useTool() {
  if (panelOpen || player.act > 0) return;
  const tool = TOOLS[S.tool].id;
  const i = targetPlot();
  if (tool === 'can' && i < 0) {
    if (nearWater()) return refill();
  }
  if (i < 0) { toast('밭 앞에서 사용하세요'); return; }
  const p = S.plots[i];
  if (plotLocked(p)) { toast('🔒 온실 관리 스킬로 베드를 열 수 있어요'); return; }

  if (tool === 'hoe') {
    if (p.wilted) { if (!spend(2)) return; Object.assign(p, { sp: null, wilted: false, fert: false }); animate('hoe'); toast('시든 꽃을 정리했어요'); }
    else if (!p.tilled) { if (!spend(3)) return; p.tilled = true; animate('hoe'); addXp(1); burst(p, '#8A6243', 10); }
    else return toast('이미 갈아 둔 밭이에요');
  } else if (tool === 'seed') {
    const k = FLOWER_KEYS[S.seedIdx];
    if (!p.tilled) return toast('먼저 괭이로 밭을 가세요');
    if (p.sp) return toast('이미 무언가 자라고 있어요');
    if (!(S.seeds[k] > 0)) return toast(`${FLOWERS[k].name} 씨앗이 없어요. 판매대에서 사세요`);
    if (!p.gh && !FLOWERS[k].seasons.includes(season())) return toast(`${FLOWERS[k].name}은(는) ${SEASONS[season()]}에 밖에서 못 키워요 → 온실 이용`);
    if (!spend(1)) return;
    S.seeds[k]--;
    Object.assign(p, { sp: k, growth: 0, stage: 0, budAge: 0, missed: 0, fert: false, wilted: false });
    animate('seed'); addXp(2); burst(p, '#8CCB5E', 8);
  } else if (tool === 'can') {
    if (S.water <= 0) return toast('💧 물통이 비었어요. 우물이나 연못에서 채우세요 (E)');
    if (!spend(1)) return;
    S.water--;
    const lv = P('irrigation');
    const targets = S.plots
      .map((q, j) => [j, Math.hypot(q.x - p.x, q.z - p.z)])
      .filter(([j, d]) => !plotLocked(S.plots[j]) && S.plots[j].tilled && (lv === 0 ? d < 0.1 : lv === 1 ? d < 1.4 : d < 1.95))
      .sort((a, b) => a[1] - b[1])
      .slice(0, lv === 1 ? 3 : 9);
    for (const [j] of targets) { S.plots[j].watered = true; refreshPlot(j); burst(S.plots[j], '#6EC6F0', 6); }
    animate('can'); addXp(1);
  } else if (tool === 'fert') {
    if (!p.sp || p.stage >= 2) return toast('자라는 중인 꽃에만 줄 수 있어요');
    if (p.fert) return toast('이미 비료를 줬어요');
    if (S.fert <= 0) return toast('비료가 없어요');
    if (!spend(1)) return;
    S.fert--; p.fert = true; animate('seed'); addXp(1);
  } else if (tool === 'shears') {
    if (!p.sp) return toast('수확할 꽃이 없어요');
    if (p.wilted) return toast('시들었어요… 괭이로 정리하세요');
    if (p.stage < 2) return toast(`아직 자라는 중 (${Math.floor(p.growth)}/${FLOWERS[p.sp].days}일)`);
    if (!spend(2)) return;
    harvest(i);
    animate('cut');
  }
  refreshPlot(i);
  updateHud();
}

function harvest(i, forceQ = 0) {
  const p = S.plots[i];
  let q = p.stage === 2 ? (p.missed === 0 ? 3 : 2) : P('cutTiming') >= 3 ? 2 : 1;
  if (forceQ) q = forceQ;
  const n = 3 + (p.fert ? 1 : 0) + P('cutTiming');
  addStems(S.bag, p.sp, q, n, 100);
  toast(`✂️ ${FLOWERS[p.sp].icon} ${FLOWERS[p.sp].name} ${n}송이 ${QUALITY[q].label}${p.stage === 2 ? ' — 봉오리 수확 적기!' : ' (만개: 꽃병 수명 짧음)'}`);
  burst(p, FLOWERS[p.sp].color, 18);
  S.stats.harvested += n;
  addXp(4 + q * 2);
  Object.assign(p, { sp: null, growth: 0, stage: 0, budAge: 0, fert: false, missed: 0, wilted: false });
  refreshPlot(i);
}

function addStems(store, sp, q, n, fresh) {
  const k = `${sp}:${q}`;
  const it = store[k] || (store[k] = { n: 0, fresh: 0 });
  it.fresh = (it.fresh * it.n + fresh * n) / (it.n + n);
  it.n += n;
}

const nearWater = () =>
  player.pos.distanceTo(new THREE.Vector3(SPOTS.well.x, player.pos.y, SPOTS.well.z)) < 2.2 ||
  Math.hypot(player.pos.x - SPOTS.pond.x, player.pos.z - SPOTS.pond.z) < SPOTS.pond.r + 1.2;
function refill() {
  S.water = maxWater();
  animate('can');
  toast('💧 물통을 가득 채웠어요');
  updateHud();
}

// ───────────── 액티브 스킬 ─────────────
function castActive(id) {
  if (panelOpen) return;
  const a = ACTIVES[id];
  if (!S.actives[id]) return toast(`🔒 ${a.name}: 스킬 창(K)에서 배우세요`);
  if (S.usedToday[id]) return toast(`${a.name}은(는) 내일 다시 쓸 수 있어요`);
  if (!spend(a.stamina)) return;
  S.usedToday[id] = true;
  if (id === 'rain') {
    S.plots.forEach((p, i) => { if (!p.gh && p.tilled) { p.watered = true; refreshPlot(i); } });
    rainBoost = 6;
    toast('🌧️ 단비가 밭을 적셔요!');
  } else if (id === 'bloom') {
    let c = 0;
    S.plots.forEach((p, i) => {
      if (p.sp && p.stage < 2 && !plotLocked(p) && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 3) {
        advanceGrowth(p, true);
        refreshPlot(i); burst(p, '#FFF3A0', 14); c++;
      }
    });
    toast(c ? `✨ ${c}칸이 한 단계 자랐어요` : '✨ 주변에 자라는 꽃이 없어요');
  } else if (id === 'swift') {
    let c = 0;
    S.plots.forEach((p, i) => {
      if (p.sp && p.stage === 2 && !p.wilted && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 4) { harvest(i, 3); c++; }
    });
    if (!c) toast('🌀 주변에 봉오리 꽃이 없어요');
  }
  animate('cut');
  addXp(5);
  updateHud();
  buildToolbar();
}

// 성장: 봉오리 전에는 물을 줘야 자람. 봉오리 이후에는 시간이 지나면 만개 → 시듦
function advanceGrowth(p, magic = false) {
  const f = FLOWERS[p.sp];
  if (magic) {
    p.growth = p.growth < 1 ? 1 : f.days;
  } else {
    p.growth += 1;
    if (Math.random() < P('greenThumb') * 0.15) p.growth += 1;
  }
  if (p.growth >= f.days) { p.stage = 2; p.budAge = 0; } else if (p.growth >= 1) p.stage = 1;
}

// ───────────── 하루 넘기기 ─────────────
function sleep(fainted = false) {
  const autoGH = P('greenhouse') >= 3;
  S.plots.forEach((p) => {
    if (!p.sp || p.wilted) { p.watered = false; return; }
    if (p.stage < 2) {
      const inSeason = p.gh || FLOWERS[p.sp].seasons.includes(season());
      if ((p.watered || (p.gh && autoGH)) && inSeason) advanceGrowth(p);
      else if (inSeason) p.missed++;
    } else {
      p.budAge++;
      if (p.budAge >= 1) p.stage = 3;
      if (p.budAge >= 3) p.wilted = true;
    }
    p.watered = false;
  });
  const decay = [25, 18, 12, 6][P('postHarvest')], coolDecay = [5, 4, 2, 0][P('postHarvest')];
  for (const [store, d] of [[S.bag, decay], [S.cooler, coolDecay]]) {
    for (const k of Object.keys(store)) {
      store[k].fresh -= d;
      if (store[k].fresh <= 0) { delete store[k]; toast('🥀 오래된 꽃이 시들어 버려졌어요'); }
    }
  }
  S.day++;
  S.minutes = 360;
  S.stamina = fainted ? Math.round(maxStamina() * 0.5) : maxStamina();
  S.usedToday = {};
  newDay();
  rebuildAllPlots();
  saveGame();
  const sea = season();
  fade(`${SEASONS[sea]} ${(S.day % DAYS_PER_SEASON) + 1}일 · ${weatherText()}`);
  if (S.day % DAYS_PER_SEASON === 0) toast(`🍃 ${SEASONS[sea]}이 왔어요! 제철 꽃: ${FLOWER_KEYS.filter((k) => FLOWERS[k].seasons.includes(sea)).map((k) => FLOWERS[k].name).join(', ') || '없음 (온실 재배)'}`);
  updateHud();
}

function newDay() {
  const r = Math.random();
  const sea = season();
  S.weather = sea === 3 ? (r < 0.3 ? 'snow' : r < 0.6 ? 'cloud' : 'sun') : r < 0.18 ? 'rain' : r < 0.42 ? 'cloud' : 'sun';
  if (S.weather === 'rain') S.plots.forEach((p) => { if (!p.gh && p.tilled) p.watered = true; });
  // 경매 시세: 제철이 아닌 꽃은 비쌈
  for (const k of FLOWER_KEYS) {
    const off = FLOWERS[k].seasons.includes(sea) ? 1 : 1.35;
    S.market[k] = +(off * (0.8 + Math.random() * 0.45)).toFixed(2);
  }
  S.orders = S.orders.filter((o) => S.day - o.day < 3);
  while (S.orders.length < 3) S.orders.push(makeOrder());
}

function makeOrder() {
  const c = ORDER_CLIENTS[Math.floor(Math.random() * ORDER_CLIENTS.length)];
  if (Math.random() < 0.25 && S.level >= 2) {
    return { id: Math.random().toString(36).slice(2), day: S.day, ...c, type: 'bouquet', reward: 260 + S.level * 40 };
  }
  const sp = FLOWER_KEYS[Math.floor(Math.random() * FLOWER_KEYS.length)];
  const n = 4 + Math.floor(Math.random() * 6) + S.level;
  const minQ = Math.random() < 0.4 ? 3 : Math.random() < 0.6 ? 2 : 1;
  return { id: Math.random().toString(36).slice(2), day: S.day, ...c, type: 'stems', sp, n, minQ, reward: Math.round(n * FLOWERS[sp].price * (1.3 + minQ * 0.25)) };
}

function newGame() {
  S = freshState();
  createPlots();
  for (let i = 0; i < 6; i++) S.plots[i].tilled = true;
  newDay();
  S.weather = 'sun';
  setTimeout(() => {
    toast('🌷 꽃길농장에 오신 걸 환영해요!');
    setTimeout(() => toast('2번 씨앗 → 밭에 심고, 3번 물뿌리개로 물을 주세요'), 2800);
    setTimeout(() => toast('꽃은 봉오리일 때 5번 가위로 잘라야 최상품 ★★★'), 5600);
  }, 400);
}

// ───────────── 상호작용 (E) ─────────────
function nearestSpot() {
  const p = player.pos;
  if (p.distanceTo(SPOTS.stall.front) < 2.4) return { id: 'stall', label: 'E: 꽃 시장 (판매 · 씨앗 · 꽃다발 · 주문)' };
  if (p.distanceTo(SPOTS.cooler.front) < 2.0) return { id: 'cooler', label: 'E: 저온 저장고 (선도 유지)' };
  if (p.distanceTo(SPOTS.house.door) < 2.0) return { id: 'house', label: 'E: 잠자기 (다음 날로)' };
  if (nearWater()) return { id: 'water', label: 'E: 물통 채우기' };
  return null;
}
function interact() {
  if (panelOpen) return;
  const s = nearestSpot();
  if (!s) return;
  if (s.id === 'stall') openMarket();
  else if (s.id === 'cooler') openCooler();
  else if (s.id === 'house') sleep();
  else if (s.id === 'water') refill();
}

// ───────────── 경험치 ─────────────
function addXp(n) {
  S.xp += n;
  while (S.xp >= xpForLevel(S.level)) {
    S.xp -= xpForLevel(S.level);
    S.level++;
    S.sp++;
    toast(`🎉 레벨 ${S.level}! 스킬 포인트 +1 (K)`);
    burst({ x: player.pos.x, y: player.pos.y + 1, z: player.pos.z }, '#FFD23F', 30);
  }
}

// ───────────── 가격 ─────────────
const stemPrice = (sp, q, fresh) =>
  Math.max(1, Math.round(FLOWERS[sp].price * QUALITY[q].mult * (S.market[sp] || 1) * (0.4 + 0.6 * fresh / 100) * (1 + P('bargain') * 0.1)));

// ───────────── UI ─────────────
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  $('toasts').append(t);
  while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => t.remove(), 2700);
}
function fade(msg) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;background:#1d2747;color:#fff;display:grid;place-items:center;font:28px Jua,sans-serif;z-index:40;transition:opacity 1.2s;pointer-events:none';
  d.textContent = '🌙 … ' + msg;
  document.body.append(d);
  setTimeout(() => (d.style.opacity = 0), 900);
  setTimeout(() => d.remove(), 2200);
}
const weatherIcon = () => ({ sun: '☀️', cloud: '⛅', rain: '🌧️', snow: '❄️' })[S.weather];
const weatherText = () => ({ sun: '맑음', cloud: '흐림', rain: '비 (밭에 물이 저절로)', snow: '눈' })[S.weather];

function buildToolbar() {
  const tb = $('toolbar');
  tb.innerHTML = '';
  TOOLS.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'slot' + (S.tool === i ? ' on' : '');
    b.title = `${t.name}: ${t.desc}`;
    let extra = '';
    if (t.id === 'seed') {
      const k = FLOWER_KEYS[S.seedIdx];
      extra = `<span class="sub">${FLOWERS[k].icon}</span><span class="n">${S.seeds[k] || 0}</span>`;
    }
    if (t.id === 'fert') extra = `<span class="n">${S.fert}</span>`;
    if (t.id === 'can') extra = `<span class="n">${S.water}</span>`;
    b.innerHTML = `<span class="k">${t.key}</span>${t.icon}${extra}`;
    b.onclick = () => (t.id === 'seed' && S.tool === i ? cycleSeed(1) : selectTool(i));
    tb.append(b);
  });
  const ac = $('actives');
  ac.innerHTML = '';
  for (const [id, a] of Object.entries(ACTIVES)) {
    const b = document.createElement('button');
    b.className = 'slot' + (S.actives[id] ? '' : ' locked');
    b.title = `${a.name} (${a.key}) — ${a.desc} · 체력 ${a.stamina}`;
    b.innerHTML = `<span class="k">${a.key}</span>${a.icon}${S.usedToday[id] ? '<span class="cd">내일</span>' : ''}`;
    b.onclick = () => castActive(id);
    ac.append(b);
  }
}

function updateHud() {
  const sea = season();
  $('date').textContent = `${SEASONS[sea]} ${(S.day % DAYS_PER_SEASON) + 1}일 (${WEEKDAYS[S.day % 7]})${S.day >= 28 ? ` · ${Math.floor(S.day / 28) + 1}년차` : ''}`;
  const h = Math.floor(S.minutes / 60) % 24, m = Math.floor(S.minutes % 60 / 10) * 10;
  $('clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  $('weather').textContent = weatherIcon();
  $('gold').textContent = `💰 ${S.gold.toLocaleString()}`;
  $('lvl').textContent = `Lv.${S.level}`;
  $('xpbar').style.width = `${(S.xp / xpForLevel(S.level)) * 100}%`;
  $('sp').textContent = S.sp || '';
  $('stam').style.width = `${(S.stamina / maxStamina()) * 100}%`;
  $('waterbar').style.width = `${(S.water / maxWater()) * 100}%`;
  const tb = $('toolbar').children;
  if (tb[2]) tb[2].querySelector('.n').textContent = S.water;
  if (tb[1]) tb[1].querySelector('.n').textContent = S.seeds[FLOWER_KEYS[S.seedIdx]] || 0;
  if (tb[3]) tb[3].querySelector('.n').textContent = S.fert;
}

function openPanel(html, after) {
  panelOpen = true;
  keys.clear();
  $('panelBody').innerHTML = html;
  $('panel').hidden = false;
  after && after($('panelBody'));
}
function closePanel() {
  panelOpen = false;
  $('panel').hidden = true;
  updateHud();
  buildToolbar();
}
$('panelClose').onclick = closePanel;
$('panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') closePanel(); });
$('btnSkills').onclick = () => openSkills();
$('btnBag').onclick = () => openBag();
$('btnHelp').onclick = () => openHelp();

const qBadge = (q) => `<span style="color:#e3a92b">${QUALITY[q].label}</span>`;
const bagRows = (store) =>
  Object.entries(store).sort().map(([k, it]) => {
    const [sp, q] = k.split(':');
    return { k, sp, q: +q, it };
  });

let marketTab = 'sell';
function openMarket(tab = marketTab) {
  marketTab = tab;
  const tabs = [['sell', '판매'], ['seeds', '씨앗 상점'], ['bouquet', '꽃다발'], ['orders', `주문 (${S.orders.length})`]];
  let body = '';
  if (tab === 'sell') {
    const rows = bagRows(S.bag);
    body = rows.length
      ? `<div class="grid">${rows.map(({ k, sp, q, it }) => {
        const pr = stemPrice(sp, q, it.fresh);
        return `<div class="item"><div class="t">${FLOWERS[sp].icon} ${FLOWERS[sp].name} ${qBadge(q)}</div>
          <div class="d">${it.n}송이 · 선도 ${Math.round(it.fresh)}% · 시세 ×${S.market[sp]}</div>
          <div class="row"><b>${pr}G/송이</b><button data-sell="${k}">모두 판매 ${pr * it.n}G</button></div></div>`;
      }).join('')}</div>`
      : '<p class="muted">가방에 꽃이 없어요. 봉오리일 때 가위로 수확해 오세요.</p>';
    body += S.bouquets.length ? `<h3>꽃다발 ${S.bouquets.length}개</h3><button class="btn alt" data-sellbq>꽃다발 모두 판매 (${S.bouquets.reduce((a, b) => a + b, 0)}G)</button>` : '';
  } else if (tab === 'seeds') {
    const sea = season();
    body = `<p class="muted">지금은 <b>${SEASONS[sea]}</b>. 제철이 아닌 꽃은 온실에서만 키울 수 있지만 시세가 높아요.</p><div class="grid">${FLOWER_KEYS.map((k) => {
      const f = FLOWERS[k];
      const inS = f.seasons.includes(sea);
      return `<div class="item" style="${inS ? 'border-color:#5e8c61' : ''}"><div class="t">${f.icon} ${f.name} ${inS ? '🟢 제철' : ''}</div>
        <div class="d">${f.seasons.map((s) => SEASONS[s]).join('·')} · 봉오리까지 ${f.days}일 · 기준가 ${f.price}G</div>
        <div class="d">${f.tip}</div>
        <div class="row"><span>보유 ${S.seeds[k] || 0}</span><span><button data-buy="${k}" data-n="1" ${S.gold < f.seed ? 'disabled' : ''}>1개 ${f.seed}G</button>
        <button data-buy="${k}" data-n="5" ${S.gold < f.seed * 5 ? 'disabled' : ''}>5개</button></span></div></div>`;
    }).join('')}
    <div class="item"><div class="t">🧪 비료 5포</div><div class="d">자라는 꽃에 주면 수확량 +1 송이</div><div class="row"><span>보유 ${S.fert}</span><button data-fert ${S.gold < 50 ? 'disabled' : ''}>50G</button></div></div></div>`;
  } else if (tab === 'bouquet') {
    const kinds = FLOWER_KEYS.filter((sp) => countSp(sp) >= 3);
    const mult = 1.3 + P('floristry') * 0.2;
    body = `<p>서로 다른 꽃 <b>3종 × 3송이</b>를 묶어 꽃다발을 만들어요. 가치 = 꽃값 합계 × ${mult.toFixed(1)} (플로리스트 스킬로 상승)</p>
      <p class="muted">재료로 쓸 수 있는 꽃: ${kinds.map((k) => FLOWERS[k].icon + FLOWERS[k].name).join(', ') || '없음'}</p>
      <button class="btn" data-mkbq ${kinds.length < 3 ? 'disabled' : ''}>💐 꽃다발 만들기</button>
      <p class="muted">보유 꽃다발: ${S.bouquets.length ? S.bouquets.map((v) => v + 'G').join(', ') : '없음'}</p>`;
  } else {
    body = `<div class="grid">${S.orders.map((o) => {
      const left = 3 - (S.day - o.day);
      if (o.type === 'bouquet') {
        return `<div class="item"><div class="t">${o.icon} ${o.who}</div><div class="d">💐 꽃다발 1개 · ${left}일 남음</div>
          <div class="row"><b>${o.reward}G</b><button data-order="${o.id}" ${S.bouquets.length ? '' : 'disabled'}>납품</button></div></div>`;
      }
      const have = countSp(o.sp, o.minQ);
      return `<div class="item"><div class="t">${o.icon} ${o.who}</div>
        <div class="d">${FLOWERS[o.sp].icon} ${FLOWERS[o.sp].name} ${o.n}송이 · ${qBadge(o.minQ)} 이상 · ${left}일 남음</div>
        <div class="row"><b>${o.reward}G</b><button data-order="${o.id}" ${have >= o.n ? '' : 'disabled'}>납품 (${have}/${o.n})</button></div></div>`;
    }).join('')}</div><p class="muted">주문은 매일 아침 새로 들어오고 3일이 지나면 사라져요. 납품하면 경험치 +25.</p>`;
  }
  openPanel(
    `<h2>🌸 꽃 시장</h2><div class="row"><span>💰 ${S.gold.toLocaleString()}G</span><span class="muted">오늘 경매 시세는 아침마다 바뀝니다</span></div>
     <div class="tabs">${tabs.map(([id, l]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${l}</button>`).join('')}</div>${body}`,
    (el) => {
      el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => openMarket(b.dataset.tab)));
      el.querySelectorAll('[data-sell]').forEach((b) => (b.onclick = () => {
        const k = b.dataset.sell, it = S.bag[k], [sp, q] = k.split(':');
        const g = stemPrice(sp, +q, it.fresh) * it.n;
        S.gold += g; S.stats.sold += it.n; delete S.bag[k];
        addXp(Math.ceil(g / 15));
        toast(`💰 +${g}G`);
        openMarket();
      }));
      el.querySelector('[data-sellbq]')?.addEventListener('click', () => {
        const g = S.bouquets.reduce((a, b) => a + b, 0);
        S.gold += g; S.bouquets = []; addXp(Math.ceil(g / 15)); toast(`💐 +${g}G`); openMarket();
      });
      el.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => {
        const k = b.dataset.buy, n = +b.dataset.n, cost = FLOWERS[k].seed * n;
        if (S.gold < cost) return;
        S.gold -= cost; S.seeds[k] = (S.seeds[k] || 0) + n; S.seedIdx = FLOWER_KEYS.indexOf(k);
        openMarket();
      }));
      el.querySelector('[data-fert]')?.addEventListener('click', () => { if (S.gold >= 50) { S.gold -= 50; S.fert += 5; openMarket(); } });
      el.querySelector('[data-mkbq]')?.addEventListener('click', () => {
        const kinds = FLOWER_KEYS.filter((sp) => countSp(sp) >= 3).sort((a, b) => FLOWERS[b].price - FLOWERS[a].price).slice(0, 3);
        let v = 0;
        for (const sp of kinds) v += takeStems(sp, 3, 1);
        v = Math.round(v * (1.3 + P('floristry') * 0.2));
        S.bouquets.push(v);
        addXp(15);
        toast(`💐 꽃다발 완성! 가치 ${v}G`);
        openMarket();
      });
      el.querySelectorAll('[data-order]').forEach((b) => (b.onclick = () => {
        const o = S.orders.find((x) => x.id === b.dataset.order);
        if (o.type === 'bouquet') S.bouquets.sort((a, b2) => a - b2).shift();
        else takeStems(o.sp, o.n, o.minQ);
        S.gold += o.reward; addXp(25);
        S.orders = S.orders.filter((x) => x !== o);
        toast(`${o.icon} ${o.who}: 고마워요! +${o.reward}G`);
        openMarket();
      }));
    },
  );
}
function countSp(sp, minQ = 1) {
  return bagRows(S.bag).filter((r) => r.sp === sp && r.q >= minQ).reduce((a, r) => a + r.it.n, 0);
}
// 품질 높은 것부터 n송이 꺼냄. 꺼낸 꽃의 판매가 합계 반환
function takeStems(sp, n, minQ) {
  let v = 0;
  for (const q of [3, 2, 1]) {
    if (q < minQ) continue;
    const k = `${sp}:${q}`, it = S.bag[k];
    if (!it) continue;
    const t = Math.min(n, it.n);
    v += stemPrice(sp, q, it.fresh) * t;
    it.n -= t; n -= t;
    if (it.n <= 0) delete S.bag[k];
    if (!n) break;
  }
  return v;
}

function openCooler() {
  const table = (store, act, label) => {
    const rows = bagRows(store);
    return rows.length
      ? `<table class="inv">${rows.map(({ k, sp, q, it }) => `<tr><td>${FLOWERS[sp].icon} ${FLOWERS[sp].name} ${qBadge(q)}</td><td>${it.n}송이</td><td>선도 ${Math.round(it.fresh)}%</td><td><button class="btn" data-${act}="${k}">${label}</button></td></tr>`).join('')}</table>`
      : '<p class="muted">비어 있어요</p>';
  };
  openPanel(
    `<h2>❄️ 저온 저장고 (2~4℃)</h2><p class="muted">수확한 꽃을 차갑게 보관하면 선도가 천천히 떨어져요. 가방 속 꽃은 하루에 ${[25, 18, 12, 6][P('postHarvest')]}%, 저장고 안의 꽃은 ${[5, 4, 2, 0][P('postHarvest')]}%씩 줄어듭니다.</p>
     <h3>가방</h3>${table(S.bag, 'put', '넣기')}<h3>저장고</h3>${table(S.cooler, 'take', '꺼내기')}
     <p><button class="btn" data-putall>모두 넣기</button> <button class="btn alt" data-takeall>모두 꺼내기</button></p>`,
    (el) => {
      const move = (from, to, k) => { const it = from[k]; addStems(to, ...k.split(':').map((x, i) => (i ? +x : x)), it.n, it.fresh); delete from[k]; };
      el.querySelectorAll('[data-put]').forEach((b) => (b.onclick = () => { move(S.bag, S.cooler, b.dataset.put); openCooler(); }));
      el.querySelectorAll('[data-take]').forEach((b) => (b.onclick = () => { move(S.cooler, S.bag, b.dataset.take); openCooler(); }));
      el.querySelector('[data-putall]').onclick = () => { Object.keys(S.bag).forEach((k) => move(S.bag, S.cooler, k)); openCooler(); };
      el.querySelector('[data-takeall]').onclick = () => { Object.keys(S.cooler).forEach((k) => move(S.cooler, S.bag, k)); openCooler(); };
    },
  );
}

function openSkills() {
  const pips = (l, m) => '●'.repeat(l) + '○'.repeat(m - l);
  openPanel(
    `<h2>🌟 스킬</h2><div class="row"><span>Lv.${S.level} · 남은 스킬 포인트 <b>${S.sp}</b></span><span class="muted">레벨업마다 +1 포인트</span></div>
     <h3>패시브 스킬 (1포인트/단계)</h3><div style="display:grid;gap:6px">${Object.entries(PASSIVES).map(([id, s]) => {
      const l = S.passives[id];
      return `<div class="skill"><div class="ic">${s.icon}</div><div><b>${s.name}</b> <span class="pips">${pips(l, s.max)}</span>
        <div class="muted">현재: ${s.desc(l)}${l < s.max ? `<br>다음: ${s.desc(l + 1)}` : ''}</div></div>
        <button class="btn" data-up="${id}" ${l >= s.max || S.sp < 1 ? 'disabled' : ''}>${l >= s.max ? '최대' : '배우기'}</button></div>`;
    }).join('')}</div>
     <h3>액티브 스킬 (2포인트, 하루 1번)</h3><div style="display:grid;gap:6px">${Object.entries(ACTIVES).map(([id, a]) => `<div class="skill"><div class="ic">${a.icon}</div>
        <div><b>${a.name}</b> <kbd>${a.key}</kbd><div class="muted">${a.desc} · 체력 ${a.stamina}</div></div>
        <button class="btn alt" data-learn="${id}" ${S.actives[id] || S.sp < a.cost ? 'disabled' : ''}>${S.actives[id] ? '습득' : '배우기'}</button></div>`).join('')}</div>`,
    (el) => {
      el.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => {
        const id = b.dataset.up;
        S.sp--; S.passives[id]++;
        if (id === 'stamina') S.stamina = maxStamina();
        if (id === 'greenhouse') { rebuildAllPlots(); toast('🏡 온실 베드가 열렸어요! (서쪽 유리온실)'); }
        openSkills();
      }));
      el.querySelectorAll('[data-learn]').forEach((b) => (b.onclick = () => {
        const id = b.dataset.learn;
        S.sp -= ACTIVES[id].cost; S.actives[id] = true;
        openSkills();
      }));
    },
  );
}

function openBag() {
  const rows = bagRows(S.bag);
  openPanel(
    `<h2>🎒 가방</h2><h3>씨앗</h3><p>${FLOWER_KEYS.map((k) => `${FLOWERS[k].icon} ${FLOWERS[k].name} ${S.seeds[k] || 0}`).join(' · ')}</p>
     <p>🧪 비료 ${S.fert} · 💧 물 ${S.water}/${maxWater()} · 💐 꽃다발 ${S.bouquets.length}</p>
     <h3>수확한 꽃</h3>${rows.length ? `<table class="inv"><tr><th>꽃</th><th>수량</th><th>선도</th><th>예상가</th></tr>${rows.map(({ sp, q, it }) => `<tr><td>${FLOWERS[sp].icon} ${FLOWERS[sp].name} ${qBadge(q)}</td><td>${it.n}</td><td>${Math.round(it.fresh)}%</td><td>${stemPrice(sp, q, it.fresh)}G</td></tr>`).join('')}</table>` : '<p class="muted">없음</p>'}
     <h3>기록</h3><p class="muted">수확 ${S.stats.harvested}송이 · 판매 ${S.stats.sold}송이</p>
     <p><button class="btn alt" id="resetBtn">처음부터 다시 하기</button></p>`,
    (el) => {
      const rb = el.querySelector('#resetBtn');
      rb.onclick = () => {
        if (!rb.dataset.armed) { rb.dataset.armed = '1'; rb.textContent = '정말 지울까요? 한 번 더 누르면 새로 시작'; return; }
        try { localStorage.removeItem(SAVE_KEY); } catch { /* 저장소 없음 */ }
        newGame(); rebuildAllPlots(); player.pos.set(0, 0, 7); closePanel();
      };
    },
  );
}

function openHelp() {
  openPanel(`<h2>🌷 꽃길농장 도움말</h2>
  <ul class="help">
    <li><b>이동</b> WASD / 방향키 (모바일: 왼쪽 조이스틱) · <b>카메라</b> 마우스 드래그, 휠 줌</li>
    <li><b>도구</b> 1 괭이 · 2 씨앗 ( [ ] 또는 Tab 으로 품종 변경) · 3 물뿌리개 · 4 비료 · 5 전정가위 → <b>Space</b> 로 사용</li>
    <li><b>E</b> 상호작용: 판매대(시장) · 저온 저장고 · 집 문 앞(잠자기) · 우물/연못(물 채우기)</li>
    <li><b>Z X C</b> 액티브 스킬 · <b>K</b> 스킬 · <b>B</b> 가방</li>
  </ul>
  <h3>절화 재배 요령</h3>
  <ul class="help">
    <li>새싹 → 생장 → <b>봉오리</b> → 만개 → 시듦. 물을 준 날만 자라요.</li>
    <li>절화는 <b>봉오리 단계에서 잘라야</b> 꽃병에서 오래 갑니다. 봉오리 수확 ★★★, 물을 거른 날이 있으면 ★★, 만개 후 수확은 ★.</li>
    <li>봉오리가 되면 다음 날 만개하고, 사흘째에는 시들어요. 타이밍이 중요!</li>
    <li>수확한 꽃은 매일 선도가 떨어져요. <b>저온 저장고</b>에 넣어 두면 천천히 시듭니다.</li>
    <li>계절마다 키울 수 있는 꽃이 달라요. 제철이 아닌 꽃은 <b>온실</b>(온실 관리 스킬)에서 키우면 비싸게 팔 수 있어요.</li>
    <li>비 오는 날엔 야외 밭에 물이 저절로. 밤 2시가 넘으면 기절해서 체력이 절반만 회복돼요.</li>
  </ul>`);
}

// ───────────── 파티클 ─────────────
const particles = [];
const pGeo = new THREE.IcosahedronGeometry(0.06, 0);
function burst(p, color, n) {
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(pGeo, mat);
    m.position.set(p.x + (Math.random() - 0.5) * 0.6, (p.y || 0) + 0.3 + Math.random() * 0.4, p.z + (Math.random() - 0.5) * 0.6);
    m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 2, 2 + Math.random() * 2, (Math.random() - 0.5) * 2);
    m.userData.life = 0.8 + Math.random() * 0.4;
    scene.add(m);
    particles.push(m);
  }
}
// 비 · 눈
const RAIN_N = 900;
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(RAIN_N * 3), 3));
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: '#cfe8ff', size: 0.09, transparent: true, opacity: 0.8 }));
rain.frustumCulled = false;
scene.add(rain);
let rainBoost = 0;
for (let i = 0; i < RAIN_N; i++) rainGeo.attributes.position.setXYZ(i, (Math.random() - 0.5) * 40, Math.random() * 20, (Math.random() - 0.5) * 40);

function updateFx(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const m = particles[i];
    m.userData.life -= dt;
    m.userData.v.y -= 9 * dt;
    m.position.addScaledVector(m.userData.v, dt);
    m.scale.setScalar(Math.max(0.01, m.userData.life));
    if (m.userData.life <= 0) { scene.remove(m); particles.splice(i, 1); }
  }
  rainBoost = Math.max(0, rainBoost - dt);
  const raining = S.weather === 'rain' || rainBoost > 0;
  const snowing = S.weather === 'snow';
  rain.visible = raining || snowing;
  if (rain.visible) {
    rain.material.size = snowing ? 0.16 : 0.09;
    rain.material.color.set(snowing ? '#ffffff' : '#cfe8ff');
    const pos = rainGeo.attributes.position;
    const fall = snowing ? 2 : 16;
    for (let i = 0; i < RAIN_N; i++) {
      let y = pos.getY(i) - fall * dt;
      let x = pos.getX(i) + (snowing ? Math.sin(performance.now() / 700 + i) * dt * 0.5 : 0);
      if (y < 0) { y = 20; x = player.pos.x + (Math.random() - 0.5) * 40; pos.setZ(i, player.pos.z + (Math.random() - 0.5) * 40); }
      pos.setY(i, y); pos.setX(i, x);
    }
    pos.needsUpdate = true;
  }
}

// ───────────── 시간 · 하늘 ─────────────
const tmpC = new THREE.Color();
function updateSky() {
  const t = (S.minutes - 360) / 1200; // 0 = 06:00, 1 = 26:00
  const hour = S.minutes / 60;
  let dayAmt;
  if (hour < 7) dayAmt = 0.55 + (hour - 6) * 0.45;
  else if (hour < 17.5) dayAmt = 1;
  else if (hour < 20) dayAmt = 1 - (hour - 17.5) / 2.5;
  else dayAmt = 0;
  const dusk = hour > 16.5 && hour < 20.5 ? Math.sin(((hour - 16.5) / 4) * Math.PI) : hour < 7 ? 0.5 : 0;
  tmpC.copy(SKY.night).lerp(SKY.day, dayAmt).lerp(SKY.dusk, dusk * 0.55);
  if (S.weather !== 'sun') tmpC.lerp(new THREE.Color('#9aa7b5'), 0.35 * dayAmt);
  scene.background.copy(tmpC);
  scene.fog.color.copy(tmpC);
  const ang = t * Math.PI * 0.95 + 0.1;
  lights.sun.position.set(player.pos.x + Math.cos(ang) * 40, Math.sin(ang) * 45 + 5, player.pos.z + 18);
  lights.sun.target.position.copy(player.pos);
  lights.sun.intensity = (S.weather === 'sun' ? 2.6 : 1.1) * Math.max(0.05, dayAmt);
  lights.sun.color.copy(new THREE.Color('#FFF4DC')).lerp(new THREE.Color('#FF9E5E'), dusk);
  lights.hemi.intensity = 0.35 + dayAmt * 1.1;
  renderer.toneMappingExposure = 0.8 + dayAmt * 0.3;
  if (lantern) lantern.intensity = (1 - dayAmt) * 6;
}

// ───────────── 저장 ─────────────
function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ S, pos: player.pos.toArray() })); } catch { /* 저장 불가 */ }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    const base = freshState();
    S = { ...base, ...d.S, passives: { ...base.passives, ...d.S.passives } };
    if (d.pos) player.pos.fromArray(d.pos);
    toast('💾 이어서 플레이합니다');
    return true;
  } catch { return false; }
}
setInterval(() => saveGame(), 20000);

// ───────────── 메인 루프 ─────────────
const clock = new THREE.Clock();
let hudTimer = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!panelOpen) {
    S.minutes += (dt * 1200) / DAY_SECONDS;
    if (S.minutes >= 1560) { toast('😵 너무 늦게까지 일해서 기절했어요…'); sleep(true); player.pos.copy(SPOTS.house.door).add(new THREE.Vector3(0, 0, 1)); }
  }
  updatePlayer(dt);
  updateFx(dt);
  updateSky();

  // 카메라 추적
  cam.target.lerp(player.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), Math.min(1, dt * 6));
  camera.position.set(
    cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
    cam.target.y + Math.sin(cam.pitch) * cam.dist,
    cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
  );
  camera.lookAt(cam.target);

  // 커서 · 프롬프트
  const ti = targetPlot();
  cursor.visible = ti >= 0 && !panelOpen;
  if (ti >= 0) {
    const p = S.plots[ti];
    cursor.position.set(p.x, p.y + 0.12, p.z);
    cursor.material.color.set(plotLocked(p) ? '#ff8080' : p.sp && p.stage === 2 ? '#FFD23F' : '#ffffff');
  }
  const spot = nearestSpot();
  let label = spot?.label;
  if (!label && ti >= 0) {
    const p = S.plots[ti];
    if (plotLocked(p)) label = '🔒 온실 베드 (온실 관리 스킬)';
    else if (p.sp) {
      const f = FLOWERS[p.sp];
      const st = p.wilted ? '시듦 🥀' : ['새싹', '생장 중', '봉오리 ✂️ 수확 적기!', '만개 (빨리 수확!)'][p.stage];
      label = `${f.icon} ${f.name} · ${st}${p.stage < 2 ? ` · ${Math.floor(p.growth)}/${f.days}일` : ''}${p.watered ? ' · 💧' : p.stage < 2 ? ' · 물 필요' : ''}${p.fert ? ' · 🧪' : ''}`;
    } else label = p.tilled ? '빈 밭 · 씨앗(2)을 심을 수 있어요' : '잔디 · 괭이(1)로 갈기';
  }
  $('prompt').hidden = !label || panelOpen;
  if (label) $('prompt').textContent = label;

  // 풍경 애니메이션
  const a = world.animated;
  if (a.blades) a.blades.rotation.z += dt * 0.6;
  for (const c of a.clouds) { c.position.x += dt * 0.8; if (c.position.x > 100) c.position.x = -100; }
  const tt = performance.now() / 1000;
  plotVis.forEach((v, i) => { if (v.plant) v.plant.rotation.z = Math.sin(tt * 1.6 + i) * 0.03; });

  hudTimer -= dt;
  if (hudTimer <= 0) { updateHud(); hudTimer = 0.25; }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// 디버그/테스트용 훅
window.__farm = { get S() { return S; }, sleep, player, cam, openMarket, openSkills, castActive, rebuildAllPlots, refreshPlot, useTool, selectTool };

init();
