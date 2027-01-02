// 꽃길농장 — 화훼 절화 농장 게임 (Three.js + Blender GLB 에셋)
import './fonts.css';   // 내장 글꼴 (Noto Sans KR · Jua)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { lang, LANGS, setLang, translateDom } from './i18n/index.js';
import { createIdle, idleMuted } from './idle.js';   // 방치 농장 (하루에 하루씩 자동 농사)
const STEAM = typeof __STEAM__ !== 'undefined' && __STEAM__;   // Steam(PC 앱) 판: 광고 없음
translateDom();   // index.html 에 박힌 글자를 고른 언어로
if (lang !== 'ko') document.title = __t('꽃길농장 · 봉오리일 때 잘라 파는 3D 화훼 농장 게임');
import {
  SEASONS, DAYS_PER_SEASON, WEEKDAYS, FLOWERS, FLOWER_KEYS, QUALITY, TOOLS, PASSIVES, ACTIVES, ORDER_CLIENTS, xpForLevel,
  PLANTABLE, KIND_LABEL, WILD_BY_SEASON, EXPANSIONS, CARRIERS, TANK_CAP, TONIC_ICON, TONIC_TXT, SPRAY_ICON, VINYL, TILLER, TILLER_ICON,
  priceScale, scaledPrice,
} from './data.js';
import { buildWorld, setupLights, applySeason, heightAt, FIELD, GREENHOUSE, GREENHOUSE2, SPOTS, LAND, GH_BEDS, TANKS, PATHS, greenhouseColliders } from './world.js';
import { careShape, careFootprint, careApplyPlan } from './care.js';
import { applyWeedGrowth } from './weeds.js';
import {
  pestWage, pestProtected, pestRole, pickPestTarget, applyWorkerSpray, migrateWorkers,
  PEST_WALK_SPEED, PEST_WORK_SECONDS,
} from './pest.js';
import { coolerCapacity, storageMultiplier } from './storage.js';
import {
  HARVEST_WORKER_IDS, WORKER_NAMES, HARVEST_APRON, isHarvestWorker, workerJob,
  harvestCarryCap, workerSpeedMult, harvestCartScale, workerUpgradeCost,
  migrateHarvestWorkers, migrateWorkerLevels, hiredHarvestIds, pickNearestPlot,
} from './workers.js';
import {
  plantWage, canPlantPlot, applyWorkerPlant, anyPlantableSeed,
} from './plant.js';
import {
  GRADES, STEMS_PER_BUNDLE, MARKET_REF, calendar, activeEvents, initMarket, advanceMarket, bundlePrice, forecastPrice, change,
  loadRealPrices, won, sparkline, ensureMarket,
} from './economy.js';
import { bouquetMix, bouquetBatchPlan, bouquetFits } from './bouquet.js';
import { createAds, REWARDED } from './ads.js';
import { createIAP } from './iap.js';
import { isReviewMilestone, maybeRequestReview } from './inAppReview.js';
import { shopHtml, bindShop, SHOP_CSS } from './shopUI.js';
import { createDecorView } from './decor.js';
import {
  emptyCharacter, migrateCharacter, characterContext, lookOf, equipItem, unequipSlot,
  buyCosmetic, grantPack, syncPlayUnlocks, DEFAULT_LOOK,
} from './character.js';
import { withJosa } from './josa.js';
import { applyFarmerLook, createLookPreview } from './characterView.js';
import { customizeHtml, bindCustomize, CHAR_CSS } from './characterUI.js';
import { freshGemContext, marketTabs, purchase, applyGrant } from './gemShop.js';
import { createAudio } from './audio.js';
import { setupSnapshot } from './snapshot.js';
import { setupFarmShare } from './farmShare.js';
import { setupReferral } from './referral.js';
import { normalizeReferralSave } from './referralCore.js';
import { localDateKey, formatRemainUntilMidnight } from './localDate.js';
import {
  emptyCheckin, normalizeCheckin, canClaimCheckin, claimCheckin, grantCheckinReward,
  shouldPromptCheckin, markCheckinPrompted, checkinHtml, rewardBits,
} from './checkin.js';
import {
  emptyDailySpecial, normalizeDailySpecial, dailyOrdersHtml, fulfillDailyOrder, readyDailyOrders,
} from './dailyOrders.js';
import {
  emptySmartfarm, normalizeSmartfarm, skillUnlockStatus, learnSkill, startStage, tickSmartfarmDay,
  applyClimateControl, feedFish, plantHydro, harvestHydro, harvestAllReady, completeHarvestOrder,
  solveDiagnosis, nextQuestHint, SMARTFARM_SKILL,
} from './smartfarm.js';
import {
  SMARTFARM_SITE, INDOOR, buildOutdoorSmartfarm, outdoorColliders, buildIndoorScene,
} from './smartfarmWorld.js';
import {
  questHtml, skillBlockHtml, controlHtml, hydroHtml, aquaHtml, cultureHtml, shopHtmlSf,
  bookHtml, endingHtml, tutorialHtml,
} from './smartfarmUI.js';

const sfx = createAudio();

const $ = (id) => document.getElementById(id);
const SAVE_KEY = 'flowerfarm-save-v3';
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
  lastAlertKey = '';
  renderAlerts();
});

// ───────────── 게임 상태 ─────────────
function freshState() {
  const passives = Object.fromEntries(Object.keys(PASSIVES).map((k) => [k, 0]));
  return {
    day: 0, minutes: 360, gold: 3000000, xp: 0, level: 1, sp: 1,
    stamina: 100, water: 20, tool: 0, seedIdx: 0,
    seeds: { tulip: 6, rose: 3, gerbera: 3 }, fert: 3, tonic: 1,
    bag: {}, cooler: {}, bouquets: [], carrier: 'small',
    tiller: false, coolers: [], typhoonDay: -1, ghDamage: {}, ghReinforced: {}, harvestMode: 'bag', mode: 'easy', pesticide: 2, fences: {}, workers: {}, workerLevels: {}, taxBase: 0, econ2: true, fac: {}, morale: {}, snackDay: -1, autoSnack: false, pendingRisk: null, pendingBill: null, vinyl: {}, farmName: '꽃길농장', playerName: '하나',
    tanks: { gh1: { water: TANK_CAP, open: false }, gh2: { water: TANK_CAP, open: false } },
    passives, actives: { rain: false, bloom: false, swift: false }, usedToday: {}, owned: {}, wild: {},
    weather: 'sun', market: {}, orders: [], plots: [], stats: { harvested: 0, sold: 0, earned: 0 },
    coop: { week: 0, total: 0, mine: 0, members: null, claimed: false }, giftDay: -1, forecastDay: -1,
    checkin: emptyCheckin(), dailySpecial: emptyDailySpecial(),
    smartfarm: emptySmartfarm(),
    character: emptyCharacter(),
    referral: { redeemed: false, welcomeGranted: false, referrerCode: '', claimedFriends: {} },
  };
}
let S = freshState();

const P = (k) => S.passives[k] || 0;
const maxStamina = () => 100 + P('stamina') * 25;
const maxWater = () => (P('irrigation') >= 3 ? 40 : 20);
const season = () => Math.floor(S.day / DAYS_PER_SEASON) % 4;
const landOwned = (land) => land === 'base' || land === 'custom' || !!S.owned[land];
const gh1Beds = () => (S.owned.gh1b ? 10 : S.owned.gh1 ? 6 : 0);
// 들고 다니는 양: 운반 도구 용량 (꽃다발 1개 = 1속 자리)
const carrier = () => CARRIERS.find((c) => c.id === S.carrier) || CARRIERS[0];
const bagCap = () => (facBroken('carrier') ? Math.floor(carrier().cap / 2) : carrier().cap);
const storeCount = (store) => Object.values(store).reduce((a, it) => a + it.n, 0);
const bagCount = () => storeCount(S.bag) + S.bouquets.length;
const bagSpace = () => Math.max(0, bagCap() - bagCount());
const coolerCap = () => coolerCapacity({ coolerPlus: !!S.owned.coolerPlus, extraCoolers: (S.coolers || []).length, storageSkill: P('storage') });
const storageMult = () => storageMultiplier(P('storage'));
const COOLER_ADD = 250, COOLER_MAX = 3;
const coolerCost = () => fac$(12000000 + (S.coolers || []).length * 4000000);
// 모든 저온 저장고 (처음 것 + 건설한 것). 넣는 꽃은 한 창고 목록으로 함께 관리
const allCoolers = () => [{ x: SPOTS.cooler.x, z: SPOTS.cooler.z }, ...(S.coolers || [])].map((c) => ({ ...c, front: new THREE.Vector3(c.x, 0, c.z + 1.6) }));
const nearestCooler = (pos) => allCoolers().sort((a, b) => a.front.distanceTo(pos) - b.front.distanceTo(pos))[0];
function bagFullToast(need) {
  toast(`🧺 ${carrier().name}이(가) 가득 찼어요 (${bagCount()}/${bagCap()})${need ? ` · ${need}속 자리가 더 필요해요` : ''} — 시장에 팔거나 저온 저장고에 넣고, 🛍️ 상점 시설에서 운반 도구를 업그레이드`);
  sfx.play('error');
}

// ───────────── 에셋 로드 ─────────────
const loader = new GLTFLoader();
// 기본은 GLB. 바이너리를 못 올리는 호스팅에서는 window.MODEL_EXT = 'gltf.json' (버퍼를 base64로 넣은 glTF)
const MODEL_EXT = window.MODEL_EXT || 'glb';
const BUILD = typeof __BUILD__ !== 'undefined' ? __BUILD__ : 'dev';
const load = (f) => new Promise((res, rej) => loader.load(`./models/${f}.${MODEL_EXT}?v=${BUILD}`, (g) => res(g.scene), undefined, rej));
const assets = {};
let farmer, lantern, joints = {};
const plotVis = []; // 인덱스별 { soil, plant, key }
let cursor, realData = null, shownSeason = -1;

// ───────────── 방치 농장 (src/idle.js) ─────────────
const idle = createIdle({
  S: () => S, season: () => season(), SEASONS, DAYS_PER_SEASON, FLOWERS, PLANTABLE, EXPANSIONS,
  P: (k) => P(k), harvestCount: (p) => harvestCount(p), bundlePrice: (k) => bundlePrice(S.market, k, S.day),
  addStems: (...a) => addStems(...a), coopAdd: (n) => coopAdd(n, false), addXp: (n) => addXp(n), sellBagItem: (k) => sellBagItem(k),
  plotLocked: (p) => plotLocked(p), won, weatherIcon: () => weatherIcon(), isNormal: () => isNormal(),
  sleep: () => sleep(false), save: () => saveGame(), openPanel: (h, a) => openPanel(h, a), closePanel: () => closePanel(), toast: (m) => toast(m),
  busy: () => panelOpen || homeOpen || transitioning || sleeping || nameLock || tut.on,
  refreshAll: () => { rebuildAllPlots(); refreshLand(); refreshTanks(); refreshWild(); refreshFences(); refreshWorkers(); refreshCoolers(); refreshGhDamage(); refreshFacVis(); refreshSmartfarmVis(); buildToolbar(); updateHud(); },
});

async function init() {
  if (STEAM) steamTexts();
  try {
    [assets.farmer, assets.flowers, assets.env] = await Promise.all([load('farmer'), load('flowers'), load('environment')]);
  } catch (e) {
    $('loadmsg').textContent = '모델을 불러오지 못했습니다: ' + e.message;
    return;
  }
  assets.env.traverse((m) => { if (m.isMesh && m.material.transparent) m.material.depthWrite = false; });
  const { colliders, animated, wildSpots, add } = buildWorld(scene, assets);
  world.colliders = colliders;
  world.animated = animated;
  world.wildSpots = wildSpots;
  world.add = add;

  farmer = assets.farmer.getObjectByName('Farmer') || assets.farmer;
  farmer.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  for (const n of ['LegL', 'LegR', 'ArmL', 'ArmR', 'Head', 'Body']) joints[n] = farmer.getObjectByName(n);
  scene.add(farmer);
  lantern = new THREE.PointLight('#FFC873', 0, 9, 1.6);
  lantern.position.set(0, 1.6, 0.4);
  farmer.add(lantern);
  applyFarmerLook(farmer, DEFAULT_LOOK);

  cursor = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 4, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));
  cursor.rotation.x = -Math.PI / 2;
  cursor.geometry.rotateZ(Math.PI / 4);
  scene.add(cursor);

  realData = await loadRealPrices();
  createPlots();
  // 홈 화면을 건너뛰는 경우: 홈에서 '새로 시작'·'불러오기'를 골라 새로고침한 직후
  const boot = (() => { try { const v = sessionStorage.getItem(BOOT_KEY); sessionStorage.removeItem(BOOT_KEY); return v; } catch { return null; } })();
  const resumed = boot === 'new' ? false : loadGame();
  if (!resumed) newGame();
  else idle.catchUp();   // 방치 농장: 지난 날짜만큼 자동 농사
  refreshFarmerLook();
  rebuildAllPlots();
  refreshLand();
  refreshTanks();
  refreshWild();
  setupCarrier();
  refreshFences();
  refreshShopDecor();
  refreshWorkers();
  refreshCoolers();
  syncDiff();
  refreshGhDamage();
  refreshSmartfarmVis();
  restoreSmartfarmPlace();
  buildToolbar();
  updateHud();
  $('loading').remove();
  $('hud').hidden = false;
  setupNameTags();
  if (STEAM) { document.body.classList.remove('landing'); $('site-intro')?.remove(); }
  if (boot === 'new') { setLanding(false); openNameDialog(true); }
  else if (boot === 'play' && resumed) { setLanding(false); welcomeBack(); }
  else showHome();
  requestAnimationFrame(loop);
}

// 모델을 이름으로 꺼내기. 없으면(예전 파일이 캐시된 경우 등) 빈 묶음을 돌려줘 게임이 멈추지 않게 함
function model(name, from = assets.env) {
  const o = from.getObjectByName(name);
  if (!o) { console.warn('모델 없음:', name); return new THREE.Group(); }
  return o.clone(true);
}

// ───────────── 밭 ─────────────
function createPlots() {
  S.plots = [];
  for (let r = 0; r < FIELD.rows; r++) {
    for (let c = 0; c < FIELD.cols; c++) {
      S.plots.push(blankPlot(FIELD.x + c * FIELD.gap, FIELD.z + r * FIELD.gap, 0, false, 'base'));
    }
  }
  // 온실 베드 (베드 윗면 높이 0.62)
  for (const [land, g] of [['gh1', GREENHOUSE], ['gh2', GREENHOUSE2]]) {
    GH_BEDS.forEach((b, gi) => {
      const p = blankPlot(g.x + b.x, g.z + b.z, 0.62, true, land);
      p.tilled = true;
      p.ghIndex = gi;
      S.plots.push(p);
    });
  }
  // 사서 넓히는 땅: 처음엔 돌·잡초 (개간 필요)
  for (const [land, l] of Object.entries(LAND)) {
    for (let r = 0; r < l.rows; r++) for (let c = 0; c < l.cols; c++) {
      const p = blankPlot(l.x + c * 1.3, l.z + r * 1.3, heightAt(l.x + c * 1.3, l.z + r * 1.3), false, land);
      p.rough = (r * 7 + c * 3) % 2 ? 'Weeds' : 'Stones';
      S.plots.push(p);
    }
  }
}
function blankPlot(x, z, y, gh, land) {
  return { x, z, y, gh, land, ghIndex: -1, rough: null, tilled: false, sp: null, growth: 0, stage: 0, budAge: 0, watered: false, fert: false, missed: 0, wilted: false };
}
const plotLocked = (p) => !landOwned(p.land) || (p.land === 'gh1' && p.ghIndex >= gh1Beds()) || (p.gh && (!!(S.ghDamage || {})[p.land] || facBroken(p.land)));

const soilGeo = new THREE.BoxGeometry(1.12, 0.08, 1.12);
const ghSoilGeo = new THREE.BoxGeometry(1.2, 0.03, 1.08);
const SOIL = {
  grass: new THREE.MeshLambertMaterial({ color: '#7DB65C' }),
  snow: new THREE.MeshLambertMaterial({ color: '#E9EEF1' }),
  dry: new THREE.MeshLambertMaterial({ color: '#8A6243' }),
  wet: new THREE.MeshLambertMaterial({ color: '#553826' }),
};
const WILT = new THREE.MeshLambertMaterial({ color: '#8C6B3F', flatShading: true });
const FROZEN = new THREE.MeshLambertMaterial({ color: '#BFD9EA', flatShading: true });
// 비료 = 흙 위 주황·갈색 알갱이 (수확량 +1, 그 칸에 남음) / 영양제 = 연두색 빛 고리 (그날 하루 성장 +1일)
const FERT_MAT = new THREE.MeshLambertMaterial({ color: '#E8913A', flatShading: true });
const FERT_MAT2 = new THREE.MeshLambertMaterial({ color: '#C9C2A0', flatShading: true });
const fertGeo = new THREE.IcosahedronGeometry(0.035, 0);
const tonicGeo = new THREE.RingGeometry(0.5, 0.58, 24).rotateX(-Math.PI / 2);
const TONIC_MAT = new THREE.MeshBasicMaterial({ color: '#4FE04A', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });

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
  v.soil.material = !p.tilled ? (season() === 3 ? SOIL.snow : SOIL.grass) : p.watered ? SOIL.wet : SOIL.dry;
  if (p.rough && !v.rough) {
    v.rough = model(p.rough);
    v.rough.position.set(p.x, p.y + 0.02, p.z);
    v.rough.rotation.y = i * 1.3;
    v.rough.scale.setScalar(1.6);
    scene.add(v.rough);
  }
  if (v.rough) {
    v.rough.visible = !!p.rough && !plotLocked(p);
    if (!p.rough) { scene.remove(v.rough); v.rough = null; }
  }
  v.soil.scale.y = p.tilled ? 1 : 0.3;
  const key = p.sp ? `${p.sp}_${p.stage}${p.wilted ? (p.frozen ? 'f' : 'w') : ''}` : '';
  if (key !== v.key || force) {
    if (v.plant) scene.remove(v.plant);
    v.plant = null;
    if (p.sp) {
      v.plant = model(`${p.sp}_${p.stage}`, assets.flowers);
      v.plant.traverse((m) => {
        if (m.isMesh) {
          m.castShadow = true;
          if (p.wilted) m.material = p.frozen ? FROZEN : WILT;
        }
      });
      if (p.wilted) v.plant.scale.set(1, 0.7, 1);
      v.plant.position.set(p.x, p.y + 0.05, p.z);
      v.plant.scale.multiplyScalar(1.25);
      v.baseScale = v.plant.scale.clone();
      v.plant.rotation.y = ((i * 1.7) % 6.28);
      scene.add(v.plant);
    }
    v.key = key;
  }
  if (p.fert && p.sp && !v.fert) {
    v.fert = new THREE.Group();
    for (let k = 0; k < 14; k++) {   // 포기 둘레에 뿌린 비료 알갱이
      const g = new THREE.Mesh(fertGeo, k % 3 ? FERT_MAT : FERT_MAT2);
      const a = k * 2.4, r = 0.15 + (k % 4) * 0.08;
      g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      v.fert.add(g);
    }
    v.fert.position.set(p.x, p.y + 0.1, p.z);
    scene.add(v.fert);
  } else if ((!p.fert || !p.sp) && v.fert) {
    scene.remove(v.fert);
    v.fert = null;
  }
  const tonicOn = p.sp && p.tonicDay === S.day && !plotLocked(p);
  if (tonicOn && !v.tonic) {
    v.tonic = new THREE.Mesh(tonicGeo, TONIC_MAT);
    v.tonic.position.set(p.x, p.y + 0.12, p.z);
    scene.add(v.tonic);
  } else if (!tonicOn && v.tonic) {
    scene.remove(v.tonic);
    v.tonic = null;
  }
  // 자라는 꽃 사이 잡초
  if (p.weeds && !v.weed) {
    v.weed = model('Weeds');
    v.weed.position.set(p.x + 0.12, p.y + 0.05, p.z - 0.1);
    v.weed.rotation.y = i * 2.1;
    v.weed.scale.setScalar(1.25);
    scene.add(v.weed);
  } else if (!p.weeds && v.weed) {
    scene.remove(v.weed);
    v.weed = null;
  }
  // 비닐 터널: 산 구역은 활대가 늘 보이고, 겨울엔 비닐이 덮임
  const hasVinyl = !p.gh && S.vinyl[p.land] && !plotLocked(p);
  if (hasVinyl && !v.vinyl) {
    v.vinyl = makeTunnel();
    v.vinyl.position.set(p.x, p.y + 0.06, p.z);
    scene.add(v.vinyl);
  }
  if (v.vinyl) {
    v.vinyl.visible = !!hasVinyl;
    v.vinyl.userData.film.visible = season() === 3;
  }
  // 병충해: 잎 위 회색 곰팡이·갈색 반점
  const sickOn = p.sp && p.sick && !p.wilted;
  if (sickOn && !v.sick) {
    v.sick = new THREE.Group();
    for (let k = 0; k < 16; k++) {
      const m = new THREE.Mesh(sickGeo, k % 3 ? SICK_MAT : SICK_MAT2);
      const a = k * 2.4, r = 0.08 + (k % 5) * 0.06;
      m.position.set(Math.cos(a) * r, 0.15 + (k % 6) * 0.1, Math.sin(a) * r);
      v.sick.add(m);
    }
    v.sick.position.set(p.x, p.y, p.z);
    scene.add(v.sick);
  } else if (!sickOn && v.sick) {
    scene.remove(v.sick);
    v.sick = null;
  }
  // 농약 뿌린 칸: 옅은 하늘색 링 (3일)
  const sprOn = p.sp && sprayed(p) && !plotLocked(p);
  if (sprOn && !v.spr) {
    v.spr = new THREE.Mesh(sprGeo, SPR_MAT);
    v.spr.position.set(p.x, p.y + 0.11, p.z);
    scene.add(v.spr);
  } else if (!sprOn && v.spr) {
    scene.remove(v.spr);
    v.spr = null;
  }
}
const sickGeo = new THREE.IcosahedronGeometry(0.035, 0);
const SICK_MAT = new THREE.MeshLambertMaterial({ color: '#A8A89A', flatShading: true });
const SICK_MAT2 = new THREE.MeshLambertMaterial({ color: '#6B5B3E', flatShading: true });
const sprGeo = new THREE.RingGeometry(0.42, 0.47, 20).rotateX(-Math.PI / 2);
const SPR_MAT = new THREE.MeshBasicMaterial({ color: '#7FD3E8', transparent: true, opacity: 0.6, depthWrite: false });

// 비닐 터널 (활대 3개 + 반원통 비닐)
const hoopMat = new THREE.MeshLambertMaterial({ color: '#E6E6E6' });
const filmMat = new THREE.MeshPhongMaterial({ color: '#F4FAFF', transparent: true, opacity: 0.45, shininess: 80, side: THREE.DoubleSide, depthWrite: false });
const hoopGeo = new THREE.TorusGeometry(0.55, 0.015, 4, 16, Math.PI);
const filmGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.1, 16, 1, true, -Math.PI / 2, Math.PI);
function makeTunnel() {
  const g = new THREE.Group();
  for (const z of [-0.5, 0, 0.5]) {
    const h = new THREE.Mesh(hoopGeo, hoopMat);
    h.position.z = z;
    g.add(h);
  }
  const film = new THREE.Mesh(filmGeo, filmMat);
  film.rotation.x = Math.PI / 2;
  film.rotation.y = 0;
  g.add(film);
  g.userData.film = film;
  return g;
}

// ───────────── 플레이어 · 입력 ─────────────
const world = { colliders: [], animated: {} };
const player = { pos: new THREE.Vector3(0, 0, 7), yaw: Math.PI, vel: new THREE.Vector3(), walk: 0, act: 0, actKind: '' };
const cam = { yaw: 0, pitch: 0.72, dist: 12, target: new THREE.Vector3(), focus: null };
const keys = new Set();
const stick = { x: 0, y: 0 };
let panelOpen = false;

addEventListener('keydown', (e) => {
  if (e.repeat && !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
  // 입력창에 글자를 치는 중엔 단축키를 쓰지 않음 (한글 ㅏ=K, ㅗ=H, ㅠ=B, ㅓ=J, ㄱ=R, ㅔ=P 가 창을 닫던 문제)
  const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable);
  // 숫자 칸(수량)에서는 ↑↓로 다른 버튼으로, Enter로 옆의 넣기·꺼내기 버튼을 누름 (수량은 숫자 키나 −5/+5로)
  const numBox = typing && e.target.type === 'number';
  if (numBox && e.code === 'Enter') { e.preventDefault(); const row = e.target.closest('tr, .item, .row'); const btn = row && [...row.querySelectorAll('button')].pop(); if (btn) btn.click(); return; }
  if (typing && e.code !== 'Escape' && !(numBox && (e.code === 'ArrowUp' || e.code === 'ArrowDown'))) return;
  if (e.code === 'Escape') { if (building.on) cancelBuild(); closePanel(); return; }
  if (homeOpen && $('panel').hidden) { homeKeys(e); return; }
  if (panelOpen) {
    if (panelKeys(e)) return;
    if (['KeyK', 'KeyB', 'KeyH', 'KeyJ', 'KeyR', 'KeyP'].includes(e.code)) closePanel();
    return;
  }
  keys.add(e.code);
  if (/^(Key[WASD]|Arrow)/.test(e.code)) groundPick = null;   // 키보드로 움직이면 마우스로 고른 자리 대신 내 앞자리를 씀
  const d = e.code.match(/^Digit([1-6])$/);
  if (d) {
    if (reclaim.on) toggleReclaim();
    // 씨앗(2번)을 든 채로 2번을 한 번 더 누르면 다음 씨앗으로
    if (+d[1] - 1 === S.tool && TOOLS[S.tool] && TOOLS[S.tool].id === 'seed') cycleSeed(1);
    else selectTool(+d[1] - 1);
  }
  if (e.code === 'KeyF') quickAction('put');
  if (e.code === 'KeyG') quickAction('take');
  if (e.code === 'KeyN') { setAlertsCollapsed(!alertsCollapsed); }
  // 카메라 (마우스 없이): , . 돌리기 · - = 가까이/멀리 · PageUp/PageDown 위아래
  if (e.code === 'Comma') cam.yaw += 0.35;
  if (e.code === 'Period') cam.yaw -= 0.35;
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') cam.dist = Math.min(22, cam.dist + 1.5);
  if (e.code === 'Equal' || e.code === 'NumpadAdd') cam.dist = Math.max(5, cam.dist - 1.5);
  if (e.code === 'PageUp') cam.pitch = Math.min(1.25, cam.pitch + 0.12);
  if (e.code === 'PageDown') cam.pitch = Math.max(0.3, cam.pitch - 0.12);
  if (e.code === 'Digit7') selectTonic();   // 영양제를 들고 → Space(사용)로 앞 칸에 주기
  if (e.code === 'Digit8') runTiller();
  if (e.code === 'KeyO' && !$('gift').hidden) $('gift').click();   // 아침 선물
  if (e.code === 'Digit9') selectSpray();
  if (e.code === 'Digit0') toggleReclaim();
  if (e.code === 'Space') { e.preventDefault(); if (building.on) placeCooler(); else if (reclaim.on) doReclaim(); else useTool(); }
  if (e.code === 'KeyQ' && building.on) cancelBuild();
  if (e.code === 'KeyE') interact();
  if (e.code === 'BracketLeft') cycleSeed(-1);
  if (e.code === 'BracketRight' || e.code === 'Tab') { e.preventDefault(); cycleSeed(1); }
  if (e.code === 'KeyZ') castActive('rain');
  if (e.code === 'KeyX') castActive('bloom');
  if (e.code === 'KeyC') castActive('swift');
  if (e.code === 'KeyK') openSkills();
  if (e.code === 'KeyB') openBag();
  if (e.code === 'KeyH') openHelp();
  if (e.code === 'KeyP') openSaveMenu();
  if (e.code === 'KeyJ') openCoop();
  if (e.code === 'KeyM') $('btnMusic').click();
  if (e.code === 'KeyR' && !STEAM) openRewards();
});
addEventListener('keyup', (e) => keys.delete(e.code));
// ───── 키보드만으로 창 다루기 ─────
// 창 안: ↑↓(또는 Tab) 버튼 고르기 · Enter/Space 누르기 · ←→ 탭 바꾸기 · 숫자 = 버튼에 적힌 단축키 · Esc 닫기
// 탭 버튼은 ←→로 바꾸므로 ↑↓ 순서에서는 뺌
const focusables = (root) => [...root.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null && x.id !== 'panelClose' && !x.hasAttribute('data-tab'));
function moveFocus(root, dir) {
  const list = focusables(root);
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const next = list[(i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length)];
  next.focus();
  next.scrollIntoView({ block: 'nearest' });
}
function panelKeys(e) {
  const root = $('panelBody');
  const hk = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
  if (hk) {
    const b = root.querySelector(`[data-hk="${hk[1]}"]`);
    if (b && !b.disabled) { e.preventDefault(); b.click(); return true; }
  }
  const t = document.activeElement;
  const onRadio = t && t.type === 'radio';
  if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { if (onRadio) return true; e.preventDefault(); moveFocus(root, e.code === 'ArrowDown' ? 1 : -1); return true; }
  if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !onRadio) {
    const tabs = [...root.querySelectorAll('[data-tab]')];
    if (tabs.length) {
      e.preventDefault();
      const cur = Math.max(0, tabs.findIndex((x) => x.classList.contains('on')));
      tabs[(cur + (e.code === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].click();
      return true;
    }
    e.preventDefault(); moveFocus(root, e.code === 'ArrowRight' ? 1 : -1); return true;
  }
  if ((e.code === 'Enter' || e.code === 'Space') && (!t || t === root || !root.contains(t))) {   // 아무것도 안 골랐으면 첫 버튼
    e.preventDefault(); moveFocus(root, 1); return true;
  }
  return ['Tab', 'Enter', 'Space'].includes(e.code);   // 나머지는 브라우저 기본 동작 (Tab 이동 · 버튼 누르기)
}
function homeKeys(e) {
  const root = $('homeBody');
  if (e.code === 'ArrowDown' || e.code === 'ArrowUp') { e.preventDefault(); moveFocus(root, e.code === 'ArrowDown' ? 1 : -1); }
  else if ((e.code === 'Enter' || e.code === 'Space') && !root.contains(document.activeElement)) { e.preventDefault(); moveFocus(root, 1); }
}
// 창을 다시 그려도 고르고 있던 버튼을 그대로 (같은 id나 data- 속성을 가진 버튼)
const focusSig = (el) => {
  if (!el || el === document.body) return null;
  if (el.id) return '#' + CSS.escape(el.id);
  const a = [...el.attributes].find((x) => x.name.startsWith('data-') && x.name !== 'data-armed');
  return a ? `[${a.name}${a.value ? `="${CSS.escape(a.value)}"` : ''}]` : null;
};
// 저장고·시장 앞에서 창을 열지 않고 바로: F 모두 넣기(저장고)·모두 판매(시장), G 모두 꺼내기(저장고)
function quickAction(kind) {
  const sp = nearestSpot();
  if (!sp) return;
  if (sp.id === 'cooler') (kind === 'put' ? coolerPutAll : coolerTakeAll)();
  else if (sp.id === 'stall' && kind === 'put') {
    if (!Object.keys(S.bag).length) { toast('🧺 팔 꽃이 없어요'); return; }
    let g = 0, n = 0;
    for (const k of Object.keys(S.bag)) { n += S.bag[k].n; g += sellBagItem(k); }
    lastSale = { g };
    sfx.play('cash');
    toast(`💰 가방 꽃 ${n}속을 모두 팔았어요 +${won(g)}`);
    updateHud(); updateLoad();
    noteReview({ sales: S.stats.sold || 0 });
  }
}
addEventListener('blur', () => keys.clear());

// 카메라: 드래그로 회전, 휠로 줌
let drag = null;
// 마우스로 땅 고르기 (저장고 건설·개간 모드): 마우스가 가리키는 땅 위치, 클릭(끌지 않고 누름)으로 결정
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let groundPick = null, downAt = null, pinchAt = 0;
const PINCH_MIN = 4.5, PINCH_MAX = 45;   // 두 손가락 확대/축소 범위 (휠은 5~22)
function pickGround(cx, cy) {
  if (!world.animated || !world.animated.terrain) return null;
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(world.animated.terrain, false)[0];
  return hit ? { x: hit.point.x, z: hit.point.z, t: performance.now() } : null;
}
const placing = () => building.on || (reclaim.on && reclaim.busy <= 0);
canvas.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY };
  if (placing()) groundPick = pickGround(e.clientX, e.clientY);
  if (e.pointerType === 'mouse') drag = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || panelOpen) return;
  if (performance.now() - pinchAt < 400) { downAt = null; return; }   // 두 손가락 확대/축소 직후엔 자리 고르기 안 함
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 6 || !placing()) return;
  const g = pickGround(e.clientX, e.clientY);
  if (!g) return;
  groundPick = g;
  if (building.on) { updateBuild(); placeCooler(); }
  else if (reclaim.on) { updateReclaim(0); if (reclaim.mouseOk) doReclaim(); }
});
addEventListener('pointerup', () => (drag = null));
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && placing() && !drag) { groundPick = pickGround(e.clientX, e.clientY); return; }
  if (!drag) return;
  if (placing()) groundPick = pickGround(e.clientX, e.clientY);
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
  $('tUse').addEventListener('click', () => (building.on ? placeCooler() : reclaim.on ? doReclaim() : useTool()));
  $('tAct').addEventListener('click', () => interact());
  // 화면 빈 곳: 한 손가락 드래그 = 카메라 회전, 두 손가락 벌리기/모으기 = 확대/축소 (두 손가락을 함께 옆으로 밀면 회전)
  const touches = new Map();
  let pinch = null;
  const pinchInfo = () => {
    const [a, b] = [...touches.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2 };
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) { pinch = { ...pinchInfo(), dist: cam.dist }; pinchAt = performance.now(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    const t = touches.get(e.pointerId);
    if (!t) return;
    const dx = e.clientX - t.x;
    t.x = e.clientX; t.y = e.clientY;
    if (touches.size === 1 && !pinch) { cam.yaw -= dx * 0.008; return; }
    if (touches.size >= 2 && pinch) {
      const now = pinchInfo();
      // 손가락을 벌리면 가까이(확대), 모으면 멀리(축소 · 농장 전체 보기)
      cam.dist = Math.min(PINCH_MAX, Math.max(PINCH_MIN, pinch.dist * (pinch.d / Math.max(20, now.d))));
      cam.shownDist = cam.dist;   // 손가락을 바로 따라오게
      cam.yaw -= (now.cx - pinch.cx) * 0.006;
      pinch.cx = now.cx;
      pinchAt = performance.now();
    }
  });
  const lift = (e) => {
    touches.delete(e.pointerId);
    if (touches.size < 2) pinch = null;
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  // iOS 사파리: 페이지 전체가 확대되지 않게
  // ── 아이폰(사파리)은 '확대 금지' 설정을 무시하고 페이지 전체(메뉴까지)를 확대함 → 터치 단계에서 직접 막음 ──
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  // 두 손가락 이상: 페이지 확대 대신 게임 지도 확대/축소만 (위 pointer 이벤트가 처리)
  document.addEventListener('touchstart', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1 || e.target === canvas || (e.target.closest && e.target.closest('#touch'))) e.preventDefault();   // 창 안 스크롤(한 손가락)은 그대로
  }, { passive: false });
  // 화면(지도)·조이스틱을 빠르게 두 번 톡톡 → 페이지 확대 안 되게 (버튼은 CSS touch-action: manipulation 으로 막음)
  let lastTap = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    const onMap = e.target === canvas || (e.target.closest && e.target.closest('#stick'));
    if (onMap && now - lastTap < 350) e.preventDefault();
    lastTap = now;
  }, { passive: false });
  // 이미 확대돼 버렸으면 원래 크기로 되돌림 (viewport 설정을 다시 넣으면 사파리가 1배로 돌아감)
  if (window.visualViewport) {
    const meta = document.querySelector('meta[name=viewport]');
    const base = meta ? meta.content : '';
    window.visualViewport.addEventListener('resize', () => {
      if (!meta || window.visualViewport.scale <= 1.01) return;
      meta.content = base + ', minimum-scale=1';
      setTimeout(() => { meta.content = base; }, 300);
    });
  }
}

function collide(pos) {
  const R = 0.35;
  if (sfInside()) {
    for (const c of (indoorView && indoorView.colliders) || []) {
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
    pos.x = Math.min(INDOOR.bounds.x, Math.max(-INDOOR.bounds.x, pos.x));
    pos.z = Math.min(INDOOR.bounds.z, Math.max(-INDOOR.bounds.z, pos.z));
    return;
  }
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
  let wx = 0, wz = 0, mag = 0;
  if (len > 0.1) {   // 직접 움직이면 자동 걷기는 멈춤
    autoWalk = null;
    ix /= Math.max(len, 1); iz /= Math.max(len, 1);
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
    wx = ix * c + iz * s; wz = -ix * s + iz * c; mag = Math.min(len, 1);
  } else if (autoWalk && !panelOpen && player.act <= 0) {
    const dir = stepAutoWalk(dt);
    if (dir) { wx = dir.x; wz = dir.z; mag = 1; }
  }
  const moving = mag > 0 && !panelOpen && player.act <= 0;
  if (moving) {
    const speed = S.stamina <= 0 ? 2.6 : 4.6;
    player.pos.x += wx * speed * dt * mag;
    player.pos.z += wz * speed * dt * mag;
    const target = Math.atan2(wx, wz);
    let d = target - player.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    player.yaw += d * Math.min(1, dt * 12);
    const before = Math.sin(player.walk);
    player.walk += dt * 9;
    if (Math.sign(before) !== Math.sign(Math.sin(player.walk))) sfx.play('step');
  } else {
    player.walk *= 0.85;
  }
  collide(player.pos);
  if (sfInside()) player.pos.y = 0;
  else {
    const inBox = (g) => Math.abs(player.pos.x - g.x) < 3 && Math.abs(player.pos.z - g.z) < 4;
    const inGH = inBox(GREENHOUSE) || (S.owned.gh2 && inBox(GREENHOUSE2));
    player.pos.y = heightAt(player.pos.x, player.pos.z) + (inGH ? 0.25 : 0);
  }
  farmer.position.copy(player.pos);
  farmer.rotation.y = player.yaw;

  // 걷기 · 작업 모션 (관절 회전)
  const sw = moving || tillerRun ? Math.sin(player.walk) : 0;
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
  if (sfInside()) return -1;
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
  const owned = PLANTABLE.filter((k) => (S.seeds[k] || 0) > 0);
  const list = owned.length ? owned : PLANTABLE;
  const cur = list.indexOf(FLOWER_KEYS[S.seedIdx]);
  S.seedIdx = FLOWER_KEYS.indexOf(list[(cur + dir + list.length) % list.length]);
  selectTool(1);
  const k = FLOWER_KEYS[S.seedIdx];
  toast(`${FLOWERS[k].icon} ${FLOWERS[k].name} 씨앗 (${S.seeds[k] || 0}개)`);
}

function spend(n) {
  if (S.stamina < n) { toast('😵 너무 지쳤어요. 집에서 쉬세요'); sfx.play('error'); return false; }
  S.stamina -= n;
  return true;
}
function animate(kind) { player.act = 0.45; player.actKind = kind; }

const TONIC_TOOL = 6;   // S.tool 이 6이면 영양제를 든 상태 (7번 칸)
const SPRAY_TOOL = 7;   // S.tool 이 7이면 농약을 든 상태 (9번 칸). Space(사용)로 뿌림
const CARE_SKILL = { tonic: 'tonicCare', fert: 'fertCare', spray: 'sprayCare' };
function careLevelOf(kind) { return P(CARE_SKILL[kind]) || 0; }
function heldCare() {
  if (S.tool === TONIC_TOOL) return 'tonic';
  if (S.tool === SPRAY_TOOL) return 'spray';
  if (TOOLS[S.tool] && TOOLS[S.tool].id === 'fert') return 'fert';
  return null;
}
function careStock(kind) {
  if (kind === 'tonic') return S.tonic || 0;
  if (kind === 'fert') return S.fert || 0;
  return S.pesticide || 0;
}
function careEligible(kind, p) {
  if (plotLocked(p)) return false;
  if (kind === 'spray') return true;
  if (kind === 'tonic') return !!(p.sp && !p.wilted && p.stage < 2 && p.tonicDay !== S.day);
  return !!(p.sp && p.stage < 2 && !p.fert);
}
function careReject(kind, p) {
  if (kind === 'tonic') {
    if (!p.sp || p.wilted || p.stage >= 2) return `${TONIC_TXT} 영양제는 자라는 중인 꽃(새싹·생장)에만 줄 수 있어요`;
    if (p.tonicDay === S.day) return `${TONIC_TXT} 이 칸은 오늘 이미 영양제를 받았어요`;
    return `${TONIC_TXT} 이 면적에는 영양제를 줄 꽃이 없어요`;
  }
  if (kind === 'fert') {
    if (!p.sp || p.stage >= 2) return '자라는 중인 꽃에만 줄 수 있어요';
    if (p.fert) return '이미 비료를 줬어요';
    return '이 면적에는 비료를 줄 꽃이 없어요';
  }
  return '뿌릴 칸이 없어요';
}
function careAim(kind) {
  const level = careLevelOf(kind);
  const shape = careShape(level, kind);
  const i = targetPlot();
  if (i < 0) return { i, level, shape, foot: [], plan: { apply: [], cost: 0 } };
  const foot = careFootprint(S.plots, i, player.yaw, level, player.pos, kind);
  const eligible = foot.filter((j) => careEligible(kind, S.plots[j]));
  return { i, level, shape, foot, plan: careApplyPlan(foot, eligible, careStock(kind)) };
}
function selectTonic() {
  if (reclaim.on) toggleReclaim();
  selectTool(TONIC_TOOL);
  const a = careShape(careLevelOf('tonic'));
  toast((S.tonic || 0) > 0 ? `${TONIC_TXT} 영양제를 들었어요 · 한 번에 ${a.cols}×${a.rows}칸 · 자라는 칸 앞에서 ${touchUI() ? '사용 버튼' : 'Space(사용)'}` : `${TONIC_TXT} 영양제가 없어요 · 🛍️ 상점 농자재나 보상 센터(R)에서 받으세요`);
}
function selectSpray() {
  if (reclaim.on) toggleReclaim();
  selectTool(SPRAY_TOOL);
  const a = careShape(careLevelOf('spray'), 'spray');
  toast((S.pesticide || 0) > 0 ? `🧴 농약을 들었어요 · 한 번에 ${a.cols}×${a.rows}칸 · 밭 앞에서 ${touchUI() ? '사용 버튼' : 'Space(사용)'}` : '🧴 농약이 없어요 · 🛍️ 상점 농자재에서 사세요');
}
function useTool() {
  if (panelOpen || player.act > 0) return;
  if (sfInside()) { toast('스마트팜 안에서는 존 앞에서 E로 관리하세요'); return; }
  if (S.tool === TONIC_TOOL) { applyCare('tonic'); return; }
  if (S.tool === SPRAY_TOOL) { applyCare('spray'); return; }
  if (!TOOLS[S.tool]) S.tool = 0;
  const tool = TOOLS[S.tool].id;
  const i = targetPlot();
  if (tool === 'can' && i < 0) {
    if (nearWater()) return refill();
  }
  if (i < 0) { toast('밭 앞에서 사용하세요'); return; }
  const p = S.plots[i];
  if (plotLocked(p)) { toast(lockedText(p)); sfx.play('error'); return; }

  if (tool === 'weeder') return useWeeder(i);
  if (tool === 'hoe') {
    if (p.weeds && p.sp) return toast('🌿 꽃 사이 잡초는 호미(6)로 뽑으세요');
    if (p.wilted) return offerRevive(i);
    else if (p.rough) {
      if (!spend([4, 3, 2, 1][P('clearing')])) return;
      const lv = P('clearing');
      const targets = lv >= 3
        ? S.plots.map((q, j) => [j, q]).filter(([, q]) => q.rough && !plotLocked(q) && Math.hypot(q.x - p.x, q.z - p.z) < 1.4).slice(0, 3)
        : [[i, p]];
      for (const [j, q] of targets) {
        q.rough = null;
        if (lv >= 2) q.tilled = true;
        refreshPlot(j); burst(q, '#9AA0A6', 12);
      }
      animate('hoe'); sfx.play('hoe'); addXp(2 * targets.length);
      toast(targets.length > 1 ? `🔨 ${targets.length}칸을 개간했어요` : '🔨 돌과 잡초를 치웠어요' + (lv >= 2 ? '' : ' · 한 번 더 갈면 밭이 돼요'));
    }
    else if (!p.tilled) { if (!spend(3)) return; p.tilled = true; animate('hoe'); sfx.play('hoe'); addXp(1); burst(p, '#8A6243', 10); }
    else return toast('이미 갈아 둔 밭이에요');
  } else if (tool === 'seed') {
    const k = FLOWER_KEYS[S.seedIdx];
    if (p.rough) return toast('🔨 먼저 괭이로 돌과 잡초를 치우세요 (개간)');
    if (!p.tilled) return toast('먼저 괭이로 밭을 가세요');
    if (p.sp) return toast('이미 무언가 자라고 있어요');
    if (!(S.seeds[k] > 0)) return toast(`${FLOWERS[k].name} 씨앗이 없어요. 오른쪽 위 🛍️ 상점에서 사세요`);
    if (!p.gh && season() === 3 && !S.vinyl[p.land]) return toast(`❄️ 겨울 노지는 얼어요 → 🛍️ 상점 시설에서 비닐 터널을 사거나 온실을 이용하세요`);
    if (!p.gh && season() !== 3 && !FLOWERS[k].seasons.includes(season())) return toast(`${FLOWERS[k].name}은(는) ${SEASONS[season()]}에 밖에서 못 키워요 → 온실 이용`);
    if (!spend(1)) return;
    S.seeds[k]--;
    Object.assign(p, { sp: k, growth: 0, stage: 0, budAge: 0, missed: 0, fert: false, wilted: false });
    animate('seed'); sfx.play('plant'); addXp(2); burst(p, '#8CCB5E', 8);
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
    animate('can'); sfx.play('water'); addXp(1);
  } else if (tool === 'fert') {
    if (!applyCare('fert')) return;
  } else if (tool === 'shears') {
    if (!p.sp) return toast('수확할 꽃이 없어요');
    if (p.wilted) return toast('시들었어요… 괭이로 정리하세요');
    if (p.stage < 2) return toast(`아직 자라는 중 (${Math.floor(p.growth)}/${FLOWERS[p.sp].days}일)`);
    if (harvestCount(p) > bagSpace()) return bagFullToast(harvestCount(p) - bagSpace());
    if (!spend(2)) return;
    harvest(i);
    animate('cut');
  }
  refreshPlot(i);
  updateHud();
}

function harvestCount(p) { return 2 * (3 + (p.fert ? 1 : 0) + P('cutTiming')); }   // 단위: 속(10송이)
function harvest(i, forceQ = 0) {
  const p = S.plots[i];
  if (harvestCount(p) > bagSpace()) { bagFullToast(harvestCount(p) - bagSpace()); return false; }
  let q = p.stage === 2 ? (p.missed === 0 ? 3 : 2) : P('cutTiming') >= 3 || FLOWERS[p.sp].regrow ? 2 : 1;
  if (forceQ) q = forceQ;
  const n = harvestCount(p);
  if (p.fert) floatText(p, '🧪 비료 +2속', '#E07A1F');
  floatText({ x: p.x, y: p.y + 0.4, z: p.z }, `+${n}속`, FLOWERS[p.sp].color === '#FFFFFF' ? '#9DB8A8' : FLOWERS[p.sp].color);
  addStems(S.bag, p.sp, q, n, 100);
  toast(`✂️ ${FLOWERS[p.sp].icon} ${FLOWERS[p.sp].name} ${n}속 ${QUALITY[q].label}${p.stage === 2 ? ' — 봉오리 수확 적기!' : ' (만개: 꽃병 수명 짧음)'}`);
  burst(p, FLOWERS[p.sp].color, 18);
  sfx.play('snip');
  if (parked) { const col = FLOWERS[p.sp].color, at = { x: p.x, y: p.y, z: p.z }; for (let k = 0; k < 3; k++) setTimeout(() => flyToCarrier(at, col), k * 120); }
  S.stats.harvested += n;
  coopAdd(n, false);
  addXp(4 + q * 2);
  const f = FLOWERS[p.sp];
  if (f.regrow) {   // 여러 번 수확하는 소재 (유칼립투스): 잘라도 뿌리가 남아 다시 자람
    Object.assign(p, { growth: f.days - f.regrow, stage: 1, budAge: 0, fert: false, missed: 0 });
    toast(`🌿 ${f.name}이(가) ${f.regrow}일 뒤 다시 자라요 (물 주기)`);
  } else {
    Object.assign(p, { sp: null, growth: 0, stage: 0, budAge: 0, fert: false, missed: 0, wilted: false });
  }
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
  sfx.play('refill');
  updateHud();
}

// ───────────── 액티브 스킬 ─────────────
function castActive(id) {
  if (panelOpen) return;
  const a = ACTIVES[id];
  if (!S.actives[id]) return toast(`🔒 ${a.name}: 스킬 창(K)에서 배우세요`);
  if (S.usedToday[id]) return offerSkillReset(id);
  if (!spend(a.stamina)) return;
  S.usedToday[id] = true;
  if (id === 'rain') {
    S.plots.forEach((p, i) => { if (!p.gh && p.tilled) { p.watered = true; refreshPlot(i); } });
    rainBoost = 6;
    sfx.play('rain');
    toast('🌧️ 단비가 밭을 적셔요!');
  } else if (id === 'bloom') {
    let c = 0;
    S.plots.forEach((p, i) => {
      if (p.sp && p.stage < 2 && !plotLocked(p) && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 3) {
        advanceGrowth(p, true);
        refreshPlot(i); burst(p, '#FFF3A0', 14); c++;
      }
    });
    sfx.play('bloom');
    toast(c ? `✨ ${c}칸이 한 단계 자랐어요` : '✨ 주변에 자라는 꽃이 없어요');
  } else if (id === 'swift') {
    let c = 0;
    S.plots.forEach((p, i) => {
      if (p.sp && p.stage === 2 && !p.wilted && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 4 && harvestCount(p) <= bagSpace()) { harvest(i, 3); c++; }
    });
    sfx.play('swift');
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
    if (Math.random() < P('greenThumb') * 0.15 + (p.gh ? P('greenhouse') * 0.15 : 0)) p.growth += 1;
  }
  if (p.growth >= f.days) { p.stage = 2; p.budAge = 0; } else if (p.growth >= 1) p.stage = 1;
}

// ───────────── 하루 넘기기 ─────────────
function sleep(fainted = false) {
  // 오늘 밤이 겨울 밤이면(겨울 중이거나 내일부터 겨울) 비닐 없는 노지 꽃은 얼어 버림
  const frostNight = season() === 3 || Math.floor((S.day + 1) / DAYS_PER_SEASON) % 4 === 3;
  let frozen = 0, weedBlocked = 0;
  S.plots.forEach((p) => {
    if (!p.sp || p.wilted) { p.watered = false; return; }
    if (frostNight && !p.gh && !S.vinyl[p.land] && !plotLocked(p)) {
      Object.assign(p, { wilted: true, frozen: true, watered: false });
      frozen++;
      return;
    }
    if (p.stage < 2) {
      const underVinyl = !p.gh && season() === 3 && S.vinyl[p.land];
      const inSeason = p.gh || underVinyl || FLOWERS[p.sp].seasons.includes(season());
      if (p.sick) { p.missed++; }                                        // 병충해 칸은 자라지 않음
      else if (p.weeds) { if (inSeason) { p.missed++; weedBlocked++; } }      // 잡초가 양분을 빼앗아 못 자람
      else if (p.watered && inSeason && (!underVinyl || Math.random() < 0.5)) advanceGrowth(p);   // 비닐 속 겨울은 절반 속도
      else if (inSeason) p.missed++;
    } else {
      p.budAge++;
      if (p.budAge >= 1) p.stage = 3;
      if (p.budAge >= (isNormal() ? 2 : 3) && !FLOWERS[p.sp].regrow) p.wilted = true;   // 수확 시기를 놓치면 시들어 죽음 (중급은 하루 더 빨리) · 유칼립투스는 예외
    }
    p.watered = false;
  });
  const decay = [25, 18, 12, 6][P('postHarvest')], coolDecay = [5, 4, 2, 0][P('postHarvest')];
  for (const [store, d] of [[S.bag, decay], [S.cooler, facBroken('cooler') ? decay : coolDecay]]) {
    for (const k of Object.keys(store)) {
      store[k].fresh -= d;
      if (store[k].fresh <= 0) { delete store[k]; toast('🥀 오래된 꽃이 시들어 버려졌어요'); }
    }
  }
  if (frozen) setTimeout(() => { toast(`❄️ 서리가 내려 노지 꽃 ${frozen}칸이 얼었어요 · 비닐 터널로 막을 수 있어요`); sfx.play('frost'); }, 2400);
  nightRisks();
  tickSmartfarmNight();
  const brokeNow = facilitiesNight();
  if (brokeNow.length) (S.pendingRisk ||= { raids: [], locust: null, sick: 0, sickDead: 0, typhoon: null }).broken = brokeNow;
  if (weedBlocked) setTimeout(() => toast(`🌿 잡초 때문에 ${weedBlocked}칸이 자라지 못했어요 · 호미(6)로 뽑아 주세요`), 3000);
  S.day++;
  S.minutes = 360;
  S.stamina = fainted ? Math.round(maxStamina() * 0.5) : maxStamina();
  S.usedToday = {};
  newDay();
  rebuildAllPlots();
  refreshWild();
  saveGame();
  const sea = season();
  if (S.day % DAYS_PER_SEASON === 0) toast(`🍃 ${SEASONS[sea]}이 왔어요! 제철 꽃: ${PLANTABLE.filter((k) => FLOWERS[k].seasons.includes(sea)).map((k) => FLOWERS[k].name).join(', ') || '없음 (온실 재배)'}`);
  updateHud();
}

function newDay(advance = true) {
  const r = Math.random();
  const sea = season();
  S.weather = sea === 3 ? (r < 0.45 ? 'snow' : r < 0.7 ? 'cloud' : 'sun') : r < 0.18 ? 'rain' : r < 0.42 ? 'cloud' : 'sun';
  // 중급 여름: 태풍 예보 (다음 날 밤에 지나감)
  if (S.typhoonDay === S.day) S.weather = 'typhoon';
  else if (advance && isNormal() && sea === 1 && S.day - S.typhoonDay >= 3 && Math.random() < 0.22 * diff().risk) {   // 지난 태풍 뒤 3일은 쉼
    S.typhoonDay = S.day + 1;
    S.weather = 'cloud';
    setTimeout(() => { toast('🌀 태풍 예보! 내일 태풍이 와요 · 온실 보강(농자재), 키 큰 꽃 수확을 서두르세요'); sfx.play('frost'); }, 4600);
  }
  if (S.weather === 'rain' || S.weather === 'typhoon') S.plots.forEach((p) => { if (!p.gh && p.tilled) p.watered = true; });
  // 경매 시세 (양재 화훼공판장 모델)
  if (advance) advanceMarket(S.market, FLOWER_KEYS, S.day);
  coopDaily();
  tanksMorning();
  growWeeds();
  if (advance) morningCosts();
  S.orders = S.orders.filter((o) => S.day - o.day < 3);
  while (S.orders.length < 3) S.orders.push(makeOrder());
}

function makeOrder() {
  const c = ORDER_CLIENTS[Math.floor(Math.random() * ORDER_CLIENTS.length)];
  if (Math.random() < 0.25 && S.level >= 2) {
    return { id: Math.random().toString(36).slice(2), day: S.day, ...c, type: 'bouquet', reward: bouquetOrderReward() };
  }
  const sp = PLANTABLE[Math.floor(Math.random() * PLANTABLE.length)];
  const n = 4 + Math.floor(Math.random() * 6) + S.level;
  const minQ = Math.random() < 0.4 ? 3 : Math.random() < 0.6 ? 2 : 1;
  return { id: Math.random().toString(36).slice(2), day: S.day, ...c, type: 'stems', sp, n, minQ, reward: Math.round((n * bundlePrice(S.market, sp, S.day)) * (1.3 + minQ * 0.25) / 1000) * 1000 };
}

function newGame() {
  S = freshState();
  syncDiff();
  createPlots();
  for (let i = 0; i < 6; i++) S.plots[i].tilled = true;
  S.market = initMarket(FLOWER_KEYS, 0);
  newDay(false);
  S.weather = 'sun';
}
// 처음 시작할 때 안내 (이름을 정한 뒤)
function firstTips() {
  setTimeout(() => toast('2번 씨앗 → 밭에 심고, 3번 물뿌리개로 물을 주세요'), 2600);
  setTimeout(() => toast('꽃은 봉오리일 때 5번 가위로 잘라야 최상품 ★★★'), 5400);
}

// ───────────── 스마트팜 (최종 스킬 · 내부 맵) ─────────────
let indoorView = null;
let outdoorSmartfarm = null;
let smartfarmCollidersOn = false;
const sfState = () => (S.smartfarm ||= emptySmartfarm());
const sfInside = () => !!(S.smartfarm && S.smartfarm.inside && S.smartfarm.stage >= 1);

function refreshSmartfarmVis() {
  const sf = sfState();
  const show = sf.stage >= 1 || sf.constructing === 1;
  if (show && !outdoorSmartfarm) {
    outdoorSmartfarm = buildOutdoorSmartfarm();
    outdoorSmartfarm.position.set(SMARTFARM_SITE.x, heightAt(SMARTFARM_SITE.x, SMARTFARM_SITE.z), SMARTFARM_SITE.z);
    scene.add(outdoorSmartfarm);
  }
  if (outdoorSmartfarm) {
    outdoorSmartfarm.visible = show;
    if (outdoorSmartfarm.userData.led) outdoorSmartfarm.userData.led.intensity = show && sf.stage >= 1 ? 1.6 : 0.3;
  }
  if (sf.stage >= 1 && !smartfarmCollidersOn) {
    world.colliders.push(...outdoorColliders());
    smartfarmCollidersOn = true;
  }
  const btn = $('btnSmartfarm');
  if (btn) btn.hidden = !sf.learned;
}

function rebuildIndoor() {
  if (indoorView && farmer && farmer.parent === indoorView.scene) indoorView.scene.remove(farmer);
  if (indoorView && cursor && cursor.parent === indoorView.scene) indoorView.scene.remove(cursor);
  indoorView = buildIndoorScene(sfState());
}

function enterSmartfarm(silent = false) {
  const sf = sfState();
  if (sf.stage < 1) { toast('스마트팜 1단계 공사가 끝나야 들어갈 수 있어요'); sfx.play('error'); return; }
  if (!silent) {
    sf.outdoorPos = player.pos.toArray();
  }
  rebuildIndoor();
  scene.remove(farmer);
  if (cursor) scene.remove(cursor);
  indoorView.scene.add(farmer);
  if (cursor) indoorView.scene.add(cursor);
  const p = silent && sf.indoorPos ? sf.indoorPos : [INDOOR.spawn.x, 0, INDOOR.spawn.z];
  player.pos.set(p[0], 0, p[2]);
  cam.dist = Math.max(cam.dist, 20);
  cam.pitch = Math.max(cam.pitch, 0.88);
  sf.inside = true;
  sf.indoorPos = player.pos.toArray();
  if (!sf.tutorials.enter) {
    sf.tutorials.enter = true;
    openPanel(tutorialHtml(Math.max(1, sf.stage)));
  } else if (!silent) toast('🏭 스마트팜 안으로 들어왔어요 · 출구에서 E로 나가요');
  saveGame();
}

function exitSmartfarm() {
  const sf = sfState();
  sf.indoorPos = player.pos.toArray();
  sf.inside = false;
  if (indoorView) {
    indoorView.scene.remove(farmer);
    if (cursor) indoorView.scene.remove(cursor);
  }
  scene.add(farmer);
  if (cursor) scene.add(cursor);
  const p = sf.outdoorPos || [SMARTFARM_SITE.door.x, 0, SMARTFARM_SITE.door.z];
  player.pos.set(p[0], heightAt(p[0], p[2]), p[2]);
  cam.dist = 12;
  cam.pitch = 0.72;
  toast('🌤️ 야외 농장으로 나왔어요');
  saveGame();
}

function restoreSmartfarmPlace() {
  const sf = sfState();
  if (sf.inside && sf.stage >= 1) enterSmartfarm(true);
}

function tickSmartfarmNight() {
  const sf = sfState();
  if (!sf.learned) return;
  const r = tickSmartfarmDay(sf, { season: season(), weather: S.weather, mode: S.mode, day: S.day });
  if (r.cost) S.gold -= r.cost;
  if (r.income) { S.gold += r.income; S.stats.earned = (S.stats.earned || 0) + r.income; }
  if (r.built) {
    refreshSmartfarmVis();
    if (sfInside()) {
      rebuildIndoor();
      indoorView.scene.add(farmer);
      if (cursor) indoorView.scene.add(cursor);
    }
    setTimeout(() => {
      toast(`🏭 ${r.built}단계 공사 완료!`);
      if (r.built === 6) openPanel(endingHtml(sf));
      else openPanel(tutorialHtml(r.built));
    }, 1800);
  } else if (r.card) {
    setTimeout(() => toast(`💊 스마트팜 진단: ${r.card.symptom}`), 2200);
  }
  if (r.cost || r.income) setTimeout(() => toast(`🏭 스마트팜 운영비 ${won(r.cost)}${r.income ? ` · 방문·직판 ${won(r.income)}` : ''}`), 2600);
}

function openSmartfarmQuest() {
  const sf = sfState();
  if (!sf.learned) { toast('스킬 창(K)에서 최종 스킬 「스마트팜 제작」을 먼저 배우세요'); return; }
  openPanel(questHtml(sf, { gold: S.gold, mode: S.mode, sp: S.sp }), bindSmartfarmPanel);
}
function openSmartfarmControl() { openPanel(controlHtml(sfState()), bindSmartfarmPanel); }
function openSmartfarmBook() { openPanel(bookHtml(sfState()), bindSmartfarmPanel); }
function openSmartfarmHydro() { openPanel(hydroHtml(sfState()), bindSmartfarmPanel); }
function openSmartfarmAqua() { openPanel(aquaHtml(sfState()), bindSmartfarmPanel); }
function openSmartfarmCulture() { openPanel(cultureHtml(sfState()), bindSmartfarmPanel); }
function openSmartfarmShop() { openPanel(shopHtmlSf(sfState()), bindSmartfarmPanel); }

function bindSmartfarmPanel(el) {
  if (!el) return;
  const sf = sfState();
  const learn = el.querySelector('[data-sflearn]');
  if (learn) learn.onclick = () => {
    const r = learnSkill(sf, { ownedGh2: !!S.owned.gh2, greenhouseSkill: P('greenhouse'), level: S.level, sp: S.sp });
    if (!r.ok) { toast('최종 스킬 조건을 아직 채우지 못했어요'); sfx.play('error'); return; }
    S.sp -= SMARTFARM_SKILL.sp;
    toast('🏭 최종 스킬 「스마트팜 제작」을 배웠어요 · 퀘스트에서 1단계를 시작하세요');
    updateHud();
    refreshSmartfarmVis();
    openSmartfarmQuest();
  };
  el.querySelectorAll('[data-sfstage]').forEach((b) => (b.onclick = () => {
    const stage = +b.dataset.sfstage;
    const r = startStage(sf, stage, S.gold, S.mode);
    if (!r.ok) { toast(r.reason === 'gold' ? '돈이 부족해요' : r.reason === 'expertise' ? '전문성 조건을 먼저 채우세요' : '아직 착공할 수 없어요'); sfx.play('error'); return; }
    S.gold = r.gold;
    toast(`🏭 ${stage}단계 착공 · ${sf.constructLeft}일 뒤 완공`);
    refreshSmartfarmVis();
    updateHud();
    saveGame();
    openSmartfarmQuest();
  }));
  el.querySelectorAll('[data-sf]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.sf;
    if (k === 'book') openSmartfarmBook();
    else if (k === 'control') openSmartfarmControl();
    else if (k === 'quest') openSmartfarmQuest();
    else if (k === 'apply') {
      applyClimateControl(sf, {
        temp: +el.querySelector('#sfTemp')?.value,
        humidity: +el.querySelector('#sfHum')?.value,
        ec: el.querySelector('#sfEc') ? +el.querySelector('#sfEc').value : undefined,
        ph: el.querySelector('#sfPh') ? +el.querySelector('#sfPh').value : undefined,
        ledHours: +el.querySelector('#sfLed')?.value,
        ledColor: el.querySelector('#sfLedC')?.value,
      });
      toast('📟 목표값을 적용했어요');
      openSmartfarmControl();
    } else if (k === 'auto') {
      sf.autoLevel = Math.min(3, (sf.autoLevel || 0) + 1);
      toast(`📟 자동 제어 ${sf.autoLevel}단계`);
      openSmartfarmControl();
    } else if (k === 'harvall') {
      const n = harvestAllReady(sf);
      toast(n ? `🥬 수경 작물 ${n}개를 수확했어요` : '수확할 베드가 없어요');
      if (indoorView) indoorView.refresh(sf);
      openSmartfarmHydro();
    } else if (k === 'order') {
      const r = completeHarvestOrder(sf);
      toast(r.ok ? '📦 수확물 납품 주문을 마쳤어요' : r.reason === 'need' ? `수확물이 ${r.have}/6개예요` : '아직 납품할 수 없어요');
      openSmartfarmShop();
    }
  }));
  el.querySelectorAll('[data-sfdiag]').forEach((b) => (b.onclick = () => {
    const r = solveDiagnosis(sf, b.dataset.sfdiag, b.dataset.ans);
    toast(r.ok ? '💊 원인을 맞혔어요 · 도감에 기록' : '다시 생각해 보세요 · 힌트: 증상과 센서를 같이 보세요');
    if (!r.ok) sfx.play('error');
    openSmartfarmControl();
  }));
  el.querySelectorAll('[data-sfplant]').forEach((b) => (b.onclick = () => {
    const [i, crop] = b.dataset.sfplant.split(':');
    const r = plantHydro(sf, +i, crop);
    toast(r.ok ? '🌱 수경 베드에 심었어요' : '이 베드에는 아직 심을 수 없어요');
    if (indoorView) indoorView.refresh(sf);
    openSmartfarmHydro();
  }));
  el.querySelectorAll('[data-sfharv]').forEach((b) => (b.onclick = () => {
    const r = harvestHydro(sf, +b.dataset.sfharv);
    toast(r.ok ? `🥬 ${r.n}개 수확` : '아직 수확할 수 없어요');
    if (indoorView) indoorView.refresh(sf);
    openSmartfarmHydro();
  }));
  el.querySelectorAll('[data-sffeed]').forEach((b) => (b.onclick = () => {
    feedFish(sf, +b.dataset.sffeed);
    toast('🐟 먹이를 줬어요 · 너무 많으면 물이 흐려져요');
    openSmartfarmAqua();
  }));
}

// ───────────── 상호작용 (E) ─────────────
function nearestSpot() {
  const p = player.pos;
  if (sfInside() && indoorView) {
    let best = null, bd = 9;
    for (const s of indoorView.spots) {
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < s.r && d < bd) { bd = d; best = s; }
    }
    return best;
  }
  if (sfState().stage >= 1 && Math.hypot(p.x - SMARTFARM_SITE.door.x, p.z - SMARTFARM_SITE.door.z) < 2.4) {
    return { id: 'sf-enter', label: 'E: 스마트팜 들어가기' };
  }
  if (p.distanceTo(SPOTS.stall.front) < 2.4) return { id: 'stall', label: dailyReadyCount() ? 'E: 꽃 시장 (판매 · 시세 · 꽃다발 · 주문) · 🌟 특별 주문 납품 가능 · F 가방 꽃 모두 판매' : 'E: 꽃 시장 (판매 · 시세 · 꽃다발 · 주문) · F 가방 꽃 모두 판매' };
  if (allCoolers().some((c) => p.distanceTo(c.front) < 2.0)) return { id: 'cooler', label: `E: 저온 저장고 (${storeCount(S.cooler)}/${coolerCap()}속) · F 모두 넣기 · G 모두 꺼내기` };
  for (const [id, t] of Object.entries(TANKS)) {
    if (S.owned['tank' + id.slice(2)] && Math.hypot(p.x - t.x, p.z - t.z) < 2.3) {
      const tk = S.tanks[id];
      return { id: 'tank', tank: id, label: `E: 수도 밸브 ${tk.open ? '잠그기' : '열기'} · 물탱크 ${Math.round(tk.water)}/${TANK_CAP}${tk.open ? ' · 💧 자동 급수 중' : ''}` };
    }
  }
  if (p.distanceTo(SPOTS.house.door) < 2.0) return { id: 'house', label: 'E: 잠자기 (다음 날로)' };
  for (const [id, g] of [['gh1', GREENHOUSE], ['gh2', GREENHOUSE2]]) {
    if ((S.ghDamage || {})[id] && Math.hypot(p.x - g.x, p.z - (g.z + 5)) < 2.6) return { id: 'ghrepair', gh: id, label: `E: 🔧 ${id === 'gh1' ? '온실 1호' : '온실 2호'} 수리 (${won(ghRepairCost(id))})` };
  }
  if (nearWater()) return { id: 'water', label: 'E: 물통 채우기' };
  const w = nearestWild();
  if (w) return { id: 'wild', i: w.i, label: `E: ${FLOWERS[w.type].icon} ${FLOWERS[w.type].name} 채취 (들꽃)` };
  return null;
}
function interact() {
  if (panelOpen) return;
  const s = nearestSpot();
  if (!s) return;
  if (s.id === 'stall') openMarket();
  else if (s.id === 'cooler') openCooler();
  else if (s.id === 'house') goToBed();
  else if (s.id === 'water') refill();
  else if (s.id === 'wild') pickWild(s.i);
  else if (s.id === 'tank') toggleValve(s.tank);
  else if (s.id === 'ghrepair') repairGh(s.gh);
  else if (s.id === 'sf-enter') enterSmartfarm();
  else if (s.id === 'sf-exit') exitSmartfarm();
  else if (s.id === 'sf-control') openSmartfarmControl();
  else if (s.id === 'sf-hydro') { if (sfState().stage >= 2) openSmartfarmHydro(); else toast(s.label); }
  else if (s.id === 'sf-aqua') { if (sfState().stage >= 3) openSmartfarmAqua(); else toast(s.label); }
  else if (s.id === 'sf-culture') { if (sfState().stage >= 5) openSmartfarmCulture(); else toast(s.label); }
  else if (s.id === 'sf-shop') { if (sfState().stage >= 6) openSmartfarmShop(); else toast(s.label); }
}

// ───────────── 경험치 ─────────────
function addXp(n) {
  S.xp += n;
  while (S.xp >= xpForLevel(S.level)) {
    S.xp -= xpForLevel(S.level);
    S.level++;
    S.sp++;
    sfx.play('levelup');
    toast(`🎉 레벨 ${S.level}! 스킬 포인트 +1 (K)`);
    const ex = EXPANSIONS.find((e) => e.level === S.level);
    if (ex) setTimeout(() => toast(`🏗️ 새 농장 확장: ${ex.name} (스킬 창 K)`), 1500);
    burst({ x: player.pos.x, y: player.pos.y + 1, z: player.pos.z }, '#FFD23F', 30);
    noteReview({ leveledUp: true });
  }
}

// ───────────── 가격 ─────────────
// 가방의 한 품목(꽃·등급)을 오늘 값에 모두 팔기. 받은 돈 반환 (뒤에 팔수록 출하량 압력으로 값이 내려감)
function sellBagItem(k) {
  const it = S.bag[k], [sp, q] = k.split(':');
  if (!it) return 0;
  const g = stemPrice(sp, +q, it.fresh) * it.n;
  S.gold += g; S.stats.sold += it.n; S.stats.earned += g; delete S.bag[k];
  S.market[sp].sold += it.n;
  addXp(Math.ceil(g / 15000));
  return g;
}
// 1속(10송이)당 판매가 = 오늘 양재 경매가(원/속, 특) × 등급 배수 × 선도 × 협상 스킬
const stemPrice = (sp, q, fresh) =>
  Math.max(100, Math.round((bundlePrice(S.market, sp, S.day) * GRADES[q].mult) * (0.4 + 0.6 * fresh / 100) * (1 + P('bargain') * 0.1)));

// ───────────── UI ─────────────
// 알림 글: PC는 화면 위 가운데에 최대 4개, 폰은 캐릭터를 가리지 않게 왼쪽 옆에 1~2개만 짧게
const isPhone = () => innerWidth <= 640;
function toast(msg) {
  if (idleMuted()) return;   // 방치 농장 계산 중에는 알림을 띄우지 않음
  const box = $('toasts');
  const phone = isPhone();
  const life = phone ? 1900 : 2700;
  // 같은 글이 연달아 오면(예: '아직 자라는 중' 여러 번) 쌓지 않고 다시 띄움
  const last = box.lastElementChild;
  if (last && last.textContent === msg) {
    clearTimeout(last._t);
    last.style.animation = 'none'; void last.offsetWidth; last.style.animation = '';
    last._t = setTimeout(() => last.remove(), life);
    return;
  }
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  box.append(t);
  while (box.children.length > (phone ? 2 : 4)) box.firstChild.remove();
  t._t = setTimeout(() => t.remove(), life);
}
const weatherIcon = () => ({ sun: '☀️', cloud: '⛅', rain: '🌧️', snow: '❄️', typhoon: '🌀' })[S.weather];
const weatherText = () => ({ sun: '맑음', cloud: '흐림', rain: '비 (밭에 물이 저절로)', snow: '눈', typhoon: '태풍! 오늘 밤 강풍' })[S.weather];

function buildToolbar() {
  const tb = $('toolbar');
  tb.innerHTML = '';
  TOOLS.forEach((t, i) => {
    const b = document.createElement('button');
    b.className = 'slot' + (S.tool === i ? ' on' : '');
    if (t.id === 'fert') {
      const a = careShape(careLevelOf('fert'));
      b.title = `비료 (4): 한 번에 ${a.cols}×${a.rows}칸, 비료 1포 (수확 +2속). 스킬 창(K) 비료 숙련`;
    } else b.title = `${t.name}: ${t.desc}`;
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
  // 6번: 영양제 (쓰면 모든 밭 +1일)
  const tb6 = document.createElement('button');
  tb6.className = 'slot tonic' + ((S.tonic || 0) > 0 ? '' : ' empty') + (S.tool === TONIC_TOOL ? ' on' : '');
  const tonicArea = careShape(careLevelOf('tonic'));
  tb6.title = `영양제 (7): 들고 사용(Space)하면 한 번에 ${tonicArea.cols}×${tonicArea.rows}칸이 하루만큼 자라요. 영양제 1병. 밭 전체는 영양제 일꾼`;
  tb6.innerHTML = `<span class="k">7</span>${TONIC_ICON}<span class="n">${S.tonic || 0}</span>`;
  tb6.onclick = () => selectTonic();
  tb.append(tb6);
  // 8번: 관리기
  const tb8 = document.createElement('button');
  tb8.className = 'slot machine' + (S.tiller ? '' : ' locked');
  tb8.title = S.tiller ? '관리기 (8): 이 구역의 시든·언 꽃을 한꺼번에 갈아엎어요' : '관리기 (8): 기계 조작 스킬을 배우고 🛍️ 상점 시설에서 구입';
  tb8.innerHTML = `<span class="k">8</span>${TILLER_ICON}`;
  tb8.onclick = () => runTiller();
  tb.append(tb8);
  // 9번: 농약 분무기
  const tb9 = document.createElement('button');
  tb9.className = 'slot spray' + (S.pesticide > 0 ? '' : ' empty') + (S.tool === SPRAY_TOOL ? ' on' : '');
  const sprayArea = careShape(careLevelOf('spray'), 'spray');
  tb9.title = `농약 (9): 들고 사용(Space)하면 한 번에 ${sprayArea.cols}×${sprayArea.rows}칸 치료 + 3일 예방 (메뚜기도 막음). 농약 1병`;
  tb9.innerHTML = `<span class="k">9</span>${SPRAY_ICON}<span class="n">${S.pesticide || 0}</span>`;
  tb9.onclick = () => selectSpray();
  tb.append(tb9);
  // 0번: 개간 모드
  const tb0 = document.createElement('button');
  tb0.className = 'slot reclaim' + (P('clearing') >= 2 ? '' : ' locked') + (reclaim.on ? ' on' : '');
  tb0.title = '개간 모드 (0): 빈 풀밭에 밭을 직접 일구기 (개간 스킬 2단계)';
  tb0.innerHTML = `<span class="k">0</span>🚜<span class="n">${customCount()}/${customMax()}</span>`;
  tb0.onclick = () => toggleReclaim();
  tb.append(tb0);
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
  updateDiffBtn();
  const sea = season();
  if (shownSeason !== season()) { shownSeason = season(); applySeason(scene, assets, world.animated, shownSeason); rebuildAllPlots(); refreshWild(); }
  const cal = calendar(S.day);
  $('date').textContent = `${SEASONS[sea]} ${(S.day % DAYS_PER_SEASON) + 1}일 (${WEEKDAYS[S.day % 7]})${S.day >= 28 ? ` · ${Math.floor(S.day / 28) + 1}년차` : ''}`;
  const ev = activeEvents(S.day);
  $('cal').textContent = `${cal.m}월 ${cal.d}일${ev.length ? ' · 🎉 ' + ev.map((e) => e.name).join(', ') : ''}`;
  $('gift').hidden = S.giftDay === S.day || ads.remaining('morningGift') <= 0;
  syncRetention();
  const checkinReady = canClaimCheckin(S.checkin, localDateKey());
  const checkinBadge = $('checkinBadge');
  if (checkinBadge) checkinBadge.hidden = !checkinReady;
  $('btnCheckin')?.classList.toggle('ready', checkinReady);
  const dailyBtn = $('dailyReady');
  if (dailyBtn) dailyBtn.hidden = dailyReadyCount() <= 0;
  $('stamAd').hidden = !(S.stamina < maxStamina() * 0.2 && ads.remaining('stamina') > 0);
  const h = Math.floor(S.minutes / 60) % 24, m = Math.floor(S.minutes % 60 / 10) * 10;
  $('clock').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  $('weather').textContent = weatherIcon();
  $('gold').textContent = `💰 ${won(S.gold)}${S.gold < 0 ? ' (빚)' : ''}`;
  $('gold').classList.toggle('debt', S.gold < 0);
  $('farmname').textContent = `🌷 ${S.farmName} · ${S.playerName}${isNormal() ? ` · ${diff().name.split(' ')[1]}` : ''}${sfState().title ? ` · ${sfState().title}` : ''}`;
  if ($('btnSmartfarm')) $('btnSmartfarm').hidden = !sfState().learned;
  $('lvl').textContent = `Lv.${S.level}`;
  $('xpbar').style.width = `${(S.xp / xpForLevel(S.level)) * 100}%`;
  $('sp').textContent = S.sp || '';
  $('stam').style.width = `${(S.stamina / maxStamina()) * 100}%`;
  $('waterbar').style.width = `${(S.water / maxWater()) * 100}%`;
  const bc = bagCount(), cap = bagCap();
  $('bagbar').style.width = `${Math.min(100, (bc / cap) * 100)}%`;
  $('bagbar').parentElement.classList.toggle('full', bc >= cap);
  $('bagtxt').textContent = `${bc}/${cap}`;
  $('bagicon').textContent = carrier().icon;
  updateLoad();
  const tb = $('toolbar').children;
  if (tb[2]) tb[2].querySelector('.n').textContent = S.water;
  if (tb[1]) tb[1].querySelector('.n').textContent = S.seeds[FLOWER_KEYS[S.seedIdx]] || 0;
  if (tb[3]) tb[3].querySelector('.n').textContent = S.fert;
  if (tb[8]) { tb[8].querySelector('.n').textContent = S.pesticide || 0; tb[8].classList.toggle('empty', !(S.pesticide > 0)); }
  if (tb[6]) { tb[6].querySelector('.n').textContent = S.tonic || 0; tb[6].classList.toggle('empty', !(S.tonic > 0)); }
}

function openPanel(html, after) {
  const wasOpen = !$('panel').hidden;
  const sig = wasOpen && $('panelBody').contains(document.activeElement) ? focusSig(document.activeElement) : null;
  if (!panelOpen) sfx.play('open');
  panelOpen = true;
  keys.clear();
  $('panelBody').innerHTML = html;
  $('panel').hidden = false;
  $('panelBody').scrollTop = 0;
  document.body.classList.add('panel-open');
  after && after($('panelBody'));
  // 키보드로 바로 쓸 수 있게: 고르던 버튼을 다시 고르거나, 처음 열면 창에 초점 (↑↓로 버튼 고르기)
  const root = $('panelBody');
  let tgt = null;
  try { tgt = sig && root.querySelector(sig); } catch { tgt = null; }
  if (tgt && !tgt.disabled) tgt.focus({ preventScroll: true });
  else if (!root.contains(document.activeElement)) { root.tabIndex = -1; root.focus({ preventScroll: true }); }
}
function closePanel() {
  disposeLookPreview();
  if (nameLock) { toast('🌷 농장 이름과 캐릭터 이름을 적고 시작하기를 눌러 주세요'); return; }   // 처음 이름 정하기 창은 이름을 다 적어야 닫힘
  if (homeOpen) {   // 홈 화면에서 연 창(도움말 등)을 닫으면 홈으로 돌아감
    $('panel').hidden = true;
    $('home').hidden = false;
    return;
  }
  if (panelOpen) sfx.play('close');
  panelOpen = false;
  lastSale = null;
  ads.banner(false);
  $('panel').hidden = true;
  document.body.classList.remove('panel-open');
  updateHud();
  buildToolbar();
  scheduleReviewFlush();
  maybePromptCheckin();
}
// 플레이 인앱 리뷰. 판매·납품·레벨업 직후가 아니라, 창과 튜토리얼이 닫힌 뒤에만 요청한다.
let reviewMilestone = null;
let reviewTimer = 0;
function reviewUiBlocked() {
  try {
    return !!(panelOpen || homeOpen || transitioning || sleeping || nameLock || tut.on || building.on || reclaim.on);
  } catch {
    return true;
  }
}
function noteReview(partial) {
  if (idleMuted()) return;
  const milestone = {
    bouquetSale: false,
    marketDelivery: false,
    leveledUp: false,
    ...(reviewMilestone || {}),
    ...partial,
    level: S.level,
    sales: (S.stats && S.stats.sold) || 0,
  };
  if (!isReviewMilestone(milestone)) return;
  reviewMilestone = milestone;
  scheduleReviewFlush();
}
function scheduleReviewFlush() {
  if (!reviewMilestone || reviewTimer) return;
  reviewTimer = setTimeout(() => {
    reviewTimer = 0;
    flushReview();
  }, 1500);
}
function flushReview() {
  if (!reviewMilestone || reviewUiBlocked()) return;
  const milestone = reviewMilestone;
  reviewMilestone = null;
  maybeRequestReview({ milestone, uiBlocked: false }).catch(() => {});
}
$('panelClose').onclick = closePanel;
$('panel').addEventListener('pointerdown', (e) => { if (e.target.id === 'panel') closePanel(); });
$('btnSkills').onclick = () => openSkills();
$('btnBag').onclick = () => openBag();
$('btnHelp').onclick = () => openHelp();
$('btnSave').onclick = () => openSaveMenu();
$('btnSmartfarm') && ($('btnSmartfarm').onclick = () => openSmartfarmQuest());
$('btnDiff').onclick = () => openDifficultyMenu();
$('btnLogout').onclick = () => logout();
const soundLabels = () => { $('btnMusic').textContent = sfx.music ? '🎵' : '🔇'; $('btnSfx').textContent = sfx.sfx ? '🔊' : '🔈'; };
const holdSoundTap = (e) => { e.stopPropagation(); };
for (const id of ['btnMusic', 'btnSfx']) {
  const btn = $(id);
  btn.addEventListener('pointerdown', holdSoundTap);
  btn.addEventListener('touchstart', holdSoundTap, { passive: true });
}
$('btnMusic').onclick = (e) => { e.stopPropagation(); sfx.setMusic(!sfx.music); soundLabels(); toast(sfx.music ? '🎵 배경음악 켬' : '🔇 배경음악 끔'); };
$('btnSfx').onclick = (e) => { e.stopPropagation(); sfx.setSfx(!sfx.sfx); soundLabels(); toast(sfx.sfx ? '🔊 효과음 켬' : '🔈 효과음 끔'); };
soundLabels();
$('btnCoop').onclick = () => openCoop();
$('btnAds').onclick = () => openRewards();
$('btnShop').onclick = () => openShop();
$('btnLook').onclick = () => openCustomize();
// 공지는 웹에서만. 사이트 공지(news.html)를 새 탭으로 열어 플레이 중인 농장은 그대로 둔다.
// 안드로이드 앱은 웹뷰가 그 페이지로 넘어가면 세션이 끊기고, Steam 빌드는 공지 페이지를 빼 두므로 버튼을 숨긴다.
const nativeApp = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if (STEAM || nativeApp) $('btnNotice').hidden = true;
else $('btnNotice').onclick = () => {
  const opened = window.open(new URL('news.html', location.href).href, '_blank', 'noopener,noreferrer');
  if (opened) opened.opener = null;
};
$('gift').onclick = () => openRewards();
$('btnCheckin').onclick = () => openCheckin();
$('dailyReady').onclick = () => openMarket('orders');
$('stamAd').onclick = async () => { if (await watch('stamina')) REWARD_HANDLERS.stamina(); updateHud(); };

const qBadge = (q) => `<span style="color:#e3a92b">${QUALITY[q].label}</span>`;
const bagRows = (store) =>
  Object.entries(store).sort().map(([k, it]) => {
    const [sp, q] = k.split(':');
    return { k, sp, q: +q, it };
  });

// ───────────── 광고 (보상형 · 전면) ─────────────
// 보상형 광고를 볼 때마다 작목반 공동 목표에 '응원' +20 → 혼자 보는 광고가 모두의 보상이 됨
const ads = createAds({ getDay: () => S.day, onReward: () => coopAdd(20, true), audio: sfx });

const adBtn = (id, text) => {
  if (STEAM) return '';
  const left = ads.remaining(id);
  return `<button class="btn ad" data-ad="${id}" ${left > 0 ? '' : 'disabled'}>📺 ${text || REWARDED[id].label} <small>(오늘 ${Math.max(0, left)}회)</small></button>`;
};

async function watch(id) {
  const ok = await ads.showRewarded(id);
  if (ok) sfx.play('reward');
  // 광고를 불러오지 못한 경우는 ads.js 가 '지금은 볼 수 없어요' 안내를 따로 띄움
  else if (ads.lastResult !== 'unavailable') toast('광고를 끝까지 보지 않아 보상이 없어요');
  return ok;
}

// 하루 전환: 전면 광고(빈도 제한) → 잠자기
let sleeping = false;
async function goToBed() {
  if (sleeping) return;
  sleeping = true;
  panelOpen = true;
  try { await ads.maybeInterstitial(); } finally { panelOpen = false; sleeping = false; }
  sleepTransition(false);
}

// 잠자기 연출: 천천히 어두워짐 → (어두운 동안 하루 넘김) → 다음 날 날짜·날씨 → 밝아짐
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let transitioning = false;
async function sleepTransition(fainted) {
  if (transitioning) return;
  transitioning = true;
  panelOpen = true;
  keys.clear();
  const d = document.createElement('div');
  d.className = 'night-fade';
  d.innerHTML = `<div class="nf-icon">🌙</div><div class="nf-title">${fainted ? '털썩… 너무 늦게까지 일했어요' : '쿨쿨… 좋은 꿈 꾸세요'}</div><div class="nf-sub">${S.playerName} 님의 하루가 끝났어요</div>`;
  document.body.append(d);
  await wait(30);
  d.classList.add('on');
  sfx.play('sleep');
  await wait(1300);
  try {
    sleep(fainted);
  } catch (err) {
    // 하루 넘기기 중 문제가 생겨도 화면은 반드시 다시 밝아지게
    console.error('잠자기 처리 오류', err);
    setTimeout(() => toast('⚠️ 하루를 넘기는 중 문제가 생겼어요. 새로고침하면 대부분 해결돼요'), 2600);
  }
  if (fainted && !sfInside()) player.pos.copy(SPOTS.house.door).add(new THREE.Vector3(0, 0, 1));
  const cal = calendar(S.day), ev = activeEvents(S.day);
  d.classList.add('morning');
  d.innerHTML = `<div class="nf-icon">🌙 … ${weatherIcon()}</div>
    <div class="nf-title">다음 날 · ${SEASONS[season()]} ${(S.day % DAYS_PER_SEASON) + 1}일 (${WEEKDAYS[S.day % 7]})</div>
    <div class="nf-sub">${cal.m}월 ${cal.d}일 · ${weatherText()}${ev.length ? ` · 🎉 ${ev.map((e) => e.name).join(', ')}` : ''}</div>
    ${fainted ? '<div class="nf-sub">기절해서 체력이 절반만 찼어요</div>' : ''}`;
  sfx.play('morning');
  await wait(1700);
  d.classList.remove('on');
  await wait(1100);
  d.remove();
  panelOpen = false;
  transitioning = false;
  // 혹시 남은 전환 화면이 있으면 정리
  document.querySelectorAll('.night-fade').forEach((x) => x.remove());
  scheduleReviewFlush();
  afterMorning();
  refreshWorkers();
}

function offerRevive(i) {
  const p = S.plots[i];
  openPanel(`<h2>🥀 시든 ${FLOWERS[p.sp].name}</h2>
    <p>꽃이 시들었어요. 정리하고 다시 심거나, 광고를 보고 되살릴 수 있어요. 되살린 꽃은 만개 상태(★★ 이하)로 돌아옵니다.</p>
    <div class="row" style="justify-content:flex-start;gap:8px;flex-wrap:wrap"><button class="btn alt" id="clearPlot">정리하기 (체력 2)</button>${adBtn('revive')}</div>`, (el) => {
    el.querySelector('#clearPlot').onclick = () => {
      if (!spend(2)) return;
      Object.assign(p, { sp: null, wilted: false, fert: false });
      refreshPlot(i); animate('hoe'); sfx.play('hoe'); toast('시든 꽃을 정리했어요'); closePanel();
    };
    bindAds(el, { revive: () => { Object.assign(p, { wilted: false, stage: 3, budAge: 1, missed: Math.max(1, p.missed) }); refreshPlot(i); burst(p, '#8CCB5E', 20); sfx.play('revive'); toast('🌱 꽃이 다시 살아났어요! 오늘 안에 수확하세요'); } });
  });
}

function offerSkillReset(id) {
  const a = ACTIVES[id];
  openPanel(`<h2>${a.icon} ${a.name}</h2><p>오늘은 이미 썼어요. 내일 다시 쓰거나, 광고를 보고 지금 한 번 더 쓸 수 있어요.</p>${adBtn('skillReset')}`,
    (el) => bindAds(el, { skillReset: () => { S.usedToday[id] = false; closePanel(); castActive(id); } }));
}

// 광고 버튼 연결: 보상 처리 함수 표
function bindAds(el, handlers) {
  el.querySelectorAll('[data-ad]').forEach((b) => (b.onclick = async () => {
    const id = b.dataset.ad;
    b.disabled = true;
    if (await watch(id)) handlers[id]?.();
    else if (b.isConnected && ads.remaining(id) > 0) b.disabled = false;   // 못 봤거나 광고가 없으면 다시 누를 수 있게
    updateHud();
  }));
}

const REWARD_HANDLERS = {
  morningGift: () => {
    S.giftDay = S.day;
    const inSeason = PLANTABLE.filter((k) => FLOWERS[k].seasons.includes(season()));
    const pick = (inSeason.length ? inSeason : PLANTABLE)[Math.floor(Math.random() * (inSeason.length || PLANTABLE.length))];
    S.seeds[pick] = (S.seeds[pick] || 0) + 4; S.fert += 2;
    toast(`🎁 ${FLOWERS[pick].name} 씨앗 4개 + 비료 2포를 받았어요`);
    buildToolbar();
  },
  stamina: () => { S.stamina = Math.min(maxStamina(), S.stamina + 50); toast('⚡ 체력 +50'); },
  growBoost: () => { S.tonic = (S.tonic || 0) + 5; toast(`${TONIC_TXT} 영양제 5병을 받았어요 · 7번으로 들고 사용하세요`); buildToolbar(); },
  coopCheer: () => toast('📣 작목반을 응원했어요'),
};

function openRewards() {
  const ids = ['morningGift', 'growBoost', 'stamina', 'coopCheer'];
  openPanel(`<h2>📺 보상 센터</h2>
    <p class="muted">광고는 원할 때만 봅니다. 끝까지 보면 보상을 받고, 볼 때마다 작목반 공동 목표에 응원 +20이 쌓여요. 오늘 본 보상형 광고: ${ads.stats.totalRewarded}회 (누적)</p>
    <div style="display:grid;gap:8px">${ids.map((id) => `<div class="skill"><div class="ic">${REWARDED[id].icon}</div><div><b>${REWARDED[id].label}</b><div class="muted">${{
      morningGift: '제철 꽃 씨앗 4개 + 비료 2포 (하루 1번)', growBoost: '영양제 5병 (7번으로 들고 사용 · 하루 1번)',
      stamina: '체력이 바닥났을 때', coopCheer: '작목반 공동 출하 목표 +20 (광고 1회당)',
    }[id]}</div></div>${adBtn(id, '보기')}</div>`).join('')}</div>
    <p class="muted">시장에서는 판매 수익 2배 · 내일 시세 미리 보기 · 주문 새로 받기, 밭에서는 시든 꽃 되살리기, 스킬은 다시 쓰기 광고가 있어요.</p>`,
    (el) => bindAds(el, { ...REWARD_HANDLERS, morningGift: () => { REWARD_HANDLERS.morningGift(); openRewards(); }, growBoost: () => { REWARD_HANDLERS.growBoost(); openRewards(); }, coopCheer: () => { REWARD_HANDLERS.coopCheer(); openRewards(); } }));
}

// ───────────── 작목반 (함께하는 공동 목표) ─────────────
// 실제 서비스에서는 서버(Firebase 등)가 작목반원들의 기여를 합칩니다. 이 데모에서는 다른 농부 4명을 시뮬레이션합니다.
const COOP_NAMES = [['민지네 장미원', '🌹'], ['양재 꽃집 사장님', '🏪'], ['튤립 할아버지', '👴'], ['해바라기 소녀', '👧']];
const coopGoal = () => 600 + S.level * 80;
function coopInit() {
  const week = Math.floor(S.day / 7);
  if (!S.coop.members || S.coop.week !== week) {
    S.coop = { week, total: 0, mine: 0, claimed: false, members: COOP_NAMES.map(([name, icon]) => ({ name, icon, pts: 0 })) };
  }
}
function coopAdd(n, cheer) {
  coopInit();
  S.coop.total += n; S.coop.mine += n;
  if (cheer) toast(`📣 작목반 응원 +${n} (${Math.min(S.coop.total, coopGoal())}/${coopGoal()})`);
  if (!S.coop.claimed && S.coop.total >= coopGoal()) toast('🤝 작목반 공동 목표 달성! 작목반 창(J)에서 보상을 받으세요');
}
function coopDaily() {
  coopInit();
  for (const m of S.coop.members) {
    const add = 6 + Math.floor(Math.random() * 20); // 반원 4명 하루 평균 ~64점 → 혼자선 못 채우고, 내 수확·응원이 있어야 달성
    m.pts += add; S.coop.total += add;
  }
}
function openCoop() {
  coopInit();
  const goal = coopGoal(), pct = Math.min(100, (S.coop.total / goal) * 100);
  const rows = [{ name: '나', icon: '👩‍🌾', pts: S.coop.mine }, ...S.coop.members].sort((a, b) => b.pts - a.pts);
  const reward = 300000 + S.level * 50000;
  openPanel(`<h2>🤝 꽃길 작목반</h2>
    <p>이번 주 공동 출하 목표를 다 함께 채워요. 수확 1속 = 1점, 보상형 광고 1회 = 응원 20점. 목표를 채우면 반원 모두가 보상을 받습니다.</p>
    <div class="row"><b>${S.coop.total.toLocaleString()} / ${goal.toLocaleString()}점</b><span class="muted">${7 - (S.day % 7)}일 남음</span></div>
    <div class="bar" style="height:14px"><i style="width:${pct}%"></i></div>
    <table class="inv">${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${r.icon} ${r.name}</td><td style="text-align:right">${r.pts.toLocaleString()}점</td></tr>`).join('')}</table>
    <div class="row" style="margin-top:10px;flex-wrap:wrap;gap:8px">
      <button class="btn" id="coopClaim" ${S.coop.total >= goal && !S.coop.claimed ? '' : 'disabled'}>${S.coop.claimed ? '보상 받음' : `목표 보상 받기 (${won(reward)} + 씨앗 꾸러미)`}</button>
      ${adBtn('coopCheer', '응원하기 +20')}
    </div>
    <p class="muted">데모: 다른 반원은 시뮬레이션입니다. 실제 앱에서는 서버로 친구·지역 작목반과 연결됩니다.</p>`, (el) => {
    const c = el.querySelector('#coopClaim');
    c.onclick = () => {
      S.coop.claimed = true; S.gold += reward;
      for (const k of PLANTABLE) S.seeds[k] = (S.seeds[k] || 0) + 1;
      sfx.play('cash'); addXp(40); toast(`🤝 작목반 보상 ${won(reward)} + 씨앗 ${PLANTABLE.length}종`); openCoop();
    };
    bindAds(el, { coopCheer: () => openCoop() });
  });
}

// ───────────── 출석 · 오늘의 특별 주문 (현지 달력 날짜) ─────────────
let lastLocalDate = localDateKey();
function dailyInv() { return { bag: S.bag, bouquets: S.bouquets }; }
function syncRetention() {
  S.checkin = normalizeCheckin(S.checkin);
  S.dailySpecial = normalizeDailySpecial(S.dailySpecial, localDateKey());
}
function dailyReadyCount() {
  syncRetention();
  return readyDailyOrders(localDateKey(), S.dailySpecial, dailyInv()).length;
}
function checkinUiBlocked() {
  try {
    return !!(panelOpen || homeOpen || transitioning || sleeping || nameLock || tut.on || building.on || reclaim.on);
  } catch {
    return true;
  }
}
function maybePromptCheckin() {
  if (checkinUiBlocked()) return;
  // 새 농장은 튜토리얼이 끝난 뒤에만 출석 창을 띄워 안내와 겹치지 않게 함
  if (!S.tutorialDone && S.day === 0 && !(S.stats && S.stats.harvested)) return;
  syncRetention();
  const today = localDateKey();
  if (!shouldPromptCheckin(S.checkin, today, { tutorialDone: true, tutorialOn: !!tut.on })) return;
  openCheckin();
}
function openCheckin() {
  syncRetention();
  const today = localDateKey();
  S.checkin = markCheckinPrompted(S.checkin, today);
  openPanel(checkinHtml(S.checkin, today), (el) => {
    el.querySelector('#checkinClaim')?.addEventListener('click', () => {
      const now = localDateKey();
      const got = claimCheckin(S.checkin, now);
      if (!got.ok) { toast('오늘은 이미 출석했어요'); sfx.play('error'); openCheckin(); return; }
      const gems = grantCheckinReward(S, got.reward);
      if (gems) iap.grantGems(gems);
      S.checkin = got.state;
      saveGame();
      buildToolbar();
      updateHud();
      sfx.play('reward');
      toast(`📅 ${got.day}일차 출석! ${rewardBits(got.reward).join(' · ')}`);
      openCheckin();
    });
  });
}
function deliverDailyOrder(id) {
  syncRetention();
  const today = localDateKey();
  const result = fulfillDailyOrder(S.dailySpecial, today, id, dailyInv());
  if (!result.ok) {
    toast(result.reason === 'already' ? '오늘은 이미 납품한 특별 주문이에요' : result.reason === 'short' ? '가방에 필요한 꽃이나 꽃다발이 부족해요' : '오늘의 특별 주문을 찾지 못했어요');
    sfx.play('error');
    openMarket('orders');
    return;
  }
  if (result.order.type === 'bouquet') S.bouquets.sort((a, b) => a - b).shift();
  else takeStems(result.order.sp, result.order.n, result.order.minQ);
  S.gold += result.gold;
  S.stats.earned += result.gold;
  if (result.gems) iap.grantGems(result.gems);
  S.dailySpecial = result.state;
  addXp(30);
  saveGame();
  sfx.play('cash');
  toast(`🌟 ${result.order.who}: 특별 주문 고마워요! +${won(result.gold)} · 💎 ${result.gems}`);
  noteReview({ marketDelivery: true, bouquetSale: result.order.type === 'bouquet' });
  updateHud();
  openMarket('orders');
}

// ───────────── 꽃 시장 ─────────────
let marketTab = 'price';
let lastSale = null; // 방금 판 금액 (광고로 2배)
function openMarket(tab = marketTab) {
  if (tab === 'seeds') { openShop('seeds'); return; }
  if (tab === 'tools') { openShop('facility'); return; }
  marketTab = tab;
  syncRetention();
  const specialReady = dailyReadyCount() > 0;
  const tabs = marketTabs({ wear: diff().wear, orders: S.orders.length, facAlerts: facAlertCount(), specialReady });
  const cal = calendar(S.day);
  const ev = activeEvents(S.day);
  let body = '';
  if (tab === 'price') {
    const showFc = S.forecastDay === S.day;
    body = `<p class="muted">양재 화훼공판장 경매 방식: 원/속(10송이), 특 등급 기준. 상 ×0.72, 보 ×0.45. 오늘 내가 많이 팔수록 값이 내려가요 (1속당 −1.2%).
      ${realData ? `<br>실측 데이터: ${realData.source || 'aT 화훼 경매 시세'}` : '<br>기준가·계절지수는 aT 화훼유통정보 경향을 반영한 추정치입니다.'}</p>
      ${ev.length ? `<p>🎉 <b>${ev.map((e) => e.name).join(', ')}</b>: ${ev.map((e) => Object.keys(e.boost).map((k) => `${FLOWERS[k].name} ×${e.boost[k]}`).join(' ')).join(' · ')}</p>` : ''}
      ${['flower', 'filler', 'foliage', 'wild'].map((kind) => `<h3>${KIND_LABEL[kind]}${kind === 'wild' ? ' <small class="muted">(꽃집·카페 직거래 시세)</small>' : ''}</h3><div class="grid">${FLOWER_KEYS.filter((k) => FLOWERS[k].kind === kind).map((k) => {
        const pr = bundlePrice(S.market, k, S.day), ch = change(S.market, k);
        const fc = forecastPrice(S.market, k, S.day);
        const fch = (fc - pr) / pr;
        return `<div class="item"><div class="row"><span class="t">${FLOWERS[k].icon} ${FLOWERS[k].name}</span><span class="${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch * 100).toFixed(1)}%</span></div>
          <div class="row"><b>${won(pr)}<small>/속</small></b>${sparkline(S.market[k].hist)}</div>
          <div class="d">최근 14일 ${won(Math.min(...S.market[k].hist))} ~ ${won(Math.max(...S.market[k].hist))}${S.market[k].sold ? ` · 오늘 내 출하 ${S.market[k].sold}속` : ''}</div>
          ${showFc ? `<div class="d">📈 내일 예상 <b>${won(fc)}</b> <span class="${fch >= 0 ? 'up' : 'down'}">(${fch >= 0 ? '+' : ''}${(fch * 100).toFixed(1)}%)</span></div>` : ''}</div>`;
      }).join('')}</div>`).join('')}
      <p>${showFc ? '📈 내일 시세를 확인했어요. 오를 꽃은 저온 저장고에 두었다가 내일 파세요!' : adBtn('forecast', '광고 보고 내일 경매 시세 미리 보기')}</p>`;
  } else if (tab === 'sell') {
    const rows = bagRows(S.bag);
    body = lastSale ? `<div class="item offer"><div class="t">💰 방금 ${won(lastSale.g)}에 팔았어요</div><div class="row">${adBtn('doubleSale', `광고 보고 +${won(lastSale.g)} 더 받기`)}</div></div>` : '';
    body += rows.length ? `<p><button class="btn" data-sellallbag data-hk="1"><kbd>1</kbd> 가방 꽃 모두 판매 (${won(rows.reduce((a, { sp, q, it }) => a + stemPrice(sp, q, it.fresh) * it.n, 0))})</button></p>` : '';
    body += rows.length
      ? `<div class="grid">${rows.map(({ k, sp, q, it }) => {
        const pr = stemPrice(sp, q, it.fresh);
        return `<div class="item"><div class="t">${FLOWERS[sp].icon} ${FLOWERS[sp].name} ${qBadge(q)} <small>${GRADES[q].name}</small></div>
          <div class="d">${it.n}속 · 선도 ${Math.round(it.fresh)}% · 오늘 ${won(bundlePrice(S.market, sp, S.day))}/속</div>
          <div class="row"><b>${won(pr)}/속</b><button data-sell="${k}">모두 판매 ${won(pr * it.n)}</button></div></div>`;
      }).join('')}</div>`
      : '<p class="muted">가방에 꽃이 없어요. 봉오리일 때 가위로 수확해 오세요.</p>';
    body += S.bouquets.length ? `<h3>꽃다발 ${S.bouquets.length}개</h3><button class="btn alt" data-sellbq data-hk="2"><kbd>2</kbd> 꽃다발 모두 판매 (${won(S.bouquets.reduce((a, b) => a + b, 0))})</button>` : '';
  } else if (tab === 'workers') {
    const workerCard = (id, w) => {
      const lv = workerLevel(id);
      const wage = isHarvestWorker(id) ? harvestWage() : w.wage;
      const up = workerUpgradeCost(lv, diff().wage);
      const cap = isHarvestWorker(id) ? harvestCarryCap(HARVEST_MODES[S.harvestMode || 'bag'].cap, lv) : 0;
      const nextCap = isHarvestWorker(id) && lv < 3 ? harvestCarryCap(HARVEST_MODES[S.harvestMode || 'bag'].cap, lv + 1) : 0;
      return `<div class="item" style="${S.workers[id] ? 'border-color:#5e8c61' : ''}"><div class="t">${w.icon} ${w.name} ${WORKER_NAMES[id]} <small>Lv.${lv}</small></div>
        <div class="d">${w.desc}</div><div class="d">하루 품값 <b>${won(wage)}</b></div>
        ${isHarvestWorker(id) ? `<div class="d">수레 용량 <b>${cap}속</b>${lv < 3 ? ` · 다음 레벨 ${nextCap}속` : ' · 최대'}</div>` : `<div class="d">일 속도 ×${workerSpeedMult(lv).toFixed(2)}${lv < 3 ? ` · 다음 레벨 ×${workerSpeedMult(lv + 1).toFixed(2)}` : ' · 최대'}</div>`}
        ${id === 'pest' ? `<div class="d">보유 농약 <b>${S.pesticide || 0}</b>병 · 한 칸에 1병 (숙련 범위 없음)</div>` : ''}
        ${id === 'plant' ? `<div class="d">보유 씨앗 ${PLANTABLE.filter((k) => (S.seeds[k] || 0) > 0).map((k) => `${FLOWERS[k].icon}${S.seeds[k]}`).join(' ') || '없음'} · 제철·온실·비닐 터널만 심어요</div>` : ''}
        ${S.workers[id] && diff().morale ? moraleBar(id) : ''}
        <div class="worker-actions">${S.workers[id] ? '<span class="hired-flag">고용 중</span>' : ''}
          <button data-worker="${id}" class="hire ${S.workers[id] ? 'alt' : ''}" ${S.workers[id] || S.gold >= wage ? '' : 'disabled'}>${S.workers[id] ? '내보내기' : '고용하기'}</button>
          <button data-wlevel="${id}" ${!S.workers[id] || lv >= 3 || S.gold < up ? 'disabled' : ''}>${lv >= 3 ? '최대 레벨' : `레벨업 ${won(up)}`}</button></div></div>`;
    };
    const harvestCards = HARVEST_WORKER_IDS.map((id) => workerCard(id, WAGES[id])).join('');
    const otherCards = Object.entries(WAGES).filter(([id]) => !isHarvestWorker(id) && (id !== 'repair' || diff().wear || S.workers.repair)).map(([id, w]) => workerCard(id, w)).join('');
    body = `<p>일꾼을 고용하면 <b>낮(06~20시) 동안</b> 할 일이 있는 칸을 찾아가 직접 일해요. 품값은 <b>매일 아침</b> 나가고, 돈이 모자라면 그만둬요. 영양제·비료·방제 일꾼은 내 아이템을 한 칸에 1개씩 써요. 일꾼은 <b>레벨업</b>할 수 있고, 수확 일꾼은 레벨이 오르면 더 큰 수레로 한 번에 더 많이 옮겨요. 파종 일꾼은 가진 씨앗 중 지금 심을 수 있는 것만 빈 밭에 심어요.</p>${moraleHtml()}
      <h3>✂️ 수확 일꾼 ${hiredHarvestIds(S.workers).length}/4명</h3>
      <p class="muted">수확 일꾼을 최대 4명까지 고용할 수 있어요. 같은 밭은 한 명만 맡고, 서로 다른 봉오리를 나눠 수확해요.</p>
      <div class="d"><b>저장고로 옮기는 방법</b> <span class="muted">(모든 수확 일꾼이 같이 써요)</span></div>
      <div style="display:grid;gap:4px;margin-bottom:8px">${Object.entries(HARVEST_MODES).map(([m, h]) => `<label style="font-size:12px"><input type="radio" name="hmode" value="${m}" ${(S.harvestMode || 'bag') === m ? 'checked' : ''}> ${h.icon} ${h.name} · 기본 ${h.cap}속씩 · ${won(h.wage)}/일<br><span class="muted">${h.desc}</span></label>`).join('')}</div>
      <div class="grid worker-grid">${harvestCards}</div>
      <h3>다른 일꾼</h3>
      <div class="grid worker-grid">${otherCards}</div>
      <p class="muted">하루 품값 합계: ${won(Object.entries(WAGES).filter(([id]) => S.workers[id]).reduce((a, [id, w]) => a + (isHarvestWorker(id) ? harvestWage() : w.wage), 0))}</p>`;
  } else if (tab === 'facility') {
    body = facilityHtml();
  } else if (tab === 'bouquet') {
    const kinds = FLOWER_KEYS.filter((sp) => countSp(sp) >= 3);
    const mult = 1.3 + P('floristry') * 0.2;
    const plan = bouquetPlan();
    const batch = bouquetsCraftable();
    const mixLine = batch.groups.map((g) => `${g.kinds.map((k) => FLOWERS[k].icon + FLOWERS[k].name).join(' + ')} ×${g.n}`).join(' · ');
    body = `<p>서로 다른 꽃 <b>3종 × 1속</b>을 골라 한 다발로 묶어요. 가치 = 꽃값 합계 × ${mult.toFixed(1)} (플로리스트 스킬로 상승), 실제 꽃다발 값처럼 <b>1만~5만원</b> 사이예요.</p>
      <p>구성 보너스: 소재(안개꽃·들꽃) <b>+15%</b>, 절엽(유칼립투스) <b>+15%</b>. 주인공 꽃 + 채움꽃 + 잎 소재가 가장 비싸요.</p>
      ${plan ? `<p>이번 꽃다발: ${plan.kinds.map((k) => FLOWERS[k].icon + FLOWERS[k].name).join(' + ')} ${plan.bonus ? `(보너스 +${Math.round(plan.bonus * 100)}%)` : ''}</p>` : ''}
      <p class="muted">재료로 쓸 수 있는 꽃: ${kinds.map((k) => FLOWERS[k].icon + FLOWERS[k].name).join(', ') || '없음'}</p>
      <p class="bq-actions">
        <button class="btn" data-mkbq ${plan ? '' : 'disabled'}>💐 꽃다발 만들기</button>
        <button class="btn alt" data-mkbqall data-hk="1" ${batch.count ? '' : 'disabled'}><kbd>1</kbd> 일괄 만들기 (${batch.count}개)</button>
      </p>
      ${mixLine ? `<p class="muted">만드는 순서 (기준가 높은 구성부터): ${mixLine}</p>` : ''}
      ${batch.capped ? `<p class="muted">가방이 가득 차서 ${batch.count}개까지만 만들 수 있어요.</p>` : ''}
      <p class="muted">일괄 만들기는 꽃다발 만들기를 그대로 반복해요. 기준가가 높은 절엽·채움꽃·꽃 순서로 묶어요. 꽃 3속이 꽃다발 1개가 되어 가방 자리는 2칸 줄고, 자리가 더 필요해지면 그 전에 멈춰요. 저장고의 꽃은 꺼낸 뒤에 쓸 수 있어요.</p>
      <p class="muted">보유 꽃다발: ${S.bouquets.length ? S.bouquets.map((v) => won(v)).join(', ') : '없음'}</p>`;
  } else {
    body = dailyOrdersHtml({
      dateKey: localDateKey(),
      save: S.dailySpecial,
      inventory: { bag: S.bag, bouquets: S.bouquets },
      remainText: formatRemainUntilMidnight(),
    });
    body += `<h3>일반 주문</h3><div class="grid">${S.orders.map((o) => {
      const left = 3 - (S.day - o.day);
      if (o.type === 'bouquet') {
        return `<div class="item"><div class="t">${o.icon} ${o.who}</div><div class="d">💐 꽃다발 1개 · ${left}일 남음</div>
          <div class="row"><b>${won(o.reward)}</b><button data-order="${o.id}" ${S.bouquets.length ? '' : 'disabled'}>납품</button></div></div>`;
      }
      const have = countSp(o.sp, o.minQ);
      return `<div class="item"><div class="t">${o.icon} ${o.who}</div>
        <div class="d">${FLOWERS[o.sp].icon} ${FLOWERS[o.sp].name} ${o.n}속 · ${qBadge(o.minQ)} 이상 · ${left}일 남음</div>
        <div class="row"><b>${won(o.reward)}</b><button data-order="${o.id}" ${have >= o.n ? '' : 'disabled'}>납품 (${have}/${o.n})</button></div></div>`;
    }).join('')}</div><p class="muted">주문은 매일 아침 들어오고 3일이 지나면 사라져요. 납품하면 경험치 +25. 주문 보상은 시세보다 30% 이상 비쌉니다.</p>
    <p>${adBtn('refreshOrders', '광고 보고 주문 새로 받기')}</p>`;
  }
  const banner = ads.bannerHtml();
  ads.banner(true);
  openPanel(
    `<h2>🌸 꽃 시장 <small class="muted">양재 화훼공판장 경매</small></h2><div class="row"><span>💰 ${won(S.gold)}</span><span class="muted">${cal.m}월 ${cal.d}일 새벽 경매</span></div>
     <div class="tabs">${tabs.map(([id, l]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${l}</button>`).join('')}</div>${body}${banner}`,
    (el) => {
      setTimeout(() => ads.fillBanner(el), 50);
      el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { lastSale = null; openMarket(b.dataset.tab); }));
      el.querySelectorAll('[data-sell]').forEach((b) => (b.onclick = () => {
        const g = sellBagItem(b.dataset.sell);
        sfx.play(g >= 100000 ? 'cash' : 'coin');
        toast(`💰 +${won(g)}`);
        lastSale = { g };
        noteReview({ sales: S.stats.sold || 0 });
        openMarket();
      }));
      el.querySelector('[data-sellallbag]')?.addEventListener('click', () => {
        let g = 0, n = 0;
        for (const k of Object.keys(S.bag)) { n += S.bag[k].n; g += sellBagItem(k); }
        sfx.play('cash');
        toast(`💰 가방 꽃 ${n}속을 모두 팔았어요 +${won(g)}`);
        lastSale = { g };
        noteReview({ sales: S.stats.sold || 0 });
        openMarket('sell');
      });
      el.querySelector('[data-sellbq]')?.addEventListener('click', () => {
        const soldBouquet = S.bouquets.length > 0;
        const g = S.bouquets.reduce((a, b) => a + b, 0);
        S.gold += g; S.stats.earned += g; S.bouquets = []; addXp(Math.ceil(g / 15000)); sfx.play('cash'); toast(`💐 +${won(g)}`); lastSale = { g };
        if (soldBouquet) noteReview({ bouquetSale: true });
        openMarket();
      });
      el.querySelectorAll('input[name=hmode]').forEach((r) => (r.onchange = () => {
        S.harvestMode = r.value;
        for (const id of HARVEST_WORKER_IDS) {
          const w = workerVis[id];
          if (w) {   // 들고 있던 꽃은 그대로 두고 운반 도구만 바꿈
            setupHarvestProp(w, id);
            updateWorkerLoad(w, id);
          }
        }
        toast(`${HARVEST_MODES[r.value].icon} 수확 일꾼이 이제 '${HARVEST_MODES[r.value].name}'로 옮겨요 (품값 ${won(HARVEST_MODES[r.value].wage)}/일)`);
        openMarket('workers');
      }));
      el.querySelector('[data-snack]')?.addEventListener('click', () => { giveSnack(); openMarket('workers'); });
      el.querySelector('[data-autosnack]')?.addEventListener('change', (e) => { S.autoSnack = e.target.checked; toast(S.autoSnack ? '🍙 매일 오전 10시에 새참을 자동으로 내요' : '새참 자동 내기를 껐어요'); });
      el.querySelectorAll('[data-facfix]').forEach((b) => (b.onclick = () => { repairFacility(b.dataset.facfix); openMarket('facility'); }));
      el.querySelectorAll('[data-worker]').forEach((b) => (b.onclick = () => {
        const id = b.dataset.worker;
        S.workers[id] = !S.workers[id];
        if (S.workers[id]) S.morale[id] = 70;
        toast(S.workers[id] ? `👷 ${WAGES[id].name} ${WORKER_NAMES[id]} 씨를 고용했어요 · 바로 일을 시작해요` : `👋 ${WORKER_NAMES[id]} 씨를 내보냈어요`);
        sfx.play(S.workers[id] ? 'coin' : 'click');
        refreshWorkers(); openMarket('workers');
      }));
      el.querySelectorAll('[data-wlevel]').forEach((b) => (b.onclick = () => {
        upgradeWorker(b.dataset.wlevel);
        openMarket('workers');
      }));
      el.querySelector('[data-mkbq]')?.addEventListener('click', () => {
        const v = craftBouquet();
        if (v == null) return;
        addXp(15);
        sfx.play('bouquet');
        toast(`💐 꽃다발 완성! 가치 ${won(v)}`);
        updateHud();
        openMarket();
      });
      el.querySelector('[data-mkbqall]')?.addEventListener('click', () => {
        const want = bouquetsCraftable().count;
        if (!want) return;
        let n = 0, sum = 0;
        for (let i = 0; i < want; i++) {
          const v = craftBouquet();
          if (v == null) break;
          n++; sum += v;
        }
        if (!n) return;
        addXp(15 * n);
        sfx.play('bouquet');
        toast(`💐 꽃다발 ${n}개 만듦 · ${won(sum)}`);
        updateHud();
        openMarket();
      });
      el.querySelectorAll('[data-daily]').forEach((b) => (b.onclick = () => deliverDailyOrder(b.dataset.daily)));
      el.querySelectorAll('[data-order]').forEach((b) => (b.onclick = () => {
        const o = S.orders.find((x) => x.id === b.dataset.order);
        if (o.type === 'bouquet') S.bouquets.sort((a, b2) => a - b2).shift();
        else takeStems(o.sp, o.n, o.minQ);
        S.gold += o.reward; S.stats.earned += o.reward; addXp(25);
        S.orders = S.orders.filter((x) => x !== o);
        sfx.play('cash');
        toast(`${o.icon} ${o.who}: 고마워요! +${won(o.reward)}`);
        noteReview({ marketDelivery: true, bouquetSale: o.type === 'bouquet' });
        openMarket();
      }));
      bindAds(el, {
        doubleSale: () => { S.gold += lastSale.g; S.stats.earned += lastSale.g; toast(`💰 보너스 +${won(lastSale.g)}`); lastSale = null; openMarket(); },
        forecast: () => { S.forecastDay = S.day; openMarket('price'); },
        refreshOrders: () => { S.orders = [makeOrder(), makeOrder(), makeOrder()]; toast('📋 새 주문 3건이 들어왔어요'); openMarket('orders'); },
      });
    },
  );
}
// ───────────── 영양제 · 비료 · 농약 (스킬 면적, 아이템 1개로 그 면적) ─────────────
function applyCare(kind) {
  if (panelOpen) return false;
  const aim = careAim(kind);
  const shape = aim.shape;
  if (careStock(kind) <= 0) {
    toast(kind === 'tonic' ? `${TONIC_TXT} 영양제가 없어요 · 🛍️ 상점 농자재나 보상 센터(R)에서 받으세요` : kind === 'fert' ? '비료가 없어요 · 🛍️ 상점 농자재에서 사세요' : '🧴 농약이 없어요 · 🛍️ 상점 농자재에서 사세요');
    sfx.play('error');
    return false;
  }
  if (aim.i < 0) {
    toast(kind === 'tonic' ? `${TONIC_TXT} 영양제를 줄 밭 앞에 서세요` : kind === 'spray' ? '🧴 밭 앞에서 뿌리세요' : '밭 앞에서 사용하세요');
    return false;
  }
  const origin = S.plots[aim.i];
  if (plotLocked(origin)) { toast(lockedText(origin)); sfx.play('error'); return false; }
  if (!aim.plan.cost) { toast(careReject(kind, origin)); sfx.play('error'); return false; }
  if (!spend(kind === 'spray' ? 2 : 1)) return false;
  if (kind === 'tonic') S.tonic--;
  else if (kind === 'fert') S.fert--;
  else S.pesticide--;
  let cured = 0;
  for (const j of aim.plan.apply) {
    const q = S.plots[j];
    if (kind === 'tonic') {
      const before = q.stage;
      advanceGrowth(q);
      q.tonicDay = S.day;
      const v = plotVis[j];
      if (v) v.pop = 1;
      aura(q);
      burst(q, '#9CE86B', 12);
      floatText(q, q.stage === 2 ? `${TONIC_TXT} 봉오리!` : q.stage !== before ? `${TONIC_TXT} 생장!` : `${TONIC_TXT} +1일`, q.stage === 2 ? '#FF5C86' : '#3E9B3A', 1);
    } else if (kind === 'fert') {
      q.fert = true;
      floatText(q, '🧪 비료: 수확 +2속', '#E07A1F');
      burst(q, '#F2E1A0', 10);
    } else {
      if (q.sick) { q.sick = 0; cured++; }
      q.sprayDay = S.day;
      for (let k = 0; k < 4; k++) burst({ x: q.x, y: q.y + 0.4, z: q.z }, '#CDEFD2', 2);
    }
    refreshPlot(j);
  }
  const n = aim.plan.apply.length;
  if (kind === 'tonic') {
    animate('seed'); sfx.play('bloom'); addXp(1);
    if (n > 1) toast(`${TONIC_TXT} 영양제 1병으로 ${n}칸을 키웠어요 (한 번에 ${shape.cols}×${shape.rows})`);
  } else if (kind === 'fert') {
    animate('seed'); sfx.play('fert'); addXp(1);
    if (n > 1) toast(`🧪 비료 1포로 ${n}칸에 줬어요 (한 번에 ${shape.cols}×${shape.rows})`);
  } else {
    animate('can'); sfx.play('spray'); addXp(1 + cured);
    floatText(origin, cured ? `🧴 ${cured}칸 치료` : `🧴 ${n}칸 예방`, '#3E8C8C', 0.9);
    if (n > 1) toast(`🧴 농약 1병으로 ${n}칸을 덮었어요 (한 번에 ${shape.cols}×${shape.rows})`);
  }
  buildToolbar();
  updateHud();
  return true;
}
const STAGE_NAME = ['새싹', '생장', '봉오리', '만개'];
// 떠오르는 글자 (+1일, +3속 …)
const floaters = [];
function floatText(p, text, color = '#3E9B3A', size = 1) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.font = 'bold 64px Jua, "Noto Sans KR", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 12; g.strokeStyle = '#ffffff'; g.strokeText(text, 256, 64);
  g.fillStyle = color; g.fillText(text, 256, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(1.8 * size, 0.45 * size, 1);
  sp.position.set(p.x, (p.y || 0) + 1.2 + (Math.random() * 0.3), p.z + 0.2);
  sp.renderOrder = 10;
  scene.add(sp);
  floaters.push({ sp, life: 1.8 });
}
// 밭 둘레에 퍼지는 연두색 빛 고리
const auras = [];
const auraGeo = new THREE.RingGeometry(0.2, 0.62, 32);
auraGeo.rotateX(-Math.PI / 2);
function aura(p) {
  const m = new THREE.Mesh(auraGeo, new THREE.MeshBasicMaterial({ color: '#9CE86B', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.set(p.x, (p.y || 0) + 0.12, p.z);
  scene.add(m);
  auras.push({ m, life: 1.6, p });
}
function screenFlash(color) {
  const d = document.createElement('div');
  d.style.cssText = `position:fixed;inset:0;background:radial-gradient(circle, ${color}66, transparent 70%);pointer-events:none;z-index:30;transition:opacity .9s`;
  document.body.append(d);
  requestAnimationFrame(() => requestAnimationFrame(() => (d.style.opacity = 0)));
  setTimeout(() => d.remove(), 1000);
}


// ───────────── 중급 모드: 리스크 (세금 · 야생동물 · 메뚜기 · 병충해 · 기름값) ─────────────
const isNormal = () => S.mode !== 'easy';   // 중급·현실 모두 리스크 있음
const isHard = () => S.mode === 'hard';
// 난이도: 시설·장비 가격, 품값, 시설 노후 속도, 재해 확률, 시작 자금, 일꾼 기분
const DIFF = {
  easy: { name: '🌱 쉬움', price: 0.15, wage: 0.35, wear: 0, risk: 0, gold: 3000000, morale: false, tax: 0, desc: '세금·습격·고장 없음, 시설값 15%' },
  normal: { name: '🔥 중급', price: 0.5, wage: 0.7, wear: 1, risk: 1, gold: 5000000, morale: true, tax: 0.08, desc: '세금·습격·태풍·시설 노후·일꾼 기분, 시설값 50%' },
  hard: { name: '🏔️ 현실', price: 1, wage: 1, wear: 1.6, risk: 1.35, gold: 8000000, morale: true, tax: 0.1, desc: '실제 시세 그대로 (비닐하우스 1,800만원·관리기 350만원·일당 10만원대), 노후·재해 더 잦음' },
};
const diff = () => DIFF[S.mode] || DIFF.easy;
const fac$ = (base) => scaledPrice(base);
const wage$ = (base) => Math.max(1000, Math.round((base * diff().wage) / 1000) * 1000);
const syncDiff = () => { priceScale.f = diff().price; };
const FENCE = {
  wood: { name: '나무 울타리', icon: '🌳', cost: { base: 1500000, north: 1200000, south: 1200000, east: 1000000 }, blocks: ['gorani'] },
  electric: { name: '전기 울타리', icon: '⚡', cost: { base: 3500000, north: 3000000, south: 3000000, east: 2600000 }, blocks: ['gorani', 'boar'] },
};
// 직접 일군 밭: 칸이 흩어져 있어 붙어 있는 칸끼리 무리로 묶어 무리마다 둘레에 울타리
function customClusters() {
  const ps = S.plots.filter((p) => p.land === 'custom');
  const seen = new Set(), out = [];
  for (const p of ps) {
    if (seen.has(p)) continue;
    const grp = [p]; seen.add(p);
    for (let i = 0; i < grp.length; i++) for (const q of ps) if (!seen.has(q) && Math.hypot(q.x - grp[i].x, q.z - grp[i].z) < 1.5) { seen.add(q); grp.push(q); }
    const xs = grp.map((q) => q.x), zs = grp.map((q) => q.z);
    out.push({ x0: Math.min(...xs) - 1.1, x1: Math.max(...xs) + 1.1, z0: Math.min(...zs) - 1.1, z1: Math.max(...zs) + 1.1, n: grp.length });
  }
  return out;
}
const FENCE_PER_M = { wood: 50000, electric: 118000 };   // 직접 일군 밭 울타리: 둘레 1m당 (현실가)
const customPerimeter = () => customClusters().reduce((a, c) => a + 2 * (c.x1 - c.x0 + c.z1 - c.z0), 0);
const fenceCost = (area, kind) => fac$(area === 'custom' ? customPerimeter() * FENCE_PER_M[kind] : FENCE[kind].cost[area]);
// 비닐 터널: 정해진 구역 + 직접 일군 밭(칸 수만큼 값, 나중에 일군 칸도 함께 덮임)
const vinylInfo = (land) => (land === 'custom' ? { name: AREA_NAME.custom, cost: scaledPrice(70000 * Math.max(1, customCount())) } : VINYL[land]);
const vinylLands = () => [...Object.keys(VINYL), ...(customCount() ? ['custom'] : [])];
const AREA_NAME = { base: '앞마당 꽃밭', north: '북쪽 밭', south: '남쪽 밭', east: '동쪽 언덕 밭', custom: '직접 일군 밭' };
const outdoorAreas = () => ['base', ...Object.keys(LAND).filter((k) => S.owned[k]), ...(S.plots.some((p) => p.land === 'custom') ? ['custom'] : [])];
const fenceBlocks = (area, kind) => {
  const f = S.fences[area];
  return !!f && FENCE[f].blocks.includes(kind);
};
const sprayed = (p) => pestProtected(p, S.day);   // 농약 효과 3일 (방제 일꾼과 같은 기준)
const WAGES = {
  water: { name: '물주기 일꾼', icon: '🚿', get wage() { return wage$(100000); }, desc: '낮 동안 물이 필요한 밭을 돌며 물을 줘요' },
  weed: { name: '김매기 일꾼', icon: '🌿', get wage() { return wage$(90000); }, desc: '낮 동안 잡초 난 칸을 찾아 호미로 뽑아요' },
  plant: { name: '파종 일꾼', icon: '🌰', get wage() { return plantWage(diff().wage); }, desc: '낮 동안 빈 밭에 지금 계절·온실·비닐 터널에 맞는 보유 씨앗을 심어요. 씨앗이 없거나 심을 빈 밭이 없으면 기다려요' },
  harvest: { name: '수확 일꾼', icon: '✂️', get wage() { return harvestWage(); }, desc: '낮 동안 봉오리 꽃을 잘라 직접 저온 저장고까지 옮겨요' },
  harvest2: { name: '수확 일꾼', icon: '✂️', get wage() { return harvestWage(); }, desc: '민수와 함께 봉오리를 나눠 수확하고 저온 저장고까지 옮겨요' },
  harvest3: { name: '수확 일꾼', icon: '✂️', get wage() { return harvestWage(); }, desc: '다른 수확 일꾼과 밭을 나눠 맡아, 같은 칸을 두 번 따지 않아요' },
  harvest4: { name: '수확 일꾼', icon: '✂️', get wage() { return harvestWage(); }, desc: '수확 일꾼 네 명까지 함께 일할 수 있어요. 레벨이 오르면 수레가 커져요' },
  fert: { name: '비료 일꾼', icon: '🧪', get wage() { return wage$(90000); }, desc: '낮 동안 비료를 안 준 자라는 칸마다 비료를 뿌려요 (수확 +2속, 내 비료를 한 칸에 1포씩 써요)' },
  tonic: { name: '영양제 일꾼', icon: '💚', get wage() { return wage$(90000); }, desc: '낮 동안 자라는 중인 밭마다 영양제를 줘요 (각 칸 +1일, 내 영양제를 한 칸에 1병씩 써요)' },
  pest: { name: '방제 일꾼', icon: '🧴', get wage() { return pestWage(diff().wage); }, desc: '낮 동안 병충해 칸을 먼저 치료하고, 이어서 예방이 없는 작물에 농약을 뿌려요 (3일 예방 · 메뚜기도 막음). 내 농약 1병으로 한 칸만 덮어요' },
  repair: { name: '시설 수리 일꾼', icon: '🔧', get wage() { return wage$(150000); }, desc: '낮 동안 가장 낡은 시설(온실·물탱크·저장고·관리기·운반차)을 찾아가 손봐요. 하루 상태 +15, 고장은 부품값만 내고 고쳐요 (업체 수리보다 싸요)' },
};
// 수확 일꾼이 꽃을 저온 저장고로 옮기는 방법
const HARVEST_MODES = {
  hand: { name: '직접 들고 가기', icon: '🤲', cap: 12, get wage() { return wage$(110000); }, desc: '한 칸 수확할 때마다 품에 안고 저장고까지 걸어가요 (느림)' },
  bag: { name: '가방에 넣어 가기', icon: '🎒', cap: 30, get wage() { return wage$(130000); }, desc: '바구니에 30속까지 모아서 한 번에 옮겨요' },
  barrow: { name: '손수레로 갖고 가기', icon: '🛒', cap: 80, get wage() { return wage$(150000); }, desc: '손수레를 밀고 다니며 80속까지 모아서 옮겨요 (수레 대여료 포함)' },
};
const harvestWage = () => HARVEST_MODES[S.harvestMode || 'bag'].wage;
const workerLevel = (id) => (S.workerLevels && S.workerLevels[id]) || 1;
const workerCarryCap = (id) => harvestCarryCap(HARVEST_MODES[S.harvestMode || 'bag'].cap, workerLevel(id));
const workerPace = (id) => moraleSpeed(id) * workerSpeedMult(workerLevel(id));
function upgradeWorker(id) {
  if (!S.workers[id] || !WAGES[id]) { toast('👷 고용한 일꾼만 레벨업할 수 있어요'); sfx.play('error'); return false; }
  const lv = workerLevel(id);
  const cost = workerUpgradeCost(lv, diff().wage);
  if (!cost) { toast(`${WORKER_NAMES[id]} 씨는 이미 최대 레벨이에요`); sfx.play('error'); return false; }
  if (S.gold < cost) { toast(`💸 레벨업 비용 ${won(cost)}이 모자라요`); sfx.play('error'); return false; }
  S.gold -= cost;
  S.workerLevels = migrateWorkerLevels(S.workerLevels);
  S.workerLevels[id] = lv + 1;
  const w = workerVis[id];
  if (w) {
    updateWorkerTag(id);
    if (isHarvestWorker(id)) { setupHarvestProp(w, id); updateWorkerLoad(w, id); }
    floatText({ x: w.o.position.x, y: w.o.position.y + 1.6, z: w.o.position.z }, `⬆️ Lv.${lv + 1}`, '#E07A1F', 0.9);
  }
  sfx.play('coin');
  if (isHarvestWorker(id)) toast(`🛒 ${WORKER_NAMES[id]} 씨 Lv.${lv + 1} · 수레 용량 ${workerCarryCap(id)}속 (${won(cost)})`);
  else toast(`⬆️ ${WORKER_NAMES[id]} 씨 Lv.${lv + 1} · 일 속도 ×${workerSpeedMult(lv + 1).toFixed(2)} (${won(cost)})`);
  updateHud();
  return true;
}

// ───────────── 시설관리: 노후 · 고장 · 수리 (중급·현실) ─────────────
// value: '현실' 기준 시설가(원) → 난이도 가격 배율 적용. wear: 하루 기본 노후(%)
const FAC = {
  gh1: { name: '온실 1호 (비닐하우스)', icon: '🏠', value: () => 18000000 + (S.owned.gh1b ? 8000000 : 0), wear: 1.2, own: () => !!S.owned.gh1, at: () => ({ x: GREENHOUSE.x, z: GREENHOUSE.z + 5.8 }), brokenTxt: '비닐이 찢어지고 보온커튼이 멈춰 베드를 쓸 수 없어요' },
  gh2: { name: '온실 2호 (유리온실)', icon: '🏛️', value: () => 50000000, wear: 0.6, own: () => !!S.owned.gh2, at: () => ({ x: GREENHOUSE2.x, z: GREENHOUSE2.z + 5.8 }), brokenTxt: '환기창·난방기가 고장나 베드를 쓸 수 없어요' },
  tank1: { name: '온실 1호 물탱크 펌프', icon: '🛢️', value: () => 2500000, wear: 0.9, own: () => !!S.owned.tank1, at: () => ({ x: TANKS.gh1.x + 1.2, z: TANKS.gh1.z + 1.2 }), brokenTxt: '펌프가 멈춰 자동 급수가 안 돼요' },
  tank2: { name: '온실 2호 물탱크 펌프', icon: '🛢️', value: () => 3000000, wear: 0.9, own: () => !!S.owned.tank2, at: () => ({ x: TANKS.gh2.x + 1.2, z: TANKS.gh2.z + 1.2 }), brokenTxt: '펌프가 멈춰 자동 급수가 안 돼요' },
  cooler: { name: '저온 저장고 냉동기', icon: '❄️', value: () => 6000000 + (S.owned.coolerPlus ? 6000000 : 0) + (S.coolers || []).length * 12000000, wear: 0.8, own: () => true, at: () => ({ x: SPOTS.cooler.front.x + 1, z: SPOTS.cooler.front.z + 0.4 }), brokenTxt: '냉동기가 멈춰 저장고 꽃이 가방처럼 빨리 시들어요' },
  tiller: { name: '관리기', icon: '🚜', value: () => TILLER.baseCost, wear: 0.4, own: () => !!S.tiller, at: () => ({ x: SPOTS.house.door.x - 1.5, z: SPOTS.house.door.z + 1.2 }), brokenTxt: '엔진이 안 걸려 쓸 수 없어요 (쓸수록 빨리 낡아요)' },
  carrier: { name: '운반차', icon: '🚚', value: () => carrier().baseCost, wear: 0.7, own: () => ['barrow', 'cart', 'ecart'].includes(S.carrier), at: () => ({ x: SPOTS.house.door.x + 1.5, z: SPOTS.house.door.z + 1.2 }), brokenTxt: '바퀴·배터리가 고장나 절반만 실을 수 있어요' },
};
const meter = (pct, col) => `<span style="display:block;height:8px;border-radius:4px;background:rgba(0,0,0,.1);overflow:hidden;margin:4px 0"><span style="display:block;height:100%;width:${Math.max(0, Math.min(100, Math.round(pct)))}%;background:${col}"></span></span>`;
const facName = (k) => (k === 'carrier' ? `${carrier().name}` : FAC[k].name);
const facState = (k) => (S.fac[k] ||= { cond: 100, broken: false, used: 0 });
const facBroken = (k) => !!diff().wear && FAC[k].own() && !!(S.fac[k] || {}).broken;
const facValue = (k) => scaledPrice(FAC[k].value());
const facOwned = () => Object.keys(FAC).filter((k) => FAC[k].own());
function repairCost(k) {
  const st = facState(k), v = facValue(k);
  const c = v * 0.003 * (100 - st.cond) + (st.broken ? v * 0.06 : 0);
  return c < 5000 ? 0 : Math.max(10000, Math.round(c / 10000) * 10000);
}
const facAlertCount = () => (diff().wear ? facOwned().filter((k) => facState(k).broken || facState(k).cond < 50).length : 0);
// 밤사이 노후 (비·눈·태풍·여름 더위·사용량) + 낡은 시설은 고장 확률
function facilitiesNight() {
  const d = diff();
  if (!d.wear) return [];
  const out = [];
  const sea = season();
  for (const k of facOwned()) {
    const f = FAC[k], st = facState(k);
    if (st.broken) continue;
    let w = f.wear * d.wear * (0.7 + Math.random() * 0.6);
    if (k.startsWith('gh') && (S.weather === 'rain' || S.weather === 'snow')) w *= 1.5;
    if (k === 'gh1' && sea === 3) w *= 1.3;          // 눈 무게 · 결로
    if (k === 'cooler' && sea === 1) w *= 1.5;       // 여름 더위에 냉동기 과부하
    if (S.weather === 'typhoon') w += k.startsWith('gh') ? 10 : 3;
    if (k === 'tiller') w += (st.used || 0) * 2.5 * d.wear;
    if (k === 'carrier' && S.carrier === 'ecart') w *= 1.2;
    st.used = 0;
    st.cond = Math.max(0, st.cond - w);
    const pBreak = st.cond <= 0 ? 1 : st.cond < 60 ? ((60 - st.cond) / 60) * 0.3 * d.risk : 0;
    if (Math.random() < pBreak) { st.broken = true; out.push(k); }
  }
  return out;
}
function repairFacility(k) {
  const c = repairCost(k);
  if (!c || S.gold < c) { sfx.play('error'); return; }
  S.gold -= c;
  const st = facState(k);
  const was = st.broken;
  st.cond = 100; st.broken = false;
  sfx.play('cash');
  toast(`🔧 수리 업체가 ${facName(k)}을(를) ${was ? '고쳤어요' : '정비했어요'} · ${won(c)}`);
  afterFacChange();
}
function afterFacChange() {
  refreshFacVis();
  rebuildAllPlots();
  buildToolbar();
  updateHud();
}
function facilityHtml() {
  const ks = facOwned();
  return `<p>시설과 장비는 <b>날마다 낡아요</b> (비·눈·태풍엔 온실이, 여름엔 냉동기가, 많이 쓸수록 관리기가 더 빨리). 상태가 <b>60% 아래</b>면 밤사이 <b>고장</b>날 수 있고, 고장나면 쓸 수 없어요. 수리 업체를 부르거나 일꾼 탭에서 🔧 수리 일꾼을 고용하세요.</p>
    <div class="grid">${ks.map((k) => {
      const f = FAC[k], st = facState(k), c = repairCost(k);
      const col = st.broken ? '#C0392B' : st.cond < 60 ? '#E8913A' : '#5e8c61';
      return `<div class="item" style="border-color:${col}"><div class="t">${f.icon} ${facName(k)} ${st.broken ? '<b style="color:#C0392B">· 고장</b>' : ''}</div>
        ${meter(st.cond, col)}
        <div class="d">상태 <b>${Math.round(st.cond)}%</b> · 시설가 ${won(facValue(k))}${st.broken ? `<br>⚠️ ${f.brokenTxt}` : st.cond < 60 ? '<br>낡아서 고장날 수 있어요' : ''}</div>
        <div class="row"><span class="d">${c ? `수리비 ${won(c)}` : '최상 상태'}</span><button data-facfix="${k}" ${c && S.gold >= c ? '' : 'disabled'}>🔧 업체 수리</button></div></div>`;
    }).join('')}</div>
    <p class="muted">난이도 ${diff().name}: 노후 속도 ×${diff().wear} · 수리비 = 시설가 × 0.3% × 낡은 정도 (+고장이면 시설가 6%). ${S.workers.repair ? `🔧 ${WORKER_NAMES.repair} 씨가 낮마다 낡은 시설부터 손보는 중` : '수리 일꾼을 쓰면 고장은 부품값(시설가 2%)만 들어요'}</p>`;
}
// 고장난 시설 위에 표지판
const facVis = {};
function refreshFacVis() {
  for (const k of Object.keys(FAC)) {
    const bad = facBroken(k);
    if (bad && !facVis[k]) {
      const a = FAC[k].at();
      const sp = textSprite(`🔧 ${facName(k)} 고장`, { color: '#fff', bg: 'rgba(192,57,43,.95)', w: 2.4 });
      sp.position.set(a.x, heightAt(a.x, a.z) + (k.startsWith('gh') ? 4.2 : 2.4), a.z - (k.startsWith('gh') ? 1.2 : 0));
      scene.add(sp);
      facVis[k] = sp;
    } else if (!bad && facVis[k]) { scene.remove(facVis[k]); delete facVis[k]; }
  }
}

// ───────────── 인력관리: 일꾼 기분 · 새참 (중급·현실) ─────────────
// 기분 0~100: 일 속도 ×0.5~1.5, 25 아래면 그만둘 수 있음. 새참·제때 품값·좋은 날씨가 기분을 올림
const SNACK_COST = 10000;
const moraleOf = (id) => (diff().morale ? (S.morale[id] ?? 70) : 70);
const moraleSpeed = (id) => (diff().morale ? 0.5 + moraleOf(id) / 100 : 1);
const moraleFace = (m) => (m >= 80 ? '😄' : m >= 60 ? '🙂' : m >= 40 ? '😐' : m >= 25 ? '😒' : '😠');
const hiredIds = () => Object.keys(WAGES).filter((id) => S.workers[id]);
const snackPrice = () => SNACK_COST * hiredIds().length;
function moraleBar(id) {
  const m = Math.round(moraleOf(id));
  const col = m >= 60 ? '#5e8c61' : m >= 35 ? '#E8913A' : '#C0392B';
  return `<div class="d">기분 ${moraleFace(m)} <b>${m}</b> · 일 속도 ×${moraleSpeed(id).toFixed(2)}</div>${meter(m, col)}`;
}
function moraleHtml() {
  if (!diff().morale || !hiredIds().length) return diff().morale ? '<p class="muted">일꾼마다 <b>기분</b>이 있어요. 새참을 챙겨 주면 기분이 좋아져 일을 빨리 하고, 기분이 바닥이면 그만둬요.</p>' : '';
  const today = S.snackDay === S.day;
  return `<div class="item" style="border-color:#E8913A;margin-bottom:8px"><div class="t">🍙 새참 <small class="muted">국수·떡·막걸리·커피</small></div>
    <div class="d">일꾼들 기분이 매일 조금씩 떨어져요 (한여름·비 오는 날은 더). 새참을 내면 모두 <b>기분 +20</b>. 하루 한 번, 1명당 ${won(SNACK_COST)}.</div>
    <div class="row"><label style="font-size:12px"><input type="checkbox" data-autosnack ${S.autoSnack ? 'checked' : ''}> 매일 10시에 자동으로 내기</label>
    <button data-snack ${today || S.gold < snackPrice() ? 'disabled' : ''}>${today ? '✔ 오늘 새참 냄' : `지금 새참 내기 ${won(snackPrice())}`}</button></div></div>`;
}
function giveSnack(auto = false) {
  const ids = hiredIds();
  if (!diff().morale || !ids.length || S.snackDay === S.day) return false;
  const c = snackPrice();
  if (S.gold < c) { if (!auto) { toast('💸 새참 살 돈이 모자라요'); sfx.play('error'); } return false; }
  S.gold -= c;
  S.snackDay = S.day;
  for (const id of ids) {
    S.morale[id] = Math.min(100, moraleOf(id) + 20);
    const w = workerVis[id];
    if (w) floatText({ x: w.o.position.x, y: w.o.position.y + 1.4, z: w.o.position.z }, '😋 새참!', '#E07A1F', 0.9);
  }
  sfx.play('coin');
  toast(`🍙 ${auto ? '(자동) ' : ''}새참을 냈어요 · 일꾼 ${ids.length}명 기분 +20 (${won(c)})`);
  updateHud();
  return true;
}
// 아침: 기분 변화 · 기분 나쁜 일꾼은 그만둘 수 있음
function moraleMorning() {
  if (!diff().morale) return;
  const sea = season(), hot = sea === 1, bad = S.weather === 'rain' || S.weather === 'typhoon' || S.weather === 'snow';
  const ids = hiredIds();
  const fed = S.snackDay === S.day - 1;
  for (const id of ids) {
    let m = moraleOf(id);
    m -= (isHard() ? 9 : 6) + (hot ? 4 : 0) + (bad ? 3 : 0) + (ids.length >= 4 ? 2 : 0);   // 일이 고되고, 사람이 많으면 서로 부딪힘
    if (!fed) m -= 3;   // 어제 새참을 못 받음
    if (S.gold < 0) m -= 8;   // 빚이 있으면 불안
    m = Math.max(0, Math.min(100, m));
    S.morale[id] = m;
    if (m < 25 && Math.random() < (25 - m) / 40) {
      S.workers[id] = false;
      delete S.morale[id];
      setTimeout(() => toast(`😠 ${WAGES[id].name} ${WORKER_NAMES[id]} 씨가 "힘들어서 못 하겠어요" 하고 그만뒀어요 · 새참을 챙겨 주세요`), 4200);
    } else if (m < 40) setTimeout(() => toast(`${moraleFace(m)} ${WORKER_NAMES[id]} 씨 기분이 안 좋아요 (${Math.round(m)}) · 새참을 내 주세요`), 4600);
  }
}

// 수리 일꾼: 가장 낡은 시설을 찾아가 손봄 (하루 최대 +15 상태 · 고장은 부품값만)
function repairTick(w, dt, daytime) {
  if (w.day !== S.day) { w.day = S.day; w.done = 0; }
  if (w.phase !== 'walk' && w.phase !== 'work' && daytime && w.done < 15) {
    const ks = facOwned().filter((k) => facState(k).broken || facState(k).cond < 98);
    ks.sort((a, b) => (facState(b).broken - facState(a).broken) || facState(a).cond - facState(b).cond);
    if (ks.length) { w.fac = ks[0]; const a = FAC[w.fac].at(); w.target = new THREE.Vector3(a.x + (Math.random() - 0.5) * 0.6, 0, a.z); w.phase = 'walk'; }
  }
  if ((w.phase === 'idle' || !w.phase) && (!w.target || w.t <= 0)) {   // 할 일이 없으면 창고 앞에서 대기
    const a = { x: SPOTS.house.door.x + (Math.random() - 0.5) * 3, z: SPOTS.house.door.z + 2 + Math.random() * 1.5 };
    w.target = new THREE.Vector3(a.x, 0, a.z); w.t = 6 + Math.random() * 6;
  }
  w.t -= dt;
  let moving = false;
  if (w.phase === 'work') {
    w.work -= dt;
    if (w.work <= 0) {
      const k = w.fac, st = facState(k), a = FAC[k].at();
      if (st.broken) {
        const parts = Math.round((facValue(k) * 0.02) / 10000) * 10000;
        if (S.gold >= parts) {
          S.gold -= parts; st.broken = false; st.cond = Math.max(st.cond, 30);
          floatText({ x: a.x, y: 1.6, z: a.z }, `🔧 고침! 부품 ${won(parts)}`, '#2F6FA8', 0.9);
          toast(`🔧 ${WORKER_NAMES.repair} 씨가 ${facName(k)}을(를) 고쳤어요 (부품값 ${won(parts)})`);
          afterFacChange();
        } else toast(`🔧 부품값 ${won(parts)}이 없어서 ${facName(k)}을(를) 못 고쳐요`);
        w.done += 5;
      } else {
        const add = Math.min(5, 100 - st.cond);
        st.cond += add; w.done += 5;
        floatText({ x: a.x, y: 1.6, z: a.z }, `🔧 ${facName(k)} +${Math.round(add)}%`, '#2F6FA8', 0.8);
      }
      if (a && Math.hypot(a.x - player.pos.x, a.z - player.pos.z) < 12) sfx.play('hoe');
      w.phase = 'idle'; w.t = 1.5;
    }
  } else if (w.target) {
    const to = w.target.clone().sub(w.o.position).setY(0);
    const d = to.length();
    if (d > 0.12) {
      moving = true;
      const step = to.normalize();
      w.o.position.addScaledVector(step, Math.min(d, dt * (w.phase === 'walk' ? 3.2 * moraleSpeed('repair') : 1.6)));
      let dy = Math.atan2(step.x, step.z) - w.o.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      w.o.rotation.set(0, w.o.rotation.y + dy * Math.min(1, dt * 10), 0);
      w.walk += dt * 9;
    } else if (w.phase === 'walk') { w.phase = 'work'; w.work = 2.4 / moraleSpeed('repair'); }
  }
  w.o.position.y = heightAt(w.o.position.x, w.o.position.z);
  const sw = moving ? Math.sin(w.walk) * 0.6 : 0;
  if (w.j.L) {
    w.j.L.rotation.x = sw; w.j.R.rotation.x = -sw; w.j.AL.rotation.x = -sw;
    w.j.AR.rotation.x = w.phase === 'work' ? -1.4 * Math.abs(Math.sin(performance.now() / 90)) - 0.2 : sw;
    w.j.B && (w.j.B.rotation.x = w.phase === 'work' ? 0.3 : 0);
  }
}

// 밤사이 일어나는 일 (sleep 안에서, 하루 넘기기 전에 호출)
function nightRisks() {
  if (!isNormal()) return;
  const sea = season();
  const ev = { raids: [], locust: null, sick: 0, sickDead: 0, typhoon: null };
  if (S.typhoonDay === S.day) {   // 오늘 밤 태풍이 지나감
    const t = { gh: [], ghKilled: 0, field: 0, vinyl: [] };
    for (const id of ['gh1', 'gh2']) {
      if (!S.owned[id] || S.ghDamage[id]) continue;
      if (Math.random() < (S.ghReinforced[id] ? 0.12 : 0.75)) {
        S.ghDamage[id] = true; t.gh.push(id);
        S.plots.forEach((p) => { if (p.land === id && p.sp && !p.wilted && Math.random() < 0.5) { p.wilted = true; t.ghKilled++; } });
      }
    }
    S.plots.forEach((p) => {   // 노지: 키 큰 꽃이 쓰러짐 (비닐 터널 아래는 덜함)
      if (p.gh || !p.sp || p.wilted || p.stage < 1 || plotLocked(p)) return;
      if (Math.random() < (S.vinyl[p.land] ? 0.12 : 0.3)) { p.wilted = true; t.field++; }
    });
    for (const land of Object.keys(S.vinyl)) if (S.vinyl[land] && Math.random() < 0.4) { S.vinyl[land] = false; t.vinyl.push(land); }
    ev.typhoon = t;
  }
  // 병충해: 걸린 칸은 자라지 않고 3일째 죽음, 옆 칸으로 번짐 (농약 뿌린 칸은 3일 보호)
  const sick = S.plots.filter((p) => p.sick && p.sp && !p.wilted);
  for (const p of sick) {
    p.sick++;
    if (p.sick >= 4) { Object.assign(p, { wilted: true, sick: 0 }); ev.sickDead++; }
  }
  const humid = diff().risk * [0.03, 0.06, 0.04, 0.005][sea] * (S.weather === 'rain' || S.weather === 'typhoon' ? 2 : 1);
  S.plots.forEach((p) => {
    if (!p.sp || p.wilted || p.sick || plotLocked(p) || sprayed(p)) return;
    let c = p.gh ? humid * 0.4 : humid;
    if (sick.some((q) => q.sick && Math.hypot(q.x - p.x, q.z - p.z) < 1.4)) c += 0.3;
    if (S.plots.some((q) => q.wilted && q.sp && Math.hypot(q.x - p.x, q.z - p.z) < 1.4)) c += 0.05;   // 치우지 않은 시든 꽃 옆
    if (Math.random() < c) { p.sick = 1; ev.sick++; }
  });
  // 야생동물: 울타리 없는 노지에만
  const areas = outdoorAreas().filter((a) => S.plots.some((p) => p.land === a && p.sp && !p.wilted));
  const tryRaid = (kind, chance, n0, n1) => {
    if (!areas.length || Math.random() >= chance * diff().risk) return;
    const area = areas[Math.floor(Math.random() * areas.length)];
    if (fenceBlocks(area, kind)) { ev.raids.push({ kind, area, blocked: true, plots: [] }); return; }
    const targets = S.plots.map((p, i) => [p, i]).filter(([p]) => p.land === area && p.sp && !p.wilted && !plotLocked(p));
    targets.sort(() => Math.random() - 0.5);
    const hit = targets.slice(0, n0 + Math.floor(Math.random() * (n1 - n0 + 1)));
    for (const [p] of hit) {
      if (kind === 'boar') Object.assign(p, { sp: null, tilled: false, fert: false, weeds: true, sick: 0, growth: 0, stage: 0, budAge: 0 });   // 파헤침
      else Object.assign(p, { sp: null, fert: false, sick: 0, growth: 0, stage: 0, budAge: 0 });                                          // 뜯어 먹음
    }
    if (hit.length) ev.raids.push({ kind, area, blocked: false, plots: hit.map(([, i]) => i) });
  };
  tryRaid('gorani', [0.38, 0.32, 0.4, 0.06][sea], 2, 5);
  tryRaid('boar', [0.12, 0.2, 0.26, 0][sea], 4, 8);
  // 메뚜기 떼 (여름·가을): 농약 안 뿌린 노지 꽃의 성장을 갉아먹음
  if ((sea === 1 || sea === 2) && Math.random() < 0.08 * diff().risk) {
    const area = areas[Math.floor(Math.random() * areas.length)];
    if (area) {
      let n = 0, saved = 0;
      S.plots.forEach((p) => {
        if (p.land !== area || !p.sp || p.wilted || p.stage >= 2) return;
        if (sprayed(p)) { saved++; return; }
        p.growth = Math.max(0, p.growth - 1); p.missed++; if (p.growth < 1) p.stage = 0;
        n++;
      });
      if (n || saved) ev.locust = { area, n, saved };
    }
  }
  S.pendingRisk = ev;
}

// 아침에 내는 돈: 일꾼 품값(모든 모드), 기름값(달마다)·세금(계절마다)은 중급
function morningCosts() {
  const bill = [];
  moraleMorning();
  for (const [id, w] of Object.entries(WAGES)) {
    if (!S.workers[id]) continue;
    const wage = isHarvestWorker(id) ? harvestWage() : w.wage;
    if (S.gold >= wage) { S.gold -= wage; bill.push([`${w.icon} ${w.name} ${WORKER_NAMES[id]} 품값${isHarvestWorker(id) ? ` (${HARVEST_MODES[S.harvestMode || 'bag'].name})` : ''}`, wage, true]); }   // true = 이미 낸 돈
    else { S.workers[id] = false; setTimeout(() => toast(`😢 품값을 못 줘서 ${w.name} ${WORKER_NAMES[id]} 씨가 그만뒀어요`), 3800); }
  }
  if (isNormal()) {
    const prevM = calendar(Math.max(0, S.day - 1)).m, m = calendar(S.day).m;
    if (S.day > 0 && prevM !== m) {   // 달이 바뀌면 장비 기름값·전기료
      if (S.tiller) bill.push(['⛽ 관리기 기름값·엔진오일', 150000]);
      if (S.carrier === 'ecart') bill.push(['🔋 전동 운반차 충전·정비', 120000]);
      if (S.carrier === 'cart') bill.push(['🛠️ 꽃 카트 정비', 30000]);
      bill.push([`❄️ 저온 저장고 전기료 ×${1 + (S.coolers || []).length}동`, 80000 * (1 + (S.coolers || []).length)]);
      const ghN = ['gh1', 'gh2'].filter((k) => S.owned[k]).length;
      if (ghN) bill.push([`🔥 온실 ${season() === 3 ? '난방비(겨울)' : '환기·전기료'} ×${ghN}동`, (season() === 3 ? 600000 : 120000) * ghN]);
      const tanks = ['tank1', 'tank2'].filter((t) => S.owned[t]).length;
      if (tanks) bill.push([`💧 물탱크 펌프 전기료 ×${tanks}`, 50000 * tanks]);
      const fencesE = Object.values(S.fences).filter((f) => f === 'electric').length;
      if (fencesE) bill.push([`⚡ 전기 울타리 전기료 ×${fencesE}`, 30000 * fencesE]);
    }
    if (S.day > 0 && S.day % DAYS_PER_SEASON === 0) {   // 계절이 바뀌면 세금
      const income = Math.max(0, (S.stats.earned || 0) - (S.taxBase || 0));
      const incomeTax = Math.round((income * diff().tax) / 1000) * 1000;
      const lands = Object.keys(LAND).filter((k) => S.owned[k]).length + 1;
      const ghs = ['gh1', 'gh2'].filter((k) => S.owned[k]).length;
      if (incomeTax) bill.push([`🧾 소득세 (지난 계절 수입 ${won(income)}의 ${Math.round(diff().tax * 100)}%)`, incomeTax]);
      bill.push([`🏠 재산세 (밭 ${lands}곳${ghs ? ` · 온실 ${ghs}동` : ''})`, lands * 40000 + ghs * 60000]);
      S.taxBase = S.stats.earned || 0;
    }
    const due = bill.filter(([, , paid]) => !paid).reduce((a, [, v]) => a + v, 0);
    S.gold -= due;   // 모자라면 빚(마이너스)으로 남음
  }
  S.pendingBill = bill.length ? bill : null;
}

// 아침 화면이 밝아진 뒤: 습격 장면 + 고지서
let raidAnims = [];
function afterMorning() {
  const ev = S.pendingRisk;
  S.pendingRisk = null;
  if (ev) {
    let delay = 300;
    for (const r of ev.raids) {
      const nm = r.kind === 'boar' ? '멧돼지' : '고라니';
      if (r.blocked) { setTimeout(() => toast(`${FENCE[S.fences[r.area]].icon} 밤에 ${nm}가 왔지만 ${AREA_NAME[r.area]} 울타리가 막았어요!`), delay); delay += 1500; continue; }
      setTimeout(() => {
        toast(r.kind === 'boar' ? `🐗 밤사이 멧돼지가 ${AREA_NAME[r.area]} ${r.plots.length}칸을 파헤쳤어요! 전기 울타리로 막을 수 있어요` : `🦌 밤사이 고라니가 ${AREA_NAME[r.area]} 꽃 ${r.plots.length}칸을 뜯어 먹었어요! 울타리로 막을 수 있어요`);
        sfx.play('animal');
        spawnRunaway(r.kind === 'boar' ? 'Boar' : 'Gorani', S.plots[r.plots[0]]);
        if (r.plots[1] !== undefined) setTimeout(() => spawnRunaway(r.kind === 'boar' ? 'Boar' : 'Gorani', S.plots[r.plots[r.plots.length - 1]]), 500);
        for (const i of r.plots) burst(S.plots[i], '#7A5233', 10);
      }, delay);
      delay += 1800;
    }
    if (ev.locust) {
      setTimeout(() => {
        const l = ev.locust;
        toast(l.n ? `🦗 메뚜기 떼가 ${AREA_NAME[l.area]} ${l.n}칸을 갉아먹었어요 (성장 -1일)${l.saved ? ` · 농약 뿌린 ${l.saved}칸은 무사` : ''}` : `🦗 메뚜기 떼가 왔지만 농약 덕분에 ${l.saved}칸 모두 무사해요`);
        sfx.play('locust');
        locustSwarm(l.area);
      }, delay);
      delay += 1800;
    }
    if (ev.broken && ev.broken.length) {
      setTimeout(() => { toast(`🔧 밤사이 고장: ${ev.broken.map((k) => facName(k)).join(', ')} · ${FAC[ev.broken[0]].brokenTxt} (시장 → 시설 탭)`); sfx.play('error'); refreshFacVis(); }, delay);
      delay += 2200;
    }
    if (ev.sick) setTimeout(() => toast(`🦠 병충해가 ${ev.sick}칸에 생겼어요 · 농약(9)으로 치료하세요`), delay), (delay += 1500);
    if (ev.sickDead) setTimeout(() => toast(`💀 병충해로 ${ev.sickDead}칸이 죽었어요`), delay), (delay += 1500);
    if (ev.typhoon) {
      const t = ev.typhoon;
      setTimeout(() => {
        sfx.play('frost');
        const ghTxt = t.gh.length ? `${t.gh.map((g) => (g === 'gh1' ? '온실 1호' : '온실 2호')).join('·')}가 부서졌어요 (안의 꽃 ${t.ghKilled}칸 죽음) · 문 앞에서 E로 수리` : (S.owned.gh1 ? '온실은 무사해요' : '');
        toast(`🌀 밤새 태풍이 지나갔어요! ${ghTxt}`);
        if (t.field) setTimeout(() => toast(`🌀 강풍에 노지 꽃 ${t.field}칸이 쓰러졌어요`), 1500);
        if (t.vinyl.length) setTimeout(() => toast(`🌀 비닐 터널이 찢어졌어요: ${t.vinyl.map((l) => AREA_NAME[l]).join(', ')} · 다시 설치하세요`), 3000);
        refreshGhDamage();
      }, delay);
      delay += 3500;
    }
  }
  if (S.pendingBill) {
    const bill = S.pendingBill;
    S.pendingBill = null;
    setTimeout(() => showBill(bill), ev ? 900 + (ev.raids.length * 1800) + (ev.locust ? 1800 : 0) : 900);   // 습격 장면을 본 뒤에
  }
}
function showBill(bill) {
  if (panelOpen) { setTimeout(() => showBill(bill), 1500); return; }
  const total = bill.reduce((a, [, v]) => a + v, 0);
  sfx.play('tax');
  openPanel(`<h2>🧾 오늘 나간 돈</h2>
    <table class="inv">${bill.map(([n, v]) => `<tr><td>${n}</td><td style="text-align:right">−${won(v)}</td></tr>`).join('')}
    <tr><th>합계</th><th style="text-align:right">−${won(total)}</th></tr></table>
    <p>남은 돈: <b style="${S.gold < 0 ? 'color:#c0392b' : ''}">${won(S.gold)}</b>${S.gold < 0 ? ' · 빚이 있어요! 갚기 전엔 물건을 살 수 없어요' : ''}</p>
    <p class="muted">${isNormal() ? `${diff().name} 모드: 계절마다 세금(소득세 ${Math.round(diff().tax * 100)}% + 재산세), 달마다 장비 기름값·전기료·온실 난방비가 나가요.` : ''} 일꾼 품값은 매일 아침 나가요.</p>
    <button class="btn" id="billOk">확인</button>`, (el) => { el.querySelector('#billOk').onclick = closePanel; });
}

// 습격한 동물이 밭에서 달아나는 장면
function spawnRunaway(name, p) {
  if (!p) return;
  const o = model(name);
  o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  o.position.set(p.x, p.y, p.z);
  const away = new THREE.Vector3(p.x, 0, p.z).normalize();
  if (away.lengthSq() < 0.01) away.set(1, 0, 0);
  o.rotation.y = Math.atan2(away.x, away.z);
  scene.add(o);
  raidAnims.push({ o, dir: away, t: 0 });
}
const swarms = [];
function locustSwarm(area) {
  const a = area === 'base' ? { x: 0, z: 2.5 } : { x: LAND[area].x + 2, z: LAND[area].z + 1.5 };
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#6B7A2A' });
  const geo = new THREE.BoxGeometry(0.06, 0.03, 0.12);
  for (let i = 0; i < 120; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.userData.ph = Math.random() * 6.28; m.userData.r = 0.5 + Math.random() * 3.5; m.userData.h = 0.4 + Math.random() * 1.6;
    g.add(m);
  }
  g.position.set(a.x, 0, a.z);
  scene.add(g);
  swarms.push({ g, t: 0 });
}
// 낮에도 숲 가장자리에 야생동물이 출몰해 밭 쪽으로 다가옴. 가까이 가면 달아나고, 울타리 없는 밭에 닿으면 한 칸을 뜯어 먹음
const prowlers = [];
let prowlT = 25;
function updateProwlers(dt) {
  if (!isNormal() || panelOpen) return;
  prowlT -= dt;
  const hour = S.minutes / 60;
  if (prowlT <= 0 && prowlers.length < 2) {
    prowlT = 35 + Math.random() * 35;
    const sea = season();
    const kind = sea === 3 ? 'Gorani' : Math.random() < (sea >= 1 ? 0.35 : 0.2) ? 'Boar' : 'Gorani';
    const targets = S.plots.filter((p) => p.sp && !p.wilted && !p.gh && !plotLocked(p));
    if (targets.length) {
      const goal = targets[Math.floor(Math.random() * targets.length)];
      const a = Math.random() * Math.PI * 2;
      const start = new THREE.Vector3(goal.x + Math.cos(a) * 22, 0, goal.z + Math.sin(a) * 22);
      const o = model(kind);
      o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      o.position.copy(start);
      scene.add(o);
      prowlers.push({ o, kind, goal, state: 'approach', t: 0 });
      if (hour < 20) toast(kind === 'Boar' ? '🐗 숲에서 멧돼지가 나타났어요! 가까이 가서 쫓아내세요' : '🦌 고라니가 밭 쪽으로 다가와요! 가까이 가서 쫓아내세요');
      sfx.play('animal');
    }
  }
  for (let i = prowlers.length - 1; i >= 0; i--) {
    const r = prowlers[i];
    r.t += dt;
    const to = new THREE.Vector3(r.goal.x - r.o.position.x, 0, r.goal.z - r.o.position.z);
    const nearPlayer = r.o.position.distanceTo(player.pos) < 5;
    if (r.state === 'approach') {
      if (nearPlayer) { r.state = 'flee'; toast(`${r.kind === 'Boar' ? '🐗 멧돼지' : '🦌 고라니'}를 쫓아냈어요!`); addXp(3); sfx.play('animal'); }
      else if (to.length() < 0.6) {
        const area = r.goal.land;
        if (fenceBlocks(area, r.kind === 'Boar' ? 'boar' : 'gorani')) { r.state = 'flee'; toast(`${FENCE[S.fences[area]].icon} 울타리에 막혀 ${r.kind === 'Boar' ? '멧돼지' : '고라니'}가 돌아갔어요`); }
        else {
          const i2 = S.plots.indexOf(r.goal);
          if (r.goal.sp && !r.goal.wilted) {
            Object.assign(r.goal, { sp: null, fert: false, sick: 0, growth: 0, stage: 0, budAge: 0 }, r.kind === 'Boar' ? { tilled: false, weeds: true } : {});
            refreshPlot(i2); burst(r.goal, '#7A5233', 12);
            toast(r.kind === 'Boar' ? '🐗 멧돼지가 밭 한 칸을 파헤쳤어요!' : '🦌 고라니가 꽃 한 칸을 뜯어 먹었어요!');
          }
          r.state = 'flee';
        }
      } else {
        // 울타리 앞에서 멈칫
        const area = r.goal.land;
        if (fenceBlocks(area, r.kind === 'Boar' ? 'boar' : 'gorani') && to.length() < 3.5) { r.state = 'flee'; toast(`${FENCE[S.fences[area]].icon} 울타리를 보고 ${r.kind === 'Boar' ? '멧돼지' : '고라니'}가 돌아갔어요`); }
        const sp = r.kind === 'Boar' ? 1.8 : 2.2;
        r.o.position.addScaledVector(to.normalize(), sp * dt);
        r.o.rotation.y = Math.atan2(to.x, to.z);   // 머리가 진행 방향
      }
    }
    if (r.state === 'flee') {
      const away = new THREE.Vector3(r.o.position.x - player.pos.x, 0, r.o.position.z - player.pos.z).normalize();
      r.o.position.addScaledVector(away, 7 * dt);
      r.o.rotation.y = Math.atan2(away.x, away.z);
      r.flee = (r.flee || 0) + dt;
      if (r.flee > 4) { scene.remove(r.o); prowlers.splice(i, 1); continue; }
    }
    r.o.position.y = heightAt(r.o.position.x, r.o.position.z) + Math.abs(Math.sin(r.t * (r.state === 'flee' ? 14 : 8))) * 0.06;
    if (r.t > 90) { scene.remove(r.o); prowlers.splice(i, 1); }
  }
}

function updateRisks(dt) {
  updateProwlers(dt);
  for (let i = raidAnims.length - 1; i >= 0; i--) {
    const r = raidAnims[i];
    r.t += dt;
    const sp = r.t < 0.6 ? 0 : 7;   // 잠깐 멈칫했다가 도망
    r.o.position.addScaledVector(r.dir, sp * dt);
    r.o.position.y = heightAt(r.o.position.x, r.o.position.z) + Math.abs(Math.sin(r.t * 14)) * 0.12;
    if (r.t > 4) { scene.remove(r.o); raidAnims.splice(i, 1); }
  }
  for (let i = swarms.length - 1; i >= 0; i--) {
    const s = swarms[i];
    s.t += dt;
    s.g.children.forEach((m, k) => {
      const ph = m.userData.ph + s.t * (2 + (k % 5) * 0.4);
      m.position.set(Math.cos(ph) * m.userData.r, m.userData.h + Math.sin(ph * 3) * 0.2, Math.sin(ph) * m.userData.r * 0.7);
      m.rotation.y = -ph;
    });
    s.g.position.x += dt * (s.t > 3 ? 6 : 0.3);
    if (s.t > 5.5) { scene.remove(s.g); swarms.splice(i, 1); }
  }
}

// 울타리 모습
const fenceVis = {};
function refreshFences() {
  for (const area of ['base', ...Object.keys(LAND), 'custom']) {
    const kind = S.fences[area];
    const sig = area === 'custom' ? `${kind}:${customCount()}` : kind;   // 직접 일군 칸이 늘면 다시 둘러침
    if (fenceVis[area] && fenceVis[area].sig !== sig) { fenceVis[area].objs.forEach((o) => scene.remove(o)); delete fenceVis[area]; }
    if (!kind || fenceVis[area]) continue;
    const boxes = area === 'custom' ? customClusters() : [(() => {
      const l = area === 'base' ? { x: FIELD.x, z: FIELD.z, cols: FIELD.cols, rows: FIELD.rows } : LAND[area];
      return { x0: l.x - 1.1, x1: l.x + (l.cols - 1) * 1.3 + 1.1, z0: l.z - 1.1, z1: l.z + (l.rows - 1) * 1.3 + 1.1 };
    })()];
    const objs = [];
    for (const { x0, x1, z0, z1 } of boxes) {
    const seg = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 2));
      for (let k = 0; k < n; k++) {
        const t0 = (k + 0.5) / n, x = ax + (bx - ax) * t0, z = az + (bz - az) * t0;
        const o = world.add('Fence', x, z, Math.atan2(bz - az, bx - ax) * -1, 1);
        o.scale.x = len / n / 2.1;
        objs.push(o);
      }
    };
    seg(x0, z0, x1, z0); seg(x0, z1, x1, z1); seg(x0, z0, x0, z1); seg(x1, z0, x1, z1);
    if (kind === 'electric') {   // 노란 전선 3줄 + 경고판
      const wireMat = new THREE.MeshBasicMaterial({ color: '#F2C94C' });
      for (const h of [0.25, 0.55, 0.85]) {
        for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
          const len = Math.hypot(bx - ax, bz - az);
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 4), wireMat);
          w.rotation.z = Math.PI / 2;
          w.rotation.y = -Math.atan2(bz - az, bx - ax);
          w.position.set((ax + bx) / 2, heightAt((ax + bx) / 2, (az + bz) / 2) + h, (az + bz) / 2 + 0.06);
          scene.add(w); objs.push(w);
        }
      }
      const sign = textSprite('⚡ 전기 울타리', { color: '#3b2f2a', bg: 'rgba(242,201,76,.95)', w: 1.6 });
      sign.position.set(x1, heightAt(x1, z1) + 1.4, z1);
      scene.add(sign); objs.push(sign);
    }
    }
    fenceVis[area] = { kind, sig, objs };
  }
}

// 일꾼: 아침마다 일하고, 낮에는 밭을 돌아다님
const workerVis = {};
function refreshWorkers() {
  for (const id of Object.keys(WAGES)) {
    if (S.workers[id] && !workerVis[id]) {
      // 일꾼마다 따로 디자인한 모델 (farmer.glb 의 Worker_<id>), 없으면(예전 파일) 농부를 복제해 앞치마 색만 바꿈
      // 방제 일꾼은 비료 일꾼 몸을 바탕으로 방제복·등짐 분무기를 코드로 입힌다
      const protoName = isHarvestWorker(id) ? 'Worker_harvest' : `Worker_${id}`;
      const proto = id === 'pest' ? null : assets.farmer.getObjectByName(protoName);
      const o = id === 'pest' ? makePestWorker() : proto ? proto.clone(true) : farmer.clone(true);
      if ((!proto && id !== 'pest') || (isHarvestWorker(id) && id !== 'harvest')) {
        o.traverse((m) => {
          if (!m.isMesh) return;
          m.material = m.material.clone();
          const n = m.material.name || '';
          if (n.startsWith('apron')) m.material.color.set({ water: '#3F7FBF', weed: '#C9A23F', plant: '#7A9A3A', harvest: '#B5523F', harvest2: HARVEST_APRON.harvest2, harvest3: HARVEST_APRON.harvest3, harvest4: HARVEST_APRON.harvest4, tonic: '#4FBF6A', fert: '#E8913A', repair: '#5A5F66', pest: '#4FA3C7' }[id]);
          if (n.startsWith('band')) m.material.color.set('#ffffff');
        });
        if (!proto && id !== 'pest') {
          o.remove(...o.children.filter((c) => c.isSprite || c.isLight));
          o.traverse((c) => { if (c.name === 'Basket' || c.name === 'CosHat' || c.name === 'CosBody' || (c.parent && c.parent.name === 'ArmL' && !c.isMesh && c !== o)) c.visible = false; });   // 농부가 든 운반 도구는 빼고
        }
      }
      o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
      // 관절: 농부는 LegL…, 일꾼 모델은 <id>_LegL… (이름 끝으로 찾음)
      const joint = (jn) => o.getObjectByName(jn) || (() => { let f = null; o.traverse((c) => { if (!f && c.name.endsWith('_' + jn)) f = c; }); return f; })();
      const tag = textSprite(`${WAGES[id].icon} ${WORKER_NAMES[id]} Lv.${workerLevel(id)}`, { w: 1.6 });
      tag.position.set(0, 2.25, 0);
      o.add(tag);
      const hi = HARVEST_WORKER_IDS.indexOf(id);
      o.position.set(FIELD.x + (hi >= 0 ? 0.6 + hi * 1.3 : Math.random() * 6), 0, FIELD.z + 5.5);
      scene.add(o);
      workerVis[id] = { o, tag, target: null, t: 0, walk: 0, task: null, phase: 'idle', work: 0, carry: [], tip: o.userData.sprayTip || null, mist: o.userData.sprayMist || null, note: null, noteText: '', toldNoPest: false, mistT: 0, mists: [], j: { L: joint('LegL'), R: joint('LegR'), AL: joint('ArmL'), AR: joint('ArmR'), B: joint('Body') } };
      o.rotation.set(0, 0, 0);
      if (isHarvestWorker(id)) setupHarvestProp(workerVis[id], id);
    } else if (!S.workers[id] && workerVis[id]) {
      (workerVis[id].mists || []).forEach((m) => scene.remove(m));
      scene.remove(workerVis[id].o);
      if (workerVis[id].barrow) scene.remove(workerVis[id].barrow);
      delete workerVis[id];
    }
  }
}
function updateWorkerTag(id) {
  const w = workerVis[id];
  if (!w) return;
  if (w.tag) w.o.remove(w.tag);
  w.tag = textSprite(`${WAGES[id].icon} ${WORKER_NAMES[id]} Lv.${workerLevel(id)}`, { w: 1.6 });
  w.tag.position.set(0, 2.25, 0);
  w.o.add(w.tag);
}
// 수확 일꾼의 운반 모습: 품에 안기 / 팔에 바구니 / 뒤에 손수레. 레벨이 오르면 수레가 커짐
function setupHarvestProp(w, id = 'harvest') {
  if (w.prop) w.prop.parent && w.prop.parent.remove(w.prop);
  if (w.barrow) { scene.remove(w.barrow); w.barrow = null; }
  const mode = S.harvestMode || 'bag';
  const scale = harvestCartScale(workerLevel(id));
  w.mode = mode;
  w.workerId = id;
  if (mode === 'hand') {          // 두 팔로 안은 꽃 묶음 (몸 앞)
    w.prop = new THREE.Group();
    w.prop.position.set(0, 0.95, 0.32);
    w.j.B ? w.j.B.add(w.prop) : w.o.add(w.prop);
    w.loadHost = w.prop; w.loadArea = { c: [0, 0, 0], hw: 0.12 * scale, hd: 0.08 * scale, max: Math.round(6 * scale) };
  } else if (mode === 'bag') {    // 왼팔에 바구니
    w.prop = model('Basket');
    w.prop.scale.setScalar(1.1 * scale);
    w.prop.position.set(0.02, -0.62, 0.06);
    w.j.AL.add(w.prop);
    w.loadHost = w.prop; w.loadArea = { c: [0, 0.2, 0], hw: 0.1 * scale, hd: 0.1 * scale, max: Math.round(8 * scale) };
  } else {                        // 손수레를 밀고 다님
    w.barrow = model('Wheelbarrow');
    w.barrow.scale.setScalar(scale);
    w.barrow.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    scene.add(w.barrow);
    w.prop = null;
    w.loadHost = w.barrow; w.loadArea = { c: [0, 0.55, -0.1], hw: 0.2 * scale, hd: 0.22 * scale, max: Math.round(14 * scale) };
  }
  w.load = new THREE.Group();
  w.loadHost.add(w.load);
  w.loadKey = '';
}
const carryCount = (w) => (w.carry || []).reduce((a, c) => a + c.n, 0);
function updateWorkerLoad(w, id = w.workerId || 'harvest') {
  if (!w.load) return;
  const cap = workerCarryCap(id), a = w.loadArea;
  const n = Math.round(Math.min(1, carryCount(w) / cap) * a.max);
  const key = n + (w.carry || []).map((c) => c.sp).join();
  if (key === w.loadKey) return;
  w.loadKey = key;
  w.load.clear();
  const cols = (w.carry || []).map((c) => FLOWERS[c.sp].color);
  for (let j = 0; j < n; j++) {
    const col = cols[j % Math.max(1, cols.length)] || '#ffffff';
    const m = new THREE.Mesh(loadGeo, loadMats[col] || (loadMats[col] = new THREE.MeshLambertMaterial({ color: col, flatShading: true })));
    m.position.set(a.c[0] + ((j * 0.37) % 1 - 0.5) * 2 * a.hw, a.c[1] + Math.floor(j / 5) * 0.06, a.c[2] + ((j * 0.61) % 1 - 0.5) * 2 * a.hd);
    w.load.add(m);
  }
}

// 일꾼은 낮(06~20시) 동안 할 일이 있는 칸을 찾아 걸어가서 직접 일함
const workerNeeds = {
  water: (p) => p.sp && !p.wilted && p.stage < 2 && !p.watered && !(p.gh && S.tanks[p.land] && S.tanks[p.land].open && tankWorks(p.land)),
  weed: (p) => p.weeds,
  harvest: (p) => p.sp && !p.wilted && p.stage === 2 && storeCount(S.cooler) + harvestCount(p) <= coolerCap(),
  tonic: (p) => p.sp && !p.wilted && p.stage < 2 && !p.sick && p.tonicDay !== S.day && S.tonic > 0,
  fert: (p) => p.sp && !p.wilted && p.stage < 2 && !p.fert && S.fert > 0,
  plant: (p) => canPlantPlot(p, S.seeds, FLOWERS, PLANTABLE, plantOpts(p)),
};
const plantOpts = (p) => ({
  season: season(),
  vinyl: !!(p && S.vinyl[p.land]),
  locked: plotLocked(p),
  preferred: FLOWER_KEYS[S.seedIdx],
});
function workerDo(id, p, i, w) {
  const job = workerJob(id);
  const near = Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 12;
  if (job === 'water') { p.watered = true; burst(p, '#6EC6F0', 8); if (near) sfx.play('water'); }
  else if (job === 'weed') { p.weeds = false; burst(p, '#6E9A3E', 8); floatText(p, '🌿 잡초 제거', '#5E8C3A', 0.7); if (near) sfx.play('weed'); }
  else if (job === 'harvest') {
    const cnt = harvestCount(p), f = FLOWERS[p.sp];
    w.carry.push({ sp: p.sp, q: p.missed === 0 ? 3 : 2, n: cnt });   // 일꾼이 들고 감
    S.stats.harvested += cnt;
    burst(p, f.color, 12);
    floatText(p, `✂️ +${cnt}속 (${HARVEST_MODES[w.mode].icon} ${carryCount(w)}/${workerCarryCap(id)})`, '#B5523F', 0.8);
    updateWorkerLoad(w, id);
    if (near) sfx.play('snip');
    if (f.regrow) Object.assign(p, { growth: f.days - f.regrow, stage: 1, budAge: 0, fert: false, missed: 0 });
    else Object.assign(p, { sp: null, growth: 0, stage: 0, budAge: 0, fert: false, missed: 0 });
  } else if (job === 'fert') {
    S.fert--;
    p.fert = true;
    burst(p, '#F2E1A0', 12);
    floatText(p, '🧪 비료: 수확 +2속', '#E07A1F', 0.75);
    if (near) sfx.play('fert');
    if (S.fert <= 0) toast(`🧪 비료가 떨어져서 ${WORKER_NAMES.fert} 씨가 일을 멈췄어요 · 🛍️ 상점 농자재에서 사 두세요`);
    buildToolbar();
  } else if (job === 'tonic') {
    S.tonic--;
    advanceGrowth(p);
    p.tonicDay = S.day;
    aura(p);
    floatText(p, p.stage === 2 ? `${TONIC_TXT} 봉오리!` : `${TONIC_TXT} +1일`, '#3E9B3A', 0.8);
    const v = plotVis[i]; if (v) v.pop = 1;
    if (near) sfx.play('bloom');
    if (S.tonic <= 0) toast(`${TONIC_TXT} 영양제가 떨어져서 ${WORKER_NAMES.tonic} 씨가 일을 멈췄어요 · 상점에서 사 두세요`);
    buildToolbar();
  } else if (job === 'pest') {
    const r = applyWorkerSpray(p, S.day, S.pesticide || 0, { risk: isNormal() });
    if (!r.ok) return;
    S.pesticide = r.stock;
    for (let k = 0; k < 4; k++) burst({ x: p.x, y: (p.y || 0) + 0.4, z: p.z }, '#CDEFD2', 2);
    floatText(p, r.cured ? '🧴 치료' : '🧴 예방', '#3E8C8C', 0.8);
    if (near) sfx.play('spray');
    buildToolbar();
  } else if (job === 'plant') {
    const r = applyWorkerPlant(p, S.seeds, FLOWERS, PLANTABLE, plantOpts(p));
    if (!r.ok) return;
    S.seeds = r.seeds;
    burst(p, '#8CCB5E', 8);
    floatText(p, `🌰 ${FLOWERS[r.seed].name}`, '#5E8C3A', 0.75);
    if (near) sfx.play('plant');
    if (!anyPlantableSeed(S.plots, S.seeds, FLOWERS, PLANTABLE, plantOpts)) {
      toast(`🌰 심을 씨앗이 없거나 빈 밭이 없어서 ${WORKER_NAMES.plant} 씨가 기다려요 · 🛍️ 상점에서 제철 씨앗을 사 두세요`);
    }
    buildToolbar();
  }
  refreshPlot(i);
}
const PEST_SUIT = {
  w_fert_shirt: '#F4FBFC', w_fert_pants: '#D5EEF4', w_fert_svest: '#F2C94C', w_fert_reflect: '#FFFFFF',
  w_fert_hat: '#F7FCFE', w_fert_fhband: '#2F6F8F', w_fert_boots: '#F2C94C',
};
const MIST_GEO = new THREE.SphereGeometry(0.045, 6, 5);
const MIST_MAT = new THREE.MeshBasicMaterial({ color: '#D7F6FF', transparent: true, opacity: 0.85, depthWrite: false });
function makePestWorker() {
  const named = assets.farmer.getObjectByName('Worker_pest');
  const proto = named || assets.farmer.getObjectByName('Worker_fert') || farmer;
  const o = proto.clone(true);
  const drop = [];
  o.traverse((c) => { if (c.isSprite || c.isLight) drop.push(c); });
  drop.forEach((c) => c.parent && c.parent.remove(c));
  o.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    if (named) return;
    const list = Array.isArray(m.material) ? m.material : [m.material];
    const cloned = list.map((mat) => {
      const c = mat.clone();
      if (c.name && PEST_SUIT[c.name]) c.color.set(PEST_SUIT[c.name]);
      return c;
    });
    m.material = Array.isArray(m.material) ? cloned : cloned[0];
  });
  if (!named) attachSprayer(o);
  return o;
}
function attachSprayer(o) {
  const find = (suffix) => {
    let f = null;
    o.traverse((c) => { if (!f && (c.name === suffix || c.name.endsWith('_' + suffix))) f = c; });
    return f;
  };
  const body = find('Body');
  const arm = find('ArmR');
  const head = find('Head');
  const suit = new THREE.MeshLambertMaterial({ color: '#F4FBFC', flatShading: true });
  const tankMat = new THREE.MeshLambertMaterial({ color: '#4FA3C7', flatShading: true });
  const yellow = new THREE.MeshLambertMaterial({ color: '#F2C94C', flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: '#2F6F8F', flatShading: true });
  if (body) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.38, 8), tankMat);
    tank.position.set(0, 0.02, -0.22);
    tank.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 6), dark);
    cap.position.set(0, 0.24, -0.22);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.06), yellow);
    strap.position.set(0, 0.18, -0.02);
    body.add(tank, cap, strap);
  }
  if (head) {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), suit);
    hood.position.set(0, 0.16, -0.02);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), new THREE.MeshLambertMaterial({ color: '#E7F6FB', flatShading: true }));
    mask.position.set(0, 0.02, 0.16);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.02), new THREE.MeshLambertMaterial({ color: '#9BE0F0', flatShading: true }));
    lens.position.set(0, 0.03, 0.19);
    head.add(hood, mask, lens);
  }
  if (arm) {
    const wand = new THREE.Group();
    const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 6), dark);
    hose.position.set(0.02, -0.48, 0.08);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 6), yellow);
    nozzle.position.set(0.02, -0.74, 0.16);
    nozzle.rotation.x = 1.15;
    const tip = new THREE.Object3D();
    const mist = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 7), new THREE.MeshBasicMaterial({ color: '#B7ECF8', transparent: true, opacity: 0.45, depthWrite: false }));
    mist.position.set(0, 0.02, 0.16);
    mist.rotation.x = Math.PI / 2;
    mist.visible = false;
    tip.add(mist);
    wand.add(hose, nozzle, tip);
    arm.add(wand);
    o.userData.sprayTip = tip;
    o.userData.sprayMist = mist;
  }
}
function setWorkerNote(w, text) {
  if (w.noteText === text) return;
  w.noteText = text;
  if (w.note) { w.o.remove(w.note); w.note = null; }
  if (!text) return;
  w.note = textSprite(text, { color: '#fff', bg: 'rgba(47,111,143,.95)', w: 1.85, font: 46 });
  w.note.position.set(0, 2.72, 0);
  w.o.add(w.note);
}
function emitPestMist(w, plot) {
  const from = new THREE.Vector3();
  if (w.tip) w.tip.getWorldPosition(from);
  else from.set(w.o.position.x, w.o.position.y + 1.1, w.o.position.z);
  const m = new THREE.Mesh(MIST_GEO, MIST_MAT);
  m.position.copy(from);
  const dest = new THREE.Vector3(plot ? plot.x : from.x, (plot ? (plot.y || 0) : 0) + 0.45, plot ? plot.z : from.z);
  const v = dest.sub(from);
  if (v.lengthSq() < 0.01) v.set(0, 0.2, 1);
  v.normalize().multiplyScalar(2.4);
  m.userData.v = v;
  m.userData.life = 0.42;
  scene.add(m);
  w.mists.push(m);
  if (w.mists.length > 24) scene.remove(w.mists.shift());
}
function stepPestMists(w, dt) {
  for (let i = w.mists.length - 1; i >= 0; i--) {
    const m = w.mists[i];
    m.userData.life -= dt;
    m.position.addScaledVector(m.userData.v, dt);
    m.scale.setScalar(1 + (0.42 - Math.max(0, m.userData.life)) * 3);
    if (m.userData.life <= 0) { scene.remove(m); w.mists.splice(i, 1); }
  }
}
function pestTick(w, dt, daytime, claimed) {
  const spd = workerPace('pest');
  const opts = { locked: plotLocked, risk: isNormal() };
  if ((w.task === null || w.task === undefined) && w.phase !== 'work' && daytime) {
    const pick = pickPestTarget(S.plots, { x: w.o.position.x, z: w.o.position.z }, claimed, S.day, S.pesticide || 0, opts);
    if (pick.stop === 'no-pesticide') {
      w.phase = 'stuck';
      w.target = null;
      w.task = null;
      setWorkerNote(w, '🧴 농약 없음');
      if (!w.toldNoPest) {
        w.toldNoPest = true;
        toast(`🧴 농약이 떨어져서 ${WORKER_NAMES.pest} 씨가 일을 멈췄어요 · 🛍️ 상점 농자재에서 사 두세요`);
      }
    } else if (pick.index !== null) {
      w.toldNoPest = false;
      setWorkerNote(w, '');
      w.task = pick.index;
      w.phase = 'walk';
      claimed.add(pick.index);
      const p = S.plots[pick.index];
      w.target = new THREE.Vector3(p.x, 0, p.z + 0.75);
    } else {
      w.toldNoPest = false;
      setWorkerNote(w, '');
      if (w.phase === 'stuck') { w.phase = 'idle'; w.target = null; }
      if (!w.target || w.t <= 0) {
        const ps = S.plots.filter((p) => !plotLocked(p) && !p.gh && (p.sp || p.tilled));
        const p = ps[Math.floor(Math.random() * ps.length)] || { x: 0, z: 3 };
        w.target = new THREE.Vector3(p.x + 0.7, 0, p.z + 0.8);
        w.t = 5 + Math.random() * 5;
        w.phase = 'idle';
      }
    }
  }
  w.t -= dt;
  let moving = false;
  if (w.phase === 'work') {
    w.work -= dt;
    const p = S.plots[w.task];
    if (p) w.o.rotation.set(0, Math.atan2(p.x - w.o.position.x, p.z - w.o.position.z), 0);
    if (w.mist) w.mist.visible = true;
    w.mistT -= dt;
    if (w.mistT <= 0 && p) { w.mistT = 0.07; emitPestMist(w, p); }
    if (w.work <= 0) {
      if (p && pestRole(p, S.day, opts) && (S.pesticide || 0) > 0 && !plotLocked(p)) workerDo('pest', p, w.task, w);
      w.task = null;
      w.phase = 'idle';
      w.t = 0;
      if (w.mist) w.mist.visible = false;
    }
  } else if (w.phase !== 'stuck' && w.target) {
    if (w.mist) w.mist.visible = false;
    const to = w.target.clone().sub(w.o.position).setY(0);
    const d = to.length();
    if (d > 0.12) {
      moving = true;
      const step = to.normalize();
      w.o.position.addScaledVector(step, Math.min(d, dt * (w.phase === 'walk' ? PEST_WALK_SPEED * spd : 1.6)));
      let dy = Math.atan2(step.x, step.z) - w.o.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      w.o.rotation.set(0, w.o.rotation.y + dy * Math.min(1, dt * 10), 0);
      w.walk += dt * 9;
    } else if (w.phase === 'walk') {
      const p = w.task !== null && w.task !== undefined ? S.plots[w.task] : null;
      if (p && pestRole(p, S.day, opts) && (S.pesticide || 0) > 0 && !plotLocked(p)) { w.phase = 'work'; w.work = PEST_WORK_SECONDS / spd; }
      else { w.task = null; w.phase = 'idle'; }
    }
  } else if (w.mist) w.mist.visible = false;
  stepPestMists(w, dt);
  const onBed = (S.plots[w.task] || {}).gh && w.phase !== 'idle' && w.phase !== 'stuck';
  w.o.position.y = heightAt(w.o.position.x, w.o.position.z) + (onBed ? 0.25 : 0);
  const sw = moving ? Math.sin(w.walk) * 0.6 : 0;
  if (w.j.L) {
    w.j.L.rotation.x = sw; w.j.R.rotation.x = -sw; w.j.AL.rotation.x = -sw;
    w.j.AR.rotation.x = w.phase === 'work' ? -1.15 * Math.abs(Math.sin(performance.now() / 90)) - 0.35 : sw;
    if (w.j.B) w.j.B.rotation.x = w.phase === 'work' ? 0.28 : w.phase === 'stuck' ? Math.sin(performance.now() / 380) * 0.06 : 0;
  }
}
function updateWorkers(dt) {
  if (panelOpen || window.__freezeWorkers) return;   // __freezeWorkers: 스냅샷 촬영용
  const daytime = S.minutes >= 6 * 60 && S.minutes < 20 * 60;
  const claimed = new Set(Object.entries(workerVis).filter(([id]) => id !== 'repair').map(([, w]) => w.task).filter((t) => t !== null && t !== undefined));
  for (const [id, w] of Object.entries(workerVis)) {
    if (id === 'repair') { repairTick(w, dt, daytime); continue; }
    if (id === 'pest') { pestTick(w, dt, daytime, claimed); continue; }
    const spd = workerPace(id);
    const job = workerJob(id);
    const needs = workerNeeds[job];
    // 할 일 고르기: 가장 가까운, 다른 일꾼이 맡지 않은 칸
    // 수확 일꾼: 짐이 차거나 더 딸 꽃이 없으면 저온 저장고로 옮기러 감
    if (isHarvestWorker(id) && w.phase !== 'deliver' && w.phase !== 'work' && (w.task === null || w.task === undefined) && carryCount(w) > 0) {
      const cap = workerCarryCap(id);
      const nextIdx = pickNearestPlot(S.plots, { x: w.o.position.x, z: w.o.position.z }, claimed, (p) => workerNeeds.harvest(p), plotLocked);
      const next = nextIdx !== null ? S.plots[nextIdx] : null;
      if (!next || !daytime || carryCount(w) + harvestCount(next) > cap) {
        w.phase = 'deliver';
        const cf = nearestCooler(w.o.position).front;
        w.deliverTo = cf;
        w.target = new THREE.Vector3(cf.x + (Math.random() - 0.5) * 0.6, 0, cf.z + 0.3);
      }
    }
    if ((w.task === null || w.task === undefined) && daytime && w.phase !== 'deliver') {
      const best = needs ? pickNearestPlot(S.plots, { x: w.o.position.x, z: w.o.position.z }, claimed, (p) => needs(p), plotLocked) : null;
      if (best !== null) { w.task = best; w.phase = 'walk'; claimed.add(best); const p = S.plots[best]; w.target = new THREE.Vector3(p.x, 0, p.z + 0.75); }
      else if (!w.target || w.t <= 0) {   // 할 일이 없으면 밭가를 천천히 거닐기
        const ps = S.plots.filter((p) => !plotLocked(p) && !p.gh && (p.sp || p.tilled));
        const p = ps[Math.floor(Math.random() * ps.length)] || { x: 0, z: 3 };
        w.target = new THREE.Vector3(p.x + 0.7, 0, p.z + 0.8); w.t = 5 + Math.random() * 5; w.phase = 'idle';
      }
    }
    w.t -= dt;
    let moving = false;
    if (w.phase === 'work') {
      w.work -= dt;
      const p = S.plots[w.task];
      if (p) w.o.rotation.set(0, Math.atan2(p.x - w.o.position.x, p.z - w.o.position.z), 0);   // 칸을 바라보고
      if (w.work <= 0) {
        if (p && needs && needs(p)) workerDo(id, p, w.task, w);
        w.task = null; w.phase = 'idle'; w.t = 0;
      }
    } else if (w.target) {
      const to = w.target.clone().sub(w.o.position).setY(0);
      const d = to.length();
      if (d > 0.12) {
        moving = true;
        const step = to.normalize();
        w.o.position.addScaledVector(step, Math.min(d, dt * (w.phase === 'walk' || w.phase === 'deliver' ? (w.barrow ? 2.6 : 3.2) * spd : 1.6)));
        let dy = Math.atan2(step.x, step.z) - w.o.rotation.y;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        w.o.rotation.set(0, w.o.rotation.y + dy * Math.min(1, dt * 10), 0);   // 회전은 y축만 (복제할 때 생긴 x·z 뒤집힘 제거)
        w.walk += dt * 9;
      } else if (w.phase === 'deliver') {
        // 저장고에 도착: 들고 온 꽃을 넣음 (자리가 모자라면 남은 건 계속 들고 있음)
        let put = 0;
        for (const c of w.carry) {
          const n = Math.min(c.n, coolerCap() - storeCount(S.cooler));
          if (n > 0) { addStems(S.cooler, c.sp, c.q, n, 100); c.n -= n; put += n; }
        }
        w.carry = w.carry.filter((c) => c.n > 0);
        const cf = w.deliverTo || nearestCooler(w.o.position).front;
        if (put) { floatText({ x: cf.x, y: 0.8, z: cf.z - 0.6 }, `❄️ +${put}속 입고`, '#2F6FA8', 0.9); burst({ x: cf.x, y: 0.5, z: cf.z }, '#BFE8FF', 10); if (cf.distanceTo(player.pos) < 12) sfx.play('coin'); }
        if (w.carry.length) toast(`❄️ 저온 저장고가 가득 차서 ${WORKER_NAMES[id]} 씨가 꽃을 들고 기다려요`);
        updateWorkerLoad(w, id);
        w.phase = 'idle'; w.t = w.carry.length ? 20 : 0; w.task = null;
      } else if (w.phase === 'walk') {
        // 칸에 도착하면 일을 함 (팔 동작)
        if (w.task !== null && S.plots[w.task] && needs && needs(S.plots[w.task])) { w.phase = 'work'; w.work = 0.9 / spd; }
        else { w.task = null; w.phase = 'idle'; }
      }
    }
    w.o.position.y = heightAt(w.o.position.x, w.o.position.z) + ((S.plots[w.task] || {}).gh && w.phase !== 'idle' ? 0.25 : 0);
    const sw = moving ? Math.sin(w.walk) * 0.6 : 0;
    if (w.j.L) {
      w.j.L.rotation.x = sw; w.j.R.rotation.x = -sw; w.j.AL.rotation.x = -sw;
      w.j.AR.rotation.x = w.phase === 'work' ? -1.2 * Math.abs(Math.sin(performance.now() / 120)) - 0.3 : sw;
      w.j.B && (w.j.B.rotation.x = w.phase === 'work' ? 0.35 : 0);
      if (isHarvestWorker(id) && w.phase !== 'work' && (w.mode === 'barrow' || (w.mode === 'hand' && carryCount(w) > 0))) { w.j.AL.rotation.x = -0.9; w.j.AR.rotation.x = -0.9; }   // 두 팔로 안거나 손수레 손잡이
    }
    if (w.barrow) {   // 손수레는 일꾼 앞에서 밀려감
      const fwd = new THREE.Vector3(Math.sin(w.o.rotation.y), 0, Math.cos(w.o.rotation.y));
      const want = w.o.position.clone().addScaledVector(fwd, 1.05);
      w.barrow.position.lerp(want, Math.min(1, dt * 10));
      w.barrow.position.y = heightAt(w.barrow.position.x, w.barrow.position.z);
      w.barrow.rotation.set(0, w.o.rotation.y + Math.PI, 0);
    }
  }
}

// ───────────── 개간 모드: 빈 풀밭에 밭을 직접 일구기 (개간 스킬 2단계) ─────────────
const reclaim = { on: false, cell: null, ok: false, label: '', busy: 0, obj: null };
const customCount = () => S.plots.filter((p) => p.land === 'custom').length;
const customMax = () => (P('clearing') >= 3 ? 36 : P('clearing') >= 2 ? 12 : 0);
const reclaimMat = { ok: new THREE.MeshBasicMaterial({ color: '#4DFF3A', transparent: true, opacity: 0.6, depthWrite: false }), no: new THREE.MeshBasicMaterial({ color: '#FF2E2E', transparent: true, opacity: 0.55, depthWrite: false }) };
let reclaimCursor = null;
function toggleReclaim() {
  if (panelOpen) return;
  if (P('clearing') < 2) { toast('🚜 개간 모드는 스킬 "개간" 2단계부터 쓸 수 있어요 (K)'); sfx.play('error'); return; }
  reclaim.on = !reclaim.on;
  if (!reclaimCursor) {
    reclaimCursor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 1.15), reclaimMat.ok);
    const frame = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    frame.position.y = 0.05;
    reclaimCursor.add(frame);
    scene.add(reclaimCursor);
  }
  reclaimCursor.visible = reclaim.on;
  toast(reclaim.on ? `🚜 개간 모드 · 빈 풀밭에서 Space(사용)로 밭을 일궈요 · ${S.tiller ? '관리기로 (체력 2)' : '괭이로 직접 (체력 8)'} · 0번으로 끝내기` : '🚜 개간 모드를 끝냈어요');
  buildToolbar();
}
function distToSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}
// 이 칸에 밭을 일굴 수 있는지 (안 되면 이유)
function reclaimCheck(x, z, opt = {}) {
  const pad = opt.pad || 0;
  if (!opt.building && customCount() >= customMax()) return `일굴 수 있는 칸을 다 썼어요 (${customMax()}칸) · 개간 3단계면 더 늘어나요`;
  if (Math.hypot(x, z) > 30) return '농장에서 너무 멀어요';
  if (heightAt(x, z) > 0.15) return '비탈이라 밭을 만들 수 없어요';
  if (S.plots.some((p) => Math.hypot(p.x - x, p.z - z) < 1.2 + pad)) return '이미 밭이 있어요';
  for (const l of Object.values(LAND)) if (x > l.x - 1.3 && x < l.x + (l.cols - 1) * 1.3 + 1.3 && z > l.z - 1.3 && z < l.z + (l.rows - 1) * 1.3 + 1.3) return '사야 하는 땅이에요 (농장 확장)';
  for (const g of [GREENHOUSE, GREENHOUSE2]) if (Math.abs(x - g.x) < 4 && Math.abs(z - g.z) < 5.5) return '온실 자리예요';
  for (const c of world.colliders) {
    if (c.r !== undefined ? Math.hypot(x - c.x, z - c.z) < c.r + 0.75 + pad : Math.abs(x - c.x) < c.hw + 0.7 + pad && Math.abs(z - c.z) < c.hd + 0.7 + pad) return '건물·나무·바위가 있어요';
  }
  for (const pts of PATHS) for (let k = 0; k < pts.length - 1; k++) if (distToSeg(x, z, pts[k], pts[k + 1]) < 1.4 + pad * 0.6) return '길 위예요';
  if (world.wildSpots.some((w) => Math.hypot(w.x - x, w.z - z) < 1.3 + pad)) return '들꽃 자리예요';
  if (Object.values(TANKS).some((t) => Math.hypot(t.x - x, t.z - z) < 1.6 + pad)) return '물탱크 자리예요';
  if ((S.coolers || []).some((c) => Math.hypot(c.x - x, c.z - z) < 1.8 + pad)) return '저온 저장고 자리예요';
  return null;
}
function updateReclaim(dt) {
  if (reclaim.busy > 0) {   // 일구는 중: 관리기가 그 자리를 갈아엎음
    reclaim.busy -= dt;
    const c = reclaim.cell;
    if (reclaim.obj) {
      reclaim.obj.position.x = c.x + Math.sin(performance.now() / 90) * 0.35;
      reclaim.obj.position.y = Math.sin(performance.now() / 40) * 0.01;
      const t = reclaim.obj.getObjectByName('Tines'); if (t) t.rotation.x -= dt * 18;
      if (Math.random() < dt * 30) burst({ x: c.x + (Math.random() - 0.5), y: -0.2, z: c.z + (Math.random() - 0.5) }, Math.random() < 0.5 ? '#8A6243' : '#6E9A3E', 1);
      reclaim.engineT = (reclaim.engineT || 0) - dt;
      if (reclaim.engineT <= 0) { sfx.play('engine'); reclaim.engineT = 0.13; }
    }
    if (reclaim.busy <= 0) finishReclaim();
    return;
  }
  if (!reclaim.on || !reclaimCursor) return;
  // 바로 앞이 이미 밭이면 개간 대신 평소처럼 도구를 쓰게 함 (씨앗 심기·물주기 등)
  const useMouse = groundPick && performance.now() - groundPick.t < 4000;
  reclaim.onPlot = !useMouse && targetPlot() >= 0;
  if (reclaim.onPlot) { reclaimCursor.visible = false; reclaim.label = ''; return; }
  const fx = useMouse ? groundPick.x : player.pos.x + Math.sin(player.yaw) * 1.3, fz = useMouse ? groundPick.z : player.pos.z + Math.cos(player.yaw) * 1.3;
  const gx = Math.round((fx - FIELD.x) / 1.3) * 1.3 + FIELD.x, gz = Math.round((fz - FIELD.z) / 1.3) * 1.3 + FIELD.z;
  const why = reclaimCheck(gx, gz);
  reclaim.cell = { x: gx, z: gz };
  reclaim.ok = !why;
  reclaim.mouseOk = !why;
  reclaimCursor.position.set(gx, heightAt(gx, gz) + 0.06 + Math.sin(performance.now() / 200) * 0.02, gz);
  reclaimCursor.material = why ? reclaimMat.no : reclaimMat.ok;
  reclaimCursor.visible = !panelOpen;
  reclaim.label = why ? `🚜 개간 모드 · ✖ ${why}` : `🚜 개간 모드 · Space: 여기에 밭 일구기 (${customCount()}/${customMax()}칸) · 0: 끝내기`;
}
function doReclaim() {
  if (panelOpen || reclaim.busy > 0 || player.act > 0) return;
  if (reclaim.onPlot) return useTool();
  if (!reclaim.ok) { toast('🚜 ' + (reclaimCheck(reclaim.cell.x, reclaim.cell.z) || '여기는 안 돼요')); sfx.play('error'); return; }
  if (!spend(S.tiller ? 2 : 8)) return;
  if (S.tiller) {   // 관리기가 와서 갈아엎음
    reclaim.obj = model('Tiller');
    reclaim.obj.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    reclaim.obj.position.set(reclaim.cell.x, 0, reclaim.cell.z);
    reclaim.obj.rotation.y = Math.PI / 2;
    scene.add(reclaim.obj);
    reclaim.busy = 1.2;
    sfx.play('till');
  } else {           // 괭이로 직접 (괭이질 3번)
    reclaim.obj = null;
    reclaim.busy = 1.35;
    for (let k = 0; k < 3; k++) setTimeout(() => { animate('hoe'); sfx.play('hoe'); burst({ x: reclaim.cell.x, y: 0, z: reclaim.cell.z }, '#8A6243', 8); }, k * 450);
  }
}
function finishReclaim() {
  const c = reclaim.cell;
  if (reclaim.obj) { scene.remove(reclaim.obj); reclaim.obj = null; }
  const p = blankPlot(c.x, c.z, heightAt(c.x, c.z), false, 'custom');
  p.tilled = true;
  S.plots.push(p);
  refreshPlot(S.plots.length - 1, true);
  burst(p, '#7A5233', 16);
  floatText(p, '🚜 새 밭!', '#7A5233', 0.9);
  if (S.fences.custom) refreshFences();   // 울타리를 친 밭이면 새 칸까지 이어서 둘러침
  sfx.play('till');
  addXp(2);
  buildToolbar();
  updateHud();
}

// 화면 위 모드 표시줄: 개간·건설 모드일 때 항상 보이고 '끝내기' 버튼으로 바로 해제
let modeBarKey = '';
function updateModeBar() {
  const el = $('modebar');
  const key = building.on ? 'build' : reclaim.on ? `reclaim${customCount()}/${customMax()}` : '';
  if (key === modeBarKey) return;
  modeBarKey = key;
  el.hidden = !key;
  if (!key) return;
  el.className = building.on ? 'mb-build' : 'mb-reclaim';
  el.innerHTML = building.on
    ? `<span class="mb-dot"></span>🏭 <b>저장고 건설 중</b> <span class="mb-sub">마우스로 땅을 가리켜 클릭(또는 탭)해서 짓기 · Space도 돼요</span> <button id="mbEnd">✕ 취소 (Q)</button>`
    : `<span class="mb-dot"></span>🚜 <b>개간 모드 중</b> <span class="mb-sub">빈 풀밭을 클릭(탭)하거나 Space로 밭 일구기 · ${customCount()}/${customMax()}칸</span> <button id="mbEnd">✔ 개간 끝내기 (0)</button>`;
  el.querySelector('#mbEnd').onclick = () => (building.on ? cancelBuild() : toggleReclaim());
}

// ───────────── 태풍 피해 온실: 깨진 유리 조각·쓰러진 골조 + 수리 ─────────────
const ghRepairCost = (id) => fac$(id === 'gh1' ? 4000000 : 10000000);
const reinforceCost = () => fac$(3000000);
const ghDamageVis = {}, ghReinfVis = {};
function refreshGhDamage() {
  for (const [id, g] of [['gh1', GREENHOUSE], ['gh2', GREENHOUSE2]]) {
    const bad = !!(S.ghDamage || {})[id] && S.owned[id];
    if (bad && !ghDamageVis[id]) {
      const grp = new THREE.Group();
      const glass = new THREE.MeshPhongMaterial({ color: '#CFEFFA', transparent: true, opacity: 0.6, shininess: 100, side: THREE.DoubleSide, depthWrite: false });
      const frame = new THREE.MeshLambertMaterial({ color: '#DADADA' });
      for (let k = 0; k < 26; k++) {   // 바닥에 흩어진 유리 조각
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3 + Math.random() * 0.6, 0.2 + Math.random() * 0.5), glass);
        m.rotation.set(-Math.PI / 2 + (Math.random() - 0.5) * 0.6, 0, Math.random() * 3);
        const a = Math.random() * 6.28, r = 3.3 + Math.random() * 2.5;
        m.position.set(g.x + Math.cos(a) * r * 0.9, 0.05, g.z + Math.sin(a) * r * 1.2);
        grp.add(m);
      }
      for (let k = 0; k < 4; k++) {    // 쓰러진 골조
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.6), frame);
        m.position.set(g.x + (k % 2 ? 3.8 : -3.8), 0.1, g.z - 2 + k * 1.3);
        m.rotation.y = (Math.random() - 0.5) * 1.2;
        grp.add(m);
      }
      const tarp = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2), new THREE.MeshLambertMaterial({ color: '#3F6FB5', side: THREE.DoubleSide }));
      tarp.position.set(g.x + 0.8, 3.5, g.z + 1); tarp.rotation.set(-1.1, 0.3, 0.2);   // 찢어진 지붕을 덮은 파란 천막
      grp.add(tarp);
      const sign = textSprite('🚧 태풍 피해 · 수리 필요', { color: '#fff', bg: 'rgba(217,84,110,.95)', w: 2.6 });
      sign.position.set(g.x, 4.6, g.z + 4.4);
      grp.add(sign);
      scene.add(grp);
      ghDamageVis[id] = grp;
    } else if (!bad && ghDamageVis[id]) {
      scene.remove(ghDamageVis[id]);
      delete ghDamageVis[id];
    }
    const rf = !!(S.ghReinforced || {})[id] && S.owned[id] && !bad;
    if (rf && !ghReinfVis[id]) {   // 보강: 초록 방풍망 + 고정줄
      const grp = new THREE.Group();
      const net = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, 8.2, 16, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ color: '#3E7A4A', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
      net.rotation.x = Math.PI / 2; net.rotation.z = Math.PI / 2;
      net.scale.set(1, 1, 0.5);
      net.position.set(g.x, 2.5, g.z);
      grp.add(net);
      for (const z of [-3.5, -1, 1.5, 3.8]) for (const sx of [-1, 1]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.6, 4), new THREE.MeshBasicMaterial({ color: '#F2A93B' }));
        rope.position.set(g.x + sx * 3.9, 1.6, g.z + z); rope.rotation.z = sx * 0.75;
        grp.add(rope);
      }
      scene.add(grp);
      ghReinfVis[id] = grp;
    } else if (!rf && ghReinfVis[id]) { scene.remove(ghReinfVis[id]); delete ghReinfVis[id]; }
  }
  refreshFacVis();
  rebuildAllPlots();
}
function repairGh(id) {
  const c = ghRepairCost(id);
  if (S.gold < c) { toast(`🔧 수리비 ${won(c)}가 모자라요`); sfx.play('error'); return; }
  S.gold -= c;
  S.ghDamage[id] = false;
  const g = id === 'gh1' ? GREENHOUSE : GREENHOUSE2;
  for (let k = 0; k < 5; k++) setTimeout(() => { sfx.play('hoe'); burst({ x: g.x + (Math.random() - 0.5) * 5, y: 2 + Math.random() * 2, z: g.z + (Math.random() - 0.5) * 6 }, '#CFEFFA', 10); }, k * 300);
  cam.focus = { pos: new THREE.Vector3(g.x, 2, g.z), dist: 14, until: performance.now() + 2200 };
  setTimeout(() => { refreshGhDamage(); sfx.play('levelup'); toast(`🔧 ${id === 'gh1' ? '온실 1호' : '온실 2호'} 수리 완료! (보강하면 다음 태풍에 덜 부서져요)`); }, 1700);
  updateHud();
}

// ───────────── 저온 저장고 건설 (자리 고르기 → 공사 → 완공) ─────────────
const building = { on: false, ghost: null, x: 0, z: 0, ok: false, label: '', payGems: 0 };
const ghostMat = { ok: new THREE.MeshBasicMaterial({ color: '#7CF0FF', transparent: true, opacity: 0.45, depthWrite: false }), no: new THREE.MeshBasicMaterial({ color: '#FF3B3B', transparent: true, opacity: 0.45, depthWrite: false }) };
function startBuild() {
  if (reclaim.on) toggleReclaim();
  building.on = true;
  if (!building.ghost) {
    building.ghost = model('Cooler');
    building.ghost.traverse((m) => { if (m.isMesh) m.material = ghostMat.ok; });
    scene.add(building.ghost);
  }
  building.ghost.visible = true;
  toast('🏭 저온 저장고 지을 곳을 마우스로 가리켜 클릭하세요 (파란색일 때) · Q/Esc 취소');
}
function cancelBuild() {
  building.on = false;
  building.payGems = 0;
  if (building.ghost) building.ghost.visible = false;
  toast('🏭 건설을 취소했어요');
}
function updateBuild() {
  if (!building.on || !building.ghost) return;
  const useMouse = groundPick && performance.now() - groundPick.t < 4000;
  const x = Math.round((useMouse ? groundPick.x : player.pos.x + Math.sin(player.yaw) * 3) * 2) / 2, z = Math.round((useMouse ? groundPick.z : player.pos.z + Math.cos(player.yaw) * 3) * 2) / 2;
  let why = reclaimCheck(x, z, { building: true, pad: 0.8 });
  if (!why && Math.hypot(player.pos.x - x, player.pos.z - z) < 1.6) why = '농부가 서 있는 자리예요';
  if (!why && allCoolers().some((c) => Math.hypot(c.x - x, c.z - z) < 4)) why = '다른 저장고와 너무 붙어 있어요';
  building.x = x; building.z = z; building.ok = !why;
  building.ghost.position.set(x, heightAt(x, z), z);
  building.ghost.traverse((m) => { if (m.isMesh) m.material = why ? ghostMat.no : ghostMat.ok; });
  building.ghost.visible = !panelOpen;
  const priceLabel = building.payGems ? `💎 ${building.payGems}` : won(coolerCost());
  building.label = why ? `🏭 ✖ ${why}` : `🏭 클릭(또는 Space): 여기에 저온 저장고 짓기 (${priceLabel}) · Q: 취소`;
}
function placeCooler() {
  if (!building.ok) { toast('🏭 여기는 지을 수 없어요'); sfx.play('error'); return; }
  if ((S.coolers || []).length >= COOLER_MAX) { cancelBuild(); return; }
  if (building.payGems) {
    if (!iap.spend(building.payGems)) { toast(`💎 보석이 모자라요 · ${building.payGems}개가 필요해요`); cancelBuild(); return; }
    building.payGems = 0;
  } else {
    if (S.gold < coolerCost()) { cancelBuild(); return; }
    S.gold -= coolerCost();
  }
  const c = { x: building.x, z: building.z };
  S.coolers = [...(S.coolers || []), c];
  building.on = false;
  building.ghost.visible = false;
  // 공사 연출: 공사 예정지(줄·목재) → 망치 소리 → 완공
  const site = world.add('Construction', c.x, c.z);
  site.scale.setScalar(0.4);
  sfx.play('cash');
  for (let k = 0; k < 6; k++) setTimeout(() => { sfx.play('hoe'); burst({ x: c.x + (Math.random() - 0.5) * 1.5, y: 0.6, z: c.z + (Math.random() - 0.5) * 1.5 }, '#D9B48A', 8); }, 300 + k * 330);
  cam.focus = { pos: new THREE.Vector3(c.x, 1, c.z), dist: 10, until: performance.now() + 2800 };
  setTimeout(() => {
    scene.remove(site);
    refreshCoolers();
    burst({ x: c.x, y: 1.5, z: c.z }, '#BFE8FF', 30);
    sfx.play('levelup');
    toast(`🏭 저온 저장고 완공! 용량 ${coolerCap()}속`);
    saveGame();
  }, 2400);
  addXp(15);
  updateHud();
}
const coolerVis = [];
function refreshCoolers() {
  (S.coolers || []).forEach((c, i) => {
    if (coolerVis[i]) return;
    const o = world.add('Cooler', c.x, c.z);
    world.colliders.push({ x: c.x, z: c.z, hw: 1.15, hd: 0.95 });
    const tag = textSprite(`❄️ 저장고 ${i + 2}호`, { w: 1.6, bg: 'rgba(220,235,245,.95)', color: '#2F6FA8' });
    tag.position.set(c.x, heightAt(c.x, c.z) + 3.1, c.z);
    scene.add(tag);
    coolerVis[i] = { o, tag };
  });
}

// ───────────── 관리기 (일괄 정리 연출) ─────────────
let tillerRun = null;
function tillerNeeds(p) {
  const lv = P('machinery');
  if (plotLocked(p)) return false;
  if (p.wilted) return true;                         // 시든 꽃 · 언 꽃
  if (lv >= 2 && p.weeds) return true;               // 잡초
  if (lv >= 3 && !p.gh && (p.rough || (!p.tilled && !p.sp))) return true;   // 잔디·돌·잡초 땅
  return false;
}
function runTiller() {
  if (panelOpen || tillerRun) return;
  if (sfInside()) { toast('스마트팜 안에서는 관리기를 쓸 수 없어요'); return; }
  if (!S.tiller) {
    toast(P('machinery') < 1 ? '🚜 관리기는 스킬 창(K)에서 "기계 조작"을 배운 뒤 🛍️ 상점 시설에서 살 수 있어요' : `🚜 관리기는 🛍️ 상점 시설에서 살 수 있어요 (Lv.${TILLER.level}, ${won(TILLER.cost)})`);
    sfx.play('error');
    return;
  }
  if (facBroken('tiller')) { toast('🚜 관리기가 고장났어요 · 시장 → 시설 탭에서 수리하거나 수리 일꾼을 부르세요'); sfx.play('error'); return; }
  if (diff().wear) facState('tiller').used = (facState('tiller').used || 0) + 1;
  // 가장 가까운 밭 칸이 속한 구역 전체를 작업
  let near = null, nd = 4;
  S.plots.forEach((p) => { const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z); if (d < nd && !plotLocked(p)) { nd = d; near = p; } });
  if (!near) return toast('🚜 밭 가까이에서 작동하세요');
  const area = near.land;
  const list = S.plots.map((p, i) => [p, i]).filter(([p]) => p.land === area && tillerNeeds(p));
  const areaName = area === 'base' ? '앞마당 꽃밭' : area === 'gh1' ? '온실 1호' : area === 'gh2' ? '온실 2호' : area === 'custom' ? '직접 일군 밭' : (LAND[area] && LAND[area].name);
  if (!list.length) return toast(`🚜 ${areaName}에는 정리할 칸이 없어요`);
  const cost = P('machinery') >= 2 ? 4 : 8;
  if (!spend(cost)) return;
  // 지그재그 순서: 줄(z)마다 방향을 바꿔 가며
  const rows = {};
  for (const e of list) { const key = Math.round(e[0].z * 10); (rows[key] = rows[key] || []).push(e); }
  const order = Object.keys(rows).map(Number).sort((a, b) => a - b).flatMap((k, r) => rows[k].sort((a, b) => (r % 2 ? b[0].x - a[0].x : a[0].x - b[0].x)));
  const obj = model('Tiller');
  obj.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  obj.position.copy(player.pos);
  obj.rotation.y = player.yaw;
  obj.position.add(new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(1.35));
  scene.add(obj);
  tillerRun = { order, idx: 0, t: 0, from: obj.position.clone(), obj, tines: obj.getObjectByName('Tines'), cleared: 0, engineT: 0, area: areaName };
  panelOpen = true;   // 작업 중엔 조작 잠금
  keys.clear();
  toast(`🚜 관리기 작동! ${areaName} ${order.length}칸 정리 시작`);
}
function updateTiller(dt) {
  const r = tillerRun;
  if (!r) return;
  const STEP = 0.45;
  const [p, i] = r.order[r.idx];
  const to = new THREE.Vector3(p.x, p.y, p.z);
  r.t += dt / STEP;
  const k = Math.min(1, r.t);
  r.obj.position.lerpVectors(r.from, to, k);
  r.obj.position.y = p.y;
  const dir = to.clone().sub(r.from);
  if (dir.lengthSq() > 1e-4) {
    const ang = Math.atan2(dir.x, dir.z);   // 로터리 날(모델 정면)이 앞장서서 진행
    let dy = ang - r.obj.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    r.obj.rotation.y += dy * Math.min(1, dt * 10);
  }
  if (r.tines) r.tines.rotation.x -= dt * 18;
  r.obj.position.y += Math.sin(performance.now() / 40) * 0.01;   // 덜덜덜 진동
  // 농부는 손잡이 뒤에서 따라 걸음
  const back = new THREE.Vector3(-Math.sin(r.obj.rotation.y), 0, -Math.cos(r.obj.rotation.y)).multiplyScalar(1.35);
  player.pos.copy(r.obj.position).add(back);
  player.yaw = r.obj.rotation.y;
  player.walk += dt * 9;
  cam.focus = { pos: r.obj.position.clone().add(new THREE.Vector3(0, 0.8, 0)), dist: 10, until: performance.now() + 600 };
  // 흙먼지
  if (Math.random() < dt * 25) burst({ x: r.obj.position.x + (Math.random() - 0.5) * 0.5, y: p.y - 0.2, z: r.obj.position.z + (Math.random() - 0.5) * 0.5 }, Math.random() < 0.5 ? '#8A6243' : '#B08A64', 1);
  r.engineT -= dt;
  if (r.engineT <= 0) { sfx.play('engine'); r.engineT = 0.13; }
  if (k >= 1) {
    // 도착: 이 칸 정리
    const lv = P('machinery');
    if (p.wilted) Object.assign(p, { sp: null, wilted: false, frozen: false, fert: false, growth: 0, stage: 0, budAge: 0, missed: 0 });
    if (lv >= 2) p.weeds = false;
    if (lv >= 3) p.rough = null;
    p.tilled = true;
    refreshPlot(i);
    burst(p, '#7A5233', 14);
    sfx.play('till');
    r.cleared++;
    r.idx++;
    r.from = r.obj.position.clone();
    r.t = 0;
    if (r.idx >= r.order.length) {
      addXp(Math.ceil(r.cleared / 2));
      toast(`🚜 관리기로 ${r.area} ${r.cleared}칸을 정리했어요. 바로 씨앗을 심을 수 있어요`);
      const o = r.obj;
      setTimeout(() => scene.remove(o), 400);
      tillerRun = null;
      panelOpen = false;
      updateHud();
      scheduleReviewFlush();
    }
  }
}

// ───────────── 잡초 ─────────────
// 매일 아침 심어 둔 칸에 잡초가 돋고, 잡초 낀 칸은 옆 칸으로 번짐. 잡초가 있으면 그날 밤 자라지 않음
// 겨울에는 노지·비닐 터널·온실 모두 발생·번짐이 줄어듦 (src/weeds.js)
function growWeeds() {
  const n = applyWeedGrowth(S.plots, season(), { locked: plotLocked });
  if (n) setTimeout(() => toast(`🌿 밤새 잡초가 ${n}칸에 돋았어요 · 호미(6)로 뽑으세요`), 3600);
}
function useWeeder(i) {
  const p = S.plots[i];
  if (!p.weeds) return toast('🌿 여기엔 잡초가 없어요');
  if (!spend(1)) return;
  const lv = P('clearing');
  const targets = lv >= 2
    ? S.plots.map((q, j) => [j, q]).filter(([, q]) => q.weeds && !plotLocked(q) && Math.hypot(q.x - p.x, q.z - p.z) < 1.4).slice(0, 3)
    : [[i, p]];
  for (const [j, q] of targets) {
    q.weeds = false;
    refreshPlot(j);
    burst(q, '#6E9A3E', 10);
    floatText(q, '🌿 잡초 제거', '#5E8C3A', 0.8);
  }
  animate('hoe'); sfx.play('weed'); addXp(targets.length);
  updateHud();
}

// ───────────── 오른쪽 알림 (지금 필요한 일) ─────────────
// 폰(세로·가로)에서는 작은 아이콘만 두고, 누르면 목록을 펼침
const mobileAlertsHud = () => innerWidth <= 640 || innerHeight <= 500;
let alertsCollapsed = mobileAlertsHud();
function setAlertsCollapsed(on) {
  alertsCollapsed = !!on;
  lastAlertKey = '';
  renderAlerts();
}
function placeAlerts() {
  const el = $('alerts');
  const hud = $('hud');
  const tr = $('topright');
  if (!el || !tr || !hud || hud.hidden) return;
  const phone = mobileAlertsHud();
  const landscape = phone && innerWidth > innerHeight && innerHeight <= 500;
  el.classList.toggle('phone', phone);
  el.classList.toggle('land', landscape);
  const r = tr.getBoundingClientRect();
  const gap = 8;
  if (landscape) {
    el.style.top = `${Math.max(8, Math.round(r.top))}px`;
    el.style.right = `${Math.round(Math.max(gap, innerWidth - r.left + gap))}px`;
  } else {
    el.style.top = `${Math.round(r.bottom + gap)}px`;
    el.style.right = '';
  }
}
function alertItemsHtml(items) {
  if (!items.length) return '<div class="al lv0"><span>😊</span><span>지금은 할 일이 없어요</span></div>';
  return items.slice(0, 7).map((a, i) => `<${a.go ? `button data-al="${i}"` : 'div'} class="al lv${a.lv}${a.go ? ' go' : ''}"><span>${a.icon}</span><span>${a.text}</span>${a.go ? `<span class="al-go">${a.go.panel && !a.go.spot && !a.go.plots ? '열기' : '가기'} ›</span>` : ''}</${a.go ? 'button' : 'div'}>`).join('')
    + (items.length > 7 ? `<div class="al muted">외 ${items.length - 7}건</div>` : '');
}
function computeAlerts() {
  const out = [];
  const mine = S.plots.filter((p) => p.sp && !plotLocked(p));
  const valveOpen = (p) => p.gh && S.tanks[p.land] && S.tanks[p.land].open && tankWorks(p.land) && S.tanks[p.land].water >= 1;
  const thirsty = mine.filter((p) => !p.wilted && p.stage < 2 && !p.watered && !valveOpen(p)).length;
  const buds = mine.filter((p) => !p.wilted && p.stage === 2).length;
  const bloomDying = mine.filter((p) => !p.wilted && p.stage === 3 && p.budAge >= 2 && !FLOWERS[p.sp].regrow).length;
  const bloom = mine.filter((p) => !p.wilted && p.stage === 3 && !FLOWERS[p.sp].regrow).length;
  const weeds = mine.filter((p) => p.weeds).length;
  const wilted = mine.filter((p) => p.wilted).length;
  const frostTonight = season() === 3 || Math.floor((S.day + 1) / DAYS_PER_SEASON) % 4 === 3;
  const atRisk = frostTonight ? mine.filter((p) => !p.wilted && !p.gh && !S.vinyl[p.land]).length : 0;
  if (isNormal()) {
    if (S.typhoonDay === S.day + 1) out.push({ lv: 3, icon: '🌀', text: `내일 태풍 예보 · 온실 보강, 봉오리 미리 수확`, go: { panel: () => openShop('facility') } });
    if (S.typhoonDay === S.day) out.push({ lv: 3, icon: '🌀', text: `오늘 밤 태풍! ${['gh1', 'gh2'].filter((g) => S.owned[g] && !S.ghReinforced[g] && !S.ghDamage[g]).length ? '보강 안 된 온실이 있어요' : '대비 완료'}`, go: { panel: () => openShop('facility') } });
    for (const g of ['gh1', 'gh2']) if ((S.ghDamage || {})[g]) out.push({ lv: 3, icon: '🏚️', text: `${g === 'gh1' ? '온실 1호' : '온실 2호'} 파손 · 문 앞에서 E로 수리 (${won(ghRepairCost(g))})`, go: { spot: () => ghDoor(g) } });
    for (const k of facOwned()) {
      const st = facState(k);
      if (st.broken) out.push({ lv: 3, icon: '🔧', text: `${facName(k)} 고장 · 시장 → 시설 탭에서 수리 (${won(repairCost(k))})`, go: { spot: () => FAC[k].at(), panel: () => openMarket('facility'), show: true } });
      else if (st.cond < 50) out.push({ lv: 2, icon: '🏚️', text: `${facName(k)} 낡음 ${Math.round(st.cond)}% · 고장 나기 전에 정비`, go: { panel: () => openMarket('facility') } });
    }
    if (diff().morale) {
      const sad = hiredIds().filter((id) => moraleOf(id) < 40);
      if (sad.length) out.push({ lv: 2, icon: '😒', text: `기분 나쁜 일꾼 ${sad.map((id) => WORKER_NAMES[id]).join('·')} · 새참을 내 주세요 (일꾼 탭)`, go: { panel: () => openMarket('workers') } });
    }
    const sickN = mine.filter((p) => p.sick && !p.wilted).length;
    const pestNote = S.workers.pest ? ((S.pesticide || 0) > 0 ? '방제 일꾼이 치료 중' : '방제 일꾼이 농약을 기다려요') : (S.pesticide > 0 ? '농약(9)으로 치료' : '농약을 사서 치료 (🛍️ 상점)');
    if (sickN) out.push({ lv: 3, icon: '🦠', text: `병충해 ${sickN}칸 · ${pestNote}`, go: { plots: (p) => p.sick && !p.wilted } });
    if (S.gold < 0) out.push({ lv: 3, icon: '💸', text: `빚 ${won(-S.gold)} · 꽃을 팔아 갚으세요`, go: { spot: () => SPOTS.stall.front } });
    if ((S.day + 1) % DAYS_PER_SEASON === 0) {
      const income = Math.max(0, (S.stats.earned || 0) - (S.taxBase || 0));
      out.push({ lv: 2, icon: '🧾', text: `내일 계절 세금 약 ${won(Math.round(income * diff().tax / 1000) * 1000 + (Object.keys(LAND).filter((k) => S.owned[k]).length + 1) * 40000 + ['gh1', 'gh2'].filter((k) => S.owned[k]).length * 60000)}` });
    }
    const open = outdoorAreas().filter((a) => !S.fences[a] && mine.some((p) => p.land === a)).length;
    if (open && season() !== 3) out.push({ lv: 1, icon: '🦌', text: `울타리 없는 밭 ${open}곳 · 밤에 고라니·멧돼지 주의`, go: { panel: () => openShop('facility') } });
  }
  if (atRisk) out.push({ lv: 3, icon: '❄️', text: `오늘 밤 서리! 비닐 없는 노지 꽃 ${atRisk}칸이 얼어요 · 수확하거나 비닐 터널 설치`, go: { plots: (p) => !p.wilted && !p.gh && !S.vinyl[p.land], tool: 4 } });
  if (bloomDying) out.push({ lv: 3, icon: '🥀', text: `만개 ${bloomDying}칸이 내일 시들어요 · 지금 수확`, go: { plots: (p) => !p.wilted && p.stage === 3 && p.budAge >= 2 && !FLOWERS[p.sp].regrow, tool: 4 } });
  if (buds) out.push({ lv: 2, icon: '✂️', text: `봉오리 ${buds}칸 수확 적기 (★★★)`, go: { plots: (p) => !p.wilted && p.stage === 2, tool: 4 } });
  if (bloom - bloomDying > 0) out.push({ lv: 2, icon: '🌸', text: `만개 ${bloom - bloomDying}칸 · 빨리 수확하세요`, go: { plots: (p) => !p.wilted && p.stage === 3 && !FLOWERS[p.sp].regrow, tool: 4 } });
  if (weeds) out.push({ lv: 2, icon: '🌿', text: `잡초 ${weeds}칸 · 호미(6)로 뽑기`, go: { plots: (p) => p.weeds, tool: 5 } });
  if (thirsty) out.push({ lv: 2, icon: '💧', text: `물 줄 밭 ${thirsty}칸`, go: { plots: (p) => !p.wilted && p.stage < 2 && !p.watered && !valveOpen(p), tool: 2 } });
  if (S.water <= 0 && thirsty) out.push({ lv: 2, icon: '🚿', text: '물통이 비었어요 · 우물/연못에서 E', go: { spot: () => ({ x: SPOTS.well.x + 1.4, z: SPOTS.well.z + 1.2 }) } });
  for (const id of Object.keys(TANKS)) {
    if (!tankWorks(id)) continue;   // 펌프 고장이면 급수 안 됨
    const tk = S.tanks[id];
    if (!tk.open && mine.some((p) => p.land === id && p.stage < 2 && !p.watered)) out.push({ lv: 1, icon: '🛢️', text: `${id === 'gh1' ? '온실 1호' : '온실 2호'} 수도 밸브가 잠겨 있어요`, go: { spot: () => ({ x: TANKS[id].x + 1.3, z: TANKS[id].z + 1.3 }) } });
    else if (tk.open && tk.water < 10) out.push({ lv: 2, icon: '🛢️', text: `${id === 'gh1' ? '온실 1호' : '온실 2호'} 물탱크가 거의 비었어요 (${Math.round(tk.water)})`, go: { spot: () => ({ x: TANKS[id].x + 1.3, z: TANKS[id].z + 1.3 }) } });
  }
  if (wilted) out.push({ lv: 1, icon: '🥀', text: `시든 꽃 ${wilted}칸 · ${S.tiller ? '관리기(8)로 한꺼번에 정리' : '괭이로 정리'}`, go: { plots: (p) => p.wilted, tool: 0 } });
  const cap = bagCap(), bc = bagCount();
  if (bc >= cap) out.push({ lv: 3, icon: carrier().icon, text: `${carrier().name} 가득 참 (${bc}/${cap}) · 팔거나 저장고에`, go: { spot: () => nearestOf([SPOTS.stall.front, nearestCooler(player.pos).front]) } });
  else if (bc >= cap * 0.85) out.push({ lv: 1, icon: carrier().icon, text: `${carrier().name} 거의 참 (${bc}/${cap})`, go: { spot: () => nearestOf([SPOTS.stall.front, nearestCooler(player.pos).front]) } });
  if (hiredHarvestIds(S.workers).length && storeCount(S.cooler) >= coolerCap() - 3) out.push({ lv: 3, icon: '❄️', text: `저온 저장고가 가득 차서 수확 일꾼이 쉬고 있어요 (${storeCount(S.cooler)}/${coolerCap()}) · 팔거나 증설하세요`, go: { spot: () => nearestCooler(player.pos).front } });
  if (S.stamina < maxStamina() * 0.2) out.push({ lv: 2, icon: '⚡', text: '체력이 얼마 안 남았어요', go: { spot: () => SPOTS.house.door } });
  const due = S.orders.filter((o) => S.day - o.day >= 2).length;
  if (due) out.push({ lv: 2, icon: '📋', text: `오늘 마감 주문 ${due}건`, go: { spot: () => SPOTS.stall.front, panel: () => openMarket('orders'), arriveOpen: true } });
  const dailyReady = dailyReadyCount();
  if (dailyReady) out.push({ lv: 1, icon: '🌟', text: `오늘의 특별 주문 ${dailyReady}건 납품 가능`, go: { spot: () => SPOTS.stall.front, panel: () => openMarket('orders'), arriveOpen: true } });
  if (canClaimCheckin(S.checkin, localDateKey()) && !tut.on) out.push({ lv: 0, icon: '📅', text: '오늘 출석 보상 받기', go: { panel: () => openCheckin() } });
  if (S.minutes >= 23 * 60) out.push({ lv: S.minutes >= 25 * 60 ? 3 : 1, icon: '🌙', text: sfInside() ? '밤이 깊었어요 · 스마트팜 안에서 날이 바뀌어요 (나가서 집에서 자도 돼요)' : '밤이 깊었어요 · 집에서 잠자기 (2시 넘으면 기절)', go: { spot: () => (sfInside() ? INDOOR.exit : SPOTS.house.door) } });
  const sf = S.smartfarm || emptySmartfarm();
  if (sf.learned && sf.stage < 6) out.push({ lv: 1, icon: '🏭', text: nextQuestHint(sf), go: { panel: () => openSmartfarmQuest() } });
  if (sf.pendingCard) out.push({ lv: 2, icon: '💊', text: '스마트팜 진단 카드가 있어요 · 환경 제어실에서 원인을 고르세요', go: { panel: () => openSmartfarmControl() } });
  if (sf.stage >= 1 && !sfInside()) out.push({ lv: 0, icon: '🏭', text: '스마트팜 온실 문 앞에서 E로 들어가기', go: { spot: () => SMARTFARM_SITE.door } });
  if (S.sp > 0) out.push({ lv: 0, icon: '🌟', text: `스킬 포인트 ${S.sp} (K)`, go: { panel: () => openSkills() } });
  const ex = EXPANSIONS.find((e) => !S.owned[e.id] && (!e.req || S.owned[e.req]) && S.level >= e.level && S.gold >= e.cost);
  if (ex) out.push({ lv: 0, icon: '🏗️', text: `${ex.name} 가능 (K)`, go: { panel: () => openSkills() } });
  if (S.giftDay !== S.day && ads.remaining('morningGift') > 0 && S.minutes < 12 * 60) out.push({ lv: 0, icon: '🎁', text: '아침 선물 받기 (R)', go: { panel: () => openRewards() } });
  return out.sort((a, b) => b.lv - a.lv);
}
let lastAlertKey = '';
function renderAlerts() {
  const el = $('alerts');
  if (!el) return;
  const items = computeAlerts();
  const phone = mobileAlertsHud();
  const key = [alertsCollapsed, phone, innerWidth, innerHeight, items.map((a) => a.text).join('|')].join('::');
  if (key !== lastAlertKey) {
    lastAlertKey = key;
    const urgent = items.filter((a) => a.lv >= 3).length;
    const countBadge = items.length ? `<b>${items.length}</b>` : '';
    const urgentMark = urgent ? ' <span class="al-urgent">!</span>' : '';
    if (phone) {
      el.innerHTML = `<button class="al-icon" id="alToggle" type="button" aria-label="할 일" aria-expanded="${alertsCollapsed ? 'false' : 'true'}" title="할 일">🔔${items.length ? `<b class="al-badge">${items.length}</b>` : ''}${urgent ? '<span class="al-urgent-dot" aria-hidden="true">!</span>' : ''}</button>
    ${alertsCollapsed ? '' : `<div class="al-sheet" id="alSheet" role="dialog" aria-label="할 일 목록">
      <div class="al-sheet-head"><b>🔔 할 일 ${countBadge}${urgentMark}</b><button type="button" class="al-close" id="alClose" aria-label="할 일 닫기">✕</button></div>
      <div class="al-sheet-body">${alertItemsHtml(items)}</div>
    </div>`}`;
    } else {
      el.innerHTML = `<button class="al-head" id="alToggle">🔔 할 일 ${countBadge}${urgentMark} <span class="muted">${alertsCollapsed ? '▼' : '▲'}</span></button>
    ${alertsCollapsed ? '' : alertItemsHtml(items)}`;
    }
    const toggle = el.querySelector('#alToggle');
    if (toggle) {
      toggle.onclick = (e) => { e.stopPropagation(); setAlertsCollapsed(!alertsCollapsed); };
      toggle.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    const close = el.querySelector('#alClose');
    if (close) close.onclick = (e) => { e.stopPropagation(); setAlertsCollapsed(true); };
    el.querySelectorAll('[data-al]').forEach((b) => (b.onclick = () => { const a = items[+b.dataset.al]; if (a && a.go) goToAlert(a); b.blur(); }));
  }
  placeAlerts();
}

// ───── 할 일 누르기: 그 자리를 보여 주고 걸어가기 ─────
// 밭 칸 알림 → 해당 칸들에 빛나는 고리 + 카메라가 잠깐 비춤 + 가장 가까운 칸 앞까지 자동으로 걸어가고 알맞은 도구를 듦
// 장소 알림(시장·저장고·집·우물·물탱크·온실) → 그 앞까지 걸어감 · 창 알림(스킬·시설·일꾼…) → 바로 창을 엶
let autoWalk = null;
const hlGroup = new THREE.Group();
scene.add(hlGroup);
const hlMat = new THREE.MeshBasicMaterial({ color: '#FFD23F', transparent: true, opacity: 0.9, depthWrite: false });
const hlGeo = new THREE.RingGeometry(0.5, 0.64, 24).rotateX(-Math.PI / 2);
// 영양제·비료·농약을 들고 있을 때, 이번에 덮일 칸을 미리 보여 줌 (모바일은 칸을 누른 뒤 사용)
const careGroup = new THREE.Group();
scene.add(careGroup);
const careGeo = new THREE.RingGeometry(0.68, 0.86, 4, 1);
careGeo.rotateX(-Math.PI / 2);
careGeo.rotateZ(Math.PI / 4);
const careMats = {
  tonic: new THREE.MeshBasicMaterial({ color: '#5fcf5a', transparent: true, opacity: 0.8, depthWrite: false }),
  fert: new THREE.MeshBasicMaterial({ color: '#E8913A', transparent: true, opacity: 0.8, depthWrite: false }),
  spray: new THREE.MeshBasicMaterial({ color: '#4FA3C7', transparent: true, opacity: 0.8, depthWrite: false }),
  dim: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, depthWrite: false }),
};
let careSig = '';
function syncCarePreview(origin) {
  const kind = heldCare();
  if (panelOpen || homeOpen || origin < 0 || !kind) {
    careGroup.visible = false;
    return null;
  }
  const aim = careAim(kind);
  const eligible = aim.foot.filter((j) => careEligible(kind, S.plots[j]));
  const sig = `${kind}|${aim.level}|${aim.foot.join(',')}|${eligible.join(',')}`;
  if (sig !== careSig) {
    careSig = sig;
    careGroup.clear();
    const mat = careMats[kind];
    const ok = new Set(eligible);
    for (const j of aim.foot) {
      const m = new THREE.Mesh(careGeo, ok.has(j) ? mat : careMats.dim);
      const p = S.plots[j];
      m.position.set(p.x, (p.y || 0) + 0.15, p.z);
      careGroup.add(m);
    }
  }
  careGroup.visible = true;
  careMats[kind].opacity = 0.55 + Math.sin(performance.now() / 180) * 0.22;
  return { shape: aim.shape, n: careStock(kind) > 0 ? eligible.length : 0, kind };
}
let hlUntil = 0;
const nearestOf = (list) => list.slice().sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z))[0];
const ghDoor = (g) => { const c = g === 'gh1' ? GREENHOUSE : GREENHOUSE2; return { x: c.x, z: c.z + 5.6 }; };
function goToAlert(a) {
  const go = a.go;
  sfx.play('click');
  if (go.panel && !go.spot && !go.plots) { go.panel(); return; }
  let dest = null, face = null, label = '';
  if (go.plots) {
    const list = S.plots.filter((p) => p.sp !== undefined && !plotLocked(p) && (go.any || p.sp || p.wilted || p.weeds) && go.plots(p));
    if (!list.length) { toast('이미 다 했어요 👍'); return; }
    hlGroup.clear();
    for (const p of list) { const m = new THREE.Mesh(hlGeo, hlMat); m.position.set(p.x, (p.y || 0) + 0.16, p.z); hlGroup.add(m); }
    hlUntil = performance.now() + 6000;
    const p = nearestOf(list);
    // 칸 바로 앞(남쪽)에 서서 북쪽을 바라봄 → 가위·물뿌리개를 바로 쓸 수 있게
    dest = new THREE.Vector3(p.x, 0, p.z + 0.95); face = p;
    if (go.tool !== undefined) selectTool(go.tool);
    label = `${a.icon} ${list.length}칸`;
  } else if (go.spot) {
    const sp = go.spot();
    dest = new THREE.Vector3(sp.x, 0, sp.z);
    label = a.icon;
  }
  if (!dest) return;
  if (mobileAlertsHud() && !alertsCollapsed) setAlertsCollapsed(true);   // 폰: 목록을 접어 앞이 보이게
  cam.focus = { pos: new THREE.Vector3(dest.x, 1, dest.z - (face ? 0.9 : 0)), dist: Math.max(cam.dist, 13), until: performance.now() + 1500 };
  autoWalk = { to: dest, face, t: 0, best: Infinity, stuck: 0, side: 0, tries: 0, open: go.arriveOpen ? go.panel : null };
  toast(`🚶 ${label}(으)로 가는 중 · 조이스틱/방향키로 멈춤`);
}
function stepAutoWalk(dt) {
  const w = autoWalk;
  const dx = w.to.x - player.pos.x, dz = w.to.z - player.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.2) {
    if (w.face) player.yaw = Math.atan2(w.face.x - player.pos.x, w.face.z - player.pos.z);
    autoWalk = null;
    if (w.open) w.open();
    return null;
  }
  w.t += dt;
  // 막혔는지: 1.2초 동안 0.25m도 못 가까워지면 옆으로 비켜 감 (3번까지)
  if (d < w.best - 0.25) { w.best = d; w.stuck = 0; } else w.stuck += dt;
  if (w.side > 0) {
    w.side -= dt;
    return { x: -dz / d * w.sideDir, z: dx / d * w.sideDir };
  }
  if (w.stuck > 1.2) {
    w.tries++;
    if (w.tries > 3 || w.t > 25) { autoWalk = null; toast('🚧 길이 막혀 있어요 · 조이스틱으로 돌아가 주세요'); return null; }
    w.stuck = 0; w.side = 0.7; w.sideDir = w.tries % 2 ? 1 : -1; w.best = d;
  }
  return { x: dx / d, z: dz / d };
}
function updateHighlights() {
  if (!hlGroup.children.length) return;
  const now = performance.now();
  if (now > hlUntil) { hlGroup.clear(); return; }
  const k = 1 + Math.sin(now / 160) * 0.12;
  hlMat.opacity = Math.min(0.9, (hlUntil - now) / 1200);
  for (const m of hlGroup.children) m.scale.set(k, 1, k);
}

// ───────────── 운반 도구 (바구니 · 수레 · 카트) ─────────────
let carrierObj = null, carrierLoad = null, carrierKind = '';
// 짐 싣는 자리 (three 좌표, 운반 도구 기준): 가운데, 가로·세로 반폭, 최대 꽃 수
const LOAD_AREA = {
  Basket: { c: [0, 0.2, 0], hw: 0.1, hd: 0.1, max: 8 },
  Wheelbarrow: { c: [0, 0.55, -0.1], hw: 0.2, hd: 0.22, max: 14 },
  FlowerCart: { c: [0, 0.45, -0.2], hw: 0.36, hd: 0.36, max: 20 },
  ECart: { c: [0, 0.55, -0.75], hw: 0.4, hd: 0.45, max: 28 },
};
function setupCarrier() {
  parked = null;
  if (carrierObj) carrierObj.parent.remove(carrierObj);
  const c = carrier();
  carrierObj = model(c.model);
  carrierObj.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  carrierKind = c.model;
  if (c.model === 'Basket') {   // 손바구니는 왼팔에 걸기
    carrierObj.scale.setScalar(c.scale || 1);
    carrierObj.position.set(0.02, -0.62, 0.06);
    joints.ArmL.add(carrierObj);
  } else {                       // 수레·카트는 뒤에서 따라옴
    const back = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw)).multiplyScalar(1.6);
    carrierObj.position.copy(player.pos).add(back);
    scene.add(carrierObj);
  }
  carrierLoad = new THREE.Group();
  carrierObj.add(carrierLoad);
  lastLoadKey = '';
  updateLoad();
}
const loadGeo = new THREE.IcosahedronGeometry(0.07, 0);
const loadMats = {};
let lastLoadKey = '';
function updateLoad() {
  if (!carrierLoad) return;
  const a = LOAD_AREA[carrierKind];
  const fill = Math.min(1, bagCount() / bagCap());
  const n = Math.round(fill * a.max);
  const colors = [];
  for (const [k, it] of Object.entries(S.bag)) for (let j = 0; j < Math.ceil(it.n / 4); j++) colors.push(FLOWERS[k.split(':')[0]].color);
  for (let j = 0; j < S.bouquets.length; j++) colors.push('#F4E3C8');
  const key = n + colors.join();
  if (key === lastLoadKey) return;
  lastLoadKey = key;
  carrierLoad.clear();
  for (let j = 0; j < n; j++) {
    const col = colors.length ? colors[j % colors.length] : '#ffffff';
    const m = new THREE.Mesh(loadGeo, loadMats[col] || (loadMats[col] = new THREE.MeshLambertMaterial({ color: col, flatShading: true })));
    const layer = Math.floor(j / 6);
    m.position.set(a.c[0] + ((j * 0.37) % 1 - 0.5) * 2 * a.hw, a.c[1] + layer * 0.06, a.c[2] + ((j * 0.61) % 1 - 0.5) * 2 * a.hd);
    if (j % 3 === 0) {   // 초록 잎도 섞어서 꽃다발 더미처럼
      const leaf = new THREE.Mesh(loadGeo, loadMats['#5E9A4C'] || (loadMats['#5E9A4C'] = new THREE.MeshLambertMaterial({ color: '#5E9A4C', flatShading: true })));
      leaf.position.copy(m.position).add(new THREE.Vector3(0.05, -0.03, 0.04));
      leaf.scale.set(1.4, 0.5, 0.8);
      carrierLoad.add(leaf);
    }
    carrierLoad.add(m);
  }
}
// 밭·온실 구역 (사각형). 큰 운반차는 이 안으로 들어오지 않고 가장자리 밖에 세움
function workAreas() {
  const out = [{ id: 'base', x0: FIELD.x - 0.7, x1: FIELD.x + (FIELD.cols - 1) * FIELD.gap + 0.7, z0: FIELD.z - 0.7, z1: FIELD.z + (FIELD.rows - 1) * FIELD.gap + 0.7 }];
  for (const [id, l] of Object.entries(LAND)) {
    if (S.owned[id]) out.push({ id, x0: l.x - 0.7, x1: l.x + (l.cols - 1) * 1.3 + 0.7, z0: l.z - 0.7, z1: l.z + (l.rows - 1) * 1.3 + 0.7 });
  }
  for (const [id, g] of [['gh1', GREENHOUSE], ['gh2', GREENHOUSE2]]) {
    if (id === 'gh2' && !S.owned.gh2) continue;
    out.push({ id, x0: g.x - 3, x1: g.x + 3, z0: g.z - 4, z1: g.z + 4, door: { x: g.x + 2.6, z: g.z + 5.9 } });
  }
  return out;
}
const PARK_VEHICLES = ['FlowerCart', 'ECart'];
let parked = null;   // { area, pos, rot }
function parkingFor(a) {
  if (a.door) return { pos: new THREE.Vector3(a.door.x, 0, a.door.z), rot: Math.PI / 2 };   // 온실은 문 옆
  const d = carrierKind === 'ECart' ? 1.9 : 1.6;
  // 농부가 들어온 쪽에서 가장 가까운 가장자리 바깥
  const x = Math.min(Math.max(player.pos.x, a.x0), a.x1), z = Math.min(Math.max(player.pos.z, a.z0), a.z1);
  const edges = [[x - a.x0, 'w'], [a.x1 - x, 'e'], [z - a.z0, 'n'], [a.z1 - z, 's']].sort((p, q) => p[0] - q[0]);
  const side = edges[0][1];
  const pos = new THREE.Vector3(
    side === 'w' ? a.x0 - d : side === 'e' ? a.x1 + d : Math.min(Math.max(x, a.x0 + 1), a.x1 - 1),
    0,
    side === 'n' ? a.z0 - d : side === 's' ? a.z1 + d : Math.min(Math.max(z, a.z0 + 1), a.z1 - 1),
  );
  return { pos, rot: side === 'n' || side === 's' ? Math.PI / 2 : 0 };   // 밭 가장자리와 나란히
}
function updateCarrier(dt) {
  if (!carrierObj || carrierKind === 'Basket') return;
  // 큰 운반차: 농부가 밭·온실 안에 있으면 가장자리 밖에 주차
  if (PARK_VEHICLES.includes(carrierKind)) {
    const inArea = workAreas().find((a) => player.pos.x > a.x0 - 0.2 && player.pos.x < a.x1 + 0.2 && player.pos.z > a.z0 - 0.2 && player.pos.z < a.z1 + 0.2);
    if (inArea) {
      if (!parked || parked.area !== inArea.id) parked = { area: inArea.id, ...parkingFor(inArea) };
      const to = parked.pos.clone().sub(carrierObj.position).setY(0);
      const dd = to.length();
      if (dd > 0.05) {
        carrierObj.position.addScaledVector(to.normalize(), Math.min(dd, dt * 5));
        if (dd > 0.6) {   // 가는 동안은 진행 방향을 보고
          const ang = Math.atan2(to.x, to.z);
          let dy = ang - carrierObj.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
          carrierObj.rotation.y += dy * Math.min(1, dt * 6);
        }
      }
      if (dd <= 0.6) {   // 다 와서는 가장자리와 나란히
        let dy = parked.rot - carrierObj.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        if (Math.abs(dy) > Math.PI / 2) dy = Math.atan2(Math.sin(dy + Math.PI), Math.cos(dy + Math.PI));   // 앞뒤 아무 쪽이든 가까운 쪽으로
        carrierObj.rotation.y += dy * Math.min(1, dt * 4);
      }
      carrierObj.position.y = heightAt(carrierObj.position.x, carrierObj.position.z);
      return;
    }
    parked = null;
  }
  const dist = { Wheelbarrow: 1.35, FlowerCart: 1.7, ECart: 2.3 }[carrierKind];
  const toPlayer = new THREE.Vector3(player.pos.x - carrierObj.position.x, 0, player.pos.z - carrierObj.position.z);
  const d = toPlayer.length();
  if (d > 12) { carrierObj.position.copy(player.pos).add(toPlayer.normalize().multiplyScalar(-dist)); return; }
  if (d > dist) carrierObj.position.addScaledVector(toPlayer.normalize(), Math.min(d - dist, dt * 8 * (d - dist + 0.3)));
  carrierObj.position.y = heightAt(carrierObj.position.x, carrierObj.position.z);
  const ang = Math.atan2(player.pos.x - carrierObj.position.x, player.pos.z - carrierObj.position.z);
  let dy = ang - carrierObj.rotation.y;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  carrierObj.rotation.y += dy * Math.min(1, dt * 6);
}

// 세워 둔 운반차로 수확한 꽃다발이 포물선을 그리며 날아가 실림
const flyers = [];
function flyTo(from, to, color, dur = 0.7) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const a = new THREE.Vector3(from.x, (from.y || 0) + 0.6, from.z);
  m.position.copy(a);
  scene.add(m);
  flyers.push({ m, a, t: 0, to: to.clone(), dur });
}
function flyToCarrier(from, color) {
  if (!carrierObj || !parked) return;
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshLambertMaterial({ color: '#5E9A4C', flatShading: true }));
  leaf.position.set(0.08, -0.05, 0);
  m.add(leaf);
  const a = new THREE.Vector3(from.x, (from.y || 0) + 0.6, from.z);
  m.position.copy(a);
  scene.add(m);
  flyers.push({ m, a, t: 0 });
}
function updateFlyers(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i];
    f.t += dt / (f.dur || 0.7);
    const b = f.to ? f.to : carrierObj ? carrierObj.position.clone().add(new THREE.Vector3(0, 0.7, 0)) : f.a;
    const k = Math.min(1, f.t);
    f.m.position.lerpVectors(f.a, b, k);
    f.m.position.y += Math.sin(k * Math.PI) * (f.to ? 4 : 1.4);
    f.m.rotation.y += dt * 8;
    if (k >= 1) { scene.remove(f.m); flyers.splice(i, 1); burst(b, '#FFE9A8', 4); }
  }
}

// ───────────── 온실 물탱크 · 수도 밸브 ─────────────
const tankVis = {};
const tankOwned = (id) => !!S.owned['tank' + id.slice(2)];
const tankWorks = (id) => tankOwned(id) && !facBroken('tank' + id.slice(2));
function refreshTanks() {
  for (const [id, t] of Object.entries(TANKS)) {
    if (tankOwned(id) && !tankVis[id]) {
      const o = world.add('WaterTank', t.x, t.z, Math.PI);   // 배관이 온실 쪽을 향하게
      tankVis[id] = { o, valve: o.getObjectByName('Valve') };
      world.colliders.push({ x: t.x, z: t.z, r: 0.9 });
    }
  }
}
// 밸브가 열려 있으면 그 온실의 심어 둔 베드에 물을 줌 (1칸 = 탱크 1)
function tankWater(id, quiet = false) {
  const tk = S.tanks[id];
  const beds = S.plots.map((p, i) => [p, i]).filter(([p]) => p.land === id && p.sp && !p.watered && !plotLocked(p));
  let used = 0;
  for (const [p, i] of beds) {
    if (tk.water < 1) break;
    tk.water -= 1; used++;
    p.watered = true;
    refreshPlot(i);
    if (!quiet) setTimeout(() => burst(p, '#6EC6F0', 8), Math.random() * 600);
  }
  if (beds.length > used) toast(`🛢️ ${id === 'gh1' ? '온실 1호' : '온실 2호'} 물탱크가 부족해요 (${beds.length - used}칸 못 줌)`);
  return used;
}
function toggleValve(id) {
  const tk = S.tanks[id];
  tk.open = !tk.open;
  sfx.play(tk.open ? 'refill' : 'click');
  if (tk.open) {
    const n = tankWater(id);
    toast(`💧 수도 밸브를 열었어요 · ${id === 'gh1' ? '온실 1호' : '온실 2호'}에 ${n}칸 물 공급. 열어 두면 매일 아침 자동으로 줘요`);
    if (n) sfx.play('water');
  } else toast('🔧 수도 밸브를 잠갔어요');
  updateHud();
}
function tanksMorning() {
  const refill = (S.weather === 'rain' || S.weather === 'typhoon' ? 60 : 20) * (P('greenhouse') >= 3 ? 2 : 1);   // 빗물 받이 + 우물 펌프
  for (const id of Object.keys(TANKS)) {
    if (!tankWorks(id)) continue;   // 펌프 고장이면 급수 안 됨
    const tk = S.tanks[id];
    tk.water = Math.min(TANK_CAP, tk.water + refill);
    if (tk.open) tankWater(id, true);
  }
}
function updateTanks(dt) {
  for (const [id, v] of Object.entries(tankVis)) {
    const tk = S.tanks[id];
    const target = tk.open ? -Math.PI * 1.5 : 0;   // 밸브 손잡이 돌아감
    v.valve.rotation.z += (target - v.valve.rotation.z) * Math.min(1, dt * 4);
    if (tk.open && tk.water >= 1 && Math.random() < dt * 6) {   // 열려 있으면 온실 안에 물안개
      const g = id === 'gh1' ? GREENHOUSE : GREENHOUSE2;
      const b = GH_BEDS[Math.floor(Math.random() * GH_BEDS.length)];
      burst({ x: g.x + b.x, y: 0.9, z: g.z + b.z }, '#BFE8FF', 1);
    }
  }
}

// ───────────── 농장 확장 ─────────────
function lockedText(p) {
  if (p.gh && (S.ghDamage || {})[p.land]) return `🌀 태풍으로 ${p.land === 'gh1' ? '온실 1호' : '온실 2호'}가 부서졌어요 · 온실 문 앞에서 E로 수리`;
  if (p.land === 'gh1') return S.owned.gh1 ? '🔒 온실 1호 증설(스킬 창 K → 농장 확장)로 베드를 늘리세요' : '🔧 온실 1호 수리가 필요해요 (스킬 창 K → 농장 확장, Lv.3)';
  const e = EXPANSIONS.find((x) => x.id === p.land);
  return `🔒 ${e.name} 필요 (Lv.${e.level} · ${won(e.cost)}) — 스킬 창 K`;
}
function buyExpansion(id) {
  const e = EXPANSIONS.find((x) => x.id === id);
  if (S.owned[id] || S.level < e.level || S.gold < e.cost || (e.req && !S.owned[e.req])) return;
  S.gold -= e.cost;
  S.owned[id] = true;
  addXp(30);
  sfx.play('cash');
  setTimeout(() => sfx.play('levelup'), 300);
  toast(`🏗️ ${e.name} 완료!`);
  rebuildAllPlots();
  refreshLand();
  refreshTanks();
  saveGame();
  openSkills();
}

// 땅 위 표지: 안 산 땅엔 매물 팻말·말뚝, 온실 2호 자리엔 공사 예정지 → 다 지으면 온실
const landVis = {};
function refreshLand() {
  for (const [land, l] of Object.entries(LAND)) {
    if (!landVis[land]) {
      const x0 = l.x - 0.75, z0 = l.z - 0.75, x1 = l.x + (l.cols - 1) * 1.3 + 0.75, z1 = l.z + (l.rows - 1) * 1.3 + 0.75;
      const objs = [world.add('ForSaleSign', x0 - 0.3, z1 + 0.3, 0.4)];
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) objs.push(world.add('Stake', x, z));
      landVis[land] = objs;
    }
    for (const o of landVis[land]) o.visible = !S.owned[land];
  }
  if (!landVis.gh2site) landVis.gh2site = world.add('Construction', GREENHOUSE2.x, GREENHOUSE2.z);
  landVis.gh2site.visible = !S.owned.gh2;
  if (S.owned.gh2 && !landVis.gh2) {
    landVis.gh2 = world.add('Greenhouse', GREENHOUSE2.x, GREENHOUSE2.z);
    world.colliders.push(...greenhouseColliders(GREENHOUSE2.x, GREENHOUSE2.z));
  }
  refreshSmartfarmVis();
}

// ───────────── 들꽃 채취 ─────────────
const wildVis = [];
const wildRegrow = () => [3, 3, 2, 2][P('foraging')];
function wildType(i) {
  const spot = world.wildSpots[i];
  if (spot.kind === 'pond') return [2, 3].includes(season()) ? 'reed' : null;
  if (spot.kind === 'hill') return [2, 3].includes(season()) ? 'silvergrass' : null;
  const list = WILD_BY_SEASON[season()];
  return list.length ? list[i % list.length] : null;
}
const wildReady = (i) => S.wild[i] === undefined || S.day - S.wild[i] >= wildRegrow();
function refreshWild() {
  world.wildSpots.forEach((w, i) => {
    const t = wildType(i);
    const v = wildVis[i] || (wildVis[i] = { objs: {} });
    for (const o of Object.values(v.objs)) o.visible = false;
    if (!t || !wildReady(i)) return;
    if (!v.objs[t]) {
      const o = world.add(`wild_${t}`, w.x, w.z, i * 0.7, ['reed', 'silvergrass'].includes(t) ? 1.25 : 1.9);
      v.objs[t] = o;
    }
    v.objs[t].visible = true;
  });
}
function nearestWild() {
  let best = null, bd = 1.7;
  world.wildSpots.forEach((w, i) => {
    const t = wildType(i);
    if (!t || !wildReady(i)) return;
    const d = Math.hypot(w.x - player.pos.x, w.z - player.pos.z);
    if (d < bd) { bd = d; best = { i, type: t }; }
  });
  return best;
}
function pickWild(i) {
  const t = wildType(i);
  if (!t || !wildReady(i) || player.act > 0) return;
  if (bagSpace() <= 0) return bagFullToast(0);
  if (!spend(1)) return;
  if (bagSpace() <= 0) return bagFullToast(0);
  const n = Math.min(bagSpace(), 3 + Math.floor(Math.random() * 3) + P('foraging'));
  const q = P('foraging') >= 3 ? 3 : 2;
  addStems(S.bag, t, q, n, 100);
  S.wild[i] = S.day;
  S.stats.harvested += n;
  coopAdd(n, false);
  animate('cut'); sfx.play('snip');
  burst(world.wildSpots[i], FLOWERS[t].color, 14);
  if (parked) flyToCarrier(world.wildSpots[i], FLOWERS[t].color);
  addXp(3);
  toast(`🧺 ${FLOWERS[t].icon} ${FLOWERS[t].name} ${n}속 채취 · ${wildRegrow()}일 뒤 다시 펴요`);
  refreshWild();
  updateHud();
}

// 꽃다발 구성: 주인공 꽃 + 채움꽃(안개꽃·들꽃) + 절엽(유칼립투스)이면 보너스
// 꽃다발 한 개 값: 실제 소매가처럼 1만~5만원 (1,000원 단위)
const bouquetValue = (v) => Math.max(10000, Math.min(50000, Math.round(v / 1000) * 1000));
// 꽃다발 주문(예약·배달): 레벨이 오를수록 조금 더 비싼 주문, 최대 6만원
const bouquetOrderReward = () => Math.min(60000, 35000 + S.level * 2500);
function speciesCounts() {
  const counts = {};
  for (const { sp, it } of bagRows(S.bag)) counts[sp] = (counts[sp] || 0) + it.n;
  return counts;
}
function bouquetPlan() {
  return bouquetMix(speciesCounts(), FLOWERS, MARKET_REF);
}
// 일괄 만들기 미리보기. 꽃다발 만들기를 재료·가방 자리가 될 때까지 반복한 개수.
function bouquetsCraftable() {
  const counts = speciesCounts();
  const batch = bouquetBatchPlan({
    counts, flowers: FLOWERS, marketRef: MARKET_REF, carried: bagCount(), cap: bagCap(),
  });
  const materials = bouquetBatchPlan({
    counts, flowers: FLOWERS, marketRef: MARKET_REF, carried: 0, cap: Infinity,
  }).count;
  return { ...batch, capped: batch.count < materials };
}
// 꽃다발 하나. 경험치·효과음·알림은 호출하는 쪽이 낸다. 못 만들면 null.
function craftBouquet() {
  const plan = bouquetPlan();
  if (!plan) return null;
  const before = bagCount();
  if (!bouquetFits(before, bagCap(), plan.kinds.length)) {
    bagFullToast(0);
    return null;
  }
  let v = 0;
  for (const sp of plan.kinds) v += takeStems(sp, 1, 1);
  v = bouquetValue(v * (1.3 + P('floristry') * 0.2 + plan.bonus));
  S.bouquets.push(v);
  return v;
}

function countSp(sp, minQ = 1) {
  return bagRows(S.bag).filter((r) => r.sp === sp && r.q >= minQ).reduce((a, r) => a + r.it.n, 0);
}
// 품질 높은 것부터 n속 꺼냄. 꺼낸 꽃의 판매가 합계 반환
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

// 받는 쪽 자리만큼만 옮김 (가방 = 운반 도구 용량, 저장고 = 저장고 용량). 옮긴 속 수 반환
function moveStems(from, to, k, want = Infinity, quiet = false) {
  const it = from[k];
  if (!it) return 0;
  const space = to === S.bag ? bagSpace() : coolerCap() - storeCount(S.cooler);
  const n = Math.min(it.n, space, want);
  if (n <= 0) { if (!quiet) { if (to === S.bag) bagFullToast(0); else { toast(`❄️ 저장고가 가득 찼어요 (${coolerCap()}속)`); sfx.play('error'); } } return 0; }
  const [sp, q] = k.split(':');
  addStems(to, sp, +q, n, it.fresh);
  it.n -= n;
  if (it.n <= 0) delete from[k];
  return n;
}
function coolerPutAll() {
  if (!Object.keys(S.bag).length) { toast('🧺 가방에 넣을 꽃이 없어요'); return 0; }
  let n = 0;
  for (const k of Object.keys(S.bag)) n += moveStems(S.bag, S.cooler, k, Infinity, n > 0);
  if (n) { toast(`❄️ ${n}속을 저장고에 넣었어요 (${storeCount(S.cooler)}/${coolerCap()})${Object.keys(S.bag).length ? ' · 자리가 모자라 일부는 가방에 남았어요' : ''}`); sfx.play('coin'); }
  updateHud(); updateLoad();
  return n;
}
function coolerTakeAll() {
  if (!Object.keys(S.cooler).length) { toast('❄️ 저장고가 비어 있어요'); return 0; }
  let n = 0;
  for (const k of Object.keys(S.cooler)) n += moveStems(S.cooler, S.bag, k, Infinity, n > 0);
  if (n) { toast(`🧺 저장고에서 ${n}속을 꺼냈어요 (${bagCount()}/${bagCap()})${Object.keys(S.cooler).length ? ' · 가방이 차서 일부는 남았어요' : ''}`); sfx.play('coin'); }
  updateHud(); updateLoad();
  return n;
}
function openCooler() {
  const table = (store, act, label) => {
    const rows = bagRows(store);
    return rows.length
      ? `<table class="inv">${rows.map(({ k, sp, q, it }) => `<tr><td>${FLOWERS[sp].icon} ${FLOWERS[sp].name} ${qBadge(q)}</td><td>${it.n}속 · 선도 ${Math.round(it.fresh)}%</td>
          <td style="white-space:nowrap"><button class="pill" data-step="${act}:${k}:-5">−5</button> <input type="number" class="qty" id="q-${act}-${k.replace(':', '-')}" min="1" max="${it.n}" value="${Math.min(it.n, act === 'take' ? Math.max(1, bagSpace()) : it.n)}" style="width:52px;font:inherit;text-align:center;border:1px solid var(--line);border-radius:6px"> <button class="pill" data-step="${act}:${k}:5">+5</button>
          <button class="btn" data-${act}="${k}">${label}</button></td></tr>`).join('')}</table>`
      : '<p class="muted">비어 있어요</p>';
  };
  openPanel(
    `<h2>❄️ 저온 저장고 (2~4℃)</h2><p><b>저장고 ${storeCount(S.cooler)}/${coolerCap()}속</b> · 용량 ${storageMult()}배 · ${carrier().icon} ${bagCount()}/${bagCap()}속</p><p class="muted">수확한 꽃을 차갑게 보관하면 선도가 천천히 떨어져요. 가방 속 꽃은 하루에 ${[25, 18, 12, 6][P('postHarvest')]}%, 저장고 안의 꽃은 ${[5, 4, 2, 0][P('postHarvest')]}%씩 줄어듭니다.</p>
     <p class="muted">스킬 창(K)의 <b>저장고 확장</b>으로 지금 용량을 2배, 3배까지 늘릴 수 있어요. 증설·신축한 용량에도 같이 적용됩니다.</p>
     <p class="muted">꽃마다 속 수를 정해서 넣고 꺼낼 수 있어요 (−5 / +5 또는 숫자 입력).</p><h3>가방</h3>${table(S.bag, 'put', '넣기')}<h3>저장고</h3>${table(S.cooler, 'take', '꺼내기')}
     <p><button class="btn" data-putall data-hk="1"><kbd>1</kbd> 모두 넣기</button> <button class="btn alt" data-takeall data-hk="2"><kbd>2</kbd> 모두 꺼내기</button></p>
     <p class="muted">⌨️ 1 모두 넣기 · 2 모두 꺼내기 · ↑↓ 버튼 고르기 · Enter 누르기 · Esc 닫기 · 저장고 앞에서는 창을 열지 않고 F(모두 넣기)·G(모두 꺼내기)</p>`,
    (el) => {
      const move = moveStems;
      const qtyOf = (act, k) => Math.max(1, Math.floor(+el.querySelector(`#q-${act}-${k.replace(':', '-')}`).value || 1));
      el.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => {
        const [act, sp, q, d] = b.dataset.step.split(':');
        const inp = el.querySelector(`#q-${act}-${sp}-${q}`);
        inp.value = Math.min(+inp.max, Math.max(1, (+inp.value || 0) + +d));
      }));
      el.querySelectorAll('[data-put]').forEach((b) => (b.onclick = () => { move(S.bag, S.cooler, b.dataset.put, qtyOf('put', b.dataset.put)); openCooler(); }));
      el.querySelectorAll('[data-take]').forEach((b) => (b.onclick = () => { move(S.cooler, S.bag, b.dataset.take, qtyOf('take', b.dataset.take)); openCooler(); }));
      el.querySelector('[data-putall]').onclick = () => { coolerPutAll(); openCooler(); };
      el.querySelector('[data-takeall]').onclick = () => { coolerTakeAll(); openCooler(); };
    },
  );
}

function openSkills() {
  const pips = (l, m) => '●'.repeat(l) + '○'.repeat(m - l);
  openPanel(
    `<h2>🌟 스킬</h2><div class="row"><span>Lv.${S.level} · 남은 스킬 포인트 <b>${S.sp}</b> · 💰 ${won(S.gold)}</span><span class="muted">레벨업마다 +1 포인트</span></div>
     <h3>🏗️ 농장 확장 (레벨 + 돈으로 단계별 개방)</h3><p class="muted">같은 시설을 게임 머니나 보석으로 사려면 오른쪽 위 🛍️ 상점의 시설 탭을 여세요. 레벨과 선행 시설은 같아요.</p><div style="display:grid;gap:6px">${EXPANSIONS.map((e) => {
      const done = S.owned[e.id];
      const reqOk = !e.req || S.owned[e.req];
      const can = !done && reqOk && S.level >= e.level && S.gold >= e.cost;
      const why = done ? '완료' : !reqOk ? `${EXPANSIONS.find((x) => x.id === e.req).name} 먼저` : S.level < e.level ? `Lv.${e.level} 필요` : S.gold < e.cost ? '돈 부족' : '';
      return `<div class="skill ${done ? 'done' : ''}"><div class="ic">${e.icon}</div><div><b>${e.name}</b> <span class="muted">Lv.${e.level} · ${won(e.cost)}</span><div class="muted">${e.desc}</div></div>
        <button class="btn" data-buyland="${e.id}" ${can ? '' : 'disabled'}>${done ? '✔ 완료' : can ? '구입' : why}</button></div>`;
    }).join('')}</div>
     <h3>패시브 스킬 (1포인트/단계)</h3><div style="display:grid;gap:6px">${Object.entries(PASSIVES).map(([id, s]) => {
      const l = S.passives[id] || 0;
      return `<div class="skill"><div class="ic">${s.icon}</div><div><b>${s.name}</b> <span class="pips">${pips(l, s.max)}</span>
        <div class="muted">현재: ${s.desc(l)}${l < s.max ? `<br>다음: ${s.desc(l + 1)}` : ''}</div></div>
        <button class="btn" data-up="${id}" ${l >= s.max || S.sp < 1 ? 'disabled' : ''}>${l >= s.max ? '최대' : '배우기'}</button></div>`;
    }).join('')}</div>
     <h3>액티브 스킬 (2포인트, 하루 1번)</h3><div style="display:grid;gap:6px">${Object.entries(ACTIVES).map(([id, a]) => `<div class="skill"><div class="ic">${a.icon}</div>
        <div><b>${a.name}</b> <kbd>${a.key}</kbd><div class="muted">${a.desc} · 체력 ${a.stamina}</div></div>
        <button class="btn alt" data-learn="${id}" ${S.actives[id] || S.sp < a.cost ? 'disabled' : ''}>${S.actives[id] ? '습득' : '배우기'}</button></div>`).join('')}</div>
     ${skillBlockHtml(sfState(), { unlock: skillUnlockStatus({ ownedGh2: !!S.owned.gh2, greenhouseSkill: P('greenhouse'), level: S.level, sp: S.sp, learned: sfState().learned }) })}`,
    (el) => {
      el.querySelectorAll('[data-buyland]').forEach((b) => (b.onclick = () => buyExpansion(b.dataset.buyland)));
      bindSmartfarmPanel(el);
      el.querySelectorAll('[data-up]').forEach((b) => (b.onclick = () => {
        const id = b.dataset.up;
        S.sp--; S.passives[id] = (S.passives[id] || 0) + 1;
        if (id === 'stamina') S.stamina = maxStamina();
        if (id === 'storage') toast(`❄️ 저장고 용량이 ${coolerCap()}속이 되었어요 (${storageMult()}배)`);
        updateHud();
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
    `<h2>🎒 가방</h2><h3>씨앗</h3><p>${PLANTABLE.map((k) => `${FLOWERS[k].icon} ${FLOWERS[k].name} ${S.seeds[k] || 0}`).join(' · ')}</p>
     <p>🧪 비료 ${S.fert} · 💧 물 ${S.water}/${maxWater()} · 💐 꽃다발 ${S.bouquets.length}</p>
     <div class="skill"><div class="ic">${TONIC_ICON}</div><div><b>영양제 ${S.tonic || 0}개</b><div class="muted">7번으로 들고 밭 앞에서 사용(Space)하면 숙련 면적만큼 하루가 자라요 (1병). 밭 전체는 꽃 시장 '일꾼' 탭의 영양제 일꾼이 칸마다 1병씩 줘요.</div></div></div>
     <h3>광고</h3><p><label><input type="checkbox" id="removeAds" ${ads.removeAds ? 'checked' : ''}> 광고 제거 구매 (데모 토글: 전면·배너 광고가 사라지고, 보상형 광고는 원할 때만 계속 볼 수 있어요)</label></p>
     <h3>수확한 꽃</h3>${rows.length ? `<table class="inv"><tr><th>꽃</th><th>수량</th><th>선도</th><th>예상가</th></tr>${rows.map(({ sp, q, it }) => `<tr><td>${FLOWERS[sp].icon} ${FLOWERS[sp].name} ${qBadge(q)}</td><td>${it.n}</td><td>${Math.round(it.fresh)}%</td><td>${won(stemPrice(sp, q, it.fresh))}</td></tr>`).join('')}</table>` : '<p class="muted">없음</p>'}
     <h3>기록</h3><p class="muted">수확 ${S.stats.harvested}속 · 판매 ${S.stats.sold}속 · 총수입 ${won(S.stats.earned || 0)}</p>
     <p><button class="btn alt" id="resetBtn">처음부터 다시 하기</button></p>`,
    (el) => {
      el.querySelector('#removeAds').onchange = (e) => { ads.removeAds = e.target.checked; toast(e.target.checked ? '광고 제거가 적용됐어요' : '광고 제거를 해제했어요'); };
      const rb = el.querySelector('#resetBtn');
      rb.onclick = () => {
        if (!rb.dataset.armed) { rb.dataset.armed = '1'; rb.textContent = '정말 지울까요? 한 번 더 누르면 새로 시작'; return; }
        try { localStorage.removeItem(SAVE_KEY); } catch { /* 저장소 없음 */ }
        location.reload();
      };
    },
  );
}

function openHelp() {
  openPanel(`<h2>🌷 꽃길농장 도움말 <small class="muted">v${typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : ''}</small></h2>
  <ul class="help">
    <li><b>이동</b> WASD / 방향키 (모바일: 왼쪽 조이스틱) · <b>카메라</b> 마우스 드래그·휠 (폰: 한 손가락으로 밀어 돌리기, <b>두 손가락을 벌리면 확대 · 모으면 축소</b>), 또는 키보드 <b>, .</b> 돌리기 · <b>- =</b> 멀리/가까이 · <b>PageUp/PageDown</b> 위아래</li>
    <li><b>도구</b> 1 괭이 · 2 씨앗 (<b>2를 한 번 더</b> 누르거나 [ ] · Tab 으로 품종 변경) · 3 물뿌리개 · 4 비료 · 5 전정가위 → <b>Space</b> 로 사용</li>
    <li><b>E</b> 상호작용: 판매대(시세·판매·꽃다발·주문·일꾼) · 저온 저장고 · 집 문 앞(잠자기) · 우물/연못(물 채우기)</li>
    <li><b>📅 출석</b>: 왼쪽 위 출석 버튼으로 현지 날짜마다 한 번 7일 보상을 받아요. 어제 받았으면 다음 날로 이어지고, 하루를 건너뛰면 1일차부터 다시 시작해요.</li>
    <li><b>🌟 오늘의 특별 주문</b>: 꽃 시장 판매대 주문 탭에서 그날의 특별 주문을 납품하면 일반 주문보다 큰 현금과 보석을 조금 받아요. 자정(현지 시각)에 새 주문이 들어와요.</li>
    <li><b>🛍️ 상점</b>: 오른쪽 위에서 씨앗·농자재·시설·꾸미기를 게임 머니 또는 보석으로 사요. 보석으로 씨앗·농자재를 사면 보너스 수량이 붙어요. ←→ 로 상점 탭을 바꿀 수 있어요.</li>
    <li><b>👗 꾸미기</b>: 오른쪽 위 꾸미기에서 주인 캐릭터 이름과 모자·머리·옷·장화·소품을 바꿔요. 보기용이라 농사에는 영향이 없어요. 옷은 상점 꾸미기 탭에서도 살 수 있어요.</li>
    <li><b>🤝 친구 초대</b>: 화면의 친구 초대 버튼에서 내 추천 링크를 보내고, 친구가 Lv.5가 되면 게임 속 선물을 받아요. 평점이나 리뷰와는 관계가 없어요.</li>
    <li><b>🎵 계절 음악</b>: 봄 '새싹 왈츠'(마림바·새소리) · 여름 '햇살 섬'(우쿨렐레·스틸드럼) · 가을 '황금 들판'(기타 아르페지오·플루트) · 겨울 '눈 내리는 온실'(오르골·썰매 방울). 밤에는 같은 곡이 느리고 조용해져요.</li>
    <li><b>M</b> 배경음악 켜기/끄기 (오른쪽 위 🎵 🔊 버튼으로 음악·효과음 따로)</li>
    <li><b>P</b> 저장 · 불러오기 (슬롯 3개, 다른 기기로 옮기는 저장 코드, 농장·캐릭터 이름 바꾸기)</li>
    <li><b>Z X C</b> 액티브 스킬 · <b>K</b> 스킬 · <b>B</b> 가방 · <b>J</b> 작목반 · <b>R</b> 보상 센터 · <b>O</b> 아침 선물 · <b>N</b> 할 일 접기/펴기</li>
    <li><b>F / G</b> 빠른 작업: 저온 저장고 앞에서 F 모두 넣기 · G 모두 꺼내기, 꽃 시장 앞에서 F 가방 꽃 모두 판매</li>
    <li><b>⌨️ 마우스 없이 창 다루기</b>: ↑↓(또는 Tab) 버튼 고르기 · <b>Enter</b>/Space 누르기 · ←→ 탭 바꾸기(시장·상점) · 버튼에 적힌 숫자 키(저장고 1 모두 넣기·2 모두 꺼내기, 시장 판매 1 모두 판매·2 꽃다발 판매) · <b>Esc</b> 닫기. 홈 화면도 ↑↓ + Enter. 저장고 짓기·개간은 마우스 대신 내 앞자리에 Space.</li>
  </ul>
  <h3>절화 재배 요령</h3>
  <ul class="help">
    <li>새싹 → 생장 → <b>봉오리</b> → 만개 → 시듦. 물을 준 날만 자라요.</li>
    <li>절화는 <b>봉오리 단계에서 잘라야</b> 꽃병에서 오래 갑니다. 봉오리 수확 ★★★, 물을 거른 날이 있으면 ★★, 만개 후 수확은 ★.</li>
    <li>봉오리가 되면 다음 날 만개하고, 사흘째에는 시들어요. 타이밍이 중요!</li>
    <li>수확한 꽃은 매일 선도가 떨어져요. <b>저온 저장고</b>에 넣어 두면 천천히 시듭니다. 스킬 창(K)의 <b>저장고 확장</b>을 올리면 지금 용량이 <b>2배, 3배</b>가 돼요.</li>
    <li>계절마다 키울 수 있는 꽃이 달라요. 제철이 아닌 꽃은 <b>온실</b>(온실 관리 스킬)에서 키우면 비싸게 팔 수 있어요.</li>
    <li><b>🔥 중급 모드</b>: 계절마다 세금(소득세 8% + 재산세), 달마다 장비 기름값·전기료, 밤에 고라니·멧돼지 습격(울타리로 막기), 메뚜기 떼·병충해(농약 9번을 들고 사용하면 숙련 면적만큼 치료·예방), 만개 후 하루 빨리 시듦. 돈이 모자라면 빚이 생기고 갚기 전엔 살 수 없어요.</li>
    <li><b>🏠 홈 · 🚪 로그아웃</b>: 오른쪽 위 🚪 로그아웃을 누르면 저장하고 홈 화면으로 가요. 홈에서 이어하기·새로 시작(지금 농장은 슬롯에 남길 수 있어요)·불러오기를 고를 수 있어요.</li>
    <li><b>난이도</b>: 🌱 쉬움(시설값 15%, 고장·세금 없음) · 🔥 중급(시설값 50%) · 🏔️ <b>현실</b>(실제 시세: 비닐하우스 1,800만원, 유리온실 5,000만원, 관리기 350만원, 일꾼 일당 9~15만원, 노후·재해 더 잦음). 수확·판매 단위는 <b>속(10송이)</b>이고 값은 양재 경매가 그대로예요.</li>
    <li><b>🔧 시설관리</b> (중급·현실): 온실·물탱크 펌프·저장고 냉동기·관리기·운반차는 날마다 낡아요(비·눈·태풍엔 온실, 여름엔 냉동기, 많이 쓰면 관리기). 상태 60% 아래면 밤에 <b>고장</b> → 온실 베드 잠김 · 자동 급수 멈춤 · 저장고 꽃이 빨리 시듦 · 관리기 못 씀 · 운반차 절반만. 시장 <b>시설</b> 탭에서 업체 수리, 또는 🔧 수리 일꾼(부품값만)을 고용하세요.</li>
    <li><b>🍙 인력관리</b> (중급·현실): 일꾼마다 기분이 있어 매일 떨어져요(한여름·비·빚이 있으면 더). 기분이 좋으면 일이 빠르고(최대 ×1.5), 바닥이면 그만둬요. 일꾼 탭에서 <b>새참</b>(1명 1만원, 기분 +20)을 내거나 매일 10시 자동으로 내게 하세요.</li>
    <li><b>💰 운영비</b> (중급·현실): 달마다 저장고 전기료, 온실 환기·전기료(겨울엔 난방비 동당 60만원), 장비 기름값·정비비. 계절마다 소득세·재산세.</li>
    <li><b>일꾼</b>: 꽃 시장 '일꾼' 탭에서 물주기·김매기·파종·수확 일꾼을 고용하면 매일 아침 품값을 받고 일해요. 파종 일꾼은 가진 씨앗 중 지금 계절에 맞는 것만 빈 밭에 심고, 온실에서는 계절과 상관없이, 겨울 노지는 비닐 터널이 있을 때만 심어요. 씨앗이 없거나 빈 밭이 없으면 기다려요. 수확 일꾼은 <b>최대 4명</b>까지 함께 일할 수 있고, 같은 밭은 한 명만 맡아요. 고용한 일꾼은 <b>레벨업</b>할 수 있으며, 수확 일꾼은 레벨이 오를수록 더 큰 수레로 한 번에 더 많이 옮겨요.</li>
    <li><b>🌀 태풍 (중급 여름)</b>: 전날 예보가 뜨고 밤에 지나가요. 보강 안 한 온실은 잘 부서지고(안의 꽃 절반 죽음) 문 앞에서 E로 수리해야 다시 써요. 🛍️ 상점 시설에서 온실 보강(방풍망)을 하면 피해가 크게 줄어요.</li>
    <li><b>🏭 저온 저장고 건설</b>: 🛍️ 상점 시설에서 원하는 빈 땅을 골라 새 저장고를 지어요 (1동 +250속, 최대 3동). 어느 저장고에서든 같은 창고를 써요. 스킬 <b>저장고 확장</b>은 이 용량 전체에 2배·3배를 곱해요.</li>
    <li><b>🚜 개간 모드(0)</b>: 개간 스킬 2단계부터 빈 풀밭에 밭을 직접 일궈요(2단계 12칸, 3단계 36칸). 초록 네모가 뜬 자리에서 Space. 관리기가 있으면 관리기가 갈아엎고(체력 2), 없으면 괭이로(체력 8).</li>
    <li><b>관리기(8)</b>: 스킬 '기계 조작'을 배우고 🛍️ 상점 시설에서 관리기를 사면, 서 있는 구역의 시든·언 꽃을 한꺼번에 갈아엎어요. 스킬이 오르면 잡초·개간까지.</li>
    <li><b>잡초</b>: 심어 둔 칸에 매일 잡초가 돋고 옆 칸으로 번져요. 겨울에는 노지·비닐 터널·온실 모두 잡초가 훨씬 덜 나요. 잡초가 있으면 그날 밤 자라지 않으니 <b>호미(6)</b>로 뽑으세요.</li>
    <li><b>겨울</b>: 겨울 밤(가을 마지막 밤 포함)엔 노지 꽃이 얼어요. 🛍️ 상점 시설에서 구역별 <b>비닐 터널</b>을 설치하면 얼지 않고 천천히 자라요. 겨울 잡초는 다른 계절보다 드물어요.</li>
    <li><b>갈대·억새</b>: 가을·겨울에 연못가(갈대)와 바깥 언덕(억새)에서 E로 채취하는 소재예요.</li>
    <li><b>🔔 할 일</b>: 오른쪽 알림 창에 지금 필요한 일이 급한 순서로 떠요. <b>항목을 누르면</b> 해당 칸에 노란 고리가 뜨고 카메라가 비춘 뒤 농부가 가장 가까운 칸 앞까지 걸어가 알맞은 도구를 들어요(물 줄 밭 → 물뿌리개, 봉오리 → 가위, 잡초 → 호미). 시장·저장고·집·우물·물탱크로도 걸어가고, 스킬·시설·일꾼·선물은 바로 창이 열려요. 조이스틱이나 방향키를 움직이면 멈춰요.</li>
    <li><b>🧪 비료 vs ${TONIC_ICON} 영양제</b>: 비료는 4번, 영양제는 7번으로 들고 사용(Space). 비료는 <b>수확량 +2속</b> (흙 위 주황 알갱이), 영양제는 <b>성장 +1일</b> (밭 둘레 연두 빛 고리, 그날 하루). 한 번에 덮는 칸은 스킬을 따라요.</li>
    <li><b>영양제·비료·농약 숙련</b>: 스킬 창(K)에서 올리면 영양제·비료는 <b>1×1 → 1×2 → 2×2 → 3×3</b>, 농약은 <b>2×2 → 3×2 → 3×3 → 4×4</b>로 넓어져요. 도구를 들면 덮일 칸에 색 고리가 보여요. 직접 줄 때는 아이템 <b>1개</b>로 그 면적을 덮고, 일꾼은 칸마다 1개씩 써요. 농약(9)도 들고 사용해요.</li>
    <li><b>운반 도구</b>: 수확한 꽃은 바구니·수레에 담기고 용량이 있어요(화면 아래 🧺 숫자). 가득 차면 팔거나 저장고에 넣고, 🛍️ 상점 시설에서 손수레·카트·전동 운반차로 업그레이드하세요.</li>
    <li><b>물탱크</b>: 온실 옆에 물탱크를 설치하고(농장 확장) 수도 밸브를 E로 열면 온실 베드에 매일 아침 물이 자동으로 들어가요. 탱크는 매일 조금씩, 비 오는 날엔 많이 채워집니다.</li>
    <li><b>농장 확장</b>: 레벨이 오르면 스킬 창(K)에서 땅을 사고 온실을 지어요. 새 땅의 돌·잡초는 괭이로 개간합니다.</li>
    <li><b>저장고 확장</b>: 스킬 창(K)에서 올리면 저온 저장고 용량이 <b>1배 → 2배 → 3배</b>가 돼요. 기본 200속이면 400속, 600속이 되고, 증설·새로 지은 저장고 용량에도 같이 곱해져요.</li>
    <li><b>🏭 최종 스킬 · 꽃길 스마트팜</b>: 유리온실과 온실 관리 2단계, Lv.10, 스킬 포인트 3이 있으면 스킬 창(K)에서 「스마트팜 제작」을 배워요. 6단계로 수경재배·환경 제어실·물고기 양식·문화공간·샵을 짓고, 야외 온실 문 앞에서 <b>E</b>로 별도 내부 맵에 들어갑니다. 학습 도감과 진단 카드로 온도·습도·EC·pH·수질을 익혀요.</li>
    <li><b>들꽃</b>: 농장 둘레 풀밭에 핀 제비꽃·패랭이꽃·구절초 등을 E로 채취해요. 계절마다 다른 꽃이 피고 며칠 뒤 다시 핍니다.</li>
    <li><b>소재</b>: 안개꽃(채움꽃)과 유칼립투스(잎, 여러 번 수확)를 꽃다발에 넣으면 값이 올라요.</li>
    <li>판매가는 매일 바뀌는 <b>양재 화훼공판장 경매 시세</b>를 따라요. 졸업식·어버이날·추석·연말엔 값이 오르고, 한여름엔 내려가요. 한꺼번에 많이 팔면 그날 값이 떨어지니 저온 저장고에 나눠 두세요.</li>
    <li>비 오는 날엔 야외 밭에 물이 저절로. 밤 2시가 넘으면 기절해서 체력이 절반만 회복돼요.</li>
  </ul>
  <p class="muted" style="text-align:center">📖 <a href="guide.html" target="_blank">플레이 가이드</a> · <a href="guides.html" target="_blank">재배 노트</a> · <a href="flowers.html" target="_blank">절화 도감</a> · <a href="about.html" target="_blank">게임 소개</a> · <a href="privacy.html" target="_blank">개인정보처리방침</a> · <a href="terms.html" target="_blank">이용약관</a> · <a href="contact.html" target="_blank">문의</a></p>`);
  if (STEAM) steamHelpLinks($('panelBody'));
}

// ───────────── 파티클 ─────────────
const particles = [];
const pGeo = new THREE.IcosahedronGeometry(0.06, 0);
const sparkMat = new THREE.MeshBasicMaterial({ color: '#E9FFB0' });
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
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt;
    f.sp.position.y += dt * 0.9;
    f.sp.material.opacity = Math.min(1, f.life / 0.6);
    if (f.life <= 0) { scene.remove(f.sp); f.sp.material.map.dispose(); f.sp.material.dispose(); floaters.splice(i, 1); }
  }
  for (let i = auras.length - 1; i >= 0; i--) {
    const a = auras[i];
    a.life -= dt;
    const t = 1 - a.life / 1.6;
    a.m.scale.setScalar(1 + t * 1.6);
    a.m.material.opacity = Math.max(0, 0.9 * (1 - t));
    if (Math.random() < 0.5) {   // 위로 올라가는 반짝이
      const s = new THREE.Mesh(pGeo, sparkMat);
      s.position.set(a.p.x + (Math.random() - 0.5) * 0.9, (a.p.y || 0) + 0.2, a.p.z + (Math.random() - 0.5) * 0.9);
      s.userData.v = new THREE.Vector3(0, 1.2 + Math.random(), 0);
      s.userData.life = 0.9;
      s.userData.float = true;
      scene.add(s); particles.push(s);
    }
    if (a.life <= 0) { scene.remove(a.m); a.m.material.dispose(); auras.splice(i, 1); }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const m = particles[i];
    m.userData.life -= dt;
    if (!m.userData.float) m.userData.v.y -= 9 * dt;
    m.position.addScaledVector(m.userData.v, dt);
    m.scale.setScalar(Math.max(0.01, m.userData.life));
    if (m.userData.life <= 0) { scene.remove(m); particles.splice(i, 1); }
  }
  rainBoost = Math.max(0, rainBoost - dt);
  const raining = S.weather === 'rain' || S.weather === 'typhoon' || rainBoost > 0;
  const storm = S.weather === 'typhoon';
  const snowing = S.weather === 'snow';
  rain.visible = raining || snowing;
  if (rain.visible) {
    rain.material.size = snowing ? 0.16 : 0.09;
    rain.material.color.set(snowing ? '#ffffff' : '#cfe8ff');
    const pos = rainGeo.attributes.position;
    const fall = snowing ? 2 : storm ? 26 : 16;
    for (let i = 0; i < RAIN_N; i++) {
      let y = pos.getY(i) - fall * dt;
      let x = pos.getX(i) + (snowing ? Math.sin(performance.now() / 700 + i) * dt * 0.5 : storm ? dt * 14 : 0);   // 태풍: 비가 옆으로 날림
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
  if (S.weather !== 'sun') tmpC.lerp(new THREE.Color(S.weather === 'typhoon' ? '#5d6670' : '#9aa7b5'), (S.weather === 'typhoon' ? 0.65 : 0.35) * dayAmt);
  if (season() === 3) tmpC.lerp(new THREE.Color('#DCE6EE'), 0.4 * dayAmt);   // 겨울 하늘은 희뿌옇게
  scene.background.copy(tmpC);
  scene.fog.color.copy(tmpC);
  const ang = t * Math.PI * 0.95 + 0.1;
  lights.sun.position.set(player.pos.x + Math.cos(ang) * 40, Math.sin(ang) * 45 + 5, player.pos.z + 18);
  lights.sun.target.position.copy(player.pos);
  lights.sun.intensity = (S.weather === 'sun' ? 2.6 : 1.1) * Math.max(0.05, dayAmt);
  lights.sun.color.copy(new THREE.Color('#FFF4DC')).lerp(new THREE.Color('#FF9E5E'), dusk);
  lights.hemi.intensity = 0.35 + dayAmt * 1.1;
  sfx.setMood(hour >= 19.5 || hour < 6.2 ? 'night' : 'day');
  sfx.setSeason(season());   // 계절마다 다른 배경음악
  sfx.setGround(season() === 3 ? 'snow' : 'grass');
  sfx.setRain(S.weather === 'rain' || S.weather === 'typhoon' || rainBoost > 0);
  renderer.toneMappingExposure = 0.8 + dayAmt * 0.3;
  if (lantern) lantern.intensity = (1 - dayAmt) * 6;
}


// ───────────── 튜토리얼: 따라 하며 배우는 첫날 ─────────────
// 단계마다 할 일을 알려 주고, 해내면 저절로 다음 단계로 (밭 단계는 노란 고리로 위치 표시 · '가기'로 걸어감)
const tut = { on: false, step: 0, base: {}, plot: -1, shownAt: 0 };
const tutPlots = () => S.plots.map((p, i) => [p, i]).filter(([p]) => p.land === 'base' && !plotLocked(p));
const TUT = [
  { title: '🌷 꽃길농장에 오신 걸 환영해요!', text: '첫날 하는 일을 함께 해 봐요. 밭을 갈고 → 씨앗을 심고 → 물을 주고 → 봉오리를 잘라 → 시장에 파는 것까지예요. (언제든 건너뛸 수 있고, 홈 화면에서 다시 볼 수 있어요)', next: true },
  { title: '🚶 움직이기', text: () => (touchUI() ? '왼쪽 아래 <b>조이스틱</b>을 밀어 농부를 움직여 보세요.' : '<b>W A S D</b> 또는 <b>방향키</b>로 농부를 움직여 보세요.'),
    start: () => { tut.base.pos = player.pos.clone(); }, done: () => player.pos.distanceTo(tut.base.pos) > 2.5 },
  { title: '🎥 카메라', text: () => (touchUI() ? '화면 빈 곳을 <b>한 손가락으로 밀면</b> 돌아가고, <b>두 손가락을 벌리거나 모으면</b> 확대·축소돼요.' : '<b>마우스로 끌면</b> 돌아가고 <b>휠</b>로 확대·축소돼요. 키보드는 <b>, .</b> 돌리기 · <b>- =</b> 확대·축소.'), next: true },
  { title: '⛏️ 밭 갈기', text: () => `${toolKey(0)} <b>괭이</b>를 들고, 노란 고리가 뜬 <b>잔디 칸</b> 앞에 서서 ${useKey()}을 눌러 흙으로 갈아요.`,
    start: () => { tut.base.tilled = S.plots.filter((p) => p.tilled).length; selectTool(0); }, ring: () => tutPlots().filter(([p]) => !p.tilled && !p.sp).slice(0, 4),
    done: () => S.plots.filter((p) => p.tilled).length > tut.base.tilled },
  { title: '🌰 씨앗 심기', text: () => `${toolKey(1)} <b>씨앗</b>을 들고 갈아 둔 흙 칸에 ${useKey()}. 2번을 한 번 더 누르면 다른 씨앗으로 바뀌어요. 지금 계절이 제철인 꽃이 잘 자라요.`,
    start: () => selectTool(1), ring: () => tutPlots().filter(([p]) => p.tilled && !p.sp).slice(0, 6),
    done: () => { const i = S.plots.findIndex((p) => p.land === 'base' && p.sp && !p.wilted && p.stage === 0 && !p.watered); if (i >= 0) tut.plot = i; return S.plots.some((p) => p.land === 'base' && p.sp && !p.wilted); } },
  { title: '🚿 물 주기', text: () => `${toolKey(2)} <b>물뿌리개</b>로 방금 심은 칸에 물을 줘요. 꽃은 <b>물을 준 날 밤에만</b> 한 단계씩 자라요. 물통이 비면 우물이나 연못에서 E.`,
    start: () => selectTool(2), ring: () => tutPlots().filter(([p]) => p.sp && !p.wilted && !p.watered && p.stage < 2).slice(0, 6),
    done: () => { const i = S.plots.findIndex((p) => p.land === 'base' && p.sp && !p.wilted && p.watered); if (i >= 0) tut.plot = i; return i >= 0; } },
  { title: '🔔 할 일 목록', text: '오른쪽 위 <b>🔔 할 일</b>에 지금 해야 할 일이 급한 순서로 떠요. 항목을 누르면 그 칸을 보여 주고 농부가 걸어가 알맞은 도구를 들어요.', next: true,
    start: () => { if (alertsCollapsed) setAlertsCollapsed(false); } },
  { title: '⏩ 며칠 뒤…', text: '꽃이 봉오리가 되려면 며칠 동안 물을 주고 잠을 자야 해요. 연습을 위해 물 준 칸 하나를 <b>봉오리</b>까지 키워 둘게요!', next: true,
    leave: () => {
      const p = S.plots[tut.plot] || S.plots.find((q) => q.land === 'base' && q.sp && !q.wilted);
      if (!p) return;
      Object.assign(p, { stage: 2, growth: FLOWERS[p.sp].days, budAge: 0, missed: 0 });
      tut.plot = S.plots.indexOf(p);
      refreshPlot(tut.plot); burst(p, '#FFD23F', 20); sfx.play('bloom');
    } },
  { title: '✂️ 봉오리 수확', text: () => `${toolKey(4)} <b>전정가위</b>로 봉오리를 잘라요. 절화는 <b>봉오리일 때</b> 잘라야 꽃병에서 오래 가서 최상품(★★★)이에요. 하루 지나면 만개해 값이 떨어지고, 더 두면 시들어요.`,
    start: () => { selectTool(4); tut.base.harv = S.stats.harvested; }, ring: () => S.plots.map((p, i) => [p, i]).filter(([p]) => p.sp && !p.wilted && p.stage === 2).slice(0, 4),
    done: () => S.stats.harvested > tut.base.harv },
  { title: '🌸 시장에 팔기', text: () => `수확한 꽃은 가방에 담겨요. <b>꽃 시장</b>(줄무늬 지붕) 앞에서 ${touchUI() ? '<b>E</b> 버튼' : '<b>E</b>'}를 눌러 '판매' 탭에서 팔아요. 값은 매일 바뀌는 경매 시세예요. (시장 앞에서 F를 누르면 가방 꽃을 한 번에 팔아요)`,
    start: () => { tut.base.sold = S.stats.sold; }, spot: () => SPOTS.stall.front, done: () => S.stats.sold > tut.base.sold },
  { title: '❄️ 저온 저장고', text: '가방 속 꽃은 하루에 신선도가 많이 떨어져요. <b>저온 저장고</b>(시장 옆 흰 건물)에 넣어 두면 천천히 시들어서, 값이 오를 때 팔 수 있어요.', next: true, spot: () => nearestCooler(player.pos).front },
  { title: '🏠 잠자기', text: '밤이 되면 <b>집 문 앞</b>에서 E를 눌러 자요. 자는 동안 물 준 꽃이 자라고 다음 날이 돼요. 새벽 2시가 넘도록 안 자면 기절해서 체력이 절반만 차요.', next: true, spot: () => SPOTS.house.door },
  { title: '🎉 튜토리얼 끝!', text: () => `이제 마음껏 농장을 키워 보세요. 씨앗·영양제·시설은 오른쪽 위 <b>🛍️ 상점</b>에서 게임 머니나 보석으로 사요. 레벨이 오르면 <b>스킬(K)</b>에서 밭을 넓히고 온실을 지을 수 있어요. 조작법과 요령은 언제든 <b>도움말(${touchUI() ? '오른쪽 위' : 'H'})</b>에서 볼 수 있어요.`, next: true, last: true },
];
const touchUI = () => matchMedia('(pointer: coarse)').matches;
const toolKey = (i) => (touchUI() ? `아래 도구 칸 ${i + 1}번` : `<b>${i + 1}</b>번`);
const useKey = () => (touchUI() ? '<b>사용</b> 버튼' : '<b>Space</b>');
function startTutorial() {
  tut.on = true; tut.step = 0; tut.plot = -1;
  document.body.classList.add('tut');
  enterTutStep();
}
function startTutorialFromHome() {
  if (!readSave(SAVE_KEY)) { hideHome(); openNameDialog(true); return; }   // 농장이 없으면 이름부터 (시작하면 튜토리얼이 이어짐)
  hideHome();
  startTutorial();
}
function endTutorial(done) {
  tut.on = false;
  S.tutorialDone = true;
  document.body.classList.remove('tut');
  $('coach').hidden = true;
  hlGroup.clear();
  if (done) { toast('🎓 튜토리얼 완료! 즐거운 농사 되세요'); sfx.play('levelup'); }
  saveGame();
  scheduleReviewFlush();
  setTimeout(() => maybePromptCheckin(), 700);
}
function enterTutStep() {
  const st = TUT[tut.step];
  if (!st) { endTutorial(true); return; }
  st.start && st.start();
  tut.shownAt = performance.now();
  renderCoach();
  showTutRings();
}
function nextTutStep() {
  const st = TUT[tut.step];
  st && st.leave && st.leave();
  if (st && st.last) { endTutorial(true); return; }
  tut.step++;
  sfx.play('coin');
  enterTutStep();
}
function showTutRings() {
  const st = TUT[tut.step];
  hlGroup.clear();
  const list = st && st.ring ? st.ring() : [];
  for (const [p] of list) { const m = new THREE.Mesh(hlGeo, hlMat); m.position.set(p.x, (p.y || 0) + 0.16, p.z); hlGroup.add(m); }
  hlUntil = list.length ? performance.now() + 1e9 : 0;
}
function renderCoach() {
  const st = TUT[tut.step], el = $('coach');
  const text = typeof st.text === 'function' ? st.text() : st.text;
  const canGo = (st.ring && st.ring().length) || st.spot;
  el.innerHTML = `<div class="coach-top"><b>${st.title}</b><span class="muted">${tut.step + 1}/${TUT.length}</span></div>
    <div class="coach-text">${text}</div>
    <div class="coach-btns">${canGo ? '<button class="pill" id="coachGo">🚶 가기</button>' : ''}${st.next ? `<button class="btn" id="coachNext">${st.last ? '시작하기' : '다음'} ›</button>` : '<span class="muted coach-wait">해 보면 저절로 넘어가요</span>'}${st.last ? '' : '<button class="pill" id="coachSkip">건너뛰기</button>'}</div>`;
  el.hidden = false;
  el.querySelector('#coachNext')?.addEventListener('click', () => nextTutStep());
  el.querySelector('#coachSkip')?.addEventListener('click', () => endTutorial(false));
  el.querySelector('#coachGo')?.addEventListener('click', () => {
    if (st.spot) { const sp = st.spot(); autoWalk = { to: new THREE.Vector3(sp.x, 0, sp.z), face: null, t: 0, best: Infinity, stuck: 0, side: 0, tries: 0, open: null }; return; }
    const list = st.ring();
    const p = nearestOf(list.map(([q]) => q));
    if (p) autoWalk = { to: new THREE.Vector3(p.x, 0, p.z + 0.95), face: p, t: 0, best: Infinity, stuck: 0, side: 0, tries: 0, open: null };
  });
}
function updateTutorial() {
  if (!tut.on) return;
  const st = TUT[tut.step];
  if (!st) return;
  if (st.done && performance.now() - tut.shownAt > 400 && st.done()) {
    toast(`✅ ${st.title.replace(/^\S+\s/, '')}`);
    nextTutStep();
    return;
  }
  if (st.ring && performance.now() - tut.shownAt > 1500 && Math.floor(performance.now() / 1000) !== tut.ringSec) { tut.ringSec = Math.floor(performance.now() / 1000); showTutRings(); }
}

// Steam(PC) 판: 웹·안드로이드용 문구 대신 PC 앱에 맞는 문구, 광고 버튼 숨김, 웹사이트 링크는 정책 페이지만
function steamTexts() {
  document.body.classList.add('steam');
  $('btnAds').hidden = true;
  const foot = document.querySelector('.home-foot');
  if (foot) foot.innerHTML = `v<span id="homeVer"></span> · ${'저장은 이 컴퓨터에 남아요'}`;
  const links = document.querySelector('.home-links');
  if (links) links.innerHTML = `<a href="privacy.html">${'개인정보처리방침'}</a><a href="terms.html">${'이용약관'}</a>`;
}
function steamHelpLinks(root) {
  const p = [...root.querySelectorAll('p.muted')].pop();
  if (p && p.querySelector('a[href="guide.html"]')) p.innerHTML = `<a href="privacy.html" target="_blank">${'개인정보처리방침'}</a> · <a href="terms.html" target="_blank">${'이용약관'}</a>`;
}

// ───────────── 홈 화면 · 로그아웃 ─────────────
// 처음 켤 때와 로그아웃했을 때 보이는 시작 화면. 뒤에서는 농장이 천천히 돌아감 (시간은 멈춤)
const BOOT_KEY = 'flowerfarm-boot';
const HOME_VIEW = new THREE.Vector3(2, 0.5, -1);
let homeOpen = false;
function setLanding(on) {
  if (STEAM) on = false;
  document.body.classList.toggle('landing', !!on);
  const intro = $('site-intro');
  if (intro) intro.hidden = !on;
}
function showHome(view = 'main') {
  if (!homeOpen) { if (!$('panel').hidden) $('panel').hidden = true; if (building.on) cancelBuild(); if (reclaim.on) toggleReclaim(); }
  homeOpen = true;
  panelOpen = true;
  keys.clear();
  setLanding(true);
  $('hud').hidden = true;
  $('home').hidden = false;
  $('homeVer').textContent = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '';
  const cur = readSave(SAVE_KEY);
  const btn = (id, ic, title, sub, cls = '', dis = false) => `<button class="home-btn ${cls}" id="${id}" ${dis ? 'disabled' : ''}><span class="ic">${ic}</span><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`;
  let html = '';
  if (view === 'main') {
    html = `<div class="home-btns">
      ${cur ? btn('hContinue', '▶️', '이어하기', saveSummary(cur), 'main') : ''}
      ${btn('hNew', '🌱', '새로 시작', '농장·농부 이름과 난이도(쉬움·중급·현실)를 골라요', cur ? '' : 'main')}
      ${btn('hLoad', '📂', '불러오기', '저장 슬롯 1~3 · 다른 기기의 저장 코드')}
      ${btn('hTutorial', '🎓', '튜토리얼', '처음이라면: 따라 하며 배우는 첫날 (언제든 다시 볼 수 있어요)')}
      ${btn('hHelp', '❓', '도움말', '조작법 · 재배 요령 · 난이도')}
      ${STEAM ? btn('hQuit', '🚪', '게임 종료', '저장하고 끝내기') : ''}
    </div>
    <div class="home-lang">🌐 ${Object.entries(LANGS).map(([k, v]) => `<button class="pill${k === lang ? ' on' : ''}" data-lang="${k}">${v}</button>`).join('')}</div>`;
  } else if (view === 'new') {
    html = `<p><b>새 농장을 시작할까요?</b></p>
      <div class="home-warn">지금 농장(${saveSummary(cur)})의 자동 저장이 지워져요. 나중에 다시 하려면 슬롯에 남겨 두세요.</div>
      <div class="home-btns">
        ${[1, 2, 3].map((n) => { const d = readSave(SLOT_KEY(n)); return btn(`hBackup${n}`, '💾', `슬롯 ${n}에 남기고 새로 시작`, d ? `덮어씀: ${saveSummary(d)}` : '빈 슬롯'); }).join('')}
        ${btn('hNewGo', '🌱', '그냥 새로 시작', '지금 농장은 사라져요')}
      </div>
      <button class="btn alt home-back" id="hBack">← 뒤로</button>`;
  } else if (view === 'load') {
    html = `<p><b>불러오기</b></p>
      <div class="home-btns">${[1, 2, 3].map((n) => { const d = readSave(SLOT_KEY(n)); return btn(`hSlot${n}`, String(n), `슬롯 ${n}`, d ? saveSummary(d) : '비어 있음', '', !d); }).join('')}</div>
      <p class="muted" style="margin:12px 0 4px">저장 코드로 불러오기 (다른 기기·브라우저)</p>
      <textarea id="hCode" rows="3" style="width:100%;font-size:11px;font-family:monospace" placeholder="저장 코드를 붙여 넣으세요"></textarea>
      <p style="display:flex;gap:6px;justify-content:center"><button class="btn" id="hCodeGo">코드로 불러오기</button><button class="btn alt" id="hBack">← 뒤로</button></p>
      ${cur ? '<p class="muted">불러오면 지금 자동 저장 칸이 그 농장으로 바뀌어요. 지금 농장은 슬롯에 먼저 저장해 두세요.</p>' : ''}`;
  }
  const body = $('homeBody');
  body.innerHTML = html;
  setTimeout(() => { const f = focusables(body)[0]; if (f) f.focus({ preventScroll: true }); }, 30);   // 키보드: ↑↓ 고르고 Enter
  const on = (id, fn) => { const b = body.querySelector('#' + id); if (b) b.onclick = () => { sfx.play('click'); fn(); }; };
  on('hContinue', () => { hideHome(); welcomeBack(); });
  on('hNew', () => (cur ? showHome('new') : (hideHome(), openNameDialog(true))));
  on('hLoad', () => showHome('load'));
  on('hHelp', () => { $('home').hidden = true; openHelp(); });
  on('hTutorial', () => startTutorialFromHome());
  on('hQuit', () => { saveGame(); window.close(); });
  body.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => { if (b.dataset.lang !== lang) { if (readSave(SAVE_KEY)) saveGame(); setLang(b.dataset.lang); } }));
  on('hBack', () => showHome('main'));
  on('hNewGo', () => startFresh());
  for (const n of [1, 2, 3]) {
    on(`hBackup${n}`, () => { try { localStorage.setItem(SLOT_KEY(n), JSON.stringify(cur)); } catch { /* 저장소 막힘 */ } startFresh(); });
    on(`hSlot${n}`, () => { const d = readSave(SLOT_KEY(n)); if (d) switchTo(d); });
  }
  on('hCodeGo', () => {
    try {
      const d = decodeSave(body.querySelector('#hCode').value);
      if (!d.S || !Array.isArray(d.S.plots)) throw new Error('bad');
      switchTo(d);
    } catch { toast('저장 코드가 올바르지 않아요. 처음부터 끝까지 다 붙여 넣었는지 확인하세요'); sfx.play('error'); }
  });
}
function hideHome() {
  homeOpen = false;
  panelOpen = false;
  cam.focus = null;
  setLanding(false);
  $('home').hidden = true;
  $('hud').hidden = false;
  updateHud();
  scheduleReviewFlush();
}
function welcomeBack() {
  idle.showPending();   // 방치 농장 보고서
  setTimeout(() => toast(`💾 ${S.farmName} · ${S.playerName} 님, 이어서 플레이합니다`), 300);
  setTimeout(() => maybePromptCheckin(), 1100);
}
// 로그아웃: 지금 농장을 저장하고 홈 화면으로 (다른 농장을 불러오거나 새로 시작할 수 있음)
function logout() {
  if (transitioning) return;
  const ok = saveGame();
  if (!$('panel').hidden) { $('panel').hidden = true; ads.banner(false); }
  showHome('main');
  toast(ok ? `🚪 ${S.farmName}을(를) 저장하고 로그아웃했어요` : '🚪 로그아웃했어요 (저장소가 막혀 저장하지 못했어요)');
  sfx.play('close');
}
// 새 농장: 자동 저장을 지우고 새로고침 → 이름·난이도 고르기부터
function startFresh() {
  try { localStorage.removeItem(SAVE_KEY); sessionStorage.setItem(BOOT_KEY, 'new'); } catch { /* 저장소 없음 */ }
  location.reload();
}

// ───────────── 저장 ─────────────
// 자동 저장(잠잘 때 · 20초마다) + 수동 저장 + 슬롯 3개 + 저장 코드(다른 기기로 옮기기)
const SLOT_KEY = (n) => `flowerfarm-slot-${n}`;
const snapshot = () => {
  const sf = sfState();
  if (sf.inside) sf.indoorPos = player.pos.toArray();
  else if (sf.stage >= 1) sf.outdoorPos = player.pos.toArray();
  return { v: 3, S, pos: player.pos.toArray(), savedAt: Date.now() };
};
function saveGame(manual = false) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot()));
    if (manual) { toast(`💾 저장했어요 · ${S.farmName} ${SEASONS[season()]} ${(S.day % DAYS_PER_SEASON) + 1}일`); sfx.play('coin'); }
    return true;
  } catch {
    if (manual) toast('저장하지 못했어요. 브라우저 저장소가 막혀 있어요 (시크릿 창 등) · 저장 코드로 보관하세요');
    return false;
  }
}
function readSave(key) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function applySave(d) {
  const base = freshState();
  // 나중에 추가된 패시브(영양제·비료·농약 숙련 등)는 옛 저장에 키가 없으면 0단계(1×1)로 시작
  S = { ...base, ...d.S, passives: { ...base.passives, ...(d.S.passives || {}) }, tanks: { ...base.tanks, ...(d.S.tanks || {}) } };
  if (d.pos) player.pos.fromArray(d.pos);
  // 저장 이후 새로 생긴 품목 시세 채우기
  S.market = S.market || {};
  ensureMarket(S.market, FLOWER_KEYS, S.day);
  S.fac = S.fac || {}; S.morale = S.morale || {};
  S.workers = migrateHarvestWorkers(migrateWorkers(S.workers));   // 방제·파종·추가 수확 일꾼이 없던 옛 저장은 고용되지 않은 채로 이어짐
  S.workerLevels = migrateWorkerLevels(S.workerLevels);   // 레벨이 없던 옛 저장은 모두 1레벨
  S.checkin = normalizeCheckin(d.S.checkin);
  S.dailySpecial = normalizeDailySpecial(d.S.dailySpecial, localDateKey());
  S.smartfarm = normalizeSmartfarm(d.S.smartfarm);
  S.character = migrateCharacter(d.S.character, characterContext({ ...S, character: d.S.character }, iapCosmeticLedger()));
  S.referral = normalizeReferralSave(d.S.referral);
  if (!DIFF[S.mode]) S.mode = 'easy';   // 난이도가 없는 옛 저장은 쉬움으로
  if (!d.S.econ2) {   // 옛 저장(송이 단위·옛 가격) → 속 단위·현실 가격으로 옮김
    S.gold = Math.round((S.gold || 0) * 10);
    for (const st of [S.bag, S.cooler]) for (const k of Object.keys(st)) { st[k].n = Math.max(1, Math.round(st[k].n / 2)); }
    S.bouquets = (S.bouquets || []).map((v) => v * 10);
    for (const o of S.orders || []) if (o.reward) o.reward *= 10;
    S.econ2 = true;
  }
  // 꽃다발은 1만~5만원 (예전 계산으로 만든 비싼 꽃다발·주문 바로잡기)
  S.bouquets = (S.bouquets || []).map(bouquetValue);
  for (const o of S.orders || []) if (o.type === 'bouquet') o.reward = Math.min(o.reward, 60000);
  syncDiff();
}
function loadGame() {
  const d = readSave(SAVE_KEY);
  if (!d || !d.S) return false;
  try {
    applySave(d);
    return true;
  } catch { return false; }
}
// 다른 저장을 불러올 땐 현재 자동 저장 칸에 옮겨 쓰고 새로고침 (3D 장면을 깨끗하게 다시 만듦)
function switchTo(d) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch { toast('불러오지 못했어요 (저장소 막힘)'); return; }
  try { sessionStorage.setItem(BOOT_KEY, 'play'); } catch { /* 없으면 홈 화면에서 이어하기 */ }
  location.reload();
}
const encodeSave = (d) => btoa(unescape(encodeURIComponent(JSON.stringify(d))));
const decodeSave = (code) => JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
const fmtTime = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const saveSummary = (d) => d && d.S ? `${d.S.farmName || '꽃길농장'} · ${d.S.playerName || '하나'} · ${SEASONS[Math.floor(d.S.day / DAYS_PER_SEASON) % 4]} ${(d.S.day % DAYS_PER_SEASON) + 1}일 · Lv.${d.S.level} · ${won(d.S.gold)}${d.savedAt ? ` · ${fmtTime(d.savedAt)}` : ''}` : '비어 있음';

function openSaveMenu() {
  const cur = readSave(SAVE_KEY);
  openPanel(`<h2>💾 저장 · 불러오기</h2>
    <p>지금 농장: <b>${S.farmName}</b> · 농부 <b>${S.playerName}</b> <button class="pill" id="rename">이름·난이도 바꾸기</button></p>
    <p>난이도: <b>${diff().name}</b> <span class="muted">${diff().desc}</span></p>
    <div class="skill"><div class="ic">💾</div><div><b>자동 저장</b><div class="muted">잠잘 때와 20초마다 자동으로 저장돼요 · 마지막: ${cur && cur.savedAt ? fmtTime(cur.savedAt) : '-'}</div></div><button class="btn" id="saveNow">지금 저장</button></div>
    <h3>저장 슬롯</h3>
    <div style="display:grid;gap:6px">${[1, 2, 3].map((n) => {
      const d = readSave(SLOT_KEY(n));
      return `<div class="skill"><div class="ic">${n}</div><div><b>슬롯 ${n}</b><div class="muted">${saveSummary(d)}</div></div>
        <span style="display:flex;gap:4px;flex-wrap:wrap"><button class="btn" data-slotsave="${n}">여기에 저장</button><button class="btn alt" data-slotload="${n}" ${d ? '' : 'disabled'}>불러오기</button></span></div>`;
    }).join('')}</div>
    <h3>저장 코드 (다른 기기·브라우저로 옮기기)</h3>
    <p class="muted">코드를 복사해 두었다가 다른 기기에서 붙여 넣으면 이어서 할 수 있어요.</p>
    <textarea id="saveCode" rows="3" style="width:100%;font-size:11px;font-family:monospace" placeholder="여기에 저장 코드를 붙여 넣으세요"></textarea>
    <p style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" id="exportCode">코드 만들기 · 복사</button><button class="btn alt" id="importCode">코드로 불러오기</button></p>
    <h3>새 게임 · 로그아웃</h3>
    <p style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn alt" id="newGameBtn">새 농장 시작하기 (자동 저장을 지움 · 슬롯은 그대로)</button><button class="btn alt" id="logoutBtn">🚪 저장하고 로그아웃 (홈 화면)</button></p>`, (el) => {
    el.querySelector('#logoutBtn').onclick = () => logout();
    el.querySelector('#rename').onclick = () => openNameDialog(false);
    el.querySelector('#saveNow').onclick = () => { saveGame(true); openSaveMenu(); };
    el.querySelectorAll('[data-slotsave]').forEach((b) => (b.onclick = () => {
      const n = b.dataset.slotsave;
      if (readSave(SLOT_KEY(n)) && !b.dataset.armed) { b.dataset.armed = '1'; b.textContent = '덮어쓸까요? 한 번 더'; return; }
      try { localStorage.setItem(SLOT_KEY(n), JSON.stringify(snapshot())); toast(`💾 슬롯 ${n}에 저장했어요`); sfx.play('coin'); } catch { toast('저장하지 못했어요 (저장소 막힘) · 저장 코드를 쓰세요'); }
      openSaveMenu();
    }));
    el.querySelectorAll('[data-slotload]').forEach((b) => (b.onclick = () => {
      if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = '지금 진행은 자동 저장돼요 · 한 번 더'; return; }
      saveGame();
      const d = readSave(SLOT_KEY(b.dataset.slotload));
      if (d) switchTo(d);
    }));
    const ta = el.querySelector('#saveCode');
    el.querySelector('#exportCode').onclick = async () => {
      ta.value = encodeSave(snapshot());
      ta.select();
      try { await navigator.clipboard.writeText(ta.value); toast('📋 저장 코드를 복사했어요'); } catch { toast('코드를 선택해 두었어요. 길게 눌러 복사하세요'); }
    };
    el.querySelector('#importCode').onclick = () => {
      try {
        const d = decodeSave(ta.value);
        if (!d.S || !Array.isArray(d.S.plots)) throw new Error('bad');
        saveGame();
        switchTo(d);
      } catch { toast('저장 코드가 올바르지 않아요. 처음부터 끝까지 다 붙여 넣었는지 확인하세요'); sfx.play('error'); }
    };
    const ng = el.querySelector('#newGameBtn');
    ng.onclick = () => {
      if (!ng.dataset.armed) { ng.dataset.armed = '1'; ng.textContent = '정말 새로 시작할까요? 한 번 더 누르세요'; return; }
      startFresh();
    };
  });
}

// 농장 이름 · 캐릭터 이름
let nameLock = false;
function openNameDialog(first) {
  const val = (v) => (first ? '' : v.replace(/"/g, ''));
  openPanel(`<h2>${first ? '🌷 새 농장을 시작해요' : '✏️ 이름 바꾸기'}</h2>
    <form id="nameForm" style="display:grid;gap:10px">
      <label>농장 이름 <input id="farmName" maxlength="12" value="${val(S.farmName)}" placeholder="예: 꽃길농장" autocomplete="off" style="width:100%;font:inherit;padding:6px 10px;border-radius:8px;border:2px solid var(--line)"></label>
      <label>캐릭터 이름 <input id="playerName" maxlength="8" value="${val(S.playerName)}" placeholder="예: 하나" autocomplete="off" style="width:100%;font:inherit;padding:6px 10px;border-radius:8px;border:2px solid var(--line)"></label>
      <fieldset style="border:2px solid var(--line);border-radius:10px;padding:8px 12px"><legend>난이도</legend>
        ${Object.entries(DIFF).map(([k, d]) => `<label style="display:block;margin:2px 0"><input type="radio" name="mode" value="${k}" ${S.mode === k ? 'checked' : ''}> <b>${d.name}</b> — ${d.desc}${first ? ` · 시작 자금 ${won(d.gold)}` : ''}</label>`).join('')}
      </fieldset>
      <p class="muted">농장 이름은 밭 앞 팻말과 화면 왼쪽 위에, 캐릭터 이름은 머리 위에 표시돼요. 나중에 💾 저장 메뉴에서 바꿀 수 있어요.</p>
      <p id="nameHint" class="muted" style="color:var(--pink);margin:0"></p>
      <button class="btn" type="submit" id="nameGo">${first ? '시작하기' : '바꾸기'}</button>
    </form>`, (el) => {
    const f = el.querySelector('#nameForm');
    const fn = el.querySelector('#farmName'), pn = el.querySelector('#playerName'), go = el.querySelector('#nameGo'), hint = el.querySelector('#nameHint');
    nameLock = first;
    $('panelClose').hidden = first;   // 처음엔 ✕로 닫지 않고 이름을 다 적어야 시작
    // 두 칸 모두 빈칸 없이 적어야 시작(바꾸기) 버튼이 눌림
    const filled = (inp) => inp.value.replace(/[<>&"]/g, '').trim().length > 0;
    const check = () => {
      const ok = filled(fn) && filled(pn);
      go.disabled = !ok;
      hint.textContent = ok ? '' : !filled(fn) ? '농장 이름을 적어 주세요' : '캐릭터 이름을 적어 주세요';
      return ok;
    };
    fn.addEventListener('input', check); pn.addEventListener('input', check);
    fn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing && !filled(pn)) { e.preventDefault(); pn.focus(); } });   // 엔터: 다음 칸으로
    check();
    setTimeout(() => fn.focus(), 50);
    f.onsubmit = (e) => {
      e.preventDefault();
      if (e.isComposing || !check()) return;
      nameLock = false;
      $('panelClose').hidden = false;
      const clean = (v, d) => (v || '').replace(/[<>&"]/g, '').trim().slice(0, 12) || d;
      S.farmName = clean(el.querySelector('#farmName').value, '꽃길농장');
      S.playerName = clean(el.querySelector('#playerName').value, '하나');
      const pick = (el.querySelector('input[name=mode]:checked') || {}).value;
      S.mode = DIFF[pick] ? pick : 'easy';
      syncDiff();
      if (first) S.gold = diff().gold;   // 난이도별 시작 자금 (영농 정착 자금)
      if (isNormal() && !S.taxBase) S.taxBase = S.stats.earned || 0;
      setupNameTags();
      saveGame();
      closePanel();
      toast(`🌷 ${S.farmName}의 농부 ${S.playerName} 님, 반가워요!`);
      if (first) { if (!S.tutorialDone) setTimeout(startTutorial, 600); else { firstTips(); setTimeout(() => maybePromptCheckin(), 900); } }
      if (first) setTimeout(() => window.__referral?.tryPending?.(), 700);
    };
  });
}

// 머리 위 이름표 + 밭 앞 팻말 글씨
let nameTag = null, signTag = null;
function textSprite(text, { color = '#3b2f2a', bg = 'rgba(255,248,236,.92)', w = 2.2, font = 52 } = {}) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.font = `bold ${font}px Jua, "Noto Sans KR", sans-serif`;
  const tw = Math.min(500, g.measureText(text).width + 48);
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect((512 - tw) / 2, 20, tw, 88, 44); g.fill(); }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(w, w / 4, 1);
  return sp;
}
function setupNameTags() {
  if (nameTag) farmer.remove(nameTag);
  nameTag = textSprite(S.playerName, { w: 1.6 });
  nameTag.position.set(0, 2.25, 0);
  farmer.add(nameTag);
  if (signTag) scene.remove(signTag);
  signTag = textSprite(`🌷 ${S.farmName}`, { color: '#5E3A1E', bg: 'rgba(240,215,170,.95)', w: 2.6 });
  signTag.position.set(-4.6, heightAt(-4.6, 4.2) + 1.75, 4.2);
  scene.add(signTag);
  $('farmname').textContent = `🌷 ${S.farmName} · ${S.playerName}`;
  document.title = `${S.farmName} · 꽃길농장`;
}

setInterval(() => { if (!homeOpen) saveGame(); }, 20000);   // 홈 화면에 있는 동안엔 저장하지 않음 (첫 화면의 빈 농장이 저장되지 않게)

// ───────────── 메인 루프 ─────────────
const clock = new THREE.Clock();
let hudTimer = 0;

// ───────────── 난이도 바꾸기 (언제든 · 올리거나 내리기) ─────────────
// 진행(돈·꽃·아이템·구매 내역)은 그대로 두고 난이도만 바꿔요. 시작 자금은 새로 시작할 때만 적용돼요.
const DIFF_SHORT = { easy: '쉬움', normal: '중급', hard: '현실' };
const diffName = (k) => (DIFF[k] || DIFF.easy).name;
function updateDiffBtn() {
  const b = $('btnDiff');
  if (b) b.textContent = `${diffName(S.mode).split(' ')[0]} ${DIFF_SHORT[S.mode] || '쉬움'}`;
}
function changeLines(from, to) {
  const up = ['easy', 'normal', 'hard'].indexOf(to) > ['easy', 'normal', 'hard'].indexOf(from);
  const f = DIFF[from], t = DIFF[to];
  const out = [];
  out.push(`🏗️ 시설·장비 가격: 현실가의 ${Math.round(f.price * 100)}% → <b>${Math.round(t.price * 100)}%</b>`);
  out.push(`👩‍🌾 일꾼 품값: 현실 품값의 ${Math.round(f.wage * 100)}% → <b>${Math.round(t.wage * 100)}%</b>`);
  if (to === 'easy') out.push('🕊️ 세금·기름값·야생동물 습격·메뚜기·병충해·태풍·시설 고장·일꾼 기분이 <b>없어져요</b>');
  else if (from === 'easy') out.push(`⚠️ 세금(계절마다 ${Math.round(t.tax * 100)}%)·기름값·야생동물 습격·병충해·태풍·시설 노후·일꾼 기분이 <b>생겨요</b>`);
  else out.push(`⚠️ 세금 ${Math.round(f.tax * 100)}% → <b>${Math.round(t.tax * 100)}%</b> · 시설 노후 ×${f.wear} → <b>×${t.wear}</b> · 재해 확률 ×${f.risk} → <b>×${t.risk}</b>`);
  if (from === 'easy' && to !== 'easy') out.push('🥀 수확 시기를 놓친 꽃은 하루 더 빨리 시들어요');
  if (to === 'easy' && from !== 'easy') out.push('🥀 수확 시기를 놓친 꽃은 하루 더 늦게 시들어요');
  out.push('💰 지금 가진 돈·꽃·씨앗·아이템·산 장식은 <b>그대로</b> 남아요');
  out.push(guideDefaultOn(to) ? '🧭 다음 할 일 안내가 켜져요' : '🧭 다음 할 일 안내는 꺼져요 (원하면 켤 수 있어요)');
  return { up, out };
}
function applyDifficulty(to) {
  if (!DIFF[to] || to === S.mode) return;
  const from = S.mode;
  S.mode = to;
  syncDiff();
  if (isNormal() && !S.taxBase) S.taxBase = S.stats.earned || 0;   // 바꾼 뒤 번 돈부터 세금 계산
  updateDiffBtn();
  saveGame();
  updateHud();
  buildToolbar();
  lastAlertKey = ''; renderAlerts();
  updateGuide(true);
  sfx.play('levelup');
  toast(`🎚️ 난이도를 ${diffName(to)}(으)로 바꿨어요`);
  void from;
}
function openDifficultyMenu() {
  const cur = S.mode in DIFF ? S.mode : 'easy';
  openPanel(`<h2>🎚️ 난이도 바꾸기</h2>
    <p>지금 난이도: <b>${diffName(cur)}</b> <span class="muted">${DIFF[cur].desc}</span></p>
    <p class="muted">언제든 더 어려운 쪽이나 쉬운 쪽으로 바꿀 수 있어요. 바꾸기 전에 무엇이 달라지는지 한 번 더 보여 드려요.</p>
    <div class="diff-list">${Object.entries(DIFF).map(([k, d]) => `<button class="diff-opt${k === cur ? ' on' : ''}" data-diff="${k}" ${k === cur ? 'disabled' : ''}>
        <b>${d.name}${k === cur ? ' <span class="muted">(지금)</span>' : ''}</b><small>${d.desc}</small></button>`).join('')}</div>
    <h3>🧭 다음 할 일 안내</h3>
    <p class="muted">화면 위에 지금 하면 좋은 일을 알려 줘요. 쉬움·중급에선 기본으로 켜져 있고, 현실에선 꺼져 있어요.</p>
    <p><button class="btn ${guideOn() ? '' : 'alt'}" id="guideToggle">안내 ${guideOn() ? '끄기' : '켜기'} (지금 ${guideOn() ? '켜짐' : '꺼짐'})</button></p>`, (el) => {
    el.querySelectorAll('[data-diff]').forEach((b) => (b.onclick = () => confirmDifficulty(b.dataset.diff)));
    el.querySelector('#guideToggle').onclick = () => { setGuidePref(!guideOn()); openDifficultyMenu(); updateGuide(true); };
  });
}
function confirmDifficulty(to) {
  if (!DIFF[to]) return;
  const from = S.mode in DIFF ? S.mode : 'easy';
  const { up, out } = changeLines(from, to);
  openPanel(`<h2>${up ? '⬆️' : '⬇️'} ${diffName(from)} → ${diffName(to)}</h2>
    <ul class="diff-changes">${out.map((l) => `<li>${l}</li>`).join('')}</ul>
    <p style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="diffYes">이 난이도로 바꾸기</button><button class="btn alt" id="diffNo">그만두기</button></p>`, (el) => {
    el.querySelector('#diffYes').onclick = () => { applyDifficulty(to); closePanel(); };
    el.querySelector('#diffNo').onclick = () => openDifficultyMenu();
  });
}

// ───────────── 다음 할 일 안내 (쉬움·중급 기본 켜짐, 현실은 선택) ─────────────
// 지금 농장 상태를 보고 다음에 할 일 하나를 알려 줘요. 쉬움은 자세히, 중급은 짧게.
const GUIDE_KEY = 'flowerfarm-guide-v1';
const guidePref = (() => { try { return JSON.parse(localStorage.getItem(GUIDE_KEY)) || {}; } catch { return {}; } })();
const saveGuidePref = () => { try { localStorage.setItem(GUIDE_KEY, JSON.stringify(guidePref)); } catch { /* 저장소 없음 */ } };
const guideDefaultOn = (mode) => mode !== 'hard';
const guideOn = () => (guidePref.on && S.mode in guidePref.on ? !!guidePref.on[S.mode] : guideDefaultOn(S.mode));
function setGuidePref(v) {
  guidePref.on = { ...(guidePref.on || {}), [S.mode]: !!v };
  saveGuidePref();
}
const gTool = (i) => (touchUI() ? `아래 <b>${i + 1}번 ${TOOLS[i].icon} ${TOOLS[i].name}</b>` : `<b>${i + 1}번 ${TOOLS[i].icon} ${TOOLS[i].name}</b>`);
const gUse = () => (touchUI() ? '오른쪽 아래 <b>사용</b> 버튼을' : '<b>Space</b>를');
const gAct = () => (touchUI() ? '오른쪽 아래 <b>E</b>' : '<b>E</b>');
function computeGuide() {
  const open = S.plots.filter((p) => !plotLocked(p));
  const mine = open.filter((p) => p.sp);
  const valveOpen = (p) => p.gh && S.tanks[p.land] && S.tanks[p.land].open && tankWorks(p.land) && S.tanks[p.land].water >= 1;
  const isBud = (p) => !p.wilted && (p.stage === 2 || (FLOWERS[p.sp].regrow && p.stage >= 2));
  const buds = mine.filter(isBud);
  const bloom = mine.filter((p) => !p.wilted && p.stage === 3 && !FLOWERS[p.sp].regrow);
  const wilted = open.filter((p) => p.wilted);
  const weeds = mine.filter((p) => p.weeds);
  const thirsty = mine.filter((p) => !p.wilted && p.stage < 2 && !p.watered && !valveOpen(p));
  const emptyTilled = open.filter((p) => p.tilled && !p.sp && !p.rough);
  const grass = open.filter((p) => !p.tilled && !p.sp && !p.rough);
  const rough = open.filter((p) => p.rough && !p.sp);
  const seeds = Object.values(S.seeds || {}).reduce((a, b) => a + (b || 0), 0);
  const bag = bagCount(), cooler = storeCount(S.cooler);
  const stall = { spot: () => SPOTS.stall.front };
  if (bag >= bagCap()) return { icon: '🧺', tool: null, go: stall, easy: `가방이 가득 찼어요. <b>꽃 시장</b>(줄무늬 지붕) 앞으로 가서 ${gAct()}를 누르고 '판매' 탭에서 꽃을 파세요.`, normal: '가방 가득 · 시장에서 판매' };
  if (buds.length) return { icon: '✂️', tool: 4, go: { plots: isBud }, easy: `봉오리가 된 꽃이 <b>${buds.length}칸</b> 있어요. ${gTool(4)}를 들고 꽃 앞에 서서 ${gUse()}을 누르면 잘라요. 봉오리일 때가 가장 비싸요 (★★★).`, normal: `봉오리 ${buds.length}칸 · 전정가위(5)로 수확` };
  if (bloom.length) return { icon: '🌸', tool: 4, go: { plots: (p) => !p.wilted && p.stage === 3 && !FLOWERS[p.sp].regrow }, easy: `만개한 꽃이 <b>${bloom.length}칸</b> 있어요. 값이 떨어지기 전에 ${gTool(4)}로 빨리 잘라 주세요.`, normal: `만개 ${bloom.length}칸 · 빨리 수확` };
  if (bag > 0) return { icon: '🌸', tool: null, go: stall, easy: `가방에 수확한 꽃이 <b>${bag}속</b> 있어요. <b>꽃 시장</b>(줄무늬 지붕) 앞에서 ${gAct()}를 누르고 '판매' 탭에서 파세요. 시장 앞에서 ${touchUI() ? '' : '<b>F</b>를 누르면 '}한 번에 팔 수도 있어요.`, normal: `가방 꽃 ${bag} · 시장에서 판매` };
  if (weeds.length) return { icon: '🌿', tool: 5, go: { plots: (p) => p.weeds }, easy: `꽃 사이에 잡초가 <b>${weeds.length}칸</b> 났어요. 잡초가 있으면 꽃이 자라지 않아요. ${gTool(5)}로 뽑아 주세요.`, normal: `잡초 ${weeds.length}칸 · 호미(6)로 뽑기` };
  if (thirsty.length) {
    if (S.water <= 0) return { icon: '🚿', tool: 2, go: { spot: () => ({ x: SPOTS.well.x + 1.4, z: SPOTS.well.z + 1.2 }) }, easy: `물뿌리개가 비었어요. <b>우물</b>이나 연못 앞에서 ${gAct()}를 눌러 물을 채우세요.`, normal: '물통 빔 · 우물에서 채우기' };
    return { icon: '💧', tool: 2, go: { plots: (p) => !p.wilted && p.stage < 2 && !p.watered && !valveOpen(p) }, easy: `물을 안 준 꽃이 <b>${thirsty.length}칸</b> 있어요. ${gTool(2)}로 물을 주세요. 꽃은 물을 준 날 밤에만 자라요.`, normal: `물 줄 꽃 ${thirsty.length}칸 · 물뿌리개(3)` };
  }
  if (wilted.length) return { icon: '🥀', tool: 0, go: { plots: (p) => p.wilted }, easy: `시든 꽃이 <b>${wilted.length}칸</b> 있어요. ${gTool(0)}로 정리하면 다시 심을 수 있어요.`, normal: `시든 꽃 ${wilted.length}칸 · 괭이(1)로 정리` };
  if (emptyTilled.length && seeds <= 0) return { icon: '🌰', tool: null, go: { panel: () => openShop('seeds') }, easy: `빈 밭이 있는데 씨앗이 없어요. 오른쪽 위 <b>🛍️ 상점</b>의 '씨앗' 탭에서 게임 머니나 보석으로 사세요.`, normal: '씨앗 없음 · 상점에서 씨앗 사기' };
  if (emptyTilled.length) return { icon: '🌰', tool: 1, go: { plots: (p) => p.tilled && !p.sp && !p.rough, any: true }, easy: `갈아 둔 빈 밭이 <b>${emptyTilled.length}칸</b> 있어요. ${gTool(1)}을 들고 빈 밭에 ${gUse()} 눌러 심으세요. 씨앗을 든 채 2번을 다시 누르면 다른 씨앗으로 바뀌어요.`, normal: `빈 밭 ${emptyTilled.length}칸 · 씨앗(2) 심기` };
  if (cooler > 0) return { icon: '❄️', tool: null, go: { spot: () => nearestCooler(player.pos).front }, easy: `저온 저장고에 꽃이 <b>${cooler}속</b> 있어요. 시세가 좋을 때 꺼내서 시장에 팔아 보세요.`, normal: `저장고 꽃 ${cooler} · 시세 보고 판매` };
  if (!mine.length && seeds <= 0) return { icon: '🌰', tool: null, go: { panel: () => openShop('seeds') }, easy: `심을 씨앗이 없어요. 오른쪽 위 <b>🛍️ 상점</b>의 '씨앗' 탭에서 게임 머니나 보석으로 사세요.`, normal: '씨앗 없음 · 상점에서 씨앗 사기' };
  if (!mine.length && grass.length) return { icon: '⛏️', tool: 0, go: { plots: (p) => !p.tilled && !p.sp && !p.rough, any: true }, easy: `먼저 밭을 만들어요. ${gTool(0)}를 들고 잔디 칸 앞에 서서 ${gUse()}을 누르면 흙으로 갈려요.`, normal: '잔디 · 괭이(1)로 밭 갈기' };
  if (!mine.length && rough.length) return { icon: '🔨', tool: 0, go: { plots: (p) => p.rough && !p.sp, any: true }, easy: `돌·잡초가 있는 칸은 ${gTool(0)}로 먼저 치워야 밭이 돼요.`, normal: '돌·잡초 · 괭이(1)로 개간' };
  if (S.minutes >= 20 * 60) return { icon: '🌙', tool: null, go: { spot: () => SPOTS.house.door }, easy: `오늘 할 일은 끝났어요. <b>집 문 앞</b>에서 ${gAct()}를 눌러 자면 물 준 꽃이 자라요.`, normal: '할 일 끝 · 집에서 잠자기' };
  return { icon: '🌱', tool: null, go: null, easy: '오늘 돌볼 꽃은 다 챙겼어요. 꽃이 자랄 때까지 기다리거나, 시장 시세를 보고 농장을 둘러보세요. 밤이 되면 집에서 자면 다음 날이 돼요.', normal: '할 일 끝 · 기다리거나 농장 둘러보기' };
}
let lastGuideKey = '';
function updateGuide(force = false) {
  const el = $('guide');
  if (!el) return;
  const show = !homeOpen && !tut.on && guideOn();
  if (!show) { if (!el.hidden) el.hidden = true; lastGuideKey = ''; clearGuideHl(); return; }
  const g = computeGuide();
  const mini = !!guidePref.min;
  const text = S.mode === 'easy' ? g.easy : g.normal;
  const key = [mini, S.mode, text, g.tool, touchUI()].join('|');
  if (!force && key === lastGuideKey && !el.hidden) { applyGuideHl(mini ? null : g.tool); return; }
  lastGuideKey = key;
  el.hidden = false;
  el.classList.toggle('mini', mini);
  if (mini) {
    el.innerHTML = `<button class="guide-mini" id="guideOpen" aria-label="다음 할 일 안내 펼치기">🧭 ${g.icon} 다음 할 일 ▸</button>`;
    el.querySelector('#guideOpen').onclick = () => { guidePref.min = false; saveGuidePref(); updateGuide(true); };
    clearGuideHl();
    return;
  }
  const canGo = !!g.go;
  el.innerHTML = `<div class="guide-top"><b>🧭 다음 할 일</b><span class="guide-btns">${canGo ? '<button class="pill" id="guideGo">🚶 가기</button>' : ''}<button class="pill" id="guideMin" aria-label="안내 접기">－</button></span></div>
    <div class="guide-text"><span class="guide-ic">${g.icon}</span> ${text}</div>`;
  el.querySelector('#guideMin').onclick = () => { guidePref.min = true; saveGuidePref(); updateGuide(true); };
  const go = el.querySelector('#guideGo');
  if (go) go.onclick = () => { goToAlert({ icon: g.icon, go: { ...g.go, tool: g.tool ?? undefined } }); go.blur(); };
  applyGuideHl(g.tool);
}
function clearGuideHl() { document.querySelectorAll('#toolbar .guide-hl').forEach((b) => b.classList.remove('guide-hl')); }
function applyGuideHl(tool) {
  const tb = $('toolbar');
  if (!tb) return;
  [...tb.children].forEach((b, i) => b.classList.toggle('guide-hl', tool !== null && tool !== undefined && i === tool));
}

function loop() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!panelOpen) {
    const m0 = S.minutes;
    S.minutes += (dt * 1200) / DAY_SECONDS;
    if (S.autoSnack && m0 < 600 && S.minutes >= 600) giveSnack(true);   // 오전 10시 새참
    if (S.minutes >= 1560 && !transitioning) { S.minutes = 1560; sleepTransition(true); }
  }
  updatePlayer(dt);
  updateCarrier(dt);
  updateFlyers(dt);
  updateRisks(dt);
  updateWorkers(dt);
  updateTiller(dt);
  updateTanks(dt);
  updateFx(dt);
  updateHighlights();
  updateTutorial();
  updateSky();

  // 카메라 추적
  // 영양제 연출 중엔 자란 밭 전체가 보이게 카메라를 잠시 끌어올림
  if (homeOpen) { cam.yaw += dt * 0.07; cam.focus = { pos: HOME_VIEW, dist: 24, until: Infinity }; }   // 홈 화면: 농장을 천천히 한 바퀴
  if (cam.focus && performance.now() > cam.focus.until) cam.focus = null;
  const focusT = cam.focus ? cam.focus.pos : player.pos.clone().add(new THREE.Vector3(0, 1.0, 0));
  cam.target.lerp(focusT, Math.min(1, dt * (cam.focus ? 3 : 6)));
  cam.shownDist = cam.shownDist ?? cam.dist;
  cam.shownDist += ((cam.focus ? cam.focus.dist : cam.dist) - cam.shownDist) * Math.min(1, dt * 3);
  camera.position.set(
    cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.shownDist,
    cam.target.y + Math.sin(cam.pitch) * cam.shownDist,
    cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.shownDist,
  );
  camera.lookAt(cam.target);

  // 커서 · 프롬프트
  updateReclaim(dt);
  updateBuild();
  const ti = building.on || (reclaim.on && !reclaim.onPlot) ? -1 : targetPlot();
  const careInfo = syncCarePreview(ti);
  cursor.visible = ti >= 0 && !panelOpen;
  if (ti >= 0) {
    const p = S.plots[ti];
    cursor.position.set(p.x, p.y + 0.12, p.z);
    cursor.material.color.set(plotLocked(p) ? '#ff8080' : p.sp && p.stage === 2 ? '#FFD23F' : '#ffffff');
  }
  const spot = building.on || (reclaim.on && !reclaim.onPlot) ? null : nearestSpot();
  let label = building.on ? building.label : reclaim.on && !reclaim.onPlot ? reclaim.label : spot?.label;
  updateModeBar();
  if (!label && ti >= 0) {
    const p = S.plots[ti];
    if (plotLocked(p)) label = lockedText(p);
    else if (p.rough) label = `${p.rough === 'Weeds' ? '🌾 잡초' : '⚫ 돌'} · 괭이(1)로 개간`;
    else if (p.sp) {
      const f = FLOWERS[p.sp];
      const st = p.wilted ? (p.frozen ? '얼어 버림 ❄️' : '시듦 🥀') : f.regrow ? ['새싹', '자라는 중', '✂️ 수확 적기!', '무성함 (수확 ★★)'][p.stage] : ['새싹', '생장 중', '봉오리 ✂️ 수확 적기!', '만개 (빨리 수확!)'][p.stage];
      label = `${f.icon} ${f.name} · ${st}${p.stage < 2 ? ` · ${Math.floor(p.growth)}/${f.days}일` : ''}${p.watered ? ' · 💧' : p.stage < 2 ? ' · 물 필요' : ''}${p.sick ? ' · 🦠 병충해! 농약(9)' : ''}${p.weeds ? ' · 🌿 잡초! 호미(6)' : ''}${p.fert ? ' · 🧪 비료(수확 +2속)' : ''}${p.tonicDay === S.day ? ` · ${TONIC_TXT} 영양제(성장 +1일)` : ''}`;
    } else label = p.tilled ? '빈 밭 · 씨앗(2)을 심을 수 있어요' : '잔디 · 괭이(1)로 갈기';
    if (careInfo) label += careInfo.n ? ` · 한 번에 ${careInfo.shape.cols}×${careInfo.shape.rows}칸 · 이번에 ${careInfo.n}칸 (1개)` : ` · 한 번에 ${careInfo.shape.cols}×${careInfo.shape.rows}칸`;
  }
  $('prompt').hidden = !label || panelOpen;
  if (label) $('prompt').textContent = label;

  // 풍경 애니메이션
  const a = world.animated;
  if (a.blades) a.blades.rotation.z += dt * 0.6;
  for (const c of a.clouds) { c.position.x += dt * 0.8; if (c.position.x > 100) c.position.x = -100; }
  const tt = performance.now() / 1000;
  plotVis.forEach((v, i) => {
    if (v.tonic) v.tonic.material.opacity = 0.45 + Math.sin(tt * 3) * 0.25;
    if (!v.plant) return;
    v.plant.rotation.z = Math.sin(tt * 1.6 + i) * 0.03;
    if (v.pop > 0) {   // 영양제: 쑥 커졌다가 돌아오는 '뿅' 연출
      v.pop = Math.max(0, v.pop - dt / 0.9);
      const k = 1 + Math.sin((1 - v.pop) * Math.PI) * 0.4;
      v.plant.scale.set(v.baseScale.x * k, v.baseScale.y * k, v.baseScale.z * k);
    }
  });

  hudTimer -= dt;
  if (hudTimer <= 0) {
    const today = localDateKey();
    if (today !== lastLocalDate) { lastLocalDate = today; syncRetention(); maybePromptCheckin(); }
    updateHud(); renderAlerts(); updateGuide(); hudTimer = 0.25;
  }
  if (sfInside() && indoorView) {
    indoorView.animate(tt);
    indoorView.refresh(S.smartfarm);
    renderer.render(indoorView.scene, camera);
  } else renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// 디버그/테스트용 훅
window.__farm = { scene, refreshGhDamage, prowl: () => { prowlT = 0; }, sfx, world, afterMorning, refreshFences, refreshWorkers, workerVis, farmerObj: () => farmer, get S() { return S; }, sleep, player, cam, openMarket, openSkills, castActive, rebuildAllPlots, refreshPlot, useTool, selectTool, selectTonic, selectSpray, applyCare, careAim, giveSnack, repairFacility, facilitiesNight, refreshFacVis, computeAlerts, diff, refreshLand, hideHome, closePanel, endTutorial };

init();

// 📸 농장 자랑하기: 💾 저장 창에 버튼을 넣고 스냅샷 카드를 만듦 (src/snapshot.js)
setupSnapshot({
  renderer, scene, camera,
  toast,
  getInfo: () => ({
    farmName: S.farmName,
    date: `${SEASONS[season()]} ${(S.day % DAYS_PER_SEASON) + 1}일`,
    difficulty: diff().name,
    level: S.level,
    money: won(S.gold),
    harvested: `${(S.stats.harvested || 0).toLocaleString('ko-KR')}속`,
    fields: `${S.plots.filter((p) => landOwned(p.land) && !p.rough && !(p.land === 'gh1' && p.ghIndex >= gh1Beds())).length}칸`,
  }),
});
// 📸 내 농장 자랑하기: 전경 사진을 찍어 링크로 공유 (src/farmShare.js). PR #32 옷차림은 getState 안에서만 읽음
setupFarmShare({
  renderer, scene, camera, cam, overviewPos: HOME_VIEW, toast,
  getState: () => S,
});
setupReferral({
  getState: () => S,
  toast, save: () => saveGame(), updateHud: () => updateHud(),
  refreshLook: () => refreshFarmerLook(),
  openPanel: (h, a) => openPanel(h, a), closePanel: () => closePanel(),
  grantGems: (n) => iap.grantGems(n),
  busy: () => panelOpen || homeOpen || transitioning || sleeping || nameLock || tut.on,
  naming: () => nameLock,
});

// ───────────── 인앱 상점 (구글 플레이 결제 · 안드로이드 앱에서만 구매) ─────────────
const decorView = createDecorView(scene, heightAt);
let shopOpen = false;
const iap = createIAP({
  // 스타터 팩의 씨앗·영양제는 지금 농장에 지급하고 바로 저장
  grantGoods: ({ seeds, tonic, cosmetics }) => {
    for (const [k, n] of Object.entries(seeds || {})) S.seeds[k] = (S.seeds[k] || 0) + n;
    if (tonic) S.tonic = (S.tonic || 0) + tonic;
    if (cosmetics?.length) S.character = grantPack(S.character, cosmetics);
    try { buildToolbar(); } catch { /* 아직 준비 전 */ }
    try { refreshFarmerLook(); } catch { /* 아직 준비 전 */ }
    saveGame();
  },
  onChange: () => {
    refreshShopDecor();
    if (shopOpen && !$('panel').hidden && $('panelBody').querySelector('.shop')) renderShop();
  },
  notify: (m) => toast(m),
});
function refreshShopDecor() {
  try { decorView.refresh(iap.decorList(), (id) => iap.isActive(id)); } catch (e) { console.warn('decor', e); }
}
let shopTab = 'seeds';
function gemContext() {
  const ctx = freshGemContext();
  ctx.gold = S.gold;
  ctx.gems = iap.gems;
  ctx.seeds = { ...(S.seeds || {}) };
  ctx.tonic = S.tonic || 0;
  ctx.fert = S.fert || 0;
  ctx.pesticide = S.pesticide || 0;
  ctx.level = S.level;
  ctx.owned = { ...(S.owned || {}) };
  ctx.carrier = S.carrier;
  ctx.tiller = !!S.tiller;
  ctx.machinery = P('machinery');
  ctx.coolers = (S.coolers || []).length;
  ctx.vinyl = { ...(S.vinyl || {}) };
  ctx.fences = { ...(S.fences || {}) };
  ctx.ghReinforced = { ...(S.ghReinforced || {}) };
  ctx.customCount = customCount();
  ctx.customPerimeter = customPerimeter();
  ctx.decor = Object.fromEntries(iap.decorList().map((id) => [id, true]));
  ctx.season = season();
  ctx.harvested = (S.stats && S.stats.harvested) || 0;
  ctx.sold = (S.stats && S.stats.sold) || 0;
  ctx.cosmetics = iap.cosmeticMap ? iap.cosmeticMap() : {};
  ctx.characterOwned = { ...((S.character && S.character.owned) || {}) };
  ctx.playerName = S.playerName || '하나';
  return ctx;
}
function copyShopEconomy(after) {
  S.gold = after.gold;
  S.seeds = after.seeds;
  S.tonic = after.tonic || 0;
  S.fert = after.fert || 0;
  S.pesticide = after.pesticide || 0;
  S.owned = after.owned;
  S.carrier = after.carrier;
  S.tiller = !!after.tiller;
  S.vinyl = after.vinyl;
  S.fences = after.fences;
  S.ghReinforced = after.ghReinforced;
}
function refreshShopGrant(kind) {
  if (kind === 'land') { addXp(30); rebuildAllPlots(); refreshLand(); refreshTanks(); }
  else if (kind === 'carrier') setupCarrier();
  else if (kind === 'vinyl') rebuildAllPlots();
  else if (kind === 'fence') refreshFences();
  else if (kind === 'reinf') refreshGhDamage();
  buildToolbar();
  updateHud();
  saveGame();
}
function tryShopBuy(spec, currency, packN) {
  const ctx = gemContext();
  const result = purchase(ctx, spec, currency, packN);
  if (!result.ok) { toast(result.reason); sfx.play('error'); return false; }
  if (result.pending === 'place') {
    building.payGems = currency === 'gems' ? result.gems : 0;
    shopOpen = false;
    closePanel();
    startBuild();
    toast(result.message);
    return false;
  }
  if (result.grant.kind === 'decor' && iap.hasDecor(result.grant.id)) {
    toast('이미 가지고 있는 장식이에요');
    sfx.play('error');
    return false;
  }
  if (result.grant.kind === 'cosmetic') {
    const bought = buyCosmetic(S.character, result.grant.id, iap.gems, lookCtx());
    if (!bought.ok) { toast(bought.reason); sfx.play('error'); return false; }
    if (currency === 'gems' && !iap.spend(result.gems)) { toast(result.reason); sfx.play('error'); return false; }
    iap.addCosmetic(result.grant.id);
    S.character = bought.character;
    refreshFarmerLook();
    refreshShopGrant(result.grant.kind);
    toast(bought.message);
    sfx.play('coin');
    return true;
  }
  if (currency === 'gems' && !iap.spend(result.gems)) { toast(result.reason); sfx.play('error'); return false; }
  if (result.grant.kind === 'decor' && !iap.addDecor(result.grant.id)) {
    if (currency === 'gems') iap.refund(result.gems);
    sfx.play('error');
    return false;
  }
  const after = applyGrant(ctx, result);
  copyShopEconomy(after);
  if (result.grant.kind === 'seed') {
    const i = FLOWER_KEYS.indexOf(result.grant.id);
    if (i >= 0) S.seedIdx = i;
  }
  refreshShopGrant(result.grant.kind);
  toast(result.message);
  const big = result.grant.kind === 'land' || result.grant.kind === 'carrier' || result.grant.kind === 'tiller';
  sfx.play(big ? 'cash' : 'coin');
  if (big) setTimeout(() => sfx.play('levelup'), 250);
  return true;
}
function renderShop() {
  openPanel(shopHtml(iap, gemContext(), shopTab), (el) => bindShop(el, iap, {
    reopen: renderShop,
    notify: (m) => toast(m),
    onTab: (tab) => { shopTab = tab; renderShop(); },
    onBuy: (spec, currency, packN) => { if (tryShopBuy(spec, currency, packN) && shopOpen) renderShop(); },
    onLook: () => openCustomize(),
    onWear: (id) => { wearCosmetic(id); renderShop(); },
  }));
  shopOpen = true;
}
function openShop(tab) {
  if (typeof tab === 'string') shopTab = tab;
  renderShop();
}
$('panelClose').addEventListener('click', () => { shopOpen = false; });
{
  const st = document.createElement('style');
  st.textContent = SHOP_CSS + CHAR_CSS;
  document.head.appendChild(st);
}
function iapCosmeticLedger() {
  try { return iap.cosmeticMap(); } catch { return {}; }
}
function lookCtx() {
  S.character = syncPlayUnlocks(S.character, characterContext(S, iapCosmeticLedger()));
  return characterContext(S, iapCosmeticLedger());
}
function refreshFarmerLook() {
  if (!farmer) return;
  S.character = migrateCharacter(S.character, lookCtx());
  applyFarmerLook(farmer, lookOf(S.character));
}
let lookPreview = null;
let lookSlot = 'hat';
function disposeLookPreview() {
  if (!lookPreview) return;
  try { lookPreview.dispose(); } catch { /* 미리보기 정리 */ }
  lookPreview = null;
}
function wearCosmetic(id) {
  const r = equipItem(S.character, id, lookCtx());
  if (!r.ok) { toast(r.reason); sfx.play('error'); return false; }
  S.character = r.character;
  refreshFarmerLook();
  setupNameTags();
  saveGame();
  return true;
}
function openCustomize(slot) {
  if (typeof slot === 'string') lookSlot = slot;
  shopOpen = false;
  disposeLookPreview();
  const ctx = lookCtx();
  openPanel(customizeHtml({ playerName: S.playerName, character: S.character }, ctx, lookSlot), (el) => {
    bindCustomize(el, {
      onSlot: (next) => openCustomize(next),
      onEquip: (id) => { if (wearCosmetic(id)) openCustomize(); },
      onUnequip: (slotId) => {
        const r = unequipSlot(S.character, slotId, lookCtx());
        if (!r.ok) { toast(r.reason); return; }
        S.character = r.character;
        refreshFarmerLook();
        saveGame();
        openCustomize();
      },
      onBuy: (id) => {
        if (tryShopBuy(`cosmetic:${id}`, 'gems')) openCustomize();
      },
      onName: (raw) => {
        const clean = (raw || '').replace(/[<>&"]/g, '').trim().slice(0, 8) || '하나';
        S.playerName = clean;
        setupNameTags();
        saveGame();
        toast(`이름을 ${withJosa(clean, 'ro')} 바꿨어요`);
      },
      onShop: () => openShop('decor'),
      onReset: () => {
        S.character = migrateCharacter({ equipped: { ...DEFAULT_LOOK }, owned: S.character.owned }, lookCtx());
        refreshFarmerLook();
        saveGame();
        openCustomize();
      },
      onPreview: (canvas) => {
        if (!canvas) return;
        lookPreview = createLookPreview(canvas, farmer);
        lookPreview.setLook(lookOf(S.character));
        lookPreview.resize();
      },
    });
  });
}
iap.init();
refreshFarmerLook();
