// 꽃길농장 홍보 영상 — 화풍: 동양풍 맑은 3D (고명도·저채도 파스텔, 무광, 부드러운 확산광, 바닥 약한 반사, 정면 군상)
// window.__render(t) 로 t초 장면을 그대로 그림 (프레임 캡처용, 시간에 따라 결정적)
import '../../src/fonts.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const DUR = 21;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const BG = new THREE.Color('#DDE7EE');
scene.background = BG;
scene.fog = new THREE.Fog(BG, 14, 38);
const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 200);

// 빛: 하늘 확산광 + 앞 위에서 부드러운 해
scene.add(new THREE.HemisphereLight('#F6F9FF', '#C6D2DC', 1.7));
const sun = new THREE.DirectionalLight('#FFF4E8', 1.5);
sun.position.set(4, 9, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 6;
sun.shadow.camera.left = -10; sun.shadow.camera.right = 10; sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
scene.add(sun);
const fill = new THREE.DirectionalLight('#DCE8FF', 0.5); fill.position.set(-6, 4, 3); scene.add(fill);

// 바닥: 아주 옅은 반사 (반사판 위에 반투명 판)
const mirror = new Reflector(new THREE.PlaneGeometry(200, 200), { textureWidth: 1024, textureHeight: 576, color: '#B9C6D1' });
mirror.rotation.x = -Math.PI / 2;
scene.add(mirror);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#E4ECF1', roughness: 1, transparent: true, opacity: 0.86 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = 0.003; floor.receiveShadow = true;
scene.add(floor);

// 파스텔·무광으로 다시 칠하기 (눈·머리카락처럼 어두운 색은 조금만 밝힘)
const PALETTE = ['#F4F1EA', '#BFD3E3', '#9FC9C2', '#E9A89A', '#C2B6D1'];   // 달빛 흰색 · 안개 파랑 · 청록 · 옅은 주사 · 회보라
function pastel(root) {
  const done = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const src = o.material;
    if (!done.has(src)) {
      const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, transparent: src.transparent, opacity: src.opacity });
      const c = src.color.clone(); const hsl = {}; c.getHSL(hsl);
      if (hsl.l < 0.18) c.setHSL(hsl.h, hsl.s * 0.4, 0.22);                    // 눈·먹색은 짙은 회청
      else c.setHSL(hsl.h, Math.min(hsl.s, 0.6) * 0.55, 0.52 + hsl.l * 0.36);  // 고명도·저채도
      m.color = c;
      done.set(src, m);
    }
    o.material = done.get(src);
  });
}

const loader = new GLTFLoader();
const load = (n) => new Promise((res, rej) => loader.load(`/models/${n}.glb`, res, undefined, rej));
const CAST = ['water', 'weed', 'harvest', null, 'tonic', 'fert', 'repair'];   // 가운데(null)가 농부 하나
const people = [];
let field, gh, petals;

function joints(o) {
  const f = (n) => { let r = null; o.traverse((c) => { if (!r && (c.name === n || c.name.endsWith('_' + n))) r = c; }); return r; };
  return { L: f('LegL'), R: f('LegR'), AL: f('ArmL'), AR: f('ArmR'), B: f('Body'), H: f('Head') };
}

async function build() {
  const [farmerG, flowersG, envG] = await Promise.all([load('farmer'), load('flowers'), load('environment')]);
  for (const id of CAST) {
    const src = id ? farmerG.scene.getObjectByName(`Worker_${id}`) : farmerG.scene.getObjectByName('Farmer');
    const o = src.clone(true);
    o.traverse((c) => { if (c.name === 'Basket' || c.name === 'Shears') c.visible = false; });
    pastel(o);
    scene.add(o);
    people.push({ o, j: joints(o), base: o.scale.x });
  }
  // 꽃밭: 연한 흙두둑 위에 봉오리·만개 꽃
  field = new THREE.Group();
  const bedMat = new THREE.MeshStandardMaterial({ color: '#C9B096', roughness: 1 });
  const beds = [];
  const kinds = ['rose', 'tulip', 'lily', 'carnation', 'lisianthus', 'gypsophila', 'gerbera'];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
    const x = -5.2 + c * 1.3, z = -1.5 - r * 1.35;
    beds.push([x, z]);
    const k = kinds[(r * 3 + c) % kinds.length];
    const fl = flowersG.scene.getObjectByName(`${k}_${(r + c) % 3 === 0 ? 3 : 2}`);
    if (fl) { const f = fl.clone(true); f.position.set(x, 0.08, z); f.rotation.y = (r * 7 + c) * 0.7; field.add(f); }
  }
  pastel(field);
  for (const [x, z] of beds) {   // 흙두둑은 파스텔 처리 뒤에 따뜻한 옅은 흙빛으로
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.1), bedMat);
    bed.position.set(x, 0.04, z); bed.receiveShadow = true; field.add(bed);
  }
  scene.add(field);
  gh = envG.scene.getObjectByName('Greenhouse').clone(true);
  pastel(gh);
  gh.traverse((o) => { if (o.isMesh && o.material.transparent) { o.material.opacity = 0.35; o.material.depthWrite = false; } });
  gh.position.set(3.5, 0, -12); gh.rotation.y = -0.35; scene.add(gh);
  // 흩날리는 꽃잎 (옅은 주사·달빛 흰색)
  petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.04), new THREE.MeshStandardMaterial({ color: '#F1C7BE', roughness: 1, side: THREE.DoubleSide }), 90);
  scene.add(petals);
}

