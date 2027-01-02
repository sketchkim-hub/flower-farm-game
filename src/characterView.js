// 기존 농부 모델(하나)에 모자·머리·옷·장화·소품을 입힙니다. 능력치는 바꾸지 않습니다.
import * as THREE from 'three';
import { DEFAULT_LOOK, lookOf } from './character.js';

const lambert = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const mesh = (geo, color, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, lambert(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
};

const HAIR_COLOR = {
  hair_braid: '#5A3A2A',
  hair_short: '#3A2A20',
  hair_auburn: '#8A3E24',
  hair_black: '#1E1A18',
  hair_pink: '#E58AA8',
  hair_silver: '#C5C8CE',
};

const TOP_LOOK = {
  top_apron: { shirt: '#F6EBD9', apron: '#5E8C61', pocket: '#4C7550', pants: '#3E5C8A', showApron: true },
  top_friend: { shirt: '#FFF4F0', apron: '#E58AA8', pocket: '#D9546E', pants: '#3E5C8A', showApron: true },
  top_work: { shirt: '#3E5C8A', apron: '#3E5C8A', pocket: '#2F4A7A', pants: '#2C3E5A', showApron: false },
  top_knit: { shirt: '#F2D6E4', apron: '#F2D6E4', pocket: '#E58AA8', pants: '#6B4A6A', showApron: false },
  top_overall: { shirt: '#F6EBD9', apron: '#5E8C61', pocket: '#4C7550', pants: '#5E8C61', showApron: true },
  top_hanbok: { shirt: '#F4E3C8', apron: '#D9546E', pocket: '#F6C445', pants: '#3E5C8A', showApron: true },
  top_festival: { shirt: '#FFF4D6', apron: '#C2523F', pocket: '#F6C445', pants: '#7A2E4A', showApron: true },
};

const BOOT_COLOR = {
  boot_brown: '#7A4E2D',
  boot_yellow: '#F2C230',
  boot_red: '#C4453D',
};

function matsOf(meshObj) {
  if (!meshObj || !meshObj.material) return [];
  return Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material];
}

function cloneMats(root) {
  root.traverse((m) => {
    if (!m.isMesh || !m.material) return;
    m.material = Array.isArray(m.material) ? m.material.map((mat) => mat.clone()) : m.material.clone();
  });
}

function paint(root, names, color) {
  const want = new Set(names);
  root.traverse((m) => {
    if (!m.isMesh) return;
    for (const mat of matsOf(m)) {
      if (want.has(mat.name)) mat.color.set(color);
    }
  });
}

function showMats(root, names, on) {
  const want = new Set(names);
  root.traverse((m) => {
    if (!m.isMesh) return;
    for (const mat of matsOf(m)) {
      if (!want.has(mat.name)) continue;
      mat.transparent = !on;
      mat.opacity = on ? 1 : 0;
      mat.depthWrite = !!on;
      mat.needsUpdate = true;
    }
  });
}

function clearExtras(farmer) {
  const doomed = [];
  farmer.traverse((c) => {
    if (c.name === 'CosHat' || c.name === 'CosBody') doomed.push(c);
  });
  for (const c of doomed) {
    c.traverse((m) => {
      if (m.isMesh) {
        m.geometry?.dispose?.();
        m.material?.dispose?.();
      }
    });
    c.parent?.remove(c);
  }
}

