// 📸 내 농장 자랑하기: HUD 버튼 → 예쁜 전경 사진 → 미리보기 → 올리기/공유
// main.js 에서는 setupFarmShare({...}) 한 번만 부릅니다.
import * as THREE from 'three';
import { __t } from './i18n/index.js';
import '@capacitor/filesystem';
import '@capacitor/share';
import {
  buildFarmShareSummary, sanitizeShareMessage, validateSharePayload,
  jpegBytesFromBase64, shareMessageKo, SHARE_LIMITS,
} from './farmShareCore.js';
import { backendMode, uploadFarmShare } from './farmShareBackend.js';
import { readCachedCode } from './referralBackend.js';

const FONT = 'Jua, "Noto Sans KR", sans-serif';
const MAX_W = 800;

const CSS = `
#btnFarmShare { position: absolute; right: max(12px, env(safe-area-inset-right)); bottom: calc(318px + env(safe-area-inset-bottom));
  z-index: 22; min-height: 44px; min-width: 44px; padding: 8px 12px; font-size: 14px; pointer-events: auto;
  background: var(--paper, #fff8ec); border: 2px solid var(--line, #d9c3a0); border-radius: 99px; box-shadow: 0 4px 0 #0002; }
@media (min-width: 641px) { #btnFarmShare { bottom: 96px; } }
#farmShareModal { position: fixed; inset: 0; z-index: 72; background: #000a; display: grid; place-items: center;
  padding: max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom)); }
#farmShareModal .fs-card { background: var(--paper, #fff8ec); border: 2px solid var(--line, #d9c3a0); border-radius: 16px;
  box-shadow: 0 6px 0 #0003; padding: 12px; width: min(440px, 100%); max-height: 100%; display: flex; flex-direction: column; gap: 8px; }
#farmShareModal h2 { margin: 0; font-size: 20px; text-align: center; }
#farmShareModal .fs-imgwrap { flex: 1 1 auto; min-height: 0; display: grid; place-items: center; overflow: auto; }
#farmShareModal img { display: block; max-width: 100%; max-height: min(48vh, 420px); border-radius: 10px; border: 2px solid var(--line, #d9c3a0); background: #fff; }
#farmShareModal label { font-size: 13px; }
#farmShareModal input[type=text] { width: 100%; min-height: 44px; border: 2px solid var(--line, #d9c3a0); border-radius: 10px;
  padding: 8px 10px; font: inherit; background: #fff; }
#farmShareModal .fs-note { margin: 0; font-size: 13px; text-align: center; opacity: .85; }
#farmShareModal .fs-link { word-break: break-all; font-size: 13px; text-align: center; }
#farmShareModal .fs-btns { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
#farmShareModal .fs-btns button { min-height: 46px; min-width: 96px; flex: 1 1 96px; font-size: 16px; border-radius: 12px; }
`;

const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const hasPlugin = (n) => !!(window.Capacitor && window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable(n) && window.Capacitor.Plugins && window.Capacitor.Plugins[n]);
const cancelled = (e) => e && (e.name === 'AbortError' || /cancel/i.test(String(e.message || '')));
const blobToBase64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });

function canvasToJpeg(cv, quality) {
  return new Promise((res) => cv.toBlob(res, 'image/jpeg', quality));
}

async function compressJpeg(srcCanvas) {
  const scale = Math.min(1, MAX_W / srcCanvas.width, MAX_W / srcCanvas.height);
  const w = Math.max(16, Math.round(srcCanvas.width * scale));
  const h = Math.max(16, Math.round(srcCanvas.height * scale));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(srcCanvas, 0, 0, w, h);
  let q = 0.74;
  let blob = await canvasToJpeg(cv, q);
  while (blob && blob.size > SHARE_LIMITS.imageBytes && q > 0.42) {
    q -= 0.08;
    blob = await canvasToJpeg(cv, q);
  }
  if (!blob) throw new Error('jpeg');
  if (blob.size > SHARE_LIMITS.imageBytes) throw new Error('too-big');
  return { blob, w, h };
}

