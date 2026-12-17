// 방치 농장(자동 농사): 앱을 닫아 둔 동안 실제 날짜 하루마다 게임 하루를 대신 농사 짓기
// 앱·웹은 꺼져 있으면 돌지 않으므로, 다시 들어왔을 때 지난 날짜만큼 몰아서 계산하고 보고서를 보여 줌
// 숫자는 모두 '초기 설계값'(테스트하며 조정). 보석·인앱 상품·광고는 절대 쓰지 않음
import './idle.css';

export const IDLE_DESIGN = {
  yield: 0.7,        // 자동 수확량 = 직접 수확의 70%
  maxDays: 7,        // 한 번에 몰아서 계산하는 최대 일수
  futureReset: 30,   // 저장된 날짜가 오늘보다 30일 넘게 미래면(시계 조작) 보상 없이 오늘로 맞춤
  seedKeep: 170000,  // 확장형이 땅을 사고도 씨앗값으로 남겨 두는 돈
  // 자동 농사에 쓸모 있는 확장만, 이 순서로 하나씩 (물탱크·저장고 증설은 직접 플레이용이라 사지 않음)
  buyOrder: ['north', 'gh1', 'south', 'gh1b', 'east', 'gh2'],
};

export const STRATS = {
  wealth: { icon: '💰', name: '재산 증식형', short: '재산', desc: '돈이 가장 많이 남는 꽃을 골라 심고, 수확하면 바로 팔아 돈을 모아요. 땅·시설은 사지 않아요.', till: 2, clear: 0, buy: 'none' },
  expand: { icon: '🏡', name: '농장 확장형', short: '확장', desc: '번 돈으로 새 밭·온실·물탱크를 사고, 새 땅을 개간해 밭을 늘려요.', till: 8, clear: 6, buy: 'asap' },
  balance: { icon: '⚖️', name: '균형형', short: '균형', desc: '돈의 절반은 남겨 두고, 여유가 있을 때만 땅·시설을 사요.', till: 4, clear: 3, buy: 'half' },
};

// 오늘 날짜 (한국 시간, YYYY-MM-DD)
export const kstDate = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const dayNum = (s) => Math.floor(Date.parse(s + 'T00:00:00Z') / 86400e3);

// 하루 넘기기 동안 쌓이는 알림(토스트)을 잠시 끔
let muteUntil = 0;
export const idleMuted = () => Date.now() < muteUntil;

// 지난 날짜 계산 (시계 조작 방지)
export function elapsedDays(idle, now = Date.now()) {
  if (!idle || !idle.last) return { days: 0, reason: 'none' };
  const d = dayNum(kstDate(now)) - dayNum(idle.last);
  if (!Number.isFinite(d)) return { days: 0, reason: 'bad' };
  if (d < 0) return { days: 0, reason: d < -IDLE_DESIGN.futureReset ? 'future' : 'back' };
  return { days: Math.min(d, IDLE_DESIGN.maxDays), raw: d, reason: d > IDLE_DESIGN.maxDays ? 'cap' : 'ok' };
}

