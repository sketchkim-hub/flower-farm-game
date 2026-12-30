// 스마트팜 창: 퀘스트, 제어실, 진단, 도감, 존 안내
import {
  STAGES, SMARTFARM_SKILL, HYDRO_CROPS, DIAGNOSIS_CARDS, DIAGNOSIS_CHOICES, ENCYCLOPEDIA,
  stageCost, expertiseNeed, expertiseMet, canStartStage, nextQuestHint, sensorBars,
  climateStable, waterStable, visitorSatisfaction, attractionCount,
} from './smartfarm.js';

const won = (n) => `${Math.round(n).toLocaleString('ko-KR')}원`;

function barRow(s) {
  const span = Math.max(0.001, s.range.max - s.range.min);
  const pct = Math.max(0, Math.min(100, ((s.value - s.range.min) / span) * 100));
  return `<div class="sf-bar ${s.ok ? 'ok' : 'bad'}"><span>${s.label}</span><b>${Number(s.value).toFixed(s.key === 'ph' || s.key === 'ec' || s.key === 'ammonia' || s.key === 'nitrate' || s.key === 'oxygen' ? 2 : 1)}${s.unit}</b>
    <i><em style="width:${pct}%"></em></i><small>적정 ${s.range.min}–${s.range.max}${s.unit}</small></div>`;
}

export function questHtml(sf, { gold, mode, sp }) {
  const rows = STAGES.map((st) => {
    const done = sf.stage >= st.id;
    const building = sf.constructing === st.id;
    const cost = stageCost(st.id, mode);
    const need = expertiseNeed(st.id);
    const ready = !done && !building && sf.stage === st.id - 1 && expertiseMet(sf, st.id);
    const chk = canStartStage(sf, st.id, gold, mode);
    const why = done ? '완료' : building ? `공사 중 · ${sf.constructLeft}일` : !sf.learned ? '최종 스킬 먼저' : sf.stage !== st.id - 1 ? '이전 단계 먼저' : !expertiseMet(sf, st.id) ? need.text : gold < cost ? '돈 부족' : '';
    return `<div class="skill ${done ? 'done' : ''}"><div class="ic">${st.icon}</div><div><b>${st.id}단계 · ${st.name}</b> <span class="muted">${won(cost)}</span>
      <div class="muted">${st.desc}</div><div class="muted">전문성: ${need.text}${done || expertiseMet(sf, st.id) || st.id === 1 ? '' : ' · 아직'}</div></div>
      <button class="btn sf-btn" data-sfstage="${st.id}" ${chk.ok ? '' : 'disabled'}>${done ? '✔ 완료' : building ? '공사 중' : chk.ok ? '착공' : why}</button></div>`;
  }).join('');
  return `<h2>🏭 꽃길 스마트팜</h2>
    <p>${nextQuestHint(sf)}</p>
    <p class="muted">현실 난이도 총 투자 3억원 · 지금 난이도 합계 ${won(STAGES.reduce((a, s) => a + stageCost(s.id, mode), 0))} · 전문성 ${sf.expertise} · 남은 스킬 포인트 ${sp}</p>
    <p class="muted">온도·습도 안정 ${sf.climateDays}일 · 수질 안정 ${sf.waterDays}일 · 진단 ${sf.diagnosed.length}개</p>
    <div style="display:grid;gap:6px">${rows}</div>
    <p style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <button class="btn alt sf-btn" data-sf="book">📘 학습 도감</button>
      <button class="btn alt sf-btn" data-sf="control">📟 환경 제어실</button>
    </p>`;
}

export function skillBlockHtml(sf, ctx) {
  const st = ctx.unlock;
  const why = sf.learned ? '습득' : st.reason === 'gh2' ? '유리온실 필요' : st.reason === 'greenhouse' ? '온실 관리 2단계' : st.reason === 'level' ? 'Lv.10 필요' : st.reason === 'sp' ? '포인트 3 필요' : '배우기';
  return `<h3>🏭 최종 스킬</h3>
    <div class="skill ${sf.learned ? 'done' : ''}"><div class="ic">${SMARTFARM_SKILL.icon}</div>
      <div><b>최종 스킬 「${SMARTFARM_SKILL.name}」</b> <span class="muted">스킬 포인트 ${SMARTFARM_SKILL.sp}</span>
        <div class="muted">유리온실(온실 2호) + 온실 관리 2단계 이상 + Lv.10 이상. 배우면 최종 퀘스트 「꽃길 스마트팜」과 학습 도감이 열립니다.</div></div>
      <button class="btn sf-btn" data-sflearn ${sf.learned || !st.ok ? 'disabled' : ''}>${why}</button></div>
    ${sf.learned ? `<p><button class="btn alt sf-btn" data-sf="quest">🏭 꽃길 스마트팜 퀘스트</button></p>` : ''}`;
}

