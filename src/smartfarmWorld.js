// 스마트팜 야외 건물 + 별도 내부 Three.js 장면
import * as THREE from 'three';
import { HYDRO_CROPS } from './smartfarm.js';

export const SMARTFARM_SITE = { x: -22, z: -16, door: { x: -22, z: -10.2 } };
export const INDOOR = {
  spawn: { x: 0, z: 8.2 },
  exit: { x: 0, z: 10.2 },
  hydro: { x: -8.2, z: -2.2 },
  control: { x: 0, z: -7.4 },
  aqua: { x: -8.2, z: 4.2 },
  culture: { x: 8.2, z: -1.4 },
  shop: { x: 8.2, z: 5.6 },
  bounds: { x: 13.2, z: 11.2 },
};

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, color, x, y, z, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function buildOutdoorSmartfarm() {
  const g = new THREE.Group();
  g.name = 'SmartfarmOutdoor';
  const glass = new THREE.MeshLambertMaterial({ color: '#7EC8E3', transparent: true, opacity: 0.38, flatShading: true, depthWrite: false });
  const frame = mat('#F4F7FA');
  const floor = box(12.4, 0.18, 9.2, '#CDB892', 0, 0.09, 0);
  g.add(floor);
  g.add(box(12.1, 0.28, 8.9, '#E8EEF2', 0, 0.32, 0));
  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 4.4, 8.8), glass);
  body.position.set(0, 2.5, 0);
  g.add(body);
  for (const [x, z] of [[-5.9, -4.3], [5.9, -4.3], [-5.9, 4.3], [5.9, 4.3], [-5.9, 0], [5.9, 0], [0, -4.3]]) {
    g.add(box(0.28, 4.8, 0.28, '#F4F7FA', x, 2.5, z));
  }
  g.add(box(12.2, 0.22, 0.22, '#F4F7FA', 0, 4.85, 4.3));
  g.add(box(12.2, 0.22, 0.22, '#F4F7FA', 0, 4.85, -4.3));
  const roofL = box(6.6, 0.16, 9.2, '#D7EEF6', -3.1, 5.55, 0);
  roofL.rotation.z = 0.38;
  const roofR = box(6.6, 0.16, 9.2, '#D7EEF6', 3.1, 5.55, 0);
  roofR.rotation.z = -0.38;
  g.add(roofL, roofR);
  g.add(box(0.28, 0.28, 9.3, '#F4F7FA', 0, 6.55, 0));
  g.add(box(1.8, 2.6, 0.16, '#8B5A2B', 0, 1.3, 4.45));
  const led = new THREE.PointLight('#C9A6FF', 0, 16, 1.6);
  led.position.set(0, 3.4, 0);
  g.add(led);
  g.userData.led = led;
  const sign = box(3.2, 0.7, 0.12, '#5E8C61', 0, 3.3, 4.55);
  g.add(sign);
  g.userData.frame = frame;
  return g;
}

export function outdoorColliders() {
  const { x, z } = SMARTFARM_SITE;
  return [
    { x: x - 5.9, z, hw: 0.2, hd: 4.5 },
    { x: x + 5.9, z, hw: 0.2, hd: 4.5 },
    { x, z: z - 4.5, hw: 6.1, hd: 0.2 },
    { x: x - 3.6, z: z + 4.5, hw: 2.3, hd: 0.2 },
    { x: x + 3.6, z: z + 4.5, hw: 2.3, hd: 0.2 },
  ];
}

function plantMesh(crop, ready) {
  const g = new THREE.Group();
  const col = crop === 'strawberry' ? '#E23B4A' : crop === 'basil' ? '#3E8F4A' : crop === 'herb' ? '#6AAA4A' : '#7BC96F';
  g.add(cyl(0.08, 0.1, ready ? 0.55 : 0.28, col, 0, ready ? 0.4 : 0.26, 0, 6));
  if (ready) {
    const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(crop === 'strawberry' ? '#E23B4A' : '#F2E27A'));
    bloom.position.y = 0.72;
    g.add(bloom);
  }
  return g;
}

function fishMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'sturgeon') {
    g.add(box(0.9, 0.22, 0.28, '#6B7280', 0, 0, 0));
    g.add(box(0.22, 0.16, 0.08, '#4B5563', 0.5, 0, 0));
  } else {
    const colors = ['#FF8A3D', '#3DB8FF', '#FFD23F', '#FF6BA8'];
    g.add(box(0.38, 0.16, 0.14, colors[Math.floor(Math.random() * colors.length)], 0, 0, 0));
    g.add(box(0.12, 0.12, 0.04, '#ffffff', -0.22, 0, 0));
  }
  return g;
}

