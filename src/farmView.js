// 공개 농장 구경 페이지 (farm.html)
import { lookSummary } from './farmShareCore.js';
import {
  backendMode, getFarmShare, listLatestShares, deleteFarmShare, reportFarmShare,
  currentUid, myShareIds, imageDataUrl, shareMockEnabled,
} from './farmShareBackend.js';
import { farmSharePlayLinks, parseReferralCode, captureReferralFromSearch } from './referralCore.js';

const $ = (id) => document.getElementById(id);

function applyReferralLinks(code) {
  const links = farmSharePlayLinks(code, location.origin.includes('flowerpathfarm.com') || location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? location.origin : 'https://flowerpathfarm.com');
  $('btnPlay').href = links.code ? `./index.html?ref=${encodeURIComponent(links.code)}` : './index.html';
  $('btnStore').href = links.store;
}

function demoShare() {
  const cv = document.createElement('canvas');
  cv.width = 800; cv.height = 600;
  const g = cv.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 600);
  sky.addColorStop(0, '#BFE6FF'); sky.addColorStop(1, '#8FCB7A');
  g.fillStyle = sky; g.fillRect(0, 0, 800, 600);
  g.fillStyle = '#6BAA58'; g.fillRect(0, 340, 800, 260);
  g.fillStyle = '#C4A574'; g.fillRect(80, 380, 640, 160);
  for (let i = 0; i < 18; i++) {
    g.fillStyle = i % 3 === 0 ? '#F7A8C4' : i % 3 === 1 ? '#FFD166' : '#E85D75';
    g.beginPath(); g.arc(120 + (i % 6) * 100, 420 + Math.floor(i / 6) * 40, 16, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = '#fff8ec'; g.fillRect(0, 0, 800, 70);
  g.fillStyle = '#D9546E'; g.font = '36px sans-serif'; g.textAlign = 'center';
  g.fillText('꽃길농장 미리보기', 400, 46);
  const image = cv.toDataURL('image/jpeg', 0.8).split(',')[1];
  return {
    id: 'demo', uid: '', farmName: '햇살농장', ownerName: '하나',
    message: '봄 튤립이 한창이에요', level: 4, seasonName: '봄', seasonDay: 3,
    dateLabel: '봄 3일', moneyTier: '100만 원대', plantedCount: 18, facilityCount: 4,
    harvested: 36, look: { hat: 'hat_straw', hair: 'hair_braid', top: 'top_apron', boots: 'boot_brown', accessory: 'acc_shears' },
    image, imageMime: 'image/jpeg', createdAt: Date.now(),
  };
}

function setStatus(t) { $('farmStatus').textContent = t || ''; }

function renderShare(share, { mine }) {
  $('farmEmpty').hidden = true;
  $('farmView').hidden = false;
  $('farmPhoto').src = share.id === 'demo' ? `data:image/jpeg;base64,${share.image}` : imageDataUrl(share);
  $('farmPhoto').alt = `${share.farmName} 농장 사진`;
  $('farmTitle').textContent = share.farmName;
  $('farmOwner').textContent = `${share.ownerName}의 농장`;
  $('farmMsg').textContent = share.message || '한 줄 소개는 없어요.';
  $('farmMsg').hidden = false;
  const rows = [
    ['레벨', 'Lv.' + share.level],
    ['날짜', share.dateLabel],
    ['재산', share.moneyTier],
    ['심은 꽃', share.plantedCount + '칸'],
    ['시설·일꾼', share.facilityCount + '개'],
    ['수확한 꽃', (share.harvested || 0).toLocaleString('ko-KR') + '속'],
  ];
  const look = lookSummary(share.look);
  if (look) rows.push(['주인 차림', look]);
  $('farmStats').innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('btnDelete').hidden = !mine;
  document.title = `${share.farmName} · 꽃길농장`;
}

async function loadLatest(exceptId) {
  const box = $('farmLatest');
  const list = $('farmLatestList');
  try {
    const items = (await listLatestShares(8)).filter((s) => s.id !== exceptId).slice(0, 6);
    if (!items.length) { box.hidden = true; return; }
    box.hidden = false;
    list.innerHTML = items.map((s) => {
      const href = `farm.html?id=${encodeURIComponent(s.id)}${shareMockEnabled() ? '&shareMock=1' : ''}`;
      return `<a class="farm-latest-card" href="${href}"><img alt="" src="${imageDataUrl(s)}"><span>${s.farmName}</span><small>${s.ownerName} · ${s.dateLabel}</small></a>`;
    }).join('');
  } catch {
    box.hidden = true;
  }
}

async function main() {
  const params = new URLSearchParams(location.search);
  const id = params.get('id') || '';
  const demo = id === 'demo' || params.get('demo') === '1';
  applyReferralLinks(captureReferralFromSearch(location.search));

  if (demo) {
    renderShare(demoShare(), { mine: false });
    setStatus('미리보기 화면입니다. 실제 공유 글이 아닙니다.');
    $('farmLatest').hidden = true;
    return;
  }

  const mode = backendMode();
  if (mode === 'off') {
    $('farmEmpty').hidden = false;
    $('farmView').hidden = true;
    setStatus('아직 공유 서버가 연결되지 않았어요. 게임에서 농장을 키운 뒤 다시 찾아와 주세요.');
    return;
  }
  if (!id) {
    $('farmEmpty').hidden = false;
    $('farmView').hidden = true;
    setStatus('공유된 농장 주소가 아니에요. 아래에서 최근 농장을 구경해 보세요.');
    await loadLatest('');
    return;
  }

  setStatus('농장을 불러오는 중이에요…');
  try {
    const share = await getFarmShare(id);
    if (!share) {
      $('farmEmpty').hidden = false;
      $('farmView').hidden = true;
      setStatus('이 농장 자랑은 지워졌거나 주소가 잘못됐어요.');
      await loadLatest(id);
      return;
    }
    const uid = await currentUid();
    const mine = !!(uid && share.uid && uid === share.uid) || myShareIds().includes(id);
    renderShare(share, { mine: mine && share.uid === uid });
    applyReferralLinks(parseReferralCode(share.refCode) || captureReferralFromSearch(location.search));
    setStatus('');
    await loadLatest(id);

    $('btnDelete').onclick = async () => {
      if (!confirm('이 자랑 글을 지울까요? 링크를 가진 사람도 더 이상 볼 수 없어요.')) return;
      try {
        await deleteFarmShare(id);
        $('farmView').hidden = true;
        $('farmEmpty').hidden = false;
        setStatus('자랑 글을 지웠어요.');
      } catch {
        setStatus('지우지 못했어요. 글을 올린 기기에서 다시 시도해 주세요.');
      }
    };
    $('btnReport').onclick = async () => {
      const reason = prompt('어떤 점이 불편한가요? (광고·도배, 욕설, 개인정보 등)', '광고·도배');
      if (reason == null) return;
      try {
        await reportFarmShare(id, reason || '기타');
        setStatus('신고를 받았어요. 살펴본 뒤 조치할게요.');
      } catch {
        setStatus('신고를 보내지 못했어요. 잠시 뒤 다시 해 주세요.');
      }
    };
  } catch (e) {
    console.warn(e);
    $('farmEmpty').hidden = false;
    setStatus('농장을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.');
  }
}

main();
