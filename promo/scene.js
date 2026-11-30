// 꽃길농장 홍보 영상 — 팝업 페이퍼크래프트 디오라마 (papercraft skill, MIT: papercraft/LICENSE)
//
// PAPER SPEC
// BRIEF    "꽃길농장" 화훼 절화 농장 게임의 30초 홍보 영상. 봄날 아침 → 노을. 꽃밭, 유리온실, 풍차, 꽃 시장 판매대,
//          밀짚모자 농부 '하나'. 게임 문구(봉오리일 때 수확 · 양재 경매 시세 · 사계절·온실·작목반)를 종이 팻말로.
// SUBJECT  줄지어 선 절화 밭이 한 줄씩 피어오르는 것: 꽃이 '자라서 팔리는' 게임의 흐름.
// STOCK    카드지 (꽃·팻말), 크라프트 (팻말 뒷면·나무), 은은한 섬유
// PALETTE  ground light #e4dcbc / dark #c9bd93 · lead: 꽃 분홍 #e46f8f, 장미 #c8344a, 해바라기 #f0b62e, 백합 #f4ead8,
//          거베라 #ee7a3a · leaf #5f8a4e / #3f6b44 · 흙 #9a6a45 · 온실 유리 #bfe0e6 · 지붕 #c8513b · ink #3a2416
//          · shadow tint warm amber (harness) · haze #e8d7b4
// LIGHT    day key warm from the left (harness 'day'), ends in 'golden'
// LENS     harness default (fov ~28), pitch 38-52 per shot, focus on each shot's subject
// FORMAT   1920x1080 16:9, 30 fps, 30 s (4 shots on 2.5 s bars of a 96 bpm score)
// GROUND   봄 들판 워시, 갈색 밭고랑 띠, 굽은 흙길(leading line), 연못
// LAYOUT   흙길이 오른쪽 아래 → 왼쪽 위; 왼쪽에 꽃밭 5줄, 오른쪽에 판매대·온실, 멀리 농가·풍차, 둘레에 나무·덤불
// MOTION   1컷 전체가 펼쳐지고, 2컷 꽃밭이 줄마다 순서대로 피어남, 팻말은 컷마다 접혀 올라옴
// LIFE     나비(꽃밭), 꽃잎 날림, 새떼, 구름 그림자, 풍차 날개
// SOUND    접히는 종이 소리 + 펠트 피아노 (음악이 이끔)
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard, boxFold } from 'papercraft/lib/paperkit-3d.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { checkContinuity, polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { renderScoreOffline } from 'papercraft/lib/paper-music.js';
import { createHarness } from './harness.js';

// 한글 글꼴 (Noto Sans KR, OFL): 팻말에 인쇄하기 전에 불러 둠
for (const [w, f] of [[700, 'korean-700'], [900, 'korean-900'], [700, 'latin-700'], [900, 'latin-900']]) {
  const ff = new FontFace('KR', `url(./fonts/noto-sans-kr-${f}-normal.woff2)`, { weight: String(w) });
  document.fonts.add(await ff.load());
}

const C = {
  ground: '#e4dcbc', wash: '#c9cf9a', washB: '#d8d3a6', path: '#f2e4c2', soil: '#9a6a45', soilD: '#7a4f32',
  tulip: '#e46f8f', rose: '#c8344a', sun: '#f0b62e', lily: '#f4ead8', gerb: '#ee7a3a',
  leaf: '#5f8a4e', leafD: '#3f6b44', stem: '#4f7a3e', trunk: '#7a4e30', crown: '#7aa25a', crownB: '#a8b85e',
  glass: '#bfe0e6', frame: '#f4efe4', roof: '#c8513b', wall: '#efe0c2', wood: '#a8703f', kraft: '#c9a46f',
  cream: '#fbf3df', ink: '#3a2416', pond: '#6fb3bd', pondD: '#4e939c', awnA: '#f2b84b', awnB: '#fbf3df',
};

const H = createHarness({
  ground: C.ground, autoOpen: false, roam: true, crossTurn: 40,
  bounds: { x0: -60, x1: 60, z0: -58, z1: 40 },
  view: { pitch: 46, dist: 52, target: [0, 1.5, -6] },
});
const rnd0 = P2.rng(7);
let rnd = rnd0;
const between = (a, b) => a + rnd() * (b - a);
const D = P2.draw2;

// ---- 레이아웃 ----------------------------------------------------------------------------------------------------
const pathX = (z) => 3 + z * 0.32 + Math.sin(z * 0.16 + 0.6) * 2.6 + Math.sin(z * 0.27) * 1.4;   // 흙길 (굽은 선)
const ROWS = [   // 꽃밭 5줄: z, 품종
  { z: -11, sp: 'sun' }, { z: -7.4, sp: 'lily' }, { z: -3.8, sp: 'rose' }, { z: -0.2, sp: 'tulip' }, { z: 3.4, sp: 'gerb' },
];
const FIELD_X = [-21.5, -18.6, -15.7, -12.8, -9.9, -7.0];
const POND = { x: 9, z: -24, rx: 5, rz: 2.8 };
const SPOT = {
  farmer: [-3.6, 6.4], stall: [11.5, 4.5], greenhouse: [15, -11], house: [-15, -27], mill: [24, -30],
  title: [-2, 12.5], cap2: [-16.5, 8.8], cap3: [17.8, 1.2], cap4: [21.5, -4], end: [-2, 12.1],
};
const keep = [];
const mark = (x, z, r) => keep.push([x, z, r]);
const pathDist = (x, z) => { let d = 1e9; for (let s = -5; s <= 5; s += 0.25) d = Math.min(d, Math.hypot(x - pathX(z + s), s)); return d; };
const free = (x, z, m = 0) => pathDist(x, z) > 2.2 + m && keep.every(([a, b, r]) => Math.hypot(x - a, z - b) > r + m)
  && !(x > -24 && x < -4.5 && z > -14 && z < 6) && Math.hypot((x - POND.x) / (POND.rx + 1.5), (z - POND.z) / (POND.rz + 1.5)) > 1;