function addHat(group, id) {
  if (id === 'hat_cap') {
    group.add(mesh(new THREE.SphereGeometry(0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#3F6FA8', 0, 0.38, 0));
    const brim = mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.03, 12), '#2F4A7A', 0, 0.36, 0.1);
    brim.rotation.x = -0.25;
    group.add(brim);
  } else if (id === 'hat_bucket') {
    group.add(mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.2, 12), '#C8B48C', 0, 0.5, 0));
    group.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 14), '#B8A57E', 0, 0.4, 0));
  } else if (id === 'hat_beret') {
    const beret = mesh(new THREE.SphereGeometry(0.28, 10, 8), '#8B3A4A', 0.04, 0.48, 0);
    beret.scale.set(1.15, 0.38, 1.05);
    group.add(beret);
    group.add(mesh(new THREE.SphereGeometry(0.04, 6, 5), '#5A2430', 0.04, 0.58, 0));
  } else if (id === 'hat_wreath' || id === 'hat_festival') {
    const cols = id === 'hat_festival' ? ['#ff8fab', '#ffe08a', '#ffffff', '#d7263d'] : ['#ff8fab', '#ffffff', '#f7c531', '#d9546e'];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      group.add(mesh(new THREE.SphereGeometry(0.07, 6, 5), cols[i % cols.length], Math.cos(a) * 0.22, 0.44, Math.sin(a) * 0.22));
    }
  } else if (id === 'hat_ribbon') {
    group.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 16), '#E8C77A', 0, 0.46, 0));
    group.add(mesh(new THREE.CylinderGeometry(0.21, 0.18, 0.18, 16), '#E8C77A', 0, 0.56, 0));
    group.add(mesh(new THREE.BoxGeometry(0.16, 0.08, 0.06), '#D9546E', 0.22, 0.5, 0.1));
    group.add(mesh(new THREE.BoxGeometry(0.08, 0.16, 0.04), '#D9546E', 0.28, 0.42, 0.1));
  }
}

function addHair(group, id) {
  if (id !== 'hair_short') return;
  const hair = mesh(new THREE.SphereGeometry(0.25, 10, 8), HAIR_COLOR.hair_short, 0, 0.36, -0.02);
  hair.scale.set(1.02, 0.72, 0.95);
  group.add(hair);
}

function addTop(group, id) {
  if (id === 'top_overall') {
    group.add(mesh(new THREE.BoxGeometry(0.28, 0.26, 0.04), '#5E8C61', 0, 0.2, 0.2));
    group.add(mesh(new THREE.BoxGeometry(0.045, 0.3, 0.02), '#5E8C61', 0.1, 0.32, 0.18));
    group.add(mesh(new THREE.BoxGeometry(0.045, 0.3, 0.02), '#5E8C61', -0.1, 0.32, 0.18));
  } else if (id === 'top_hanbok' || id === 'top_festival') {
    const sash = id === 'top_festival' ? '#F6C445' : '#F4E3C8';
    group.add(mesh(new THREE.BoxGeometry(0.34, 0.08, 0.05), sash, 0, 0.08, 0.21));
    group.add(mesh(new THREE.BoxGeometry(0.12, 0.22, 0.04), sash, 0.08, -0.04, 0.21));
  } else if (id === 'top_knit') {
    for (const [x, y] of [[-0.08, 0.24], [0.08, 0.18], [0, 0.12]]) {
      group.add(mesh(new THREE.SphereGeometry(0.035, 6, 5), '#E58AA8', x, y, 0.21));
    }
  } else if (id === 'top_work') {
    group.add(mesh(new THREE.BoxGeometry(0.12, 0.1, 0.03), '#2F4A7A', 0.1, 0.14, 0.21));
  }
}

function addAccessory(group, id) {
  if (id === 'acc_basket') {
    const basket = new THREE.Group();
    basket.position.set(0.28, -0.04, 0.1);
    basket.add(mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.12, 8), '#C4A46A', 0, 0, 0));
    basket.add(mesh(new THREE.SphereGeometry(0.05, 6, 5), '#ff8fab', -0.03, 0.08, 0));
    basket.add(mesh(new THREE.SphereGeometry(0.05, 6, 5), '#f7c531', 0.03, 0.09, 0.02));
    group.add(basket);
  } else if (id === 'acc_scarf') {
    const scarf = mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 12), '#D9546E', 0, 0.44, 0);
    scarf.rotation.x = Math.PI / 2;
    group.add(scarf);
    group.add(mesh(new THREE.BoxGeometry(0.08, 0.22, 0.04), '#D9546E', 0.08, 0.3, 0.14));
  } else if (id === 'acc_festival') {
    const neck = mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 12), '#F6C445', 0, 0.42, 0.04);
    neck.rotation.x = Math.PI / 2;
    group.add(neck);
    group.add(mesh(new THREE.SphereGeometry(0.04, 6, 5), '#ff8fab', 0, 0.32, 0.16));
  }
}