export function createIdle(g) {
  const S = () => g.S();
  const st = () => S().idle;
  let pending = null;   // 아직 보여 주지 않은 보고서

  // ── 하루 자동 농사 ──
  function plantChoices(p, s) {
    const sea = g.season();
    const left = g.DAYS_PER_SEASON - (s.day % g.DAYS_PER_SEASON);   // 이번 계절 남은 밤 수 (오늘 밤 포함)
    const underVinyl = !p.gh && sea === 3 && s.vinyl[p.land];
    if (!p.gh && sea === 3 && !underVinyl) return [];
    return g.PLANTABLE.filter((k) => {
      const f = g.FLOWERS[k];
      if (p.gh) return true;
      const need = underVinyl ? f.days * 2 : f.days;
      if (!underVinyl && !f.seasons.includes(sea)) return false;
      return need <= left - 1;   // 계절이 끝나기 전(서리 전)에 봉오리 → 수확
    });
  }
  const harvestN = (p) => Math.max(1, Math.round(g.harvestCount(p) * IDLE_DESIGN.yield));
  function score(k, extra, s) {
    const f = g.FLOWERS[k];
    const n = Math.max(1, Math.round(2 * (3 + g.P('cutTiming')) * IDLE_DESIGN.yield));
    const price = g.bundlePrice(k) * Math.max(0.6, 1 - 0.004 * (extra[k] || 0) * n);
    return (n * price * 1.5 * (1 + g.P('bargain') * 0.1) - f.seed) / (f.regrow ? f.regrow : f.days);
  }
  function tryBuy(rep, s, mode) {
    if (mode === 'none') return;
    for (let guard = 0; guard < 3; guard++) {
      const id = IDLE_DESIGN.buyOrder.find((x) => !s.owned[x]);
      const e = id && g.EXPANSIONS.find((x) => x.id === id);
      if (!e || s.gold < 0 || s.level < e.level || (e.req && !s.owned[e.req])) return;   // 다음 차례를 살 수 있을 때까지 모음
      const ok = mode === 'asap' ? s.gold - e.cost >= IDLE_DESIGN.seedKeep : s.gold >= e.cost * 2;
      if (!ok) return;
      s.gold -= e.cost;
      s.owned[e.id] = true;
      g.addXp(30);
      rep.bought.push(e.icon + ' ' + e.name + ' (' + g.won(e.cost) + ')');
      rep.spent += e.cost;
    }
  }
  function doDay(strat) {
    const s = S();
    const cfg = STRATS[strat] || STRATS.wealth;
    const rep = {
      label: g.SEASONS[g.season()] + ' ' + ((s.day % g.DAYS_PER_SEASON) + 1) + '일', weather: g.weatherIcon(),
      goldStart: s.gold, harvested: {}, planted: {}, sold: 0, seedCost: 0, spent: 0, bought: [],
      tilled: 0, cleared: 0, weeded: 0, cleaned: 0, sick: 0, bill: 0, events: [],
    };
    // 1) 수확 (봉오리·만개) · 시든 칸 정리 · 잡초 뽑기
    s.plots.forEach((p) => {
      if (g.plotLocked(p)) return;
      if (p.weeds) { p.weeds = false; rep.weeded++; }
      if (p.sp && p.wilted) { Object.assign(p, { sp: null, wilted: false, frozen: false, fert: false, sick: 0, growth: 0, stage: 0, budAge: 0 }); rep.cleaned++; return; }
      if (p.wilted) { p.wilted = false; p.frozen = false; }
      if (!p.sp || p.stage < 2 || p.sick) { if (p.sick) rep.sick++; return; }
      const f = g.FLOWERS[p.sp];
      const q = p.stage === 2 ? (p.missed === 0 ? 3 : 2) : g.P('cutTiming') >= 3 || f.regrow ? 2 : 1;
      const n = harvestN(p);
      g.addStems(s.bag, p.sp, q, n, 100);
      rep.harvested[p.sp] = (rep.harvested[p.sp] || 0) + n;
      s.stats.harvested += n;
      g.coopAdd(n);
      g.addXp(4 + q * 2);
      if (f.regrow) Object.assign(p, { growth: f.days - f.regrow, stage: 1, budAge: 0, fert: false, missed: 0 });
      else Object.assign(p, { sp: null, growth: 0, stage: 0, budAge: 0, fert: false, missed: 0, wilted: false });
    });
    // 2) 가방의 꽃을 오늘 경매 시세로 판매 (저온 저장고 꽃은 건드리지 않음)
    for (const k of Object.keys(s.bag)) rep.sold += g.sellBagItem(k);
    // 3) 땅·시설 사기 (확장형·균형형)
    tryBuy(rep, s, cfg.buy);
    // 4) 개간·밭 갈기
    let clear = cfg.clear, till = cfg.till;
    s.plots.forEach((p) => {
      if (g.plotLocked(p) || p.sp) return;
      if (p.rough) { if (clear > 0) { p.rough = null; clear--; rep.cleared++; } else return; }
      if (!p.tilled && till > 0) { p.tilled = true; till--; rep.tilled++; }
    });
    // 5) 심기: 가진 씨앗 먼저, 없으면 돈이 남는 꽃 씨앗을 사서
    const extra = {};
    s.plots.forEach((p) => {
      if (g.plotLocked(p) || p.rough || !p.tilled || p.sp) return;
      const ch = plantChoices(p, s).filter((k) => score(k, extra, s) > 0);
      if (!ch.length) return;
      ch.sort((a, b) => score(b, extra, s) - score(a, extra, s));
      let k = ch.find((x) => (s.seeds[x] || 0) > 0 && score(x, extra, s) >= score(ch[0], extra, s) * 0.5);
      if (!k) {
        k = ch.find((x) => s.gold >= g.FLOWERS[x].seed && s.gold > 0);
        if (!k) return;
        s.gold -= g.FLOWERS[k].seed; rep.seedCost += g.FLOWERS[k].seed;
      } else s.seeds[k]--;
      Object.assign(p, { sp: k, growth: 0, stage: 0, budAge: 0, missed: 0, fert: false, wilted: false });
      extra[k] = (extra[k] || 0) + 1;
      rep.planted[k] = (rep.planted[k] || 0) + 1;
      g.addXp(2);
    });
    rep.winterIdle = g.season() === 3 && !s.plots.some((p) => p.sp && !g.plotLocked(p));
    // 6) 물 주기 (자라는 칸 모두)
    s.plots.forEach((p) => { if (!g.plotLocked(p) && p.sp && p.tilled !== false) p.watered = true; });
    // 7) 밤 → 다음 날 (게임 규칙 그대로: 성장·서리·재해·품값·세금)
    g.sleep();
    const s2 = S();
    const ev = s2.pendingRisk;
    if (ev) {
      for (const r of ev.raids || []) rep.events.push(r.blocked ? '🛡️ 울타리가 ' + (r.kind === 'boar' ? '멧돼지' : '고라니') + '를 막았어요' : (r.kind === 'boar' ? '🐗 멧돼지' : '🦌 고라니') + ' 습격 ' + r.plots.length + '칸');
      if (ev.locust && ev.locust.n) rep.events.push('🦗 메뚜기 ' + ev.locust.n + '칸');
      if (ev.sick) rep.events.push('🦠 병충해 ' + ev.sick + '칸');
      if (ev.sickDead) rep.events.push('💀 병충해로 ' + ev.sickDead + '칸 죽음');
      if (ev.typhoon) rep.events.push('🌀 태풍' + (ev.typhoon.gh.length ? ' · 온실 파손' : '') + (ev.typhoon.field ? ' · 노지 ' + ev.typhoon.field + '칸 쓰러짐' : ''));
      if (ev.broken && ev.broken.length) rep.events.push('🔧 시설 고장 ' + ev.broken.length + '곳');
      s2.pendingRisk = null;
    }
    if (s2.pendingBill) {
      rep.bill = s2.pendingBill.reduce((a, b) => a + b[1], 0);
      rep.billItems = s2.pendingBill.map((b) => b[0]);
      s2.pendingBill = null;
    }
    const frozen = s2.plots.filter((p) => p.frozen && p.wilted).length;
    if (frozen) rep.events.push('❄️ 서리로 ' + frozen + '칸 얼음');
    rep.goldEnd = s2.gold;
    return rep;
  }

  // 지난 날짜만큼 몰아서 계산
  function catchUp() {
    refreshBtn();
    const s = S(), id = s && s.idle;
    if (!id || !id.on) return null;
    const e = elapsedDays(id);
    if (e.reason === 'future') { id.last = kstDate(); id.lastTs = Date.now(); g.save(); return null; }
    if (!e.days) return null;
    const startGold = s.gold, startDay = s.day, startLv = s.level;
    const days = [];
    muteUntil = Date.now() + 60000;
    try {
      for (let i = 0; i < e.days; i++) days.push(doDay(id.strat));
    } catch (err) {
      console.warn('방치 농장 계산 중 문제', err);
    } finally {
      muteUntil = Date.now() + 6000;   // 하루 넘기기 안에서 늦게 뜨는 알림까지 잠깐 끔
    }
    const s2 = S();
    s2.idle.last = kstDate();
    s2.idle.lastTs = Date.now();
    const report = { at: Date.now(), strat: id.strat, capped: e.reason === 'cap', rawDays: e.raw, days, startGold, endGold: s2.gold, startDay, endDay: s2.day, startLv, endLv: s2.level };
    s2.idle.lastReport = report;
    g.save();
    pending = report;
    return report;
  }

  // ── 화면 ──
  const won = (n) => g.won(n);
  const signed = (n) => (n >= 0 ? '+' : '−') + won(Math.abs(n));
  const list = (o) => Object.entries(o).map(([k, n]) => g.FLOWERS[k].icon + g.FLOWERS[k].name + ' ' + n).join(', ');
  function reportHtml(r) {
    const c = STRATS[r.strat] || STRATS.wealth;
    const tot = (f) => r.days.reduce((a, d) => a + f(d), 0);
    const harvested = tot((d) => Object.values(d.harvested).reduce((a, b) => a + b, 0));
    const rows = r.days.map((d) => '<div class="idle-day"><div class="idle-dh"><b>' + d.weather + ' ' + d.label + '</b><span class="' + (d.goldEnd - d.goldStart >= 0 ? 'up' : 'down') + '">' + signed(d.goldEnd - d.goldStart) + '</span></div>'
      + (Object.keys(d.harvested).length ? '<div>✂️ 수확 ' + list(d.harvested) + '속</div>' : '')
      + (d.sold ? '<div>🏪 판매 +' + won(d.sold) + '</div>' : '')
      + (Object.keys(d.planted).length ? '<div>🌱 심기 ' + list(d.planted) + '칸' + (d.seedCost ? ' · 씨앗 −' + won(d.seedCost) : '') + '</div>' : '')
      + (d.bought.length ? '<div>🏗️ 구입 ' + d.bought.join(', ') + '</div>' : '')
      + (d.cleared || d.tilled ? '<div>🪓 ' + [d.cleared ? '개간 ' + d.cleared + '칸' : '', d.tilled ? '밭 갈기 ' + d.tilled + '칸' : ''].filter(Boolean).join(' · ') + '</div>' : '')
      + (d.weeded || d.cleaned ? '<div>🌿 ' + [d.weeded ? '잡초 뽑기 ' + d.weeded + '칸' : '', d.cleaned ? '시든 꽃 정리 ' + d.cleaned + '칸' : ''].filter(Boolean).join(' · ') + '</div>' : '')
      + (d.bill ? '<div>🧾 나간 돈 −' + won(d.bill) + '</div>' : '')
      + (d.events.length ? '<div class="idle-ev">' + d.events.join(' · ') + '</div>' : '')
      + (!Object.keys(d.harvested).length && !Object.keys(d.planted).length && !d.sold ? '<div class="muted">' + (d.winterIdle ? '❄️ 겨울이라 노지는 쉬었어요 · 온실이 있으면 겨울에도 농사 지어요' : '조용히 꽃이 자랐어요') + '</div>' : '')
      + '</div>').join('');
    return '<h2>🌙 방치 농장 보고서</h2>'
      + '<p class="idle-lead">' + c.icon + ' <b>' + c.name + '</b>으로 ' + r.days.length + '일 동안 농장을 돌봤어요.' + (r.capped ? '<br><small class="muted">' + r.rawDays + '일이 지났지만 한 번에 최대 ' + IDLE_DESIGN.maxDays + '일까지만 계산해요.</small>' : '') + '</p>'
      + '<div class="idle-sum"><div><small>돈</small><b class="' + (r.endGold - r.startGold >= 0 ? 'up' : 'down') + '">' + signed(r.endGold - r.startGold) + '</b></div><div><small>수확</small><b>' + harvested + '속</b></div><div><small>레벨</small><b>' + (r.endLv > r.startLv ? 'Lv.' + r.startLv + '→' + r.endLv : 'Lv.' + r.endLv) + '</b></div></div>'
      + (tot((d) => d.spent) ? '<p class="idle-inv">🏗️ 이 중 땅·시설 투자 ' + won(tot((d) => d.spent)) + ' (농장 재산으로 남아요)</p>' : '')
      + '<div class="idle-days">' + rows + '</div>'
      + '<p class="muted idle-note">자동 농사는 직접 할 때보다 수확이 적어요 (70%, 초기 설계값). 직접 돌보면 더 벌 수 있어요!</p>'
      + '<p class="idle-btns"><button class="btn" id="idleOk">좋아요</button><button class="btn alt" id="idleSet">⚙️ 방치 설정</button></p>';
  }
  function showReport(r) {
    if (!r) return;
    g.openPanel(reportHtml(r), (el) => {
      el.querySelector('#idleOk').onclick = () => g.closePanel();
      el.querySelector('#idleSet').onclick = () => openSettings();
    });
  }
  function showPending(delay = 700) {
    if (!pending) return;
    const r = pending;
    pending = null;
    setTimeout(() => { if (g.busy()) { pending = r; setTimeout(() => showPending(0), 1500); return; } showReport(r); }, delay);
  }
  function openSettings() {
    const s = S();
    const id = s.idle || {};
    const on = !!id.on;
    const cards = Object.entries(STRATS).map(([k, c]) => '<button class="idle-strat' + ((id.strat || 'wealth') === k ? ' on' : '') + '" data-strat="' + k + '"><span class="ic">' + c.icon + '</span><span><b>' + c.name + '</b><small>' + c.desc + '</small></span></button>').join('');
    g.openPanel('<h2>🌙 방치 농장</h2>'
      + '<p>앱을 닫아 두어도 <b>하루에 하루씩</b> 자동으로 농사를 지어요. 다시 들어오면 지난 날짜만큼(최대 ' + IDLE_DESIGN.maxDays + '일) 계산해서 보고서를 보여 드려요.</p>'
      + '<p class="idle-toggle"><button class="btn' + (on ? '' : ' alt') + '" id="idleOn">' + (on ? '✅ 켜져 있어요' : '켜기') + '</button>' + (on ? '<button class="btn alt" id="idleOff">끄기</button>' : '') + '</p>'
      + '<h3>농사 방식</h3><div class="idle-strats">' + cards + '</div>'
      + '<ul class="muted idle-rules"><li>수확량은 직접 할 때의 70%예요 (초기 설계값)</li><li>보석·구매 상품·영양제·비료·농약은 쓰지 않고, 광고도 보지 않아요</li><li>' + (g.isNormal() ? '난이도 규칙 그대로: 세금·품값·습격·태풍이 똑같이 일어나요' : '쉬움: 세금·습격 없이 품값만 나가요') + '</li><li>저온 저장고 꽃은 그대로 두고, 가방 꽃만 팔아요</li></ul>'
      + (id.lastReport ? '<p><button class="btn alt" id="idleLast">📜 지난 보고서 보기</button></p>' : '')
      + (on && id.last ? '<p class="muted">마지막 정산: ' + id.last + ' (한국 시간) · 내일부터 다음 하루가 계산돼요</p>' : ''), (el) => {
      el.querySelectorAll('[data-strat]').forEach((b) => { b.onclick = () => { (S().idle ||= {}).strat = b.dataset.strat; g.save(); refreshBtn(); openSettings(); }; });
      el.querySelector('#idleOn').onclick = () => {
        const s3 = S();
        const cur = s3.idle || {};
        if (!cur.on) {
          s3.idle = { ...cur, on: true, strat: cur.strat || 'wealth', last: kstDate(), lastTs: Date.now() };
          g.save(); refreshBtn();
          g.toast('🌙 방치 농장을 켰어요 · 내일부터 하루씩 대신 농사 지어요');
        }
        openSettings();
      };
      const off = el.querySelector('#idleOff');
      if (off) off.onclick = () => { S().idle.on = false; g.save(); refreshBtn(); g.toast('방치 농장을 껐어요'); openSettings(); };
      const last = el.querySelector('#idleLast');
      if (last) last.onclick = () => showReport(S().idle.lastReport);
    });
  }

  // 오른쪽 위 카드에 버튼 하나 (index.html 은 건드리지 않음)
  let btn = null;
  function refreshBtn() {
    if (!btn) return;
    const id = S() && S().idle;
    btn.textContent = id && id.on ? '🌙 방치 ' + (STRATS[id.strat] || STRATS.wealth).icon : '🌙 방치';
    btn.classList.toggle('on', !!(id && id.on));
  }
  function mount() {
    const tr = document.getElementById('topright');
    if (!tr || document.getElementById('btnIdle')) return;
    const row = document.createElement('div');
    row.className = 'row small';
    btn = document.createElement('button');
    btn.id = 'btnIdle';
    btn.className = 'pill';
    btn.title = '방치 농장: 하루에 하루씩 자동 농사';
    btn.onclick = () => openSettings();
    row.append(btn);
    tr.append(row);
    refreshBtn();
  }
  mount();

  // 앱을 백그라운드에서 다시 켰을 때(폰) 날짜가 바뀌었으면 계산
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || g.busy()) return;
    const id = S() && S().idle;
    if (!id || !id.on || !elapsedDays(id).days) return;
    if (catchUp()) { g.refreshAll(); showPending(300); }
  });

  return { catchUp, showPending, openSettings, refreshBtn, doDay };
}