// ---- 바닥 인쇄 -----------------------------------------------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd: r, washes, torn, band, ribbon, drifts }) => {
  washes([C.wash, C.wash, C.washB, C.washB, '#bfc890']);
  // 꽃밭 고랑: 줄마다 찢은 갈색 흙 띠 + 밭고랑 선
  for (const row of ROWS) {
    const z0 = row.z - 0.9, z1 = row.z + 0.9;
    torn([[-23.6, z0], [-5.2, z0 + 0.15], [-5.0, z1], [-23.8, z1 - 0.1]], P2.rgba(C.soil, 0.92));
    g.strokeStyle = P2.rgba(C.soilD, 0.55); g.lineWidth = 0.14 * ppu;
    for (const dz of [-0.45, 0, 0.45]) { g.beginPath(); g.moveTo(X(-23), Z(row.z + dz)); g.lineTo(X(-5.6), Z(row.z + dz + 0.1)); g.stroke(); }
  }
  // 흙길
  torn(band(pathX, (z) => 1.5 + Math.sin(z * 0.5) * 0.12), C.path);
  ribbon(pathX, 0.8, P2.rgba('#fbf1d8', 0.5), undefined, undefined, 0.2);
  for (let k = 0; k < 1800; k++) {
    const z = -58 + r() * 98, x = pathX(z) + (r() - 0.5) * 2.6, rr = (0.05 + r() * 0.06) * ppu;
    g.fillStyle = r() < 0.6 ? P2.rgba(P2.shade(C.path, -0.3), 0.5) : P2.rgba('#fff6e2', 0.7);
    g.beginPath(); g.ellipse(X(x), Z(z), rr * 1.3, rr, r() * 3, 0, 7); g.fill();
  }
  // 연못
  const pondPts = (k) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2, w = 1 + 0.07 * Math.sin(a * 3 + 1); return [POND.x + Math.cos(a) * POND.rx * k * w, POND.z + Math.sin(a) * POND.rz * k * w]; });
  torn(pondPts(1.12), '#f2e6c6'); torn(pondPts(1), C.pond, 'rgba(250,240,220,0.35)'); torn(pondPts(0.6), P2.rgba(C.pondD, 0.5), 'rgba(0,0,0,0)');
  for (let k = 0; k < 8; k++) { const a = r() * 6.28, rr = 0.6 * Math.sqrt(r()), x = POND.x + Math.cos(a) * POND.rx * rr, z = POND.z + Math.sin(a) * POND.rz * rr;
    g.fillStyle = '#5f8a4a'; g.beginPath(); g.arc(X(x), Z(z), 0.4 * ppu, a, a + 5.6); g.lineTo(X(x), Z(z)); g.fill();
    if (k % 2 === 0) { g.fillStyle = '#f6c6d2'; g.beginPath(); g.arc(X(x) + 4, Z(z) - 3, 0.14 * ppu, 0, 7); g.fill(); } }
  // 들꽃과 풀
  drifts((x, y) => {
    if (r() < 0.7) { g.strokeStyle = P2.rgba(r() < 0.5 ? '#6c8a4a' : '#8da258', 0.75); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 5 - r() * 5); g.stroke(); }
    else { g.fillStyle = ['#fbf1dc', '#f2b8c6', '#f6d36a', '#c9b0e6'][Math.floor(r() * 4)]; for (let q = 0; q < 5; q++) { const t = (q / 5) * 6.283; g.beginPath(); g.arc(x + Math.cos(t) * 2.2, y + Math.sin(t) * 2.2, 1.6, 0, 7); g.fill(); } }
  });
});

// ---- 조각: 절화 한 포기 (줄기 3~4대 + 꽃) --------------------------------------------------------------------------
// 같은 그림으로 오려 낼 윤곽(fromDrawing)과 인쇄(P.parts)를 만듦: 꽃이 줄기와 겹쳐 한 장으로 오려짐
function bloom(g, sp, x, y, s, ink, light) {
  const fillE = (cx, cy, rx, ry, rot, col) => { g.fillStyle = ink(col); g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, 7); g.fill(); };
  if (sp === 'tulip') {
    fillE(x, y, 0.32 * s, 0.38 * s, 0, P2.shade(C.tulip, -0.12));
    for (const dx of [-0.2, 0.2]) fillE(x + dx * s, y + 0.06 * s, 0.17 * s, 0.36 * s, -dx * 1.2, C.tulip);
    if (light) fillE(x, y + 0.1 * s, 0.1 * s, 0.25 * s, 0, P2.shade(C.tulip, 0.35));
  } else if (sp === 'rose') {
    fillE(x, y, 0.36 * s, 0.32 * s, 0, P2.shade(C.rose, -0.15));
    fillE(x - 0.05 * s, y + 0.03 * s, 0.24 * s, 0.21 * s, 0.3, C.rose);
    if (light) fillE(x + 0.02 * s, y + 0.05 * s, 0.1 * s, 0.08 * s, 0, P2.shade(C.rose, 0.3));
  } else if (sp === 'sun') {
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; fillE(x + Math.cos(a) * 0.36 * s, y + Math.sin(a) * 0.36 * s, 0.2 * s, 0.09 * s, a, k % 2 ? C.sun : P2.shade(C.sun, -0.12)); }
    fillE(x, y, 0.25 * s, 0.25 * s, 0, '#6b3e1e');
    if (light) fillE(x - 0.05 * s, y + 0.05 * s, 0.1 * s, 0.1 * s, 0, '#9a6232');
  } else if (sp === 'lily') {
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.26; fillE(x + Math.cos(a) * 0.26 * s, y + Math.sin(a) * 0.26 * s, 0.3 * s, 0.11 * s, a, k % 2 ? C.lily : P2.shade(C.lily, -0.08)); }
    if (light) for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283 + 0.6; fillE(x + Math.cos(a) * 0.16 * s, y + Math.sin(a) * 0.16 * s, 0.12 * s, 0.04 * s, a, '#ec9ab0'); }
  } else {   // gerbera
    for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283; fillE(x + Math.cos(a) * 0.3 * s, y + Math.sin(a) * 0.3 * s, 0.17 * s, 0.07 * s, a, k % 2 ? C.gerb : P2.shade(C.gerb, 0.15)); }
    fillE(x, y, 0.12 * s, 0.12 * s, 0, '#3a2a1a');
  }
}
function flowerClump(sp, seed) {
  const r = P2.rng(seed), tall = sp === 'sun' ? 1.6 : sp === 'lily' ? 1.25 : 1;
  const nStem = 3 + (r() < 0.5 ? 1 : 0);
  const stems = Array.from({ length: nStem }, (_, i) => ({
    x: (i - (nStem - 1) / 2) * 0.55 + (r() - 0.5) * 0.2, h: (1.6 + r() * 0.8) * tall, lean: (r() - 0.5) * 0.35, s: (sp === 'sun' ? 1.25 : 0.95) + r() * 0.2,
  }));
  const shapeDraw = (g, ink = (c) => c, light = false) => {
    for (const st of stems) {   // 줄기 + 잎
      g.fillStyle = ink(C.stem);
      g.beginPath(); g.moveTo(st.x - 0.06, 0); g.lineTo(st.x + st.lean - 0.05, st.h); g.lineTo(st.x + st.lean + 0.05, st.h); g.lineTo(st.x + 0.06, 0); g.closePath(); g.fill();
    }
    g.fillStyle = ink(C.leaf);
    for (const st of stems) for (const [k, side] of [[0.25, -1], [0.45, 1]]) { g.beginPath(); g.ellipse(st.x + st.lean * k + side * 0.22, st.h * k, 0.28, 0.1, side * 0.6, 0, 7); g.fill(); }
    g.fillStyle = ink(C.leafD);
    g.beginPath(); g.ellipse(0, 0.12, 1.0, 0.2, 0, 0, 7); g.fill();   // 밑동 잎 (한 장으로 이어지게)
    for (const st of stems) bloom(g, sp, st.x + st.lean, st.h, st.s, ink, light);
  };
  const w = 3.9, h = Math.max(...stems.map((s) => s.h)) + 0.95;
  const pts = P2.fromDrawing((g) => shapeDraw(g), { w, h, name: 'flower-' + sp });
  const paint = (P) => {
    P.fill(C.leaf);
    P.parts((g, ink) => shapeDraw(g, ink, true));
    P.rim({ alpha: 0.8 });
  };
  return [pts, paint];
}

