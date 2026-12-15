import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { ThreeJSTreeGen, createMeshLOD } from '/@fs/tmp/claude-0/ext/ProcThreeTree/src/index.js';
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#bfe6ff');
scene.add(new THREE.HemisphereLight('#ffffff', '#88aa66', 1.6));
const sun = new THREE.DirectionalLight('#fff3dd', 2.2); sun.position.set(5, 10, 6); scene.add(sun);
const cam = new THREE.PerspectiveCamera(35, 1, 0.05, 500);
window.make = (opts, factor) => {
  const t = new ThreeJSTreeGen(opts);
  let o = t;
  if (factor && factor < 1) o = createMeshLOD(t, factor);
  const info = { stats: t.stats, mats: [] , tris: 0};
  o.traverse((m) => { if (m.isMesh) { info.mats.push(m.material.type + (m.material.map ? '+map' : '') + (m.material.alphaMap ? '+alpha' : '') + (m.material.transparent ? '+T' : '') + (m.material.alphaTest ? '+AT' : '')); info.tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
  const box = new THREE.Box3().setFromObject(o); info.size = box.getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2));
  return { t, o, info };
};
window.preview = (opts, factor) => {
  scene.children.filter((c) => c.userData.p).forEach((c) => scene.remove(c));
  const { o, info } = window.make(opts, factor);
  o.userData.p = 1; scene.add(o);
  const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const d = Math.max(s.x, s.y, s.z) * 1.6;
  cam.position.set(c.x + d * 0.6, c.y + d * 0.25, c.z + d); cam.lookAt(c); cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  return info;
};
// 게임용: 색 지도만 남기고(잎은 알파 컷아웃) 데이터 텍스처는 캔버스로 바꿔 GLB 로 내보냄
const toCanvas = (tex) => {
  if (!tex || !tex.image) return tex;
  const im = tex.image;
  if (im instanceof HTMLCanvasElement || im instanceof HTMLImageElement || im instanceof ImageBitmap) return tex;
  if (!im.data) return null;
  const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
  const d = im.data, n = im.width * im.height, out = new Uint8ClampedArray(n * 4);
  const ch = d.length / n, f = d instanceof Float32Array || d instanceof Uint16Array ? (d instanceof Uint16Array ? 1 / 257 : 255) : 1;
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) out[i * 4 + c] = c < ch ? d[i * ch + c] * f : 255;
  const ctx = cv.getContext('2d'); ctx.putImageData(new ImageData(out, im.width, im.height), 0, 0);
  if (tex.flipY === false) { /* 그대로 */ }
  const t = new THREE.CanvasTexture(cv); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
  return t;
};
window.exportGLB = (list) => new Promise((res, rej) => {
  const root = new THREE.Group();
  for (const [name, opts, factor] of list) {
    const { o } = window.make(opts, factor); o.name = name;
    o.traverse((m) => {
      if (!m.isMesh) return;
      const old = m.material;
      const mat = new THREE.MeshStandardMaterial({ name: (old.alphaTest ? 'ptt_leaf_' : 'ptt_bark_') + name, color: old.color, roughness: 0.9, metalness: 0, side: old.side, alphaTest: old.alphaTest || 0, vertexColors: old.vertexColors });
      mat.map = toCanvas(old.map);
      m.material = mat;
    });
    root.add(o);
  }
  new GLTFExporter().parse(root, (buf) => { let s = ''; const u = new Uint8Array(buf); for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); res(btoa(s)); }, rej, { binary: true });
});
window.__ready = true;