export function prepareFarmerLook(farmer) {
  if (!farmer || farmer.userData.lookReady) return farmer;
  cloneMats(farmer);
  farmer.userData.lookReady = true;
  return farmer;
}

export function applyFarmerLook(farmer, lookOrChar) {
  if (!farmer) return;
  prepareFarmerLook(farmer);
  const look = lookOrChar && lookOrChar.hat ? lookOrChar : lookOf(lookOrChar);
  const hairId = look.hair || DEFAULT_LOOK.hair;
  const top = TOP_LOOK[look.top] || TOP_LOOK.top_apron;
  const hatId = look.hat || DEFAULT_LOOK.hat;
  const bootId = look.boots || DEFAULT_LOOK.boots;
  const accId = look.accessory || DEFAULT_LOOK.accessory;

  const wearDefaultHat = hatId === 'hat_straw';
  showMats(farmer, ['straw', 'hatflower', 'pollen'], wearDefaultHat);
  showMats(farmer, ['band'], wearDefaultHat || hairId !== 'hair_short');
  if (!wearDefaultHat) paint(farmer, ['band'], HAIR_COLOR[hairId] || HAIR_COLOR.hair_braid);
  else paint(farmer, ['band'], '#D9546E');

  const shortHair = hairId === 'hair_short';
  showMats(farmer, ['hair'], !shortHair);
  paint(farmer, ['hair'], HAIR_COLOR[hairId] || HAIR_COLOR.hair_braid);

  paint(farmer, ['shirt'], top.shirt);
  paint(farmer, ['pants'], top.pants);
  paint(farmer, ['apron'], top.apron);
  paint(farmer, ['apron_pocket'], top.pocket);
  showMats(farmer, ['apron', 'apron_pocket'], top.showApron);
  paint(farmer, ['boot'], BOOT_COLOR[bootId] || BOOT_COLOR.boot_brown);

  const shears = farmer.getObjectByName('Shears');
  if (shears) shears.visible = accId === 'acc_shears';

  clearExtras(farmer);
  const head = farmer.getObjectByName('Head') || farmer;
  const body = farmer.getObjectByName('Body') || farmer;
  const hatGroup = new THREE.Group();
  hatGroup.name = 'CosHat';
  addHat(hatGroup, hatId);
  addHair(hatGroup, hairId);
  head.add(hatGroup);
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'CosBody';
  addTop(bodyGroup, look.top);
  addAccessory(bodyGroup, accId);
  body.add(bodyGroup);
}

function cloneFarmerPreview(farmerProto) {
  const src = (farmerProto && farmerProto.getObjectByName && farmerProto.getObjectByName('Farmer')) || farmerProto;
  const root = src.clone(true);
  const junk = [];
  root.traverse((c) => {
    if (c.isSprite || c.isLight) junk.push(c);
    else if (c.name === 'CosHat' || c.name === 'CosBody' || c.name === 'Basket') junk.push(c);
    else if (c.name && String(c.name).startsWith('Worker_')) junk.push(c);
  });
  for (const c of junk) c.parent?.remove(c);
  root.userData.lookReady = false;
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  prepareFarmerLook(root);
  return root;
}

export function createLookPreview(canvas, farmerProto) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(canvas.clientWidth || 220, canvas.clientHeight || 260, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff6e0', '#8aaa70', 1.15));
  const sun = new THREE.DirectionalLight('#fff2cc', 0.9);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, (canvas.clientWidth || 220) / (canvas.clientHeight || 260), 0.1, 20);
  camera.position.set(0, 1.05, 3.6);
  camera.lookAt(0, 0.95, 0);
  const root = cloneFarmerPreview(farmerProto);
  scene.add(root);
  let yaw = 0.35;
  let raf = 0;
  let alive = true;
  const tick = () => {
    if (!alive) return;
    yaw += 0.01;
    root.rotation.y = yaw;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };
  tick();
  return {
    setLook(look) { applyFarmerLook(root, look); },
    resize() {
      const w = canvas.clientWidth || 220;
      const h = canvas.clientHeight || 260;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    dispose() {
      alive = false;
      cancelAnimationFrame(raf);
      renderer.dispose();
    },
  };
}