// ---- 조각: 나무 · 덤불 · 소품 ---------------------------------------------------------------------------------------
function treeCard() {
  const h = between(6.5, 8.5), w = h * 0.72, lobes = 7 + Math.floor(rnd() * 3), col = rnd() < 0.5 ? C.crown : C.crownB;
  const crown = P2.shape.radial(rnd, { cx: 0, cy: h * 0.62, rx: w / 2, ry: h * 0.38, lobes, depth: 0.12, stalk: { w: w * 0.12, base: 0 } });
  const paint = (P) => {
    const { box } = P;
    P.fill(col);
    P.layer((g) => { g.fillStyle = C.trunk; g.fillRect(-w * 0.07, 0, w * 0.14, h * 0.32); }, C.trunk);
    P.layer((g) => { for (let k = 0; k < 18; k++) { const a = (k / 18) * 6.28, rr = 0.25 + (k % 3) * 0.2; g.beginPath(); g.ellipse(Math.cos(a) * w * 0.3 * rr * 1.6, h * 0.62 + Math.sin(a) * h * 0.3 * rr * 1.4, w * 0.09, w * 0.05, a, 0, 7); g.fill(); } }, P2.shade(col, -0.2));
    P.layer((g) => { for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(-w * 0.25 + rnd() * w * 0.5, h * 0.5 + rnd() * h * 0.3, w * 0.04, 0, 7); g.fill(); } }, rnd() < 0.5 ? '#f3b6c4' : '#fbf1dc');
    P.innerShade(P2.shade(col, -0.55), { alpha: 0.35, blurPx: 10 });
    P.rim();
    void box;
  };
  return [crown, paint];
}
function bushCard() {
  const w = between(3.4, 5), col = rnd() < 0.5 ? '#6f9a52' : '#8aa858';
  return [P2.roughen(P2.shape.mound(rnd, { w, h: w * 0.45, lobes: 7, depth: 0.2 }), rnd), (P) => {
    P.fill(col);
    P.layer((g) => { for (let k = 0; k < 10; k++) { g.beginPath(); g.ellipse(-w * 0.4 + k * w * 0.09, w * 0.12 + (k % 2) * w * 0.08, w * 0.06, w * 0.035, k, 0, 7); g.fill(); } }, P2.shade(col, -0.22));
    P.layer((g) => { for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-w * 0.35 + k * w * 0.14, w * 0.25, w * 0.03, 0, 7); g.fill(); } }, ['#f2b8c6', '#fbf1dc', '#f6d36a'][Math.floor(rnd() * 3)]);
    P.innerShade(P2.shade(col, -0.55), { alpha: 0.35, blurPx: 8 }); P.rim();
  }];
}
const woodPaint = (col = C.wood, planks = 3) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.12), 0.3);
  P.layer((g) => { for (let k = 1; k < planks; k++) g.fillRect(box.x0, box.y0 + (k / planks) * box.h - box.h * 0.012, box.w, box.h * 0.024); }, P2.shade(col, -0.3), { lip: 0.5 });
  P.marks('hatch', { color: P2.shade(col, -0.35), alpha: 0.3, size: 0.05, angle: 0 });
  P.innerShade(P2.shade(col, -0.6), { alpha: 0.35, blurPx: 6 }); P.rim();
};

// ---- 팻말 (한글 인쇄) ----------------------------------------------------------------------------------------------
function signCard(lines, { w = 9, h = 3.6, post = 1.4, board = C.cream, accent = C.tulip, size = 1.15, sub = 0.55 } = {}) {
  const pts = P2.fromDrawing((g) => { D.rect(g, -w / 2, post, w, h, 0.35); D.rect(g, -w * 0.32 - 0.18, 0, 0.36, post + 0.4); D.rect(g, w * 0.32 - 0.18, 0, 0.36, post + 0.4); }, { w: w + 0.2, h: h + post + 0.1, name: 'sign' });
  const paint = (P) => {
    const { g } = P;
    P.fill(C.kraft);
    P.layer((gg) => { gg.fillRect(-w * 0.32 - 0.18, 0, 0.36, post + 0.4); gg.fillRect(w * 0.32 - 0.18, 0, 0.36, post + 0.4); }, C.wood);
    P.layer((gg) => { gg.beginPath(); gg.roundRect(-w / 2 + 0.25, post + 0.25, w - 0.5, h - 0.5, 0.25); gg.fill(); }, board, { rim: 0.6 });
    P.layer((gg) => {   // 모서리 꽃 장식
      for (const [cx, cy] of [[-w / 2 + 0.75, post + h - 0.7], [w / 2 - 0.75, post + h - 0.7], [-w / 2 + 0.75, post + 0.7], [w / 2 - 0.75, post + 0.7]]) for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28; gg.beginPath(); gg.ellipse(cx + Math.cos(a) * 0.17, cy + Math.sin(a) * 0.17, 0.15, 0.08, a, 0, 7); gg.fill(); }
    }, accent);
    P.layer((gg) => { for (const [cx, cy] of [[-w / 2 + 0.75, post + h - 0.7], [w / 2 - 0.75, post + h - 0.7], [-w / 2 + 0.75, post + 0.7], [w / 2 - 0.75, post + 0.7]]) { gg.beginPath(); gg.arc(cx, cy, 0.09, 0, 7); gg.fill(); } }, '#f6d36a', { lip: 0.4 });
    P.draw(() => {   // 글자 (y 가 위로 가는 좌표라 뒤집어 씀)
      g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle';
      const n = lines.length, top = -(post + h / 2) - ((n - 1) * size * 0.62);
      lines.forEach((ln, i) => {
        const big = i === 0, fs = big ? size : size * sub;
        g.font = `${big ? 900 : 700} ${fs}px KR`;
        const y = top + i * size * 1.15 + (i > 0 ? -size * 0.15 : 0);
        g.fillStyle = big ? P2.shade(accent, -0.25) : C.ink;
        g.fillText(ln, 0, y);
      });
      g.restore();
    });
    P.rim();
  };
  return [pts, paint];
}

