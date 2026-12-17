// 📸 농장 자랑하기 스냅샷: 지금 농장 화면 + 농장 이름·날짜·난이도·재산·기록 카드 이미지 (1080×1350)
// main.js 에서는 setupSnapshot({...}) 한 번만 부르고, 💾 저장 창이 열리면 버튼을 끼워 넣음 (main.js 수정 최소화)
import * as THREE from 'three';
import { __t } from './i18n/index.js';
// 안드로이드 앱용 (웹에서는 쓰지 않음). 불러오면 Capacitor.Plugins 에 등록됨
import '@capacitor/filesystem';
import '@capacitor/share';

const W = 1080, H = 1350;
const PHOTO = { x: 50, y: 190, w: 980, h: 700 };
const FONT = 'Jua, "Noto Sans KR", sans-serif';
const SITE = 'flowerpathfarm.com';

const CSS = `
#snapModal { position: fixed; inset: 0; z-index: 70; background: #000a; display: grid; place-items: center; padding: max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom)); }
#snapModal .snap-card { background: var(--paper, #fff8ec); border: 2px solid var(--line, #d9c3a0); border-radius: 16px; box-shadow: 0 6px 0 #0003; padding: 12px; width: min(440px, 100%); max-height: 100%; display: flex; flex-direction: column; gap: 8px; }
#snapModal h2 { margin: 0; font-size: 20px; text-align: center; }
#snapModal .snap-imgwrap { flex: 1 1 auto; min-height: 0; display: grid; place-items: center; overflow: auto; }
#snapModal img { display: block; max-width: 100%; max-height: min(62vh, 640px); border-radius: 10px; border: 2px solid var(--line, #d9c3a0); background: #fff; -webkit-touch-callout: default; }
#snapModal .snap-note { margin: 0; font-size: 13px; text-align: center; opacity: .8; }
#snapModal .snap-btns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
#snapModal .snap-btns button { min-height: 46px; min-width: 96px; flex: 1 1 96px; font-size: 16px; border-radius: 12px; }
#snapShotBtn { margin-left: 4px; }
`;

export function setupSnapshot(ctx) {
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  // 💾 저장 창("이름·난이도 바꾸기" 버튼 옆)에 📸 농장 자랑하기 버튼 추가
  const body = document.getElementById('panelBody');
  const inject = () => {
    if (!body || body.querySelector('#snapShotBtn')) return;
    const rename = body.querySelector('#rename');
    if (!rename || !body.querySelector('#saveNow')) return;
    const b = document.createElement('button');
    b.className = 'pill';
    b.id = 'snapShotBtn';
    b.type = 'button';
    b.textContent = __t('📸 농장 자랑하기');
    rename.insertAdjacentElement('afterend', b);
    b.onclick = () => openSnapshot(ctx);
  };
  if (body) new MutationObserver(inject).observe(body, { childList: true });
  inject();
  window.__snapshot = { make: () => makeSnapshot(ctx), open: () => openSnapshot(ctx) };   // 테스트용
}

