// 꾸미기 장식 (인앱 상품·보석으로 얻는 보기용 소품)
// 새 모델 파일 없이 Three.js 기본 도형으로 로우폴리 느낌으로 만듭니다. 게임 능력에는 영향이 없습니다.
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const mesh = (geo, color, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

function pot(potColor, flowerColor, h = 0.35) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.17, h, 8), potColor, 0, h / 2, 0));
  g.add(mesh(new THREE.SphereGeometry(0.2, 8, 6), '#4f9a45', 0, h + 0.12, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.add(mesh(new THREE.SphereGeometry(0.07, 6, 5), flowerColor, Math.cos(a) * 0.13, h + 0.26, Math.sin(a) * 0.13));
  }
  return g;
}

function fenceRow(railColor, capColor, snow = false) {
  const g = new THREE.Group();
  const colors = Array.isArray(railColor) ? railColor : [railColor];
  for (let i = 0; i < 5; i++) {
    const x = -1.6 + i * 0.8;
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), colors[i % colors.length], x, 0.45, 0));
    if (snow) g.add(mesh(new THREE.SphereGeometry(0.09, 6, 5), '#ffffff', x, 0.92, 0));
  }
  for (const y of [0.35, 0.68]) {
    g.add(mesh(new THREE.BoxGeometry(3.5, 0.08, 0.05), capColor, 0, y, 0.04));
    if (snow) g.add(mesh(new THREE.BoxGeometry(3.5, 0.04, 0.07), '#ffffff', 0, y + 0.06, 0.04));
  }
  return g;
}

const BUILDERS = {
  deco_flower_arch: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.12, 2.1, 0.12), '#f4efe6', -0.8, 1.05, 0));
    g.add(mesh(new THREE.BoxGeometry(0.12, 2.1, 0.12), '#f4efe6', 0.8, 1.05, 0));
    g.add(mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), '#f4efe6', 0, 2.1, 0));
    const cols = ['#ff8fab', '#ffffff', '#f7c531', '#d7263d'];
    for (let i = 0; i < 9; i++) g.add(mesh(new THREE.SphereGeometry(0.11, 6, 5), cols[i % cols.length], -0.8 + i * 0.2, 2.16 + (i % 2) * 0.06, 0));
    for (let i = 0; i < 3; i++) { g.add(mesh(new THREE.SphereGeometry(0.1, 6, 5), cols[i], -0.82, 1.8 - i * 0.25, 0.04)); g.add(mesh(new THREE.SphereGeometry(0.1, 6, 5), cols[3 - i], 0.82, 1.8 - i * 0.25, 0.04)); }
    return g;
  },
  deco_painted_fence: () => fenceRow(['#ff8fab', '#8fd3f4', '#ffe08a', '#b5e48c', '#c8b6ff'], '#ffffff'),
  deco_flower_pots: () => {
    const g = new THREE.Group();
    const a = pot('#c8714a', '#ff6b9a'); a.position.x = -0.55;
    const b = pot('#7a9cc6', '#f7c531'); const c = pot('#b08968', '#b388eb'); c.position.x = 0.55;
    g.add(a, b, c);
    return g;
  },
  deco_starter_lantern: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 6), '#5a3b22', 0, 0.65, 0));
    g.add(mesh(new THREE.BoxGeometry(0.32, 0.36, 0.32), '#ffcf6b', 0, 1.35, 0));
    g.add(mesh(new THREE.ConeGeometry(0.28, 0.18, 4), '#3b2f2a', 0, 1.62, 0));
    return g;
  },
  deco_snow_fence: () => fenceRow('#8a5a32', '#a06a3c', true),
  deco_xmas_tree_pot: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.35, 8), '#a33b32', 0, 0.17, 0));
    g.add(mesh(new THREE.ConeGeometry(0.5, 0.7, 8), '#2f7d3b', 0, 0.7, 0));
    g.add(mesh(new THREE.ConeGeometry(0.38, 0.6, 8), '#3a9147', 0, 1.1, 0));
    g.add(mesh(new THREE.ConeGeometry(0.24, 0.45, 8), '#46a355', 0, 1.45, 0));
    g.add(mesh(new THREE.OctahedronGeometry(0.09), '#ffd84d', 0, 1.75, 0));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(new THREE.SphereGeometry(0.05, 6, 5), i % 2 ? '#ff4d5a' : '#4da6ff', Math.cos(a) * 0.28, 0.85 + (i % 3) * 0.2, Math.sin(a) * 0.28)); }
    return g;
  },
  deco_poinsettia: () => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 8), '#d9b38c', 0, 0.18, 0));
    g.add(mesh(new THREE.SphereGeometry(0.2, 8, 6), '#3f8a3a', 0, 0.46, 0));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = mesh(new THREE.ConeGeometry(0.08, 0.28, 4), '#d7263d', Math.cos(a) * 0.13, 0.58, Math.sin(a) * 0.13);
      leaf.rotation.z = Math.cos(a) * 1.1; leaf.rotation.x = -Math.sin(a) * 1.1;
      g.add(leaf);
    }
    g.add(mesh(new THREE.SphereGeometry(0.05, 6, 5), '#f2c94c', 0, 0.62, 0));
    return g;
  },
};

// 장식을 놓는 자리 (집 앞 마당과 길가). 장식마다 고정 자리
export const DECOR_SPOTS = {
  deco_flower_arch: { x: 9.6, z: -8.0, rot: 0.2 },
  deco_painted_fence: { x: 14.6, z: -8.2, rot: 0.1 },
  deco_snow_fence: { x: 14.6, z: -8.2, rot: 0.1 },
  deco_flower_pots: { x: 10.2, z: -9.6, rot: 0 },
  deco_xmas_tree_pot: { x: 13.9, z: -9.8, rot: 0 },
  deco_poinsettia: { x: 11.3, z: -9.9, rot: 0 },
  deco_starter_lantern: { x: 8.8, z: -9.2, rot: 0 },
};

export function createDecorView(scene, heightAt) {
  const shown = {};
  return {
    // owned: 가진 장식 id 목록, isActive: (id) => 놓아 두었는지
    refresh(owned, isActive) {
      const want = new Set(owned.filter((id) => BUILDERS[id] && isActive(id)));
      // 같은 자리를 쓰는 울타리 둘이면 눈 울타리 우선
      if (want.has('deco_snow_fence')) want.delete('deco_painted_fence');
      for (const id of Object.keys(shown)) if (!want.has(id)) { scene.remove(shown[id]); delete shown[id]; }
      for (const id of want) {
        if (shown[id]) continue;
        const s = DECOR_SPOTS[id] || { x: 12, z: -9, rot: 0 };
        const o = BUILDERS[id]();
        o.position.set(s.x, heightAt(s.x, s.z), s.z);
        o.rotation.y = s.rot || 0;
        scene.add(o);
        shown[id] = o;
      }
    },
  };
}