// ---- 농부 '하나': 앞판 + 옆판(T자) 종이 모형 -------------------------------------------------------------------------
function farmer() {
  const grp = new H.THREE.Group();
  const front = P2.fromDrawing((g) => {
    D.rect(g, -0.42, 0, 0.32, 1.25, 0.08); D.rect(g, 0.1, 0, 0.32, 1.25, 0.08);   // 다리
    D.rect(g, -0.6, 1.15, 1.2, 1.25, 0.2);                                           // 몸
    D.rect(g, -0.86, 1.3, 0.3, 1.0, 0.12); D.rect(g, 0.56, 1.3, 0.3, 1.0, 0.12);    // 팔
    D.ell(g, 0, 2.85, 0.55, 0.55);                                                   // 머리
    D.ell(g, 0, 3.3, 1.05, 0.2); D.ell(g, 0, 3.48, 0.5, 0.3);                       // 밀짚모자
    D.ell(g, -0.5, 2.5, 0.16, 0.32); D.ell(g, 0.5, 2.5, 0.16, 0.32);                // 땋은 머리
  }, { w: 2.3, h: 3.85, name: 'farmer' });
  const paintFront = (P) => {
    P.fill('#f6efe2');
    P.parts((g, ink) => {
      g.fillStyle = ink('#7a4e30'); g.fillRect(-0.44, 0, 0.36, 0.28); g.fillRect(0.08, 0, 0.36, 0.28);            // 장화
      g.fillStyle = ink('#3e5c8a'); g.fillRect(-0.42, 0.26, 0.32, 1.0); g.fillRect(0.1, 0.26, 0.32, 1.0);          // 청바지
      g.fillStyle = ink('#f6efe2'); g.beginPath(); g.roundRect(-0.6, 1.15, 1.2, 1.25, 0.2); g.fill();             // 셔츠
      g.fillStyle = ink('#f6efe2'); g.beginPath(); g.roundRect(-0.86, 1.3, 0.3, 1.0, 0.12); g.fill(); g.beginPath(); g.roundRect(0.56, 1.3, 0.3, 1.0, 0.12); g.fill();
      g.fillStyle = ink('#5e8c61'); g.beginPath(); g.roundRect(-0.45, 1.05, 0.9, 1.15, 0.12); g.fill();          // 초록 앞치마
      g.fillStyle = ink('#4c7550'); g.fillRect(-0.24, 1.3, 0.48, 0.28);                                           // 주머니
      g.fillStyle = ink('#f2c6a0'); g.beginPath(); g.arc(-0.71, 1.28, 0.15, 0, 7); g.fill(); g.beginPath(); g.arc(0.71, 1.28, 0.15, 0, 7); g.fill();   // 손
      g.fillStyle = ink('#5a3a2a'); g.beginPath(); g.ellipse(-0.5, 2.5, 0.16, 0.32, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0.5, 2.5, 0.16, 0.32, 0, 0, 7); g.fill();
      g.fillStyle = ink('#5a3a2a'); g.beginPath(); g.arc(0, 2.92, 0.56, 0, 7); g.fill();                          // 머리카락
      g.fillStyle = ink('#f2c6a0'); g.beginPath(); g.ellipse(0, 2.78, 0.46, 0.44, 0, 0, 7); g.fill();             // 얼굴
      g.fillStyle = ink('#e8c77a'); g.beginPath(); g.ellipse(0, 3.3, 1.05, 0.2, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 3.48, 0.5, 0.3, 0, 0, 7); g.fill();   // 모자
      g.fillStyle = ink('#d9546e'); g.fillRect(-0.5, 3.32, 1.0, 0.12);                                              // 모자 띠
      g.fillStyle = ink('#fbf3df'); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28; g.beginPath(); g.ellipse(0.38 + Math.cos(a) * 0.08, 3.4 + Math.sin(a) * 0.08, 0.07, 0.04, a, 0, 7); g.fill(); }
      g.fillStyle = ink('#2b2320', 'print'); g.beginPath(); g.ellipse(-0.16, 2.8, 0.05, 0.08, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0.16, 2.8, 0.05, 0.08, 0, 0, 7); g.fill();
      g.fillStyle = ink('#f29b8f', 'print'); g.beginPath(); g.ellipse(-0.27, 2.63, 0.08, 0.04, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0.27, 2.63, 0.08, 0.04, 0, 0, 7); g.fill();
      g.strokeStyle = '#b5524a'; g.lineWidth = 0.035; g.beginPath(); g.arc(0, 2.62, 0.09, 3.6, 5.8); g.stroke();   // 웃는 입
    });
    P.rim();
  };
  const side = P2.fromDrawing((g) => { D.rect(g, -0.2, 0, 0.4, 2.4, 0.1); D.ell(g, 0, 2.85, 0.48, 0.52); D.ell(g, 0, 3.32, 0.9, 0.16); }, { w: 1.9, h: 3.6, name: 'farmer-side' });
  const paintSide = (P) => { P.fill('#5e8c61'); P.parts((g, ink) => { g.fillStyle = ink('#3e5c8a'); g.fillRect(-0.2, 0.26, 0.4, 1.0); g.fillStyle = ink('#5a3a2a'); g.beginPath(); g.arc(0, 2.85, 0.48, 0, 7); g.fill(); g.fillStyle = ink('#e8c77a'); g.beginPath(); g.ellipse(0, 3.32, 0.9, 0.16, 0, 0, 7); g.fill(); }); P.rim(); };
  const f = makeCard(front, { paint: paintFront, paper: H.paper, thickness: 0.05, edgeWidth: 0.04, pxPerUnit: 90, seed: 11, back: 'mirror', folds: [] });
  const s = makeCard(side, { paint: paintSide, paper: H.paper, thickness: 0.05, edgeWidth: 0.04, pxPerUnit: 70, seed: 12, back: 'mirror', folds: [] });
  s.rotation.y = -Math.PI / 2; s.position.z = -0.12; s.scale.setScalar(0.96);
  grp.add(s, f);
  return grp;
}

// ---- 건물: 유리온실 · 농가 · 풍차 · 판매대 -------------------------------------------------------------------------
const glassPaint = (P) => {
  const { box } = P;
  P.gradient(P2.shade(C.glass, 0.12), P2.shade(C.glass, -0.08), 0.4);
  P.layer((g) => { const n = 6; for (let i = 0; i <= n; i++) g.fillRect(box.x0 + (i / n) * box.w - 0.06, box.y0, 0.12, box.h); g.fillRect(box.x0, box.y0 + box.h * 0.5, box.w, 0.1); g.fillRect(box.x0, box.y0, box.w, 0.16); }, C.frame, { lip: 0.6 });
  P.layer((g) => { for (let i = 0; i < 5; i++) { const x = box.x0 + box.w * (0.12 + i * 0.18); g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.62); g.lineTo(x + box.w * 0.06, box.y0 + box.h * 0.9); g.lineTo(x + box.w * 0.08, box.y0 + box.h * 0.9); g.lineTo(x + box.w * 0.02, box.y0 + box.h * 0.62); g.fill(); } }, 'rgba(255,255,255,0.55)', { shadow: 0, lip: 0, shade: 0 });
  P.layer((g) => { for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(box.x0 + box.w * (0.08 + i * 0.105), box.y0 + box.h * 0.12, box.h * 0.07, 0, 7); g.fill(); } }, '#e46f8f');   // 안쪽 꽃이 비침
  P.rim();
};
const wallPaint = (P) => {
  const { box } = P;
  P.gradient(P2.shade(C.wall, 0.06), P2.shade(C.wall, -0.08), 0.2);
  P.layer((g) => { const ww = box.w * 0.2, hh = box.h * 0.32; g.fillRect(box.x0 + box.w * 0.15, box.y0 + box.h * 0.42, ww, hh); g.fillRect(box.x1 - box.w * 0.15 - ww, box.y0 + box.h * 0.42, ww, hh); }, '#ffcf6a');
  P.layer((g) => { g.fillRect(-box.w * 0.09, box.y0, box.w * 0.18, box.h * 0.6); }, '#3f7a70');
  P.layer((g) => { g.fillRect(box.x0 + box.w * 0.12, box.y0 + box.h * 0.36, box.w * 0.26, box.h * 0.06); g.fillRect(box.x1 - box.w * 0.38, box.y0 + box.h * 0.36, box.w * 0.26, box.h * 0.06); }, '#e46f8f');   // 창가 꽃상자
  P.marks('brick', { color: P2.shade(C.wall, -0.3), alpha: 0.25, size: 0.06 });
  P.rim();
};
const roofPaint = (col) => (P) => { P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.12), 0); P.marks('scallop', { color: P2.shade(col, -0.35), alpha: 0.6, size: 0.09 }); P.rim(); };

