// 풍경: 지형, 하늘, 조명, Blender 에셋 배치, 충돌체, 상호작용 구역
import * as THREE from 'three';

export const FIELD = { cols: 6, rows: 4, gap: 1.3, x: -3.25, z: 0.5 };
export const GREENHOUSE = { x: -14, z: -5 };
export const GREENHOUSE2 = { x: 20, z: 8 };
// 온실 물탱크 자리 (온실 옆)
export const TANKS = { gh1: { x: -18.4, z: -2.5, gh: 'gh1' }, gh2: { x: 24.4, z: 10.5, gh: 'gh2' } };
// 사서 넓히는 땅 (밭 한 칸 간격 1.3m)
export const LAND = {
  north: { name: '북쪽 밭', x: -3.25, z: -8.4, cols: 6, rows: 3 },
  south: { name: '남쪽 밭', x: -1.0, z: 10.5, cols: 6, rows: 3 },
  east: { name: '동쪽 언덕 밭', x: 17.5, z: -5.5, cols: 4, rows: 4 },
};
// 온실 재배 베드 (온실 중심 기준) — 2줄 × 5칸
export const PATHS = [[[0, 6], [9, 7.2], [13.5, 2.5], [12.8, -8.5]], [[-4.5, 3], [-10, 0], [-14, 0.2]]];
export const GH_BEDS = [2.0, 0.8, -0.4, -1.6, -2.8].flatMap((z) => [-1.6, 1.6].map((x) => ({ x, z })));
export const SPOTS = {
  house: { x: 12, z: -12, door: new THREE.Vector3(12.8, 0, -9.3) },
  stall: { x: 9, z: 5, front: new THREE.Vector3(9, 0, 6.4) },
  cooler: { x: 14, z: 0, front: new THREE.Vector3(14, 0, 1.6) },
  well: { x: -6, z: 7 },
  windmill: { x: 22, z: -24 },
  pond: { x: -9, z: 16, r: 4.5 },
};

// 언덕: 가운데 농장(반경 30)은 평지, 바깥으로 갈수록 솟음
export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const t = Math.min(Math.max((r - 30) / 25, 0), 1);
  const s = t * t * (3 - 2 * t);
  const n =
    Math.sin(x * 0.11) * Math.cos(z * 0.09) * 3 +
    Math.sin(x * 0.23 + z * 0.17) * 1.5 +
    Math.cos(z * 0.31 - x * 0.07) * 0.8;
  return s * (8 + n * 2.2);
}

function buildTerrain() {
  const size = 200, seg = 110;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let y = heightAt(x, z);
    const dp = Math.hypot(x - SPOTS.pond.x, z - SPOTS.pond.z);
    if (dp < SPOTS.pond.r + 1) y -= Math.max(0, 1 - dp / (SPOTS.pond.r + 1)) * 1.2;
    pos.setY(i, y);
  }
  const g = geo.toNonIndexed();
  const p2 = g.attributes.position;
  const colors = [];
  const c = new THREE.Color();
  const grassA = new THREE.Color('#8CC56A'), grassB = new THREE.Color('#86BF64'), hill = new THREE.Color('#5E9A4C');
  const sand = new THREE.Color('#D9C18F');
  for (let i = 0; i < p2.count; i += 3) {
    let y = 0, x = 0, z = 0;
    for (let k = 0; k < 3; k++) { y += p2.getY(i + k); x += p2.getX(i + k); z += p2.getZ(i + k); }
    y /= 3; x /= 3; z /= 3;
    const h = Math.min(y / 10, 1);
    c.copy(Math.random() < 0.5 ? grassA : grassB).lerp(hill, h);
    const dp = Math.hypot(x - SPOTS.pond.x, z - SPOTS.pond.z);
    if (dp < SPOTS.pond.r + 1.2 && dp > SPOTS.pond.r - 0.6) c.copy(sand);
    for (let k = 0; k < 3; k++) colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.userData.baseColors = Float32Array.from(colors);   // 계절 색 바꿀 때 기준
  mesh.receiveShadow = true;
  return mesh;
}