export function controlHtml(sf) {
  const bars = sensorBars(sf).map(barRow).join('');
  const card = sf.pendingCard ? DIAGNOSIS_CARDS.find((c) => c.id === sf.pendingCard) : null;
  return `<h2>📟 환경 제어실</h2>
    <p class="muted">적정은 초록, 벗어나면 표시됩니다. 자동 제어 ${sf.autoLevel}단계 · 전문성 ${sf.expertise}</p>
    <div class="sf-dash">${bars}</div>
    <p class="muted">${climateStable(sf.env, sf.stage) ? '온습도·양액이 안정적이에요' : '범위를 벗어난 값이 있어요'} ${sf.stage >= 3 ? (waterStable(sf.aqua) ? ' · 수질 안정' : ' · 수질 주의') : ''}</p>
    <div class="sf-controls">
      <label>목표 온도 <input type="number" id="sfTemp" min="16" max="32" step="0.5" value="${sf.env.targetTemp}"></label>
      <label>목표 습도 <input type="number" id="sfHum" min="40" max="90" step="1" value="${sf.env.targetHumidity}"></label>
      ${sf.stage >= 2 ? `<label>목표 EC <input type="number" id="sfEc" min="0.6" max="3" step="0.1" value="${sf.env.targetEc}"></label>
      <label>목표 pH <input type="number" id="sfPh" min="5" max="7.5" step="0.1" value="${sf.env.targetPh}"></label>` : ''}
      <label>LED 시간 <input type="number" id="sfLed" min="8" max="18" step="1" value="${sf.env.ledHours}"></label>
      <label>LED 색 <select id="sfLedC"><option value="grow" ${sf.env.ledColor === 'grow' ? 'selected' : ''}>생장(보라)</option><option value="bloom" ${sf.env.ledColor === 'bloom' ? 'selected' : ''}>개화(분홍)</option></select></label>
    </div>
    <p><button class="btn sf-btn" data-sf="apply">목표값 적용</button>
      ${sf.stage >= 3 && sf.autoLevel < 3 ? `<button class="btn alt sf-btn" data-sf="auto">자동 제어 올리기 (${sf.autoLevel}→${sf.autoLevel + 1})</button>` : ''}</p>
    ${card ? diagnosisHtml(card) : '<p class="muted">지금은 진단 카드가 없어요. 환경이 흔들리면 증상 카드가 나타납니다.</p>'}
    <p class="muted">순환: ${sf.cycleNote || '먹이 → 암모니아 → 아질산 → 질산염 → 식물 흡수 → 정화수'}</p>
    <p><button class="btn alt sf-btn" data-sf="book">📘 학습 도감</button> <button class="btn alt sf-btn" data-sf="quest">퀘스트</button></p>`;
}

export function diagnosisHtml(card) {
  return `<div class="sf-card"><h3>💊 진단 카드</h3><p><b>${card.symptom}</b></p><p class="muted">원인을 고르면 도감에 기록됩니다.</p>
    <div class="sf-choices">${DIAGNOSIS_CHOICES.map((c) => `<button class="btn alt sf-btn" data-sfdiag="${card.id}" data-ans="${c.id}">${c.label}</button>`).join('')}</div></div>`;
}

export function hydroHtml(sf) {
  const beds = sf.beds.map((b, i) => {
    const crop = b.crop ? HYDRO_CROPS[b.crop] : null;
    return `<div class="skill"><div class="ic">${crop ? crop.icon : '⬜'}</div><div><b>베드 ${i + 1}</b>
      <div class="muted">${crop ? `${crop.name} · ${b.ready ? '수확 가능' : `${b.growth.toFixed(1)}/${crop.days}일`}` : '비어 있음'}</div></div>
      ${b.ready ? `<button class="btn sf-btn" data-sfharv="${i}">수확</button>` : `<span>${Object.entries(HYDRO_CROPS).map(([k, c]) => `<button class="pill sf-btn" data-sfplant="${i}:${k}">${c.icon}</button>`).join(' ')}</span>`}</div>`;
  }).join('');
  return `<h2>🥬 수경재배 존</h2>
    <p class="muted">흙 없이 양액으로 키웁니다. 환경이 안정되면 수확량이 늘어요. 작물은 죽지 않고 품질·수확량만 줄어요.</p>
    <p>재고: 상추 ${sf.stock.lettuce} · 바질 ${sf.stock.basil} · 딸기 ${sf.stock.strawberry} · 허브 ${sf.stock.herb} · 허브차 ${sf.stock.tea}</p>
    <div style="display:grid;gap:6px">${beds}</div>
    <p><button class="btn sf-btn" data-sf="harvall">준비된 베드 모두 수확</button></p>`;
}