// ---- 짓기 ----------------------------------------------------------------------------------------------------------
const H_ = { rows: [], title: null, caps: {}, end: null, world: [], mill: null };
const pop = (pts, paint, o) => H.popup(pts, paint, o);

// 꽃밭 5줄 (2컷에서 줄마다 피어남)
ROWS.forEach((row, ri) => {
  const hs = FIELD_X.map((x, i) => { const [pts, paint] = flowerClump(row.sp, 100 + ri * 10 + i); return pop(pts, paint, { x: x + (rnd() - 0.5) * 0.4, z: row.z + (rnd() - 0.5) * 0.3, cross: true, sway: 0.6, scale: 1.05 }); });
  H_.rows.push(hs);
});
// 농부와 소품
H_.world.push(H.popup(null, null, { node: farmer(), height: 3.8, x: SPOT.farmer[0], z: SPOT.farmer[1], yaw: 0.35, scale: 1.05 }));
mark(...SPOT.farmer, 2);
{ // 물뿌리개 · 꽃 상자
  const can = [P2.fromDrawing((g) => { D.rect(g, -0.45, 0, 0.9, 0.75, 0.12); D.poly(g, [[0.4, 0.5], [1.05, 0.95], [1.1, 0.85], [0.45, 0.35]]); D.rect(g, -0.25, 0.7, 0.5, 0.12); }, { w: 2.3, h: 1.1, name: 'can' }), (P) => { P.fill('#4fa3c7'); P.layer((g) => g.fillRect(-0.45, 0.3, 0.9, 0.1), '#2f7fa8'); P.rim(); }];
  H_.world.push(pop(...can, { x: -2.2, z: 7.2, yaw: -0.2, scale: 1.1 }));
  const crate = [P2.shape.rect(1.8, 1.0), (P) => { woodPaint('#b9844f', 3)(P); P.layer((g) => { for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-0.7 + k * 0.28, 1.0, 0.16, 0, 7); g.fill(); } }, C.tulip); }];
  H_.world.push(pop(...crate, { x: -5.6, z: 7.6, yaw: 0.25 }));
}
// 판매대: 카운터 + 줄무늬 차양 + 양동이 꽃
{
  const [x, z] = SPOT.stall;
  const counter = [P2.fromDrawing((g) => { D.rect(g, -2.4, 0, 4.8, 1.6, 0.1); D.rect(g, -2.5, 0, 0.25, 3.8); D.rect(g, 2.25, 0, 0.25, 3.8); D.poly(g, [[-2.8, 3.6], [2.8, 3.6], [2.6, 4.6], [-2.6, 4.6]]); for (let k = 0; k < 4; k++) D.ell(g, -1.6 + k * 1.05, 1.9, 0.45, 0.42); }, { w: 5.8, h: 4.8, name: 'stall' }),
    (P) => {
      P.fill(C.wood);
      P.layer((g) => { g.beginPath(); g.roundRect(-2.4, 0, 4.8, 1.6, 0.1); g.fill(); }, C.wood);
      P.layer((g) => { g.fillRect(-2.5, 0, 0.25, 3.8); g.fillRect(2.25, 0, 0.25, 3.8); }, P2.shade(C.wood, -0.2));
      P.layer((g) => { for (let k = 0; k < 6; k += 2) { g.beginPath(); g.moveTo(-2.8 + k * 0.933, 3.6); g.lineTo(-2.8 + (k + 1) * 0.933, 3.6); g.lineTo(-2.6 + (k + 1) * 0.866, 4.6); g.lineTo(-2.6 + k * 0.866, 4.6); g.fill(); } }, C.awnA);
      P.layer((g) => { for (let k = 1; k < 6; k += 2) { g.beginPath(); g.moveTo(-2.8 + k * 0.933, 3.6); g.lineTo(-2.8 + (k + 1) * 0.933, 3.6); g.lineTo(-2.6 + (k + 1) * 0.866, 4.6); g.lineTo(-2.6 + k * 0.866, 4.6); g.fill(); } }, C.awnB);
      [C.rose, C.tulip, C.sun, C.lily].forEach((col, k) => {
        P.layer((g) => { g.beginPath(); g.ellipse(-1.6 + k * 1.05, 1.9, 0.45, 0.42, 0, 0, 7); g.fill(); }, col);
        P.layer((g) => { for (let q = 0; q < 4; q++) { g.beginPath(); g.arc(-1.75 + k * 1.05 + (q % 2) * 0.3, 1.8 + Math.floor(q / 2) * 0.25, 0.1, 0, 7); g.fill(); } }, P2.shade(col, k === 3 ? -0.25 : 0.3));
      });
      P.layer((g) => { g.beginPath(); g.roundRect(-1.3, 0.4, 2.6, 0.8, 0.1); g.fill(); }, C.cream);
      P.draw((g) => { g.save(); g.scale(1, -1); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 0.52px KR'; g.fillStyle = '#c8344a'; g.fillText('꽃 시장', 0, -0.8); g.restore(); });
      P.rim();
    }];
  H_.world.push(pop(...counter, { x, z, yaw: 0.2, scale: 1.25 }));
  const bucket = (col) => [P2.fromDrawing((g) => { D.poly(g, [[-0.4, 0], [0.4, 0], [0.5, 0.7], [-0.5, 0.7]]); for (let k = 0; k < 5; k++) D.ell(g, -0.4 + k * 0.2, 1.05 + (k % 2) * 0.15, 0.2, 0.2); D.rect(g, -0.3, 0.6, 0.6, 0.5); }, { w: 1.3, h: 1.5, name: 'bucket' }),
    (P) => { P.fill(C.leaf); P.layer((g) => { g.beginPath(); g.moveTo(-0.4, 0); g.lineTo(0.4, 0); g.lineTo(0.5, 0.7); g.lineTo(-0.5, 0.7); g.fill(); }, '#4fa3c7'); P.layer((g) => { for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(-0.4 + k * 0.2, 1.05 + (k % 2) * 0.15, 0.18, 0, 7); g.fill(); } }, col); P.rim(); }];
  [[-3.6, 1.2, C.gerb], [-2.6, 2.3, C.tulip], [3.6, 1.0, C.sun], [2.6, 2.2, C.lily]].forEach(([dx, dz, col]) => H_.world.push(pop(...bucket(col), { x: x + dx, z: z + dz, yaw: 0.15, scale: 1.3 })));
  mark(x, z, 5); mark(x + 1, z + 7, 4.5); mark(x + 2, z + 12, 4);   // 판매대 앞은 비워 둠 (카메라가 보는 쪽)
}
// 유리온실 (상자 접기: 앞판·박공·지붕이 모두 유리)
{
  const [x, z] = SPOT.greenhouse;
  const node = boxFold({ w: 9, d: 6.5, wallH: 3.4, roofH: 2.4, paper: H.paper, seed: 31, paints: { front: glassPaint, gable: glassPaint, roof: glassPaint }, print: { pxPerUnit: 40 } });
  H_.world.push(H.popup(null, null, { node, height: 5.8, x, z, yaw: 0.3 }));
  mark(x, z, 7);
}
// 농가
{
  const [x, z] = SPOT.house;
  const node = boxFold({ w: 6, d: 4.5, wallH: 3.6, roofH: 2.6, paper: H.paper, seed: 41, paints: { front: wallPaint, gable: wallPaint, roof: roofPaint(C.roof) }, print: { pxPerUnit: 40 } });
  H_.world.push(H.popup(null, null, { node, height: 6.2, x, z, yaw: 0.25 }));
  mark(x, z, 6);
}
// 풍차: 탑 카드 + 도는 날개 카드
{
  const [x, z] = SPOT.mill;
  const tower = [P2.fromDrawing((g) => { D.poly(g, [[-1.7, 0], [1.7, 0], [1.05, 6.4], [-1.05, 6.4]]); D.poly(g, [[-1.4, 6.3], [1.4, 6.3], [0, 8.0]]); }, { w: 3.6, h: 8.1, name: 'mill' }),
    (P) => { P.gradient('#f6efe2', '#e2d6bd', 0.3); P.layer((g) => { g.beginPath(); g.moveTo(-1.4, 6.3); g.lineTo(1.4, 6.3); g.lineTo(0, 8.0); g.fill(); }, '#3e8c8c'); P.layer((g) => { g.beginPath(); g.roundRect(-0.45, 0, 0.9, 1.6, 0.4); g.fill(); g.fillRect(-0.3, 3.6, 0.6, 0.7); }, C.wood); P.marks('brick', { color: '#b8a888', alpha: 0.3, size: 0.07 }); P.rim(); }];
  const mh = pop(...tower, { x, z, yaw: -0.3, scale: 1.2 });
  const sail = [P2.fromDrawing((g) => { g.translate(0, 3.8); for (let k = 0; k < 4; k++) { g.save(); g.rotate((k * Math.PI) / 2 + 0.4); D.rect(g, -0.12, 0, 0.24, 3.4); D.rect(g, 0.1, 0.9, 0.85, 2.4, 0.05); g.restore(); } D.ell(g, 0, 0, 0.45, 0.45); }, { w: 7.8, h: 7.6, name: 'sail' }).map(([px, py]) => [px, py - 3.8]),
    (P) => { P.fill('#c9a46f'); P.layer((g) => { for (let k = 0; k < 4; k++) { g.save(); g.rotate((k * Math.PI) / 2 + 0.4); g.fillRect(0.1, 0.9, 0.85, 2.4); g.restore(); } }, C.cream); P.layer((g) => { for (let k = 0; k < 4; k++) { g.save(); g.rotate((k * Math.PI) / 2 + 0.4); for (let q = 0; q < 4; q++) g.fillRect(0.1, 1.2 + q * 0.55, 0.85, 0.06); g.restore(); } }, '#a8703f'); P.layer((g) => { g.beginPath(); g.arc(0, 0, 0.35, 0, 7); g.fill(); }, '#7a4e30'); P.rim(); }];
  const sailCard = makeCard(sail[0], { paint: sail[1], paper: H.paper, thickness: 0.06, edgeWidth: 0.05, pxPerUnit: 40, seed: 51, back: 'mirror', folds: [] });
  sailCard.position.set(0, 7.0, 0.25);
  mh.group.traverse((o) => { if (!H_.mill && o.isMesh) { H_.mill = o.parent; } });
  (H_.mill || mh.group).add(sailCard);
  H.onStep((t) => { sailCard.rotation.z = -t * 0.9; });
  H_.world.push(mh);
  mark(x, z, 4);
}
// 팻말들: 제목 + 컷마다 문구
H_.title = pop(...signCard(['꽃길농장', '봉오리일 때 잘라 파는 3D 화훼 농장'], { w: 11, h: 4.4, post: 1.6, size: 1.7, sub: 0.36, accent: C.tulip }), { x: SPOT.title[0], z: SPOT.title[1], yaw: 0.05, scale: 1.1 });
H_.caps.c2 = pop(...signCard(['봉오리일 때 수확!', '최상품 ★★★로 꽃 시장에'], { w: 8.2, h: 3.2, size: 0.95, sub: 0.62, accent: C.rose }), { x: SPOT.cap2[0], z: SPOT.cap2[1], yaw: 0.2 });
H_.caps.c3 = pop(...signCard(['양재 경매 시세로 판매', '오늘 값으로 팔고 주문 납품'], { w: 9.6, h: 3.2, size: 0.8, sub: 0.7, accent: '#3e8c8c' }), { x: SPOT.cap3[0], z: SPOT.cap3[1], yaw: 0.12 });
H_.caps.c4 = pop(...signCard(['온실 · 사계절 · 일꾼', '땅을 넓히고 농장을 키워요'], { w: 8.6, h: 3.2, size: 0.92, sub: 0.62, accent: '#5e8c61' }), { x: SPOT.cap4[0], z: SPOT.cap4[1], yaw: 0.25 });
H_.end = pop(...signCard(['지금 플레이!', 'sketchkim-hub.github.io/flower-farm-game'], { w: 12, h: 3.6, post: 1.2, size: 1.45, sub: 0.36, accent: '#d9546e', board: '#fff6e4' }), { x: SPOT.end[0], z: SPOT.end[1], yaw: 0.02, scale: 1.05 });
for (const k of ['title', 'cap2', 'cap3', 'cap4', 'end']) mark(...SPOT[k], 4.5);
// 끝 팻말은 제목 자리에 숨겨 두었다가 마지막 컷에 나타남 (처음부터 바닥에 인쇄돼 보이지 않게)
const hideEnd = () => { H_.end.group.visible = false; };
hideEnd(); H.onRestart(hideEnd);

// 판매대 · 온실 둘레 소품: 꽃 양동이 무리, 상자, 화분 줄, 덤불 (빈 바닥이 넓게 보이지 않게)
{
  const pot = (col, seed) => { const r = P2.rng(seed); const n = 3 + Math.floor(r() * 3); return [P2.fromDrawing((g) => { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.62; D.poly(g, [[x - 0.26, 0], [x + 0.26, 0], [x + 0.32, 0.5], [x - 0.32, 0.5]]); D.ell(g, x, 0.85 + (k % 2) * 0.15, 0.3, 0.32); D.rect(g, x - 0.05, 0.4, 0.1, 0.5); } D.rect(g, -n * 0.31, 0, n * 0.62, 0.25); }, { w: n * 0.7 + 0.4, h: 1.5, name: 'pots' }),
    (P) => { P.fill(C.leaf); P.layer((g) => { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.62; g.beginPath(); g.moveTo(x - 0.26, 0); g.lineTo(x + 0.26, 0); g.lineTo(x + 0.32, 0.5); g.lineTo(x - 0.32, 0.5); g.fill(); } }, '#c46a3c'); P.layer((g) => { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.62; g.beginPath(); g.ellipse(x, 0.85 + (k % 2) * 0.15, 0.28, 0.3, 0, 0, 7); g.fill(); } }, col); P.layer((g) => { for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 0.62; g.beginPath(); g.arc(x - 0.06, 0.9 + (k % 2) * 0.15, 0.09, 0, 7); g.fill(); } }, P2.shade(col, 0.4), { lip: 0.4 }); P.rim(); }]; };
  // 꽃 상자: 꽃송이까지 한 장으로 오림 (꽃이 윤곽 밖에 있어 잘려 나가던 것 수정)
  const crate = (col) => [P2.fromDrawing((g) => { D.rect(g, -0.85, 0, 1.7, 1.0); for (let k = 0; k < 6; k++) D.ell(g, -0.65 + k * 0.26, 1.05, 0.17, 0.17); }, { w: 1.9, h: 1.35, name: 'crate' }),
    (P) => { woodPaint('#b9844f', 3)(P); P.layer((g) => { for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-0.65 + k * 0.26, 1.05, 0.16, 0, 7); g.fill(); } }, col); P.layer((g) => { for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(-0.68 + k * 0.26, 1.09, 0.06, 0, 7); g.fill(); } }, P2.shade(col, 0.4), { lip: 0.4 }); P.rim(); }];
  const spots = [[7.5, 9.5, 'pot', C.tulip], [9.8, 10.5, 'crate', C.sun], [15.5, 1.5, 'pot', C.gerb], [17.8, 3, 'crate', C.rose], [8.5, -3, 'pot', C.lily], [11, -5.5, 'crate', C.tulip],
    [20, -10, 'pot', C.rose], [9.5, -12, 'pot', C.sun], [19.5, -16, 'crate', C.gerb], [12.5, -17, 'pot', C.tulip], [22.5, 2.5, 'pot', C.lily], [6, 1.5, 'crate', C.gerb]];
  spots.forEach(([x, z, kind, col], i) => { H_.world.push(pop(...(kind === 'pot' ? pot(col, 300 + i) : crate(col)), { x, z, yaw: -0.4 + (i % 3) * 0.2, scale: 1.15 })); mark(x, z, 1.4); });
  rnd = P2.rng(77);
  const loose = (sp, seed) => flowerClump(sp, seed);
  for (let gz = -22; gz <= 14; gz += 3.2) for (let gx = 3; gx <= 30; gx += 3.2) {
    const x = gx + (rnd() - 0.5) * 2.2, z = gz + (rnd() - 0.5) * 2.2;
    if (!free(x, z, 0.6) || rnd() < 0.35) continue;
    const kind = rnd();
    if (kind < 0.4) H_.world.push(pop(...bushCard(), { x, z, sway: 0.4, scale: 0.8 + rnd() * 0.3 }));
    else if (kind < 0.75) H_.world.push(pop(...loose(['tulip', 'gerb', 'rose', 'lily'][Math.floor(rnd() * 4)], 500 + Math.floor(rnd() * 999)), { x, z, cross: true, sway: 0.6, scale: 0.8 }));
    else H_.world.push(pop(...pot([C.tulip, C.sun, C.gerb, C.rose][Math.floor(rnd() * 4)], 900 + Math.floor(rnd() * 99)), { x, z, yaw: (rnd() - 0.5) * 0.6, scale: 1.1 }));
    mark(x, z, 1.2);
  }
  for (const [x, z] of [[6.5, 6], [19.5, 7], [7, -8], [21.5, -7.5], [10, -16], [18.5, -1.5], [13.5, -2.5], [4.5, -16], [23.5, -12]]) H_.world.push(pop(...bushCard(), { x, z, sway: 0.4, scale: 0.9 }));
}