// ───────────── 농장 화면 찍기 ─────────────
// preserveDrawingBuffer 가 꺼져 있어도, 같은 작업 안에서 그린 직후 바로 복사하면 그림이 남아 있음
function captureFarm(ctx) {
  const { renderer, scene, camera } = ctx;
  const src = renderer.domElement;
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const aspect = camera.aspect;
  const tw = PHOTO.w, th = PHOTO.h;
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(tw, th, false);
    camera.aspect = tw / th;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    out.getContext('2d').drawImage(src, 0, 0, src.width, src.height, 0, 0, tw, th);
  } finally {
    renderer.setPixelRatio(pr);
    renderer.setSize(size.x, size.y, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  return out;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function fitText(g, text, maxW, start) {
  let px = start;
  do { g.font = px + 'px ' + FONT; px -= 2; } while (g.measureText(text).width > maxW && px > 18);
}
function drawFlower(g, x, y, r, petal, center) {
  g.save(); g.translate(x, y);
  g.fillStyle = petal;
  for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.38, r * 0.62, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = center; g.beginPath(); g.arc(0, 0, r * 0.34, 0, Math.PI * 2); g.fill();
  g.restore();
}

export async function makeSnapshot(ctx) {
  try { await document.fonts.load('40px Jua'); await document.fonts.ready; } catch { /* 글꼴 없으면 기본 글꼴 */ }
  const info = ctx.getInfo();
  const photo = captureFarm(ctx);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');

  // 배경
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#BFE6FF'); bg.addColorStop(0.45, '#E9F7DA'); bg.addColorStop(1, '#FFF3D6');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (const [x, y, r, p] of [[40, 60, 46, '#F7A8C4'], [1030, 90, 40, '#FFD166'], [20, 1300, 50, '#C9A0F0'], [1060, 1280, 54, '#F7A8C4'], [990, 1320, 30, '#FF8FA3']]) drawFlower(g, x, y, r, p, '#FFF4B0');

  // 제목 (로고)
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#D9546E'; g.font = '76px ' + FONT;
  g.fillText(__t('🌷 꽃길농장'), W / 2, 92);
  g.fillStyle = '#5E3A1E'; g.font = '34px ' + FONT;
  g.fillText(__t('우리 농장을 소개해요'), W / 2, 158);

  // 농장 사진
  g.save();
  g.shadowColor = '#0004'; g.shadowBlur = 24; g.shadowOffsetY = 8;
  g.fillStyle = '#fff'; roundRect(g, PHOTO.x - 10, PHOTO.y - 10, PHOTO.w + 20, PHOTO.h + 20, 30); g.fill();
  g.restore();
  g.save(); roundRect(g, PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h, 22); g.clip();
  g.drawImage(photo, PHOTO.x, PHOTO.y);
  g.restore();

  // 정보 카드
  const cy = 920, ch = 330;
  g.fillStyle = '#FFF8EC'; g.strokeStyle = '#D9C3A0'; g.lineWidth = 4;
  roundRect(g, 50, cy, 980, ch, 30); g.fill(); g.stroke();

  g.fillStyle = '#3B2F2A';
  const title = '🌷 ' + info.farmName;
  fitText(g, title, 900, 64);
  g.fillText(title, W / 2, cy + 62);
  g.strokeStyle = '#E8D6B8'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(110, cy + 112); g.lineTo(W - 110, cy + 112); g.stroke();

  const cells = [
    ['📅', __t('날짜'), info.date],
    ['🎚️', __t('난이도'), info.difficulty],
    ['⭐', __t('레벨'), 'Lv.' + info.level],
    ['💰', __t('재산'), info.money],
    ['💐', __t('수확한 꽃'), info.harvested],
    ['🌱', __t('밭'), info.fields],
  ];
  const colW = 980 / 3;
  cells.forEach(([ic, label, val], i) => {
    const cx = 50 + colW * (i % 3) + colW / 2;
    const y0 = cy + 150 + Math.floor(i / 3) * 100;
    g.fillStyle = '#8A6A4A'; g.font = '28px ' + FONT;
    g.fillText(ic + ' ' + label, cx, y0);
    g.fillStyle = '#3B2F2A';
    fitText(g, String(val), colW - 30, 40);
    g.fillText(String(val), cx, y0 + 46);
  });

  // 아래 주소
  g.fillStyle = '#5E8C61'; g.font = '36px ' + FONT;
  g.fillText('🌷 ' + SITE, W / 2, 1300);

  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  return { canvas: cv, blob, info };
}

// ───────────── 미리보기 창 ─────────────
let modal = null, current = null;
function closeModal() {
  if (!modal) return;
  if (current && current.url) URL.revokeObjectURL(current.url);
  modal.remove(); modal = null; current = null;
}
async function openSnapshot(ctx) {
  closeModal();
  let snap;
  try { snap = await makeSnapshot(ctx); } catch (e) { console.warn('snapshot', e); ctx.toast(__t('사진을 만들지 못했어요. 잠시 뒤 다시 해 주세요')); return; }
  if (!snap.blob) { ctx.toast(__t('사진을 만들지 못했어요. 잠시 뒤 다시 해 주세요')); return; }
  const url = URL.createObjectURL(snap.blob);
  current = { ...snap, url, name: fileName(snap.info.farmName) };
  modal = document.createElement('div');
  modal.id = 'snapModal';
  modal.setAttribute('role', 'dialog');
  modal.innerHTML = '<div class="snap-card">'
    + '<h2>' + __t('📸 농장 자랑하기') + '</h2>'
    + '<div class="snap-imgwrap"><img alt="' + __t('농장 스냅샷 미리보기') + '" src="' + url + '"></div>'
    + '<p class="snap-note" id="snapNote">' + __t('저장하거나 공유해 보세요. 농장 이름 말고 다른 개인 정보는 들어가지 않아요.') + '</p>'
    + '<div class="snap-btns">'
    + '<button class="btn" id="snapSave">' + __t('💾 저장') + '</button>'
    + '<button class="btn alt" id="snapShare">' + __t('📤 공유') + '</button>'
    + '<button class="btn" id="snapClose" style="background:#bbb">' + __t('닫기') + '</button>'
    + '</div></div>';
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  modal.querySelector('#snapClose').onclick = closeModal;
  modal.querySelector('#snapSave').onclick = () => saveImage(ctx);
  modal.querySelector('#snapShare').onclick = () => shareImage(ctx);
  modal.querySelector('#snapSave').focus({ preventScroll: true });
}
function fileName(farm) {
  const safe = String(farm || '꽃길농장').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 20);
  const d = new Date();
  return safe + '_' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.png';
}
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const hasPlugin = (n) => !!(window.Capacitor && window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable(n) && window.Capacitor.Plugins && window.Capacitor.Plugins[n]);
const note = (t) => { const n = modal && modal.querySelector('#snapNote'); if (n) n.textContent = t; };

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const blobToBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

// 안드로이드 앱: @capacitor/filesystem 이 들어 있으면 캐시에 저장하고 주소(uri)를 돌려줌. 없으면 null
async function nativeWrite(blob, name) {
  if (!isNative() || !hasPlugin('Filesystem')) return null;
  const FS = window.Capacitor.Plugins.Filesystem;
  const data = await blobToBase64(blob);
  await FS.writeFile({ path: 'snapshots/' + name, data, directory: 'CACHE', recursive: true });
  const { uri } = await FS.getUri({ path: 'snapshots/' + name, directory: 'CACHE' });
  return uri;
}
async function nativeShare(uri, title, text) {
  if (!hasPlugin('Share')) return false;
  await window.Capacitor.Plugins.Share.share({ title, text, files: [uri], dialogTitle: title });
  return true;
}
const cancelled = (e) => e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || '')));