// 걷기·서기 자세
function pose(p, walk, phase) {
  const s = Math.sin(phase) * 0.5 * walk;
  if (p.j.L) { p.j.L.rotation.x = s; p.j.R.rotation.x = -s; }
  if (p.j.AL) { p.j.AL.rotation.x = -s * 0.8; p.j.AR.rotation.x = s * 0.8; }
  if (p.j.B) p.j.B.position.y = 0.78 + Math.abs(Math.cos(phase)) * 0.025 * walk;
}
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const fadeIn = (t, a, b) => ease((t - a) / (b - a));
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);

function render(t) {
  const ov = (id, o) => { document.getElementById(id).style.opacity = o; };
  // ── 컷 1 (0–7.5초): 일곱 명이 정면을 보고 나란히 천천히 걸어옴 · 제목 ──
  // ── 컷 2 (7.5–14.5초): 꽃밭 사이에 선 군상, 카메라가 옆으로 흐름 · 자막 ──
  // ── 컷 3 (14.5–21초): 유리온실 앞 정면 군상, 천천히 다가가며 끝 화면 ──
  const shot = t < 7.5 ? 1 : t < 14.5 ? 2 : 3;
  field.visible = shot === 2;
  gh.visible = shot !== 1;
  people.forEach((p, i) => {
    const x = (i - 3) * 1.05;
    let z = 0, walk = 0, yaw = 0;
    if (shot === 1) { z = -3.8 + t * 0.5; walk = 1; }
    else if (shot === 2) { const row = i % 2; z = -1.5 - row * 1.35 + 0.68; walk = 0; yaw = 0; p.o.position.x = -4.6 + i * 1.5; }
    else { z = -4.2 + Math.min(t - 14.5, 3.5) * 0.35; walk = t - 14.5 < 3.5 ? 1 : 0; }
    if (shot !== 2) p.o.position.x = x;
    p.o.position.z = z; p.o.position.y = 0;
    p.o.rotation.set(0, yaw, 0);
    pose(p, walk, t * 4.2 + i * 0.9);
    if (shot === 2) {   // 꽃을 살피는 손짓: 차례로 팔을 들어 올림
      const k = Math.max(0, Math.sin(t * 1.6 - i * 0.8));
      if (p.j.AR) p.j.AR.rotation.x = -k * 1.1;
      if (p.j.H) p.j.H.rotation.x = 0.18 * k;
    } else if (p.j.H) p.j.H.rotation.x = 0;
  });
  // 카메라: 눈높이 정면 (컷 2만 옆으로 흐름)
  if (shot === 1) { camera.position.set(0, 1.0, 8.4 - t * 0.1); camera.lookAt(0, 1.32, -2); }
  else if (shot === 2) { const u = (t - 7.5) / 7; camera.position.set(-3.2 + u * 6.4, 2.5, 5.2); camera.lookAt(-1.0 + u * 2.6, 0.55, -2.6); }
  else { const u = ease((t - 14.5) / 6.5); camera.position.set(0, 1.0, 7.6 - u * 1.3); camera.lookAt(0, 1.62, -4); }
  // 꽃잎
  for (let k = 0; k < petals.count; k++) {
    const sx = Math.sin(k * 12.9898) * 43758.5453, r = sx - Math.floor(sx);
    const sy = Math.sin(k * 78.233) * 12345.678, r2 = sy - Math.floor(sy);
    const fall = (t * (0.25 + r2 * 0.25) + r * 3) % 3;
    v.set(-6 + r * 12 + Math.sin(t * 0.7 + k) * 0.4, 3 - fall, camera.position.z - 2 - r2 * 9);
    q.setFromEuler(new THREE.Euler(t * (1 + r) + k, t * 0.7 + k * 2, 0));
    m4.compose(v, q, sc); petals.setMatrixAt(k, m4);
  }
  petals.instanceMatrix.needsUpdate = true;
  // 글자 · 장면 전환
  ov('title', shot === 1 ? fadeIn(t, 2.2, 3.6) * (1 - fadeIn(t, 6.4, 7.3)) : 0);
  const sub = document.getElementById('sub');
  sub.innerHTML = '봉오리일 때 잘라, 꽃 경매로 팝니다<small>사계절 · 온실 · 일꾼 여섯 명과 함께</small>';
  ov('sub', shot === 2 ? fadeIn(t, 8.6, 9.8) * (1 - fadeIn(t, 13.4, 14.3)) : 0);
  ov('end', shot === 3 ? fadeIn(t, 17.2, 18.6) : 0);
  const fade = Math.max(1 - fadeIn(t, 0, 0.9), 1 - Math.abs(t - 7.5) / 0.45, 1 - Math.abs(t - 14.5) / 0.45, 0);
  ov('fade', Math.max(0, Math.min(1, fade)));
  renderer.render(scene, camera);
}

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
resize();
build().then(() => {
  window.__render = render;
  window.__duration = DUR;
  window.__ready = true;
  if (!location.search.includes('capture')) {   // 미리보기: 실시간 재생
    const t0 = performance.now();
    const loop = () => { render(((performance.now() - t0) / 1000) % DUR); requestAnimationFrame(loop); };
    loop();
  }
});