// 둘레: 나무(십자) · 덤불 · 갈대
rnd = P2.rng(202);
const trees = [];
for (let i = 0; i < 260; i++) {
  const x = -48 + rnd() * 96, z = -50 + rnd() * 78;
  if (!free(x, z, 1.5) || trees.some(([a, b]) => Math.hypot(a - x, b - z) < 5)) continue;
  const lush = Math.sin(x * 0.11 + 1) * Math.sin(z * 0.13) + 0.3 * Math.sin(x * 0.3 + z * 0.2);
  if (lush > 0.15) { trees.push([x, z]); H_.world.push(pop(...treeCard(), { x, z, cross: true, sway: 0.7 })); }
  else if (lush > -0.35) H_.world.push(pop(...bushCard(), { x, z, sway: 0.4, yaw: (rnd() - 0.5) * 0.5 }));
}
for (let k = 0; k < 6; k++) { const a = 0.4 + k * 0.9, x = POND.x + Math.cos(a) * POND.rx * 1.1, z = POND.z + Math.sin(a) * POND.rz * 1.1; H_.world.push(pop(...bushCard(), { x, z, sway: 0.6, scale: 0.6 })); }

// ---- 생명: 나비 · 꽃잎 · 새떼 · 구름 그림자 ------------------------------------------------------------------------
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: H.heroHeight, seed: 41, wind: [0.9, 0.3], box: { w: 60, d: 50, h: 9 } });
life.flyers({ count: 12, colors: ['#fff6e0', '#f6c64a', '#f2a6bc'], anchors: ROWS.flatMap((r) => [[-18, r.z], [-10, r.z]]), roam: 2.2 });
life.fallers({ count: 50, cut: 'leaf', colors: ['#f6c6d2', '#fbf1dc', '#f2a6bc'], size: [0.16, 0.24], land: 10 });
life.flock({ size: 5, height: 5, every: 9, colors: ['#f6f1e6', '#e9e2d4'] });
life.cloudShadows({ count: 4 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));