export function aquaHtml(sf) {
  const a = sf.aqua;
  return `<h2>🐟 물고기 동시 양식 존</h2>
    <p>관상 열대어 <b>${Math.round(a.tropical)}</b>마리 · 철갑상어 <b>${Math.round(a.sturgeon)}</b>마리</p>
    <p class="muted">제천 아열대스마트팜처럼 열대어가 볼거리이고, 보령 개화허브랜드처럼 철갑상어를 함께 둡니다.</p>
    <div class="sf-dash">
      ${sensorBars({ ...sf, stage: Math.max(sf.stage, 3) }).filter((s) => ['ammonia', 'nitrate', 'oxygen'].includes(s.key)).map(barRow).join('')}
    </div>
    <p>암모니아 ${a.ammonia.toFixed(2)} · 아질산 ${a.nitrite.toFixed(2)} · 질산염 ${a.nitrate.toFixed(1)} · 산소 ${a.oxygen.toFixed(1)} · 수온 ${a.waterTemp.toFixed(1)}℃</p>
    <p class="muted">${sf.cycleNote || '먹이 → 암모니아 → 아질산 → 질산염 → 식물 흡수 → 정화수'}</p>
    <p>오늘 먹이량
      <button class="btn alt sf-btn" data-sffeed="1">조금</button>
      <button class="btn alt sf-btn" data-sffeed="2">보통</button>
      <button class="btn alt sf-btn" data-sffeed="4">많이</button>
    </p>`;
}

export function cultureHtml(sf) {
  const sat = visitorSatisfaction(sf);
  return `<h2>☕ 문화공간</h2>
    <p>꽃·허브 전시, 힐링 카페, 포토존. 방문객 만족도 <b>${sat}</b> · 볼거리 ${attractionCount(sf)}개</p>
    <p class="muted">환경이 안정되고 수경재배·물고기·전시가 있으면 방문객이 더 머물어요. 입장 수익은 후반 보상 수준입니다.</p>
    <p>어제 방문객 ${sf.visitors}명 · 스마트팜 수입 ${won(sf.lastIncome || 0)} · 운영비 ${won(sf.lastCost || 0)}</p>`;
}

export function shopHtmlSf(sf) {
  return `<h2>🛍️ 스마트팜 샵</h2>
    <p>꽃·허브·허브차·미니 수경키트를 직판합니다. 수확물이 있으면 매일 조금씩 팔려요.</p>
    <p>재고: 상추 ${sf.stock.lettuce} · 바질 ${sf.stock.basil} · 딸기 ${sf.stock.strawberry} · 허브 ${sf.stock.herb} · 허브차 ${sf.stock.tea}</p>
    <p>어제 직판·입장 합계 ${won(sf.lastIncome || 0)}</p>
    ${sf.stage >= 5 && !sf.harvestOrderDone ? `<p><button class="btn sf-btn" data-sf="order">수확물 6개 납품 주문</button> <span class="muted">6단계 전문성 조건</span></p>` : ''}
    ${sf.opened ? '<p><b>🎉 꽃길 스마트팜 개장!</b> 칭호: 스마트팜 농장주</p>' : ''}`;
}

export function bookHtml(sf) {
  return `<h2>📘 스마트팜 학습 도감</h2>
    <p class="muted">플레이하며 항목이 하나씩 열려요. ${sf.encyclopedia.length}/${ENCYCLOPEDIA.length}</p>
    <div style="display:grid;gap:8px">${ENCYCLOPEDIA.map((e) => {
      const open = sf.encyclopedia.includes(e.id);
      return `<div class="skill"><div class="ic">${open ? '📖' : '🔒'}</div><div><b>${e.title}</b><div class="muted">${open ? e.body : '아직 잠겨 있어요. 해당 존을 열거나 진단을 맞히면 기록됩니다.'}</div></div></div>`;
    }).join('')}</div>`;
}

export function endingHtml(sf) {
  return `<h2>🎉 꽃길 스마트팜 개장</h2>
    <p>설계부터 샵까지 여섯 단계를 마쳤습니다. 방문객이 온실을 둘러보고, 수경 작물과 물고기가 한 순환으로 이어집니다.</p>
    <p>칭호: <b>${sf.title || '스마트팜 농장주'}</b></p>
    <p class="muted">실제 스마트팜은 큰 투자와 교육이 필요합니다. 도감 마지막 장에 그 내용을 적어 두었어요.</p>
    <p><button class="btn sf-btn" data-sf="book">📘 학습 도감 보기</button></p>`;
}

export function tutorialHtml(stage) {
  const texts = {
    1: '스마트팜 온실이 섰어요. 문 앞에서 E로 들어가면 별도 내부 맵입니다. 먼저 환경 제어실에서 온도·습도를 사흘 맞춰 보세요.',
    2: '수경재배 존이 열렸어요. 흙 없이 양액으로 키우며, 온도가 높으면 잎이 처집니다. 베드에서 심고 수확하세요.',
    3: 'EC·pH 센서가 달렸어요. 잎 끝이 타면 양분이 진한 경우가 많아요. 진단 카드 3개를 맞히면 다음 단계가 열립니다.',
    4: '열대어와 철갑상어 수조가 생겼어요. 먹이 → 암모니아 → 아질산 → 질산염 → 식물 흡수 순환을 지키세요.',
    5: '문화공간이 열렸어요. 전시·카페·포토존을 둘러보는 방문객이 생기고, 만족도가 입장 수익에 반영됩니다.',
    6: '샵이 열리고 개장식이 열립니다. 수확물을 진열하면 직판 수익이 들어와요.',
  };
  return `<h2>🏭 스마트팜 안내</h2><p>${texts[stage] || texts[1]}</p>`;
}