function pathStrip(points, width, color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color });
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len + width), mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI;
    m.position.set((a[0] + b[0]) / 2, 0.015 + i * 0.001, (a[1] + b[1]) / 2);
    m.receiveShadow = true;
    group.add(m);
  }
  // 디딤돌
  const stone = new THREE.MeshLambertMaterial({ color: '#B9AE97', flatShading: true });
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0.7; t < len; t += 1.6) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 6), stone);
      s.position.set(a[0] + ((b[0] - a[0]) * t) / len + (Math.random() - 0.5) * 0.4, 0.03, a[1] + ((b[1] - a[1]) * t) / len + (Math.random() - 0.5) * 0.4);
      s.rotation.y = Math.random() * 3;
      s.receiveShadow = true;
      group.add(s);
    }
  }
  return group;
}

export function buildWorld(scene, assets) {
  const colliders = []; // {x, z, hw, hd} 축정렬 상자 또는 {x, z, r} 원
  const animated = { blades: null, clouds: [], water: null, lamps: [], terrain: null, pads: [], wildDecor: [], ptt: [] };
  const add = (name, x, z, rotY = 0, scale = 1) => {
    const src = assets.env.getObjectByName(name);
    if (!src) console.warn('모델 없음:', name);
    const o = src ? src.clone(true) : new THREE.Group();
    o.position.set(x, heightAt(x, z), z);
    o.rotation.y = rotY;
    o.scale.setScalar(scale);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(o);
    return o;
  };

  animated.terrain = buildTerrain();
  scene.add(animated.terrain);

  // 연못
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(SPOTS.pond.r, 24),
    new THREE.MeshPhongMaterial({ color: '#5FB3D9', transparent: true, opacity: 0.85, shininess: 90 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(SPOTS.pond.x, -0.25, SPOTS.pond.z);
  scene.add(water);
  animated.water = water;
  colliders.push({ x: SPOTS.pond.x, z: SPOTS.pond.z, r: SPOTS.pond.r - 0.3 });
  const padMat = new THREE.MeshLambertMaterial({ color: '#4E9A44', flatShading: true });
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * 6.28, rr = Math.random() * (SPOTS.pond.r - 1);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.03, 7), padMat);
    pad.position.set(SPOTS.pond.x + Math.cos(a) * rr, -0.22, SPOTS.pond.z + Math.sin(a) * rr);
    scene.add(pad);
    animated.pads.push(pad);
    if (i % 2 === 0) {
      const lotus = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshLambertMaterial({ color: '#FF9EC2', flatShading: true }));
      lotus.position.copy(pad.position).y += 0.08;
      scene.add(lotus);
      animated.pads.push(lotus);
    }
  }

  // 길: 밭 ↔ 판매대 ↔ 집, 밭 ↔ 온실
  for (const pts of PATHS) scene.add(pathStrip(pts, pts === PATHS[0] ? 1.6 : 1.4, '#D9C7A0'));

  // 건물 (Blender 모델)
  add('Greenhouse', GREENHOUSE.x, GREENHOUSE.z);
  colliders.push(...greenhouseColliders(GREENHOUSE.x, GREENHOUSE.z));

  add('House', SPOTS.house.x, SPOTS.house.z);
  colliders.push({ x: SPOTS.house.x, z: SPOTS.house.z, hw: 2.6, hd: 2.1 });
  add('Stall', SPOTS.stall.x, SPOTS.stall.z);
  colliders.push({ x: SPOTS.stall.x, z: SPOTS.stall.z, hw: 1.45, hd: 0.65 });
  add('Bouquet', SPOTS.stall.x + 0.9, SPOTS.stall.z + 0.1).position.y = 0.98;
  add('Cooler', SPOTS.cooler.x, SPOTS.cooler.z);
  colliders.push({ x: SPOTS.cooler.x, z: SPOTS.cooler.z, hw: 1.15, hd: 0.95 });
  add('Well', SPOTS.well.x, SPOTS.well.z);
  colliders.push({ x: SPOTS.well.x, z: SPOTS.well.z, r: 0.8 });
  const mill = add('Windmill', SPOTS.windmill.x, SPOTS.windmill.z, -0.5);
  animated.blades = mill.getObjectByName('WindmillBlades');
  colliders.push({ x: SPOTS.windmill.x, z: SPOTS.windmill.z, r: 1.5 });
  add('Sign', -4.6, 4.2, 0.3);
  add('WateringCan', -5.2, 6.1, 1.2);

  // 밭 울타리 (뒤쪽 · 양옆)
  const fx0 = FIELD.x - 1.0, fx1 = FIELD.x + (FIELD.cols - 1) * FIELD.gap + 1.0;
  const fz0 = FIELD.z - 1.0;
  for (let x = fx0 + 1; x < fx1; x += 2) add('Fence', x, fz0);
  for (let z = fz0 + 1; z < FIELD.z + (FIELD.rows - 1) * FIELD.gap; z += 2) {
    add('Fence', fx0, z, Math.PI / 2);
    add('Fence', fx1, z, Math.PI / 2);
  }

  // 나무 · 덤불 · 바위: 농장 바깥 고리에 흩뿌림
  const rand = mulberry(7);
  const keepOut = [
    [0, 2, 8], [GREENHOUSE.x, GREENHOUSE.z, 6], [SPOTS.house.x, SPOTS.house.z, 5], [SPOTS.stall.x, SPOTS.stall.z, 4],
    [SPOTS.cooler.x, SPOTS.cooler.z, 3], [SPOTS.well.x, SPOTS.well.z, 2.5], [SPOTS.windmill.x, SPOTS.windmill.z, 4],
    [SPOTS.pond.x, SPOTS.pond.z, 6.5], [9, 7.2, 2.5], [13.5, 2.5, 2], [-10, 0, 2],
    [GREENHOUSE2.x, GREENHOUSE2.z, 6.5],
    ...Object.values(LAND).map((l) => [l.x + ((l.cols - 1) * 1.3) / 2, l.z + ((l.rows - 1) * 1.3) / 2, Math.max(l.cols, l.rows) * 0.95 + 1.5]),
  ];
  const free = (x, z) => keepOut.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r);
  // ── ProcThreeTree(MIT) 로 만든 나무·꽃 (public/models/plants.glb). 계절마다 모습(변형)을 바꿈 ──
  // 낙엽수: 봄·여름 초록 → 가을 단풍 → 겨울 앙상한 가지(잎 숨김). 벚나무는 봄 꽃, 여름·가을엔 느티나무 잎으로
  const LIGHT = typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700);   // 폰·태블릿
  const PTT_NEAR = ['zelkova', 'zelkova', 'cherry', 'cherry', 'maple', 'ginkgo'];
  const PTT_KINDS = {
    zelkova: { v: ['PTT_Zelkova', 'PTT_Zelkova', 'PTT_Zelkova_autumn', 'PTT_Zelkova!bare'], scale: 0.7 },
    cherry: { v: ['PTT_Cherry', 'PTT_Zelkova', 'PTT_Zelkova_autumn', 'PTT_Cherry!bare'], scale: 0.72 },
    maple: { v: ['PTT_Maple', 'PTT_Maple', 'PTT_Maple_autumn', 'PTT_Maple!bare'], scale: 0.8 },
    ginkgo: { v: ['PTT_Ginkgo', 'PTT_Ginkgo', 'PTT_Ginkgo_autumn', 'PTT_Ginkgo!bare'], scale: 0.75 },
    pine: { v: ['PTT_Pine', 'PTT_Pine', 'PTT_Pine', 'PTT_Pine'], scale: 0.8 },
    tulip: { v: ['PTT_Tulip'] }, dandelion: { v: ['PTT_Dandelion'] }, sunflower: { v: ['PTT_Sunflower'] }, cosmos: { v: ['PTT_Cosmos'] },
    gerbera: { v: ['PTT_Gerbera'] }, rose: { v: ['PTT_Rose'] }, reed: { v: ['PTT_Reed'] }, silvergrass: { v: ['PTT_SilverGrass'] },
  };
  const isLeaf = (m) => m.isMesh && /^ptt_leaf_/.test(m.material.name || '');
  function pttClone(spec) {
    const [name, flag] = spec.split('!');
    const src = assets.plants.getObjectByName(name);
    if (!src) return new THREE.Group();
    const o = src.clone(true);
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.receiveShadow = true;
      m.castShadow = !isLeaf(m);           // 잎 카드는 그림자를 네모로 만들어서 줄기만 그림자
      if (flag === 'bare' && isLeaf(m)) m.visible = false;
    });
    return o;
  }
  function placePTT(kind, x, z, rot, s, seasons = null) {
    const k = PTT_KINDS[kind];
    const g = new THREE.Group();
    const cache = {};
    const variants = [0, 1, 2, 3].map((i) => { const spec = k.v[Math.min(i, k.v.length - 1)]; return (cache[spec] ||= g.add(pttClone(spec)).children.at(-1)); });
    for (const o of new Set(variants)) o.visible = false;
    variants[0].visible = !seasons || !!seasons[0];
    g.position.set(x, heightAt(x, z), z);
    g.rotation.y = rot;
    g.scale.setScalar(s * (k.scale || 1));
    scene.add(g);
    animated.ptt.push({ g, variants, seasons });
    return g;
  }
  for (let i = 0; i < 140; i++) {
    const a = rand() * Math.PI * 2;
    const r = 14 + rand() * 70;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z)) continue;
    const kind = r > 34 ? (rand() < 0.65 ? 'Pine' : 'Tree') : rand() < 0.55 ? 'Tree' : rand() < 0.6 ? 'Bush' : 'Rock';
    const s = 0.8 + rand() * 0.6;
    // 새 나무는 무거우니 폰에서는 농장 가까운 나무(r ≤ 34)만, 먼 언덕은 예전 가벼운 나무로
    if ((kind === 'Tree' || kind === 'Pine') && assets.plants && (!LIGHT || r <= 34)) placePTT(kind === 'Pine' ? 'pine' : PTT_NEAR[Math.floor(rand() * PTT_NEAR.length)], x, z, rand() * 6.28, s);
    else add(kind, x, z, rand() * 6.28, s);
    if (kind === 'Tree' || kind === 'Pine') colliders.push({ x, z, r: 0.35 * s });
    else if (kind === 'Rock') colliders.push({ x, z, r: 0.6 * s });
  }
  // 들꽃
  const wild = ['#FFFFFF', '#FFD23F', '#C9A3FF', '#FF9EC2'].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  const wildGeo = new THREE.IcosahedronGeometry(0.06, 0);
  for (let i = 0; i < 260; i++) {
    const a = rand() * 6.28, r = 9 + rand() * 30;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z)) continue;
    const m = new THREE.Mesh(wildGeo, wild[i % 4]);
    animated.wildDecor.push(m);
    m.position.set(x, heightAt(x, z) + 0.08, z);
    scene.add(m);
  }

  // ProcThreeTree 꽃 무리 (계절마다 피는 꽃이 다름): [이름, 개수, 퍼짐, 봄·여름·가을·겨울]
  if (assets.plants) {
    const fr = mulberry(77);
    const patch = (name, x, z, n, spread, seasons, scale = 1) => {
      for (let k = 0; k < n; k++) {
        const px = x + (fr() - 0.5) * spread, pz = z + (fr() - 0.5) * spread;
        placePTT(name, px, pz, fr() * 6.28, scale * (0.85 + fr() * 0.3), seasons);
      }
    };
    const ring = (n, r0, r1, fn) => { for (let i = 0, tries = 0; i < n && tries < n * 40; tries++) { const a = fr() * 6.28, r = r0 + fr() * (r1 - r0), x = Math.cos(a) * r, z = Math.sin(a) * r; if (!free(x, z)) continue; fn(x, z); i++; } };
    const SPRING = [1, 0, 0, 0], SUMMER = [0, 1, 0, 0], AUTUMN = [0, 0, 1, 0], WARM = [1, 1, 1, 0], LATE = [0, 1, 1, 0], COLD = [0, 0, 1, 1], ALL = [1, 1, 1, 1];
    ring(10, 9, 18, (x, z) => patch('tulip', x, z, 1, 0, SPRING, 1.4));
    ring(LIGHT ? 3 : 6, 9, 22, (x, z) => patch('dandelion', x, z, 1, 0, SPRING, 1.6));
    for (let k = 0; k < 7; k++) placePTT('sunflower', 4 + k * 1.1, -15.2 + (k % 2) * 0.5, k, 1.0, LATE);            // 집 뒤 해바라기 줄
    for (let k = 0; k < 9; k++) { const t = k / 8, x = 0.8 + t * 7.4, z = 7.5 + t * 1.2; placePTT('cosmos', x, z + 1.3, k, 0.9, AUTUMN); }   // 시장 가는 길가 코스모스
    for (const [x, z] of [[7.2, 6.8], [10.8, 6.8]]) placePTT('gerbera', x, z, 0, 1.1, SUMMER);                     // 시장 앞 거베라 화분 자리
    for (const [x, z] of [[9.6, -9.2], [15.2, -9.2], [10.2, -8.4]]) placePTT('rose', x, z, x, 1.3, WARM);          // 집 앞 장미
    for (let k = 0; k < 7; k++) { const a = 0.3 + k * 0.85, r = SPOTS.pond.r + 0.6; placePTT('reed', SPOTS.pond.x + Math.cos(a) * r, SPOTS.pond.z + Math.sin(a) * r, k, 0.9, ALL); }
    ring(9, 26, 34, (x, z) => patch('silvergrass', x, z, 2, 1.6, COLD, 0.9));
  }

  // 들꽃 채취 자리: 농장 둘레 풀밭에 고정 배치 (계절마다 다른 꽃이 핌)
  const wildSpots = [];
  const wr = mulberry(21);
  for (let tries = 0; wildSpots.length < 16 && tries < 400; tries++) {
    const a = wr() * Math.PI * 2, r = 9 + wr() * 20;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z) || wildSpots.some((w) => Math.hypot(w.x - x, w.z - z) < 4)) continue;
    wildSpots.push({ x, z, y: heightAt(x, z), kind: 'meadow' });
  }
  // 연못가 갈대 4곳, 바깥 언덕 억새 5곳
  for (let k = 0; k < 4; k++) {
    const a = 0.6 + k * 1.35, r = SPOTS.pond.r + 0.9;
    const x = SPOTS.pond.x + Math.cos(a) * r, z = SPOTS.pond.z + Math.sin(a) * r;
    wildSpots.push({ x, z, y: heightAt(x, z), kind: 'pond' });
  }
  for (let k = 0, tries = 0; k < 5 && tries < 200; tries++) {
    const a = wr() * Math.PI * 2, r = 27 + wr() * 6;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z) || wildSpots.some((w) => Math.hypot(w.x - x, w.z - z) < 5)) continue;
    wildSpots.push({ x, z, y: heightAt(x, z), kind: 'hill' });
    k++;
  }

  // 구름
  for (let i = 0; i < 9; i++) {
    const c = add('Cloud', -80 + rand() * 160, -70 + rand() * 120, rand() * 3, 1 + rand() * 1.2);
    c.position.y = 22 + rand() * 10;
    c.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    animated.clouds.push(c);
  }

  return { colliders, animated, wildSpots, add };
}