// ---- 타임라인 (96 bpm, 한 마디 2.5 s): 4컷 × 3마디 = 30 s ---------------------------------------------------------
const BAR = 2.5, DUR = 30;
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const lerp = (a, b, u) => a + (b - a) * u;
const lerp3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
// 컷마다 한 가지 카메라 움직임
const SHOTS = [
  { t0: 0, t1: 7.5, from: { tgt: [-2, 1.6, 12], azim: 0.02, pitch: 48, dist: 24 }, to: { tgt: [-3.5, 1.6, 6.5], azim: -0.15, pitch: 40, dist: 20 },
    focus: (u) => [lerp(-2, -3.6, ease((u - 0.45) / 0.55)), 1.8, lerp(12.5, 6.4, ease((u - 0.45) / 0.55))], band: 0.4 },               // 제목 팻말 → 농부
  { t0: 7.5, t1: 15, from: { tgt: [-7, 1.6, 2], azim: -0.6, pitch: 36, dist: 19 }, to: { tgt: [-18, 1.8, -4], azim: -0.3, pitch: 40, dist: 19 }, band: 0.34 },   // 꽃밭 옆을 따라 트럭
  { t0: 15, t1: 22.5, from: { tgt: [14, 1.8, 5.5], azim: 0.02, pitch: 41, dist: 25 }, to: { tgt: [16.5, 2.4, -7.5], azim: 0.3, pitch: 42, dist: 25 },
    focus: (u) => [lerp(14, 16, u), 2, lerp(5.5, -9, u)], band: 0.42 },   // 판매대 → 온실로 궤도
  { t0: 22.5, t1: 30, from: { tgt: [2, 1.5, 6], azim: 0.12, pitch: 40, dist: 26 }, to: { tgt: [-1.5, 1.5, 3.5], azim: -0.04, pitch: 50, dist: 42 },
    focus: (u) => [lerp(2, -2, u), 1.6, lerp(6, 12, u)], band: 0.42 },                                                                   // 크레인 업, 전체 + 끝 팻말
];
const cam = (t) => {
  const s = SHOTS.find((q) => t < q.t1) || SHOTS[SHOTS.length - 1];
  const u = ease((t - s.t0) / (s.t1 - s.t0));
  const tgt = lerp3(s.from.tgt, s.to.tgt, u), azim = lerp(s.from.azim, s.to.azim, u), pitchDeg = lerp(s.from.pitch, s.to.pitch, u), dist = lerp(s.from.dist, s.to.dist, u);
  return { tgt, yaw: azim, dist, pitchDeg, u, s, pos: polarCameraPos({ target: tgt, azim, pitchDeg, dist, time: t, drift: 0.05 }) };
};
const check = checkContinuity(cam, { duration: DUR, fps: 30, cuts: SHOTS.slice(1).map((s) => s.t0) });
if (!check.ok) console.warn('camera path jumps', check.issues);
H.setCameraController((t, dt, ctx) => {
  const c = cam(t);
  ctx.target.set(...c.tgt); ctx.camera.position.set(...c.pos); ctx.camera.lookAt(ctx.target);
  ctx.fitShadow(ctx.lights, ctx.target);
  if (c.s.focus) ctx.setFocus(...c.s.focus(c.u)); else ctx.setFocus(...c.tgt);
  ctx.post.o.focusBand = c.s.band;
  // 마지막 컷은 노을빛으로
  const k = ease((t - 22.5) / 6);
  H.mixMood('day', 'golden', k * 0.85);
});