function hideForShot() {
  const ids = ['hud', 'touch', 'toasts', 'panel', 'home', 'loading'];
  const prev = [];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el) continue;
    prev.push([el, el.hidden, el.style.visibility]);
    el.hidden = true;
    el.style.visibility = 'hidden';
  }
  document.querySelectorAll('#farmShareModal, #snapModal').forEach((el) => {
    prev.push([el, el.hidden, el.style.visibility]);
    el.style.visibility = 'hidden';
  });
  return () => {
    for (const [el, hidden, vis] of prev) {
      el.hidden = hidden;
      el.style.visibility = vis;
    }
  };
}

function placeCamera(camera, cam) {
  const dist = cam.shownDist ?? cam.dist;
  camera.position.set(
    cam.target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist,
    cam.target.y + Math.sin(cam.pitch) * dist,
    cam.target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist,
  );
  camera.lookAt(cam.target);
}

function captureOverview(ctx) {
  const { renderer, scene, camera, cam, overviewPos } = ctx;
  const restoreHud = hideForShot();
  const prev = {
    yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, shownDist: cam.shownDist,
    focus: cam.focus, target: cam.target.clone(),
  };
  const src = renderer.domElement;
  const size = renderer.getSize(new THREE.Vector2());
  const pr = renderer.getPixelRatio();
  const aspect = camera.aspect;
  const tw = 800;
  const th = Math.round(800 * Math.min(1.15, Math.max(0.72, size.y / Math.max(1, size.x))));
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  try {
    cam.yaw = 0.62;
    cam.pitch = 0.82;
    cam.dist = 26;
    cam.shownDist = 26;
    cam.focus = { pos: overviewPos, dist: 26, until: Infinity };
    cam.target.copy(overviewPos);
    placeCamera(camera, cam);
    renderer.setPixelRatio(1);
    renderer.setSize(tw, th, false);
    camera.aspect = tw / th;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    out.getContext('2d').drawImage(src, 0, 0, src.width, src.height, 0, 0, tw, th);
  } finally {
    cam.yaw = prev.yaw; cam.pitch = prev.pitch; cam.dist = prev.dist;
    cam.shownDist = prev.shownDist; cam.focus = prev.focus; cam.target.copy(prev.target);
    renderer.setPixelRatio(pr);
    renderer.setSize(size.x, size.y, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    placeCamera(camera, cam);
    renderer.render(scene, camera);
    restoreHud();
  }
  return out;
}

function drawShareCard(photo, summary) {
  const W = 800, H = 1000;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#BFE6FF'); bg.addColorStop(0.5, '#E9F7DA'); bg.addColorStop(1, '#FFF3D6');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#D9546E'; g.font = '48px ' + FONT;
  g.fillText(__t('꽃길농장'), W / 2, 52);
  g.fillStyle = '#5E3A1E'; g.font = '26px ' + FONT;
  g.fillText(__t('내 농장을 자랑해요'), W / 2, 96);
  const px = 36, py = 124, pw = 728, ph = 546;
  g.fillStyle = '#fff';
  g.fillRect(px - 8, py - 8, pw + 16, ph + 16);
  g.drawImage(photo, px, py, pw, ph);
  g.fillStyle = '#FFF8EC'; g.strokeStyle = '#D9C3A0'; g.lineWidth = 3;
  g.fillRect(36, 700, 728, 250);
  g.strokeRect(36, 700, 728, 250);
  g.fillStyle = '#3B2F2A'; g.font = '36px ' + FONT;
  g.fillText(summary.farmName, W / 2, 748);
  g.font = '22px ' + FONT; g.fillStyle = '#5E3A1E';
  g.fillText(`${summary.ownerName} · Lv.${summary.level} · ${summary.dateLabel}`, W / 2, 792);
  g.font = '20px ' + FONT;
  g.fillText(`${summary.moneyTier} · 심은 꽃 ${summary.plantedCount} · 시설 ${summary.facilityCount}`, W / 2, 836);
  g.fillStyle = '#5E8C61'; g.font = '22px ' + FONT;
  g.fillText('flowerpathfarm.com', W / 2, 910);
  return cv;
}

async function nativeWrite(blob, name) {
  if (!isNative() || !hasPlugin('Filesystem')) return null;
  const FS = window.Capacitor.Plugins.Filesystem;
  const data = await blobToBase64(blob);
  await FS.writeFile({ path: 'snapshots/' + name, data, directory: 'CACHE', recursive: true });
  const { uri } = await FS.getUri({ path: 'snapshots/' + name, directory: 'CACHE' });
  return uri;
}

async function nativeShare(opts) {
  if (!hasPlugin('Share')) return false;
  await window.Capacitor.Plugins.Share.share(opts);
  return true;
}

function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

let modal = null, current = null;
function closeModal() {
  if (!modal) return;
  if (current && current.url) URL.revokeObjectURL(current.url);
  modal.remove(); modal = null; current = null;
}
function note(t) { const n = modal && modal.querySelector('#fsNote'); if (n) n.textContent = t; }

async function shareNow(ctx, { url, text, blob, name }) {
  const title = __t('꽃길농장');
  try {
    if (isNative()) {
      if (url) {
        if (await nativeShare({ title, text, url, dialogTitle: title })) return;
      } else if (blob) {
        const uri = await nativeWrite(blob, name);
        if (uri && (await nativeShare({ title, text, files: [uri], dialogTitle: title }))) return;
      }
    }
    if (navigator.share) {
      const data = url ? { title, text, url } : (blob ? { title, text, files: [new File([blob], name, { type: 'image/jpeg' })] } : { title, text });
      if (!data.files || (navigator.canShare && navigator.canShare({ files: data.files }))) {
        await navigator.share(data);
        return;
      }
    }
    if (url && navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(url);
      ctx.toast(__t('링크를 복사했어요'));
      return;
    }
    if (blob) downloadBlob(blob, name);
    ctx.toast(__t('사진을 저장했어요'));
  } catch (e) {
    if (cancelled(e)) return;
    if (url && navigator.clipboard) {
      try { await navigator.clipboard.writeText(url); ctx.toast(__t('링크를 복사했어요')); return; } catch { /* 복사 실패 */ }
    }
    note(__t('공유하지 못했어요. 링크를 길게 눌러 복사해 주세요'));
  }
}

async function openShare(ctx) {
  closeModal();
  let photo, summary, card, jpeg;
  try {
    summary = buildFarmShareSummary(ctx.getState());
    photo = captureOverview(ctx);
    try { await document.fonts.load('40px Jua'); await document.fonts.ready; } catch { /* 기본 글꼴 */ }
    card = drawShareCard(photo, summary);
    jpeg = await compressJpeg(card);
  } catch (e) {
    console.warn('farmShare', e);
    ctx.toast(__t('사진을 만들지 못했어요. 잠시 뒤 다시 해 주세요'));
    return;
  }
  const url = URL.createObjectURL(jpeg.blob);
  const b64 = await blobToBase64(jpeg.blob);
  current = { summary, blob: jpeg.blob, url, b64, w: jpeg.w, h: jpeg.h, name: 'kkotgil-farm.jpg', shareUrl: '' };
  const mode = backendMode();
  modal = document.createElement('div');
  modal.id = 'farmShareModal';
  modal.setAttribute('role', 'dialog');
  modal.innerHTML = '<div class="fs-card">'
    + '<h2>' + __t('내 농장 자랑하기') + '</h2>'
    + '<div class="fs-imgwrap"><img alt="' + __t('농장 사진 미리보기') + '" src="' + url + '"></div>'
    + '<label>' + __t('한 줄 소개 (없어도 돼요)') + '<input id="fsMsg" type="text" maxlength="40" placeholder="' + __t('예: 봄 튤립이 한창이에요') + '"></label>'
    + '<p class="fs-note" id="fsNote">' + (mode === 'off'
      ? __t('공유 서버가 아직 연결되지 않아, 사진만 저장하거나 보낼 수 있어요.')
      : __t('올리면 링크가 생겨요. 이름·연락처 같은 개인 정보는 적지 마세요.')) + '</p>'
    + '<p class="fs-link" id="fsLink" hidden></p>'
    + '<div class="fs-btns">'
    + '<button class="btn" id="fsGo">' + (mode === 'off' ? __t('사진 공유') : __t('올리고 공유')) + '</button>'
    + '<button class="btn alt" id="fsCopy" hidden>' + __t('링크 복사') + '</button>'
    + '<button class="btn" id="fsClose" style="background:#bbb">' + __t('닫기') + '</button>'
    + '</div></div>';
  document.body.appendChild(modal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  modal.querySelector('#fsClose').onclick = closeModal;
  modal.querySelector('#fsCopy').onclick = async () => {
    if (!current || !current.shareUrl) return;
    try { await navigator.clipboard.writeText(current.shareUrl); ctx.toast(__t('링크를 복사했어요')); }
    catch { note(__t('링크를 길게 눌러 복사해 주세요')); }
  };
  modal.querySelector('#fsGo').onclick = () => confirmShare(ctx);
  modal.querySelector('#fsMsg').focus({ preventScroll: true });
}

async function confirmShare(ctx) {
  if (!current || !modal) return;
  const btn = modal.querySelector('#fsGo');
  btn.disabled = true;
  const message = sanitizeShareMessage(modal.querySelector('#fsMsg').value);
  const mode = backendMode();
  try {
    if (mode === 'off') {
      await shareNow(ctx, { text: shareMessageKo(current.summary, ''), blob: current.blob, name: current.name });
      btn.disabled = false;
      return;
    }
    note(__t('농장 사진을 올리는 중이에요…'));
    const payload = {
      ...current.summary,
      message,
      image: current.b64,
      imageMime: 'image/jpeg',
      imageBytes: current.blob.size || jpegBytesFromBase64(current.b64),
      imageW: current.w,
      imageH: current.h,
      refCode: readCachedCode(),
    };
    const checked = validateSharePayload(payload);
    if (!checked.ok) { note(__t('올릴 내용을 다시 확인해 주세요')); btn.disabled = false; return; }
    const up = await uploadFarmShare(checked.value);
    current.shareUrl = up.url;
    const link = modal.querySelector('#fsLink');
    link.hidden = false;
    link.textContent = up.url;
    modal.querySelector('#fsCopy').hidden = false;
    btn.textContent = __t('다시 공유');
    note(__t('링크가 준비됐어요. 친구에게 보내 보세요.'));
    await shareNow(ctx, { url: up.url, text: shareMessageKo(current.summary, up.url) });
  } catch (e) {
    console.warn('farmShare upload', e);
    const msg = String(e && e.message || '');
    if (/permission|cooldown|resource-exhausted/i.test(msg) || /Missing or insufficient permissions/i.test(msg)) {
      note(__t('잠시 뒤에 다시 올려 주세요. 너무 자주 올릴 수는 없어요.'));
    } else {
      note(__t('올리지 못했어요. 사진만 공유할 수 있어요.'));
      await shareNow(ctx, { text: shareMessageKo(current.summary, ''), blob: current.blob, name: current.name });
    }
  }
  btn.disabled = false;
}

function injectButton(open) {
  const hud = document.getElementById('hud');
  if (!hud || hud.querySelector('#btnFarmShare')) return;
  const b = document.createElement('button');
  b.id = 'btnFarmShare';
  b.className = 'pill';
  b.type = 'button';
  b.title = '내 농장 자랑하기';
  b.textContent = '📸 내 농장 자랑하기';
  hud.appendChild(b);
  b.onclick = () => open();
}

export function setupFarmShare(ctx) {
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const open = () => openShare(ctx);
  injectButton(open);
  const hud = document.getElementById('hud');
  if (hud) new MutationObserver(() => injectButton(open)).observe(hud, { attributes: true, childList: true, subtree: true });
  window.__farmShare = { open, capture: () => captureOverview(ctx) };
}