export function greenhouseColliders(gx, gz) {
  return [
    { x: gx - 3.05, z: gz, hw: 0.15, hd: 4.1 }, { x: gx + 3.05, z: gz, hw: 0.15, hd: 4.1 },
    { x: gx, z: gz - 4.05, hw: 3.1, hd: 0.15 },
    { x: gx - 2.0, z: gz + 4.05, hw: 1.15, hd: 0.15 }, { x: gx + 2.0, z: gz + 4.05, hw: 1.15, hd: 0.15 },
    { x: gx - 1.6, z: gz - 0.4, hw: 0.72, hd: 3.2 }, { x: gx + 1.6, z: gz - 0.4, hw: 0.72, hd: 3.2 },
  ];
}

export function setupLights(scene) {
  const hemi = new THREE.HemisphereLight('#DDF1FF', '#7A9A55', 1.4);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF4DC', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera;
  s.left = -28; s.right = 28; s.top = 28; s.bottom = -28; s.near = 1; s.far = 120;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  return { hemi, sun };
}

export function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────── 계절 풍경 ─────────────
// 봄: 기본 · 여름: 짙은 녹음 · 가을: 단풍과 누런 풀 · 겨울: 눈 덮인 땅·나무·지붕, 얼어붙은 연못
const SNOW = new THREE.Color('#F3F6F8');
const MAT_SEASON = {
  foliage:  [null, '#4E9440', '#E0823A', '#EEF2F4'],
  foliage2: [null, '#6AAE48', '#E9B44C', '#E4EBEE'],
  pine:     [null, null, null, '#7FA894'],
  roof:     [null, null, null, '#EEE6E4'],
  roof_teal: [null, null, null, '#E6EEEE'],
  berry:    [null, null, '#C0392B', '#D9546E'],
  weed:     [null, null, '#B59B4A', '#DCE3DC'],
  weed2:    [null, null, '#C9A94E', '#E6ECE6'],
};
export function applySeason(scene, assets, animated, season) {
  // 지형: 정점 색을 계절 색으로 섞기 (언덕일수록 눈이 두껍게)
  const t = animated.terrain;
  if (t) {
    const base = t.userData.baseColors, col = t.geometry.attributes.color, pos = t.geometry.attributes.position;
    const c = new THREE.Color();
    const tint = [null, new THREE.Color('#5E9E46'), new THREE.Color('#BDAF5C'), SNOW][season];
    const amt = [0, 0.22, 0.42, 0.88][season];
    for (let i = 0; i < col.count; i += 3) {
      c.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]);
      if (tint) {
        const y = pos.getY(i);
        const k = season === 3 ? Math.min(1, amt + y * 0.02 + ((i * 7919) % 13) / 130) : amt * (0.8 + ((i * 7919) % 11) / 50);
        c.lerp(tint, k);
      }
      for (let j = 0; j < 3; j++) col.setXYZ(i + j, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }
  // Blender 에셋 재질: 이름으로 찾아 계절 색으로 (처음 색은 userData 에 보관)
  const seen = new Set();
  const visit = (o) => o.traverse((m) => {
    if (!m.isMesh) return;
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      if (seen.has(mat)) continue;
      seen.add(mat);
      const key = mat.name && mat.name.replace(/\.\d+$/, '');
      const table = MAT_SEASON[key];
      if (!table) continue;
      if (!mat.userData.base) mat.userData.base = mat.color.clone();
      const target = table[season];
      mat.color.copy(mat.userData.base);
      if (target) mat.color.lerp(new THREE.Color(target), season === 3 ? 0.85 : 0.75);
    }
  });
  visit(scene);
  if (assets) { visit(assets.env); visit(assets.flowers); }
  // 연못: 겨울엔 얼음
  if (animated.water) {
    animated.water.material.color.set(season === 3 ? '#D6EAF5' : '#5FB3D9');
    animated.water.material.opacity = season === 3 ? 0.97 : 0.85;
    animated.water.material.shininess = season === 3 ? 140 : 90;
  }
  for (const p of animated.pads) p.visible = season !== 3;
  for (const w of animated.wildDecor) w.visible = season !== 3;
  // ProcThreeTree 나무·꽃: 계절 모습으로 바꾸기
  for (const t of animated.ptt) {
    for (const o of new Set(t.variants)) o.visible = false;
    t.variants[season].visible = !t.seasons || !!t.seasons[season];
  }
}
