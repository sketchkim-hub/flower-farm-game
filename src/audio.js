// 사운드: 배경음악과 효과음을 Web Audio API로 실시간 합성 (음원 파일·저작권 걱정 없음)
//
// 배경음악: C장조 I–vi–IV–V (C · Am · F · G) 진행. 오르골/마림바 멜로디 + 부드러운 패드 + 베이스 + 리버브.
//          낮엔 84BPM 밝게, 밤엔 느리고 낮은 음역으로 조용히. 비 오는 날엔 빗소리.
// 브라우저 정책상 첫 클릭/키 입력 뒤에 소리가 시작됩니다.

import { createPlaybackGate, HOLD_NATIVE, HOLD_HIDDEN, HOLD_BLUR } from './adAudio.js';

const KEY = 'flowerfarm-audio-v1';
const MUSIC_GAIN = 2.0;
const SFX_GAIN = 1.6;
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

// 계절마다 다른 배경음악 (모두 실시간 합성). 화음: 패드 3화음, 베이스 근음, 멜로디 음계
// 봄: 밝은 C장조 마림바 + 새소리 / 여름: 통통 튀는 D장조 우쿨렐레·스틸드럼 / 가을: 따뜻한 A단조 기타 아르페지오·플루트 / 겨울: 느린 F장조 오르골·썰매 방울
const THEMES = {
  spring: {
    name: '봄 · 새싹 왈츠', bpm: 86, nightBpm: 66, lead: 'marimba', comp: 'pad', steps: 8, birds: true,
    prog: [
      { pad: [60, 64, 67], bass: 48, tones: [72, 74, 76, 79, 81, 84] },   // C
      { pad: [55, 59, 62], bass: 43, tones: [67, 71, 74, 79, 81, 83] },   // G
      { pad: [57, 60, 64], bass: 45, tones: [69, 72, 74, 76, 79, 81] },   // Am
      { pad: [53, 57, 60], bass: 41, tones: [69, 72, 74, 77, 79, 81] },   // F
    ],
  },
  summer: {
    name: '여름 · 햇살 섬', bpm: 102, nightBpm: 74, lead: 'steel', comp: 'pluck', steps: 8, swing: 0.08,
    prog: [
      { pad: [62, 66, 69], bass: 50, tones: [74, 76, 78, 81, 83, 86] },   // D
      { pad: [59, 62, 66], bass: 47, tones: [71, 74, 76, 78, 81, 83] },   // Bm
      { pad: [55, 59, 62], bass: 43, tones: [71, 74, 76, 79, 81, 83] },   // G
      { pad: [57, 61, 64], bass: 45, tones: [69, 73, 76, 78, 81, 85] },   // A
    ],
  },
  autumn: {
    name: '가을 · 황금 들판', bpm: 76, nightBpm: 62, lead: 'flute', comp: 'arp', steps: 6,
    prog: [
      { pad: [57, 60, 64], bass: 45, tones: [69, 72, 74, 76, 79, 81] },   // Am
      { pad: [53, 57, 60], bass: 41, tones: [69, 72, 74, 77, 79, 81] },   // F
      { pad: [48, 52, 55], bass: 48, tones: [67, 69, 72, 74, 76, 79] },   // C
      { pad: [55, 59, 62], bass: 43, tones: [67, 69, 71, 74, 76, 79] },   // G
    ],
  },
  winter: {
    name: '겨울 · 눈 내리는 온실', bpm: 64, nightBpm: 54, lead: 'box', comp: 'pad', steps: 4, bells: true,
    prog: [
      { pad: [53, 57, 60, 64], bass: 41, tones: [77, 79, 81, 84, 86, 88] },   // Fmaj7
      { pad: [50, 53, 57, 60], bass: 38, tones: [74, 77, 79, 81, 84, 86] },   // Dm7
      { pad: [46, 50, 53, 57], bass: 46, tones: [74, 77, 79, 81, 82, 86] },   // Bbmaj7
      { pad: [48, 52, 55, 58], bass: 48, tones: [72, 76, 79, 82, 84, 88] },   // C7
    ],
  },
};
const SEASON_THEME = ['spring', 'summer', 'autumn', 'winter'];