export function buildIndoorScene(sf) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#E7F3EA');
  scene.fog = new THREE.Fog('#E7F3EA', 28, 52);
  const hemi = new THREE.HemisphereLight('#F4FFF6', '#8AA87A', 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF6E0', 1.35);
  sun.position.set(6, 14, 8);
  sun.castShadow = true;
  scene.add(sun);
  const led = new THREE.PointLight(sf?.env?.ledColor === 'bloom' ? '#FF8AD4' : '#B388FF', 1.4, 22, 1.4);
  led.position.set(-6, 4.2, -2);
  scene.add(led);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 24), mat('#E8D7B8'));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 20), mat('#D9C7A0'));
  path.rotation.x = -Math.PI / 2;
  path.position.y = 0.01;
  scene.add(path);

  const wallH = 4.2;
  scene.add(box(28, wallH, 0.3, '#F4F7F2', 0, wallH / 2, -11.6));
  scene.add(box(28, wallH, 0.3, '#F4F7F2', 0, wallH / 2, 11.6));
  scene.add(box(0.3, wallH, 24, '#F4F7F2', -13.6, wallH / 2, 0));
  scene.add(box(0.3, wallH, 24, '#F4F7F2', 13.6, wallH / 2, 0));
  scene.add(box(2.2, 2.8, 0.18, '#8B5A2B', 0, 1.4, 11.45));

  const colliders = [
    { x: 0, z: -11.6, hw: 14, hd: 0.25 },
    { x: -7.6, z: 11.6, hw: 6.2, hd: 0.25 },
    { x: 7.6, z: 11.6, hw: 6.2, hd: 0.25 },
    { x: -13.6, z: 0, hw: 0.25, hd: 12 },
    { x: 13.6, z: 0, hw: 0.25, hd: 12 },
  ];

  const hydroBeds = [];
  const hydroRoot = new THREE.Group();
  hydroRoot.position.set(INDOOR.hydro.x, 0, INDOOR.hydro.z);
  hydroRoot.add(box(7.4, 0.12, 6.2, '#C5D5C0', 0, 0.06, 0));
  for (let i = 0; i < 6; i++) {
    const x = (i % 3) * 2.1 - 2.1;
    const z = Math.floor(i / 3) * 2.2 - 1.1;
    hydroRoot.add(box(1.7, 0.28, 1.5, '#7EB6C9', x, 0.28, z));
    const holder = new THREE.Group();
    holder.position.set(x, 0.42, z);
    hydroRoot.add(holder);
    hydroBeds.push(holder);
  }
  scene.add(hydroRoot);
  if (sf.stage < 2) hydroRoot.traverse((m) => { if (m.isMesh) m.material = mat('#C8C2B4'); });

  const control = new THREE.Group();
  control.position.set(INDOOR.control.x, 0, INDOOR.control.z);
  control.add(box(4.6, 1.1, 1.4, '#4B5563', 0, 0.55, 0));
  const screen = box(3.6, 1.6, 0.12, '#1F2937', 0, 1.9, -0.4);
  control.add(screen);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.3), new THREE.MeshBasicMaterial({ color: '#34D399' }));
  glow.position.set(0, 1.9, -0.33);
  control.add(glow);
  scene.add(control);
  colliders.push({ x: INDOOR.control.x, z: INDOOR.control.z, hw: 2.4, hd: 0.9 });

  const aqua = new THREE.Group();
  aqua.position.set(INDOOR.aqua.x, 0, INDOOR.aqua.z);
  const tank = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.6, 3.2), new THREE.MeshLambertMaterial({ color: '#5FB3D9', transparent: true, opacity: 0.55 }));
  tank.position.y = 0.9;
  aqua.add(tank);
  aqua.add(box(6.6, 0.2, 3.4, '#8AA0A8', 0, 0.1, 0));
  const fish = [];
  const nTrop = sf.stage >= 4 ? 8 : sf.stage >= 3 ? 4 : 0;
  const nStur = sf.stage >= 4 ? 2 : 0;
  for (let i = 0; i < nTrop; i++) {
    const f = fishMesh('tropical');
    f.position.set((i % 4) * 1.2 - 1.8, 0.7 + (i % 3) * 0.2, (i % 2) * 0.8 - 0.4);
    aqua.add(f);
    fish.push(f);
  }
  for (let i = 0; i < nStur; i++) {
    const f = fishMesh('sturgeon');
    f.position.set(i * 1.6 - 0.8, 0.55, 0.6);
    aqua.add(f);
    fish.push(f);
  }
  const pipes = [];
  for (let i = 0; i < 5; i++) {
    const p = cyl(0.08, 0.08, 1.6, ['#F59E0B', '#F97316', '#84CC16', '#22C55E', '#38BDF8'][i], -2.4 + i * 1.2, 2.1, -1.8, 6);
    aqua.add(p);
    pipes.push(p);
  }
  scene.add(aqua);
  colliders.push({ x: INDOOR.aqua.x, z: INDOOR.aqua.z, hw: 3.3, hd: 1.8 });

  const culture = new THREE.Group();
  culture.position.set(INDOOR.culture.x, 0, INDOOR.culture.z);
  culture.add(box(6.6, 0.12, 6.4, sf.stage >= 5 ? '#F6E7C1' : '#D6D1C7', 0, 0.06, 0));
  if (sf.stage >= 5) {
    culture.add(cyl(0.18, 0.22, 1.1, '#C4A574', -1.8, 0.6, -1.4, 7));
    culture.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 0), mat('#FF8FAB')));
    culture.children[culture.children.length - 1].position.set(-1.8, 1.35, -1.4);
    culture.add(box(1.6, 0.7, 0.8, '#E8B4B8', 1.6, 0.45, 1.2));
    culture.add(box(1.2, 1.6, 0.12, '#F4D35E', 0.2, 1.0, -2.2));
    const visitor = cyl(0.22, 0.26, 1.1, '#7C9CBF', 1.4, 0.7, -0.4, 7);
    culture.add(visitor);
    culture.userData.visitor = visitor;
  }
  scene.add(culture);
  colliders.push({ x: INDOOR.culture.x, z: INDOOR.culture.z, hw: 3.2, hd: 3.1 });

  const shop = new THREE.Group();
  shop.position.set(INDOOR.shop.x, 0, INDOOR.shop.z);
  shop.add(box(5.4, 1.0, 1.6, sf.stage >= 6 ? '#C4A574' : '#C8C2B4', 0, 0.5, 0));
  if (sf.stage >= 6) {
    shop.add(box(0.5, 0.4, 0.4, '#7BC96F', -1.4, 1.15, 0));
    shop.add(box(0.5, 0.4, 0.4, '#E23B4A', -0.4, 1.15, 0));
    shop.add(box(0.5, 0.4, 0.4, '#F2E27A', 0.6, 1.15, 0));
    shop.add(box(0.5, 0.4, 0.4, '#B388FF', 1.5, 1.15, 0));
  }
  scene.add(shop);
  colliders.push({ x: INDOOR.shop.x, z: INDOOR.shop.z, hw: 2.8, hd: 1.0 });

  const spots = [
    { id: 'sf-exit', x: INDOOR.exit.x, z: INDOOR.exit.z, r: 2.1, label: 'E: 야외 농장으로 나가기' },
    { id: 'sf-control', x: INDOOR.control.x, z: INDOOR.control.z + 1.6, r: 2.0, label: 'E: 환경 제어실 (센서 · 진단 · 도감)' },
    { id: 'sf-hydro', x: INDOOR.hydro.x, z: INDOOR.hydro.z + 3.4, r: 2.4, label: sf.stage >= 2 ? 'E: 수경재배 존 (심기 · 수확 · 환경)' : '수경재배 존은 2단계 공사 후 열려요' },
    { id: 'sf-aqua', x: INDOOR.aqua.x, z: INDOOR.aqua.z + 2.4, r: 2.2, label: sf.stage >= 3 ? 'E: 물고기 양식 존 (먹이 · 수질 순환)' : '물고기 수조는 제어실 고도화 후 연습할 수 있어요' },
    { id: 'sf-culture', x: INDOOR.culture.x, z: INDOOR.culture.z + 3.4, r: 2.2, label: sf.stage >= 5 ? 'E: 문화공간 (전시 · 카페 · 포토존)' : '문화공간은 5단계 공사 후 열려요' },
    { id: 'sf-shop', x: INDOOR.shop.x, z: INDOOR.shop.z - 1.8, r: 2.0, label: sf.stage >= 6 ? 'E: 스마트팜 샵 (직판)' : '샵은 6단계 개장 후 열려요' },
  ];

  return {
    scene, colliders, spots, hydroBeds, fish, pipes, led, hydroRoot, aqua, culture, shop,
    refresh(next) {
      hydroBeds.forEach((holder, i) => {
        holder.clear();
        const b = next.beds[i];
        if (b && b.crop) holder.add(plantMesh(b.crop, b.ready));
      });
      led.color.set(next.env.ledColor === 'bloom' ? '#FF8AD4' : '#B388FF');
      led.intensity = 0.8 + (next.env.ledHours / 18) * 1.1;
    },
    animate(t) {
      fish.forEach((f, i) => {
        f.position.x += Math.sin(t * 1.4 + i) * 0.008;
        f.rotation.y = Math.sin(t + i) * 0.4;
      });
      pipes.forEach((p, i) => { p.position.y = 2.1 + Math.sin(t * 2 + i) * 0.05; });
      if (culture.userData.visitor) culture.userData.visitor.position.x = 1.4 + Math.sin(t * 0.6) * 1.1;
    },
  };
}

export function refreshHydroBeds(indoor, sf) {
  if (indoor && indoor.refresh) indoor.refresh(sf);
}

export { HYDRO_CROPS };