async function saveImage(ctx) {
  if (!current) return;
  const { blob, name } = current;
  try {
    if (isNative()) {
      const uri = await nativeWrite(blob, name);
      if (uri && (await nativeShare(uri, __t('꽃길농장'), __t('내 농장 사진')))) return;   // 공유 창에서 '이미지 저장' 등을 고를 수 있음
      note(__t('사진을 길게 누르면 저장할 수 있어요'));
      return;
    }
    if (isIOS()) {   // 아이폰·아이패드 홈 화면 웹앱 등은 파일 내려받기가 안 될 수 있음
      note(__t('사진을 길게 눌러 저장해 주세요'));
      return;
    }
    downloadBlob(blob, name);
    ctx.toast(__t('💾 농장 사진을 저장했어요'));
  } catch (e) {
    if (cancelled(e)) return;
    note(__t('사진을 길게 누르면 저장할 수 있어요'));
  }
}

async function shareImage(ctx) {
  if (!current) return;
  const { blob, name, info } = current;
  const title = __t('꽃길농장');
  const text = '🌷 ' + info.farmName + ' · ' + SITE;
  try {
    if (isNative()) {
      const uri = await nativeWrite(blob, name);
      if (uri && (await nativeShare(uri, title, text))) return;
      note(__t('이 앱에서는 공유 창을 열 수 없어요. 사진을 길게 눌러 저장해 주세요'));
      return;
    }
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title, text });
      return;
    }
    downloadBlob(blob, name);
    ctx.toast(__t('이 브라우저는 바로 공유가 안 돼서 사진으로 저장했어요'));
  } catch (e) {
    if (cancelled(e)) return;   // 사용자가 공유 창을 닫음
    if (!isNative()) { downloadBlob(blob, name); ctx.toast(__t('공유하지 못해서 사진으로 저장했어요')); }
    else note(__t('공유하지 못했어요. 사진을 길게 눌러 저장해 주세요'));
  }
}