export function createAudio() {
  let settings = { music: true, sfx: true, volume: 1.0 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* 저장소 없음 */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* 저장 불가 */ } };

  let ctx = null, master, musicBus, sfxBus, reverb, rainGain, rainSrc;
  let mood = 'day', raining = false, theme = 'spring';
  let nextBar = 0, bar = 0, melodyIdx = 2, schedTimer = null;
  const gate = createPlaybackGate();
  let playbackUnlocked = false;

  function init(offline = null) {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC && !offline) return;
    ctx = offline || new AC();
    master = ctx.createGain();
    master.gain.value = settings.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);

    reverb = ctx.createConvolver();
    reverb.buffer = impulse(2.6, 2.2);
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    reverb.connect(wet).connect(master);

    musicBus = ctx.createGain(); musicBus.gain.value = settings.music ? MUSIC_GAIN : 0;
    musicBus.connect(master); musicBus.connect(reverb);
    sfxBus = ctx.createGain(); sfxBus.gain.value = settings.sfx ? SFX_GAIN : 0;
    sfxBus.connect(master);
    const sfxVerb = ctx.createGain(); sfxVerb.gain.value = 0.25;
    sfxBus.connect(sfxVerb).connect(reverb);

    // 빗소리: 핑크 노이즈 → 대역 통과
    rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuffer(3, true);
    rainSrc.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.4;
    rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rainSrc.connect(bp).connect(rainGain).connect(master);
    rainSrc.start();

    nextBar = ctx.currentTime + 0.2;
    if (!offline) schedTimer = setInterval(schedule, 120);
    applyPlayback();
  }

  const pageHidden = () => typeof document !== 'undefined' && !!document.hidden;
  const nativeApp = () => {
    try { return !!globalThis.Capacitor?.isNativePlatform?.(); } catch { return false; }
  };
  // 웹은 포커스만 빠져도 게임이 보이는 경우가 있어 blur 무음은 안드로이드 앱에만 적용한다.
  const pageBlurred = () => nativeApp() && typeof document !== 'undefined' && typeof document.hasFocus === 'function' && !document.hasFocus();

  // 광고·백그라운드 동안 마스터를 즉시 0으로 내리고 컨텍스트를 멈춘다.
  // 안드로이드 WebView 는 suspend 를 무시하는 경우가 있어 게인 0을 같이 건다.
  function applyPlayback() {
    if (!ctx || !master) return;
    const silent = gate.silent || pageHidden();
    try {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      if (silent) {
        // .value 를 먼저 0으로 내려야 suspend 직전에도 즉시 무음이 된다.
        master.gain.value = 0;
        master.gain.setValueAtTime(0, now);
        if (ctx.state === 'running') ctx.suspend();
      } else {
        master.gain.value = settings.volume;
        master.gain.setTargetAtTime(settings.volume, now, 0.04);
        if (musicBus) musicBus.gain.setValueAtTime(settings.music ? MUSIC_GAIN : 0, now);
        if (sfxBus) sfxBus.gain.setValueAtTime(settings.sfx ? SFX_GAIN : 0, now);
        if (playbackUnlocked && ctx.state === 'suspended') ctx.resume();
      }
    } catch { /* 컨텍스트가 닫힌 경우 */ }
  }

  function holdPlayback(reason, opts) {
    if (opts?.refresh) { applyPlayback(); return; }
    gate.hold(reason, { musicOn: settings.music });
    applyPlayback();
  }
  function releasePlayback(reason) {
    gate.release(reason);
    applyPlayback();
  }
  function silencePlayback() {
    applyPlayback();
    if (ctx && master && (gate.silent || pageHidden())) {
      try { master.gain.value = 0; master.gain.setValueAtTime(0, ctx.currentTime); } catch { /* 무시 */ }
    }
  }
  // 화면 가림·네이티브 pause 는 켜짐/꺼짐만 있으면 되므로 중복 이벤트에 횟수를 쌓지 않는다.
  function setEnvHold(reason, on) {
    if (on) {
      if (!gate.has(reason)) gate.hold(reason, { musicOn: settings.music });
    } else gate.releaseAll([reason]);
  }

  function syncEnvHolds() {
    setEnvHold(HOLD_HIDDEN, pageHidden());
    // 포커스만 잃은 경우에도 광고·다른 액티비티일 수 있다. 다시 보이면 blur 는 풀어 고착을 막는다.
    setEnvHold(HOLD_BLUR, !pageHidden() && pageBlurred());
    applyPlayback();
  }

  // 첫 사용자 입력에서 오디오 시작 (자동 재생 정책)
  const unlock = () => {
    playbackUnlocked = true;
    init();
    if (gate.silent || pageHidden()) { applyPlayback(); return; }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => addEventListener(ev, unlock, { passive: true }));
  document.addEventListener('visibilitychange', syncEnvHolds);
  addEventListener('blur', syncEnvHolds);
  addEventListener('focus', syncEnvHolds);
  // Capacitor 안드로이드는 KeepRunning=true 여도 Activity pause 때 document pause/resume 을 보낸다.
  document.addEventListener('pause', () => { setEnvHold(HOLD_NATIVE, true); applyPlayback(); });
  document.addEventListener('resume', () => { setEnvHold(HOLD_NATIVE, false); gate.releaseAll([HOLD_BLUR]); syncEnvHolds(); });
  addEventListener('pagehide', () => { setEnvHold(HOLD_HIDDEN, true); applyPlayback(); });
  addEventListener('pageshow', syncEnvHolds);
  // MainActivity 가 AdActivity 전환 때 직접 알려 주는 보조 경로
  if (typeof window !== 'undefined') {
    window.__flowerFarmNativeAudio = (state) => {
      if (state === 'pause') { setEnvHold(HOLD_NATIVE, true); applyPlayback(); }
      else { setEnvHold(HOLD_NATIVE, false); gate.releaseAll([HOLD_BLUR]); syncEnvHolds(); }
    };
  }
  try {
    const App = globalThis.Capacitor?.Plugins?.App;
    App?.addListener?.('appStateChange', ({ isActive }) => {
      if (isActive) { setEnvHold(HOLD_NATIVE, false); gate.releaseAll([HOLD_BLUR]); syncEnvHolds(); }
      else { setEnvHold(HOLD_NATIVE, true); applyPlayback(); }
    });
  } catch { /* 웹·플러그인 없음 */ }

  // ── 합성 도구 ──
  function impulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }
  function noiseBuffer(sec, pink = false) {
    const len = Math.floor(ctx.sampleRate * sec);
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (pink) {
        b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0526;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
      } else d[i] = w;
    }
    return b;
  }
  let whiteBuf = null;
  const white = () => whiteBuf || (whiteBuf = noiseBuffer(1.5));

  // 음 하나: 사인/삼각파 + 배음, ADSR
  function tone(freq, t, { dur = 0.4, type = 'sine', gain = 0.2, attack = 0.005, bus = sfxBus, partials = null, glide = 0, pan = 0 } = {}) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let out = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; }
    out.connect(bus);
    for (const [mult, amp] of partials || [[1, 1]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq * mult, t);
      if (glide) o.frequency.exponentialRampToValueAtTime(freq * mult * glide, t + dur);
      const og = ctx.createGain(); og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(t); o.stop(t + dur + 0.05);
    }
  }
  // 노이즈 한 번: 필터로 색을 입힘 (물, 흙, 바람)
  function noise(t, { dur = 0.3, gain = 0.3, type = 'lowpass', freq = 1000, freqEnd = null, q = 1, attack = 0.005, bus = sfxBus }) {
    const s = ctx.createBufferSource();
    s.buffer = white();
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  // 오르골 음색 (맑은 배음)
  const BELL = [[1, 1], [2, 0.35], [3.01, 0.12], [4.2, 0.06]];
  const MARIMBA = [[1, 1], [4, 0.18], [10, 0.04]];

  const STEEL = [[1, 1], [2, 0.5], [3.0, 0.22], [4.1, 0.08]];
  const FLUTE = [[1, 1], [2, 0.12], [3, 0.04]];
  const PLUCK = [[1, 1], [2, 0.4], [3, 0.15]];
  const LEADS = {
    marimba: { partials: MARIMBA, dur: 1.1, gain: 0.055, type: 'sine', attack: 0.005 },
    steel: { partials: STEEL, dur: 0.75, gain: 0.05, type: 'sine', attack: 0.004 },
    flute: { partials: FLUTE, dur: 1.5, gain: 0.05, type: 'sine', attack: 0.07 },
    box: { partials: BELL, dur: 2.2, gain: 0.05, type: 'sine', attack: 0.003 },
  };
  const T = () => THEMES[theme];
  const barLen = () => (60 / (mood === 'night' ? T().nightBpm : T().bpm)) * 4;

  // ── 배경음악 스케줄러 (한 마디씩 미리 예약) ──
  function schedule() {
    if (!ctx || ctx.state !== 'running' || gate.silent || pageHidden()) return;
    while (nextBar < ctx.currentTime + 0.6) {
      playBar(nextBar);
      nextBar += barLen();
      bar++;
    }
  }
  function playBar(t0) {
    const th = T();
    const night = mood === 'night';
    const beat = barLen() / 4;
    const ch = th.prog[bar % th.prog.length];
    const shift = night ? -12 : 0;
    // 반주
    if (th.comp === 'pad' || night) {   // 부드러운 화음 (4박 길게)
      for (const n of ch.pad) tone(NOTE(n + shift), t0, { dur: beat * 4.2, type: 'triangle', gain: (night ? 0.035 : 0.03) * (ch.pad.length > 3 ? 0.8 : 1), attack: beat * 0.8, bus: musicBus, partials: [[1, 1], [1.003, 0.6]] });
    } else if (th.comp === 'pluck') {   // 여름: 엇박 우쿨렐레 스트럼
      for (const k of [0.5, 1.5, 2.5, 3.0, 3.5]) {
        const t = t0 + beat * k;
        ch.pad.forEach((n, i) => tone(NOTE(n + 12), t + i * 0.012, { dur: 0.32, type: 'triangle', gain: 0.022, bus: musicBus, partials: PLUCK, pan: -0.2 + i * 0.2 }));
      }
      for (const n of ch.pad) tone(NOTE(n), t0, { dur: beat * 4, type: 'triangle', gain: 0.012, attack: beat, bus: musicBus });
    } else if (th.comp === 'arp') {     // 가을: 기타 아르페지오 (8분음표로 화음을 오르내림)
      const seq = [0, 1, 2, 1, 0, 2, 1, 2];
      seq.forEach((k, i) => tone(NOTE(ch.pad[k] + (i >= 4 ? 12 : 0)), t0 + i * beat / 2, { dur: beat * 1.6, type: 'triangle', gain: 0.026, bus: musicBus, partials: PLUCK, pan: (k - 1) * 0.25 }));
    }
    // 베이스
    if (th.comp === 'pluck' && !night) {   // 통통 튀는 베이스
      for (const [k, iv, g] of [[0, 0, 0.09], [1.5, 7, 0.06], [2, 0, 0.08], [3.5, 12, 0.05]]) tone(NOTE(ch.bass + iv), t0 + beat * k, { dur: beat * 0.8, type: 'sine', gain: g, attack: 0.01, bus: musicBus });
    } else {
      tone(NOTE(ch.bass + shift), t0, { dur: beat * 1.8, type: 'sine', gain: 0.09, attack: 0.02, bus: musicBus });
      if (theme !== 'winter') tone(NOTE(ch.bass + 7 + shift), t0 + beat * 2, { dur: beat * 1.6, type: 'sine', gain: 0.06, attack: 0.02, bus: musicBus });
    }
    // 멜로디: 음계 안에서 걷듯이 이동 (쉼표 섞기). 8마디마다 한 번은 숨 고르기
    const lead = night ? LEADS.box : LEADS[th.lead];
    const rest = bar % 8 === 7;
    const steps = night ? 4 : th.steps;
    for (let i = 0; i < steps; i++) {
      if (rest && i > 2) break;
      const skip = night ? Math.random() < 0.35 : Math.random() < (i % 2 ? 0.45 : 0.15);
      if (skip) continue;
      melodyIdx = Math.max(0, Math.min(ch.tones.length - 1, melodyIdx + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      const sw = th.swing && i % 2 ? beat * th.swing * 4 / steps * 2 : 0;
      const t = t0 + i * (beat * 4 / steps) + sw + (Math.random() - 0.5) * 0.012;
      const n = ch.tones[melodyIdx] + (night ? -12 : 0);
      tone(NOTE(n), t, { dur: night ? 1.6 : lead.dur, gain: night ? 0.05 : lead.gain, type: lead.type, attack: lead.attack, bus: musicBus, partials: lead.partials, pan: (Math.random() - 0.5) * 0.4 });
    }
    // 계절 장식
    if (!night && th.birds && Math.random() < 0.35) {   // 봄: 새 지저귐 (짧게 미끄러지는 높은 음 두세 번)
      const t = t0 + beat * (1 + Math.random() * 2);
      for (let k = 0; k < 2 + Math.floor(Math.random() * 2); k++) tone(2600 + Math.random() * 900, t + k * 0.11, { dur: 0.09, gain: 0.012, bus: musicBus, glide: 1.25 + Math.random() * 0.2, pan: 0.6 });
    }
    if (th.bells) {   // 겨울: 썰매 방울 반짝임 + 높은 오르골
      for (let k = 0; k < 4; k++) noise(t0 + beat * (k + 0.5), { dur: 0.12, gain: 0.018, type: 'highpass', freq: 7000, bus: musicBus });
      if (bar % 2 === 0) tone(NOTE(ch.tones[ch.tones.length - 1] + 12), t0 + beat * 2.5, { dur: 2.4, gain: 0.02, bus: musicBus, partials: BELL, pan: -0.3 });
    }
    if (!night && theme === 'spring' && bar % 2 === 1 && Math.random() < 0.6) {   // 봄: 오르골 장식음
      tone(NOTE(ch.tones[ch.tones.length - 1] + 12), t0 + beat * 3.5, { dur: 1.4, gain: 0.025, bus: musicBus, partials: BELL, pan: 0.3 });
    }
    if (!night && theme === 'autumn' && bar % 4 === 3) {   // 가을: 바람 소리
      noise(t0, { dur: beat * 4, gain: 0.02, type: 'bandpass', freq: 500, freqEnd: 1200, q: 0.7, attack: beat * 1.5, bus: musicBus });
    }
  }

  // ── 효과음 ──
  const SFX = {
    hoe(t) { // 흙을 내리찍는 '툭' + 흙 부스러기
      tone(110, t, { dur: 0.18, type: 'sine', gain: 0.35, glide: 0.5 });
      noise(t, { dur: 0.22, gain: 0.25, type: 'lowpass', freq: 900, freqEnd: 300 });
      for (let i = 0; i < 4; i++) noise(t + 0.06 + i * 0.03, { dur: 0.05, gain: 0.06, type: 'bandpass', freq: 2500 + Math.random() * 2000, q: 3 });
    },
    plant(t) { // 씨앗 '뽁' + 작은 반짝
      tone(520, t, { dur: 0.12, gain: 0.18, glide: 1.8, type: 'sine' });
      tone(NOTE(84), t + 0.08, { dur: 0.5, gain: 0.06, partials: BELL });
    },
    water(t) { // 물 흘러내리는 소리 + 물방울
      noise(t, { dur: 0.9, gain: 0.18, type: 'bandpass', freq: 1800, freqEnd: 900, q: 0.8, attack: 0.08 });
      noise(t, { dur: 0.7, gain: 0.08, type: 'highpass', freq: 5000, attack: 0.05 });
      for (let i = 0; i < 6; i++) {
        const tt = t + 0.1 + Math.random() * 0.7;
        tone(800 + Math.random() * 900, tt, { dur: 0.09, gain: 0.07, glide: 1.9, type: 'sine', pan: (Math.random() - 0.5) * 0.8 });
      }
    },
    refill(t) { // 우물물 채우기: 꿀렁꿀렁 상승
      for (let i = 0; i < 7; i++) tone(260 + i * 70, t + i * 0.07, { dur: 0.12, gain: 0.08, glide: 1.6, type: 'sine' });
      noise(t, { dur: 0.6, gain: 0.1, type: 'bandpass', freq: 900, freqEnd: 1800, q: 1 });
    },
    fert(t) { // 비료 뿌리기: 사락사락
      for (let i = 0; i < 3; i++) noise(t + i * 0.09, { dur: 0.12, gain: 0.12, type: 'highpass', freq: 3500, attack: 0.02 });
      tone(NOTE(79), t + 0.25, { dur: 0.4, gain: 0.05, partials: BELL });
    },
    snip(t) { // 전정가위 '싹둑' 두 번 + 반짝이는 화음
      for (const dt of [0, 0.09]) {
        noise(t + dt, { dur: 0.04, gain: 0.35, type: 'highpass', freq: 4000 });
        tone(2200, t + dt, { dur: 0.05, gain: 0.08, type: 'square' });
      }
      [76, 79, 84, 88].forEach((n, i) => tone(NOTE(n), t + 0.16 + i * 0.06, { dur: 0.7, gain: 0.07, partials: BELL }));
    },
    coin(t) { // 판매: 동전 '띠링'
      tone(NOTE(88), t, { dur: 0.12, gain: 0.12, type: 'square', partials: [[1, 0.4]] });
      tone(NOTE(93), t + 0.08, { dur: 0.5, gain: 0.12, partials: BELL });
    },
    cash(t) { // 큰 판매 / 주문 납품: 동전 여러 개
      for (let i = 0; i < 5; i++) tone(NOTE(86 + (i % 3) * 3), t + i * 0.06, { dur: 0.35, gain: 0.08, partials: BELL, pan: (i % 2 ? 0.3 : -0.3) });
    },
    levelup(t) { // 레벨업 팡파레 (C 아르페지오)
      [72, 76, 79, 84, 88].forEach((n, i) => tone(NOTE(n), t + i * 0.09, { dur: 0.9, gain: 0.1, partials: BELL }));
      tone(NOTE(60), t, { dur: 1.2, gain: 0.08, type: 'triangle' });
    },
    rain(t) { // 단비 부르기: 하강 반짝 + 쏴아
      [96, 91, 88, 84, 79].forEach((n, i) => tone(NOTE(n), t + i * 0.07, { dur: 0.6, gain: 0.06, partials: BELL }));
      noise(t + 0.2, { dur: 1.6, gain: 0.15, type: 'bandpass', freq: 2500, q: 0.5, attack: 0.4 });
    },
    bloom(t) { // 성장의 손길: 위로 솟는 반짝임
      for (let i = 0; i < 8; i++) tone(NOTE(72 + i * 2), t + i * 0.05, { dur: 0.6, gain: 0.05, partials: BELL, pan: (i % 2 ? 0.4 : -0.4) });
    },
    swift(t) { // 신속 수확: 바람 휘익 + 싹둑
      noise(t, { dur: 0.5, gain: 0.2, type: 'bandpass', freq: 600, freqEnd: 4000, q: 2, attack: 0.1 });
      SFX.snip(t + 0.3);
    },
    spray(t) { // 분무기 '치익'
      noise(t, { dur: 0.5, gain: 0.16, type: 'highpass', freq: 4000, attack: 0.03 });
      noise(t + 0.05, { dur: 0.35, gain: 0.06, type: 'bandpass', freq: 7000, q: 1 });
    },
    animal(t) { // 동물 울음 (멀리서 '꾸엑')
      tone(320, t, { dur: 0.35, gain: 0.08, type: 'sawtooth', glide: 0.6 });
      tone(260, t + 0.3, { dur: 0.3, gain: 0.06, type: 'sawtooth', glide: 0.7 });
      noise(t, { dur: 0.6, gain: 0.08, type: 'lowpass', freq: 600 });
    },
    locust(t) { // 메뚜기 떼 '윙~'
      for (let i = 0; i < 5; i++) tone(180 + i * 37, t + i * 0.05, { dur: 1.6, gain: 0.025, type: 'sawtooth', glide: 1.05 });
      noise(t, { dur: 1.8, gain: 0.08, type: 'bandpass', freq: 3200, q: 4, attack: 0.3 });
    },
    tax(t) { // 돈 나감: 내려가는 동전
      [88, 84, 79, 72].forEach((n, i) => tone(440 * Math.pow(2, (n - 69) / 12), t + i * 0.09, { dur: 0.35, gain: 0.07, partials: [[1, 1], [2, 0.3]] }));
    },
    engine(t) { // 관리기 엔진 '통통통'
      tone(55 + Math.random() * 6, t, { dur: 0.11, gain: 0.16, type: 'sawtooth', glide: 0.8 });
      noise(t, { dur: 0.08, gain: 0.08, type: 'lowpass', freq: 500 });
    },
    till(t) { // 날이 흙을 갈아엎는 소리
      noise(t, { dur: 0.25, gain: 0.18, type: 'bandpass', freq: 900, freqEnd: 400, q: 0.8 });
      for (let i = 0; i < 3; i++) noise(t + 0.05 + i * 0.05, { dur: 0.04, gain: 0.06, type: 'bandpass', freq: 2500 + Math.random() * 1500, q: 3 });
    },
    weed(t) { // 호미로 잡초 뽑기: 흙 긁는 소리 + 뿌리 '톡'
      noise(t, { dur: 0.18, gain: 0.2, type: 'bandpass', freq: 1400, freqEnd: 600, q: 1.5 });
      tone(320, t + 0.12, { dur: 0.08, gain: 0.12, glide: 1.8, type: 'sine' });
    },
    frost(t) { // 서리: 차갑게 반짝
      [100, 96, 103, 98].forEach((n, i) => tone(440 * Math.pow(2, (n - 69) / 12), t + i * 0.08, { dur: 0.8, gain: 0.04, partials: [[1, 1], [2.7, 0.3]] }));
    },
    step(t) { // 발소리 (아주 작게) — 겨울엔 눈 밟는 뽀드득
      if (ground === 'snow') noise(t, { dur: 0.09, gain: 0.07, type: 'bandpass', freq: 2600 + Math.random() * 800, q: 2 });
      else noise(t, { dur: 0.06, gain: 0.05, type: 'lowpass', freq: 700 + Math.random() * 300 });
    },
    click(t) { tone(NOTE(84), t, { dur: 0.08, gain: 0.05, type: 'triangle' }); },
    open(t) { tone(NOTE(79), t, { dur: 0.15, gain: 0.06, type: 'triangle' }); tone(NOTE(84), t + 0.06, { dur: 0.2, gain: 0.06, type: 'triangle' }); },
    close(t) { tone(NOTE(84), t, { dur: 0.12, gain: 0.05, type: 'triangle' }); tone(NOTE(79), t + 0.05, { dur: 0.15, gain: 0.05, type: 'triangle' }); },
    error(t) { tone(220, t, { dur: 0.15, gain: 0.08, type: 'triangle' }); tone(196, t + 0.1, { dur: 0.2, gain: 0.08, type: 'triangle' }); },
    reward(t) { // 광고 보상 받기
      [79, 84, 88, 91, 96].forEach((n, i) => tone(NOTE(n), t + i * 0.07, { dur: 0.8, gain: 0.08, partials: BELL }));
    },
    bouquet(t) { // 꽃다발 완성: 리본 묶는 '사각' + 화음
      noise(t, { dur: 0.25, gain: 0.12, type: 'bandpass', freq: 3000, q: 2 });
      [72, 76, 79, 84].forEach((n) => tone(NOTE(n), t + 0.2, { dur: 1.2, gain: 0.05, partials: BELL }));
    },
    sleep(t) { // 잠자기: 자장가처럼 내려가는 오르골
      [84, 79, 76, 72, 67].forEach((n, i) => tone(NOTE(n), t + i * 0.22, { dur: 1.4, gain: 0.07, partials: BELL }));
    },
    morning(t) { // 아침: 새소리 짹짹
      for (let k = 0; k < 2; k++) {
        const tt = t + k * 0.5;
        for (let i = 0; i < 3; i++) tone(2600 + Math.random() * 600, tt + i * 0.09, { dur: 0.07, gain: 0.04, glide: 1.35, type: 'sine', pan: 0.5 });
      }
    },
    wilt(t) { tone(NOTE(67), t, { dur: 0.5, gain: 0.06, type: 'triangle', glide: 0.7 }); },
    revive(t) { SFX.bloom(t); SFX.plant(t + 0.3); },
  };

  function play(name) {
    if (!ctx || !settings.sfx || ctx.state !== 'running' || gate.silent || pageHidden()) return;
    const f = SFX[name];
    if (f) f(ctx.currentTime + 0.01);
  }

  let ground = 'grass';
  function setMood(m) { mood = m; }
  // 계절(0 봄 · 1 여름 · 2 가을 · 3 겨울)이 바뀌면 다음 마디부터 그 계절 음악으로
  function setSeason(sea) {
    const th = SEASON_THEME[sea] || 'spring';
    if (th === theme) return;
    theme = th;
    melodyIdx = 2;
    bar = 0;
  }
  function setGround(g) { ground = g; }
  function setRain(on) {
    raining = on;
    if (!ctx) return;
    rainGain.gain.setTargetAtTime(on && settings.sfx ? 0.12 : 0, ctx.currentTime, 0.8);
  }

  function setMusic(on) {
    settings.music = on; save();
    if (ctx && musicBus && !gate.silent && !pageHidden()) musicBus.gain.setTargetAtTime(on ? MUSIC_GAIN : 0, ctx.currentTime, 0.3);
  }
  function setSfx(on) {
    settings.sfx = on; save();
    if (ctx && sfxBus && !gate.silent && !pageHidden()) { sfxBus.gain.setTargetAtTime(on ? SFX_GAIN : 0, ctx.currentTime, 0.1); setRain(raining); }
  }

  // 미리듣기 렌더 (개발용): 낮 음악 + 효과음 몇 개를 오프라인으로 합성해 AudioBuffer 로 반환
  async function renderPreview(seconds = 24, withSfx = true) {
    const off = new OfflineAudioContext(2, Math.floor(44100 * seconds), 44100);
    init(off);
    let t = 0.2;
    while (t < seconds - 1) {
      playBar(t);
      t += barLen();
      bar++;
    }
    if (withSfx) {
      const seq = [['hoe', 2], ['plant', 3.2], ['water', 4.4], ['fert', 6], ['snip', 7.2], ['coin', 8.6], ['bouquet', 9.6], ['levelup', 11]];
      for (const [n, at] of seq) if (at < seconds) SFX[n](at);
    }
    return off.startRendering();
  }

  return {
    renderPreview,
    play, setMood, setSeason, setGround, setRain, setMusic, setSfx,
    get themeName() { return THEMES[theme].name; },
    get music() { return settings.music; },
    get sfx() { return settings.sfx; },
    get started() { return !!ctx && ctx.state === 'running'; },
    holdPlayback, releasePlayback, silencePlayback,
    get playbackHeld() { return gate.silent; },
  };
}