// 일어나는 순서 (모두 접힌 채 시작: 1컷 첫 0.6 s 는 인쇄된 바닥)
H.cue(0.6, () => H.fold(H_.title));
H.cue(1.4, () => H_.world.forEach((h, i) => H.fold(h, true, (i % 40) * 0.03)));
H.cue(8.0, () => H_.rows.forEach((row, ri) => row.forEach((h, i) => H.fold(h, true, ri * 0.55 + i * 0.07))));   // 꽃밭이 줄마다 피어남
H.cue(9.4, () => H.fold(H_.caps.c2));
H.cue(15.6, () => H.fold(H_.caps.c3));
H.cue(19.0, () => H.fold(H_.caps.c4));
H.cue(12.6, () => H.fold(H_.title, false));
H.cue(24.0, () => { H_.end.group.visible = true; H.fold(H_.end); });
H.cue(22.6, () => { H.fold(H_.caps.c2, false); H.fold(H_.caps.c3, false, 0.15); H.fold(H_.caps.c4, false, 0.3); });
// 접힌 팻말은 바닥에 누운 글씨가 겹쳐 보이지 않게 치움 (다시 시작하면 돌아옴)
H.cue(14.2, () => { H_.title.group.visible = false; });
H.cue(24.2, () => { for (const c of Object.values(H_.caps)) c.group.visible = false; });
H.onRestart(() => { H_.title.group.visible = true; for (const c of Object.values(H_.caps)) c.group.visible = true; });

// ---- 음악: 펠트 피아노, C 장조 96 bpm, 12마디 + 끝 화음 ---------------------------------------------------------
const bar = (chord, mel) => ({ beats: 4, chord, melody: mel, bass: [[0, chord[0], 0.3], [2, chord[0] + 7, 0.2]] });
const SCORE = {
  bpm: 96, gain: 0.6, wet: 0.3, reverbDuration: 2.4, seed: 5, startOffset: 0.05, fadeIn: 0.3, fadeOut: 1.6,
  bars: [
    bar([36, 43, 52, 55], [[0, 64], [1.5, 67], [3, 69]]), bar([35, 43, 50, 55], [[0, 67], [2, 64]]),
    bar([33, 40, 48, 52], [[0, 64], [1, 67], [2, 72], [3, 71]]), bar([29, 41, 45, 52], [[0, 69], [2, 65]]),
    bar([36, 43, 52, 55], [[0, 64], [1.5, 67], [3, 72]]), bar([31, 43, 50, 55], [[0, 74], [2, 71]]),
    bar([33, 40, 48, 52], [[0, 72], [1, 69], [2, 67], [3, 64]]), bar([29, 41, 45, 53], [[0, 65], [2, 69]]),
    bar([31, 43, 47, 50], [[0, 67], [1.5, 71], [3, 74]]), bar([36, 43, 52, 55], [[0, 72], [2, 76]]),
    bar([29, 41, 45, 52], [[0, 77], [2, 76], [3, 74]]), bar([31, 43, 50, 53], [[0, 74], [2, 71]]),
  ],
  flourishes: [{ t: 0.6, notes: [72, 76, 79, 84], step: 0.09, vel: 0.12 }, { t: 8.0, notes: [67, 72, 76, 79, 84], step: 0.11, vel: 0.12 }, { t: 24.0, notes: [72, 76, 79, 84, 88], step: 0.1, vel: 0.14 }],
  bells: [{ t: 24.05, midi: 84, vel: 0.1 }, { t: 28.5, midi: 72, vel: 0.08 }],
};
H.setMusicRenderer((sec, sr, from) => renderScoreOffline(SCORE, sec, { sampleRate: sr, from }));

H.start();
