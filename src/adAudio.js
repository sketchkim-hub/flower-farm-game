// 광고·앱 전환 동안 게임 소리를 멈추고, 사용자 설정대로만 되돌리는 문지기
//
// 안드로이드 Capacitor 기본값 KeepRunning=true 이면 AdMob 전면 Activity 가 떠도
// WebView 와 Web Audio 가 멈추지 않는다. visibilitychange 도 기기마다 빠질 수 있어
// 광고 표시 직전·플러그인 이벤트·pause/resume·네이티브 생명주기를 한곳에서 겹쳐 잡는다.
// 같은 이유를 여러 번 걸어도(중첩·중복 이벤트) 이유별 횟수로만 관리하고, 사용자 음악/효과음
// 설정은 절대 바꾸지 않는다. 마지막 이유가 사라졌을 때만, 그때의 사용자 설정으로 복원한다.

export const HOLD_AD = 'ad';
export const HOLD_NATIVE = 'native';
export const HOLD_HIDDEN = 'hidden';
export const HOLD_BLUR = 'blur';

export function createPlaybackGate() {
  const holds = new Map();
  let musicWasOn = true;

  const total = () => {
    let n = 0;
    for (const c of holds.values()) n += c;
    return n;
  };

  return {
    hold(reason, { musicOn } = {}) {
      if (!reason) return total() > 0;
      const key = String(reason);
      const wasEmpty = total() === 0;
      holds.set(key, (holds.get(key) || 0) + 1);
      if (wasEmpty && typeof musicOn === 'boolean') musicWasOn = musicOn;
      return true;
    },
    release(reason) {
      if (!reason) return total() > 0;
      const key = String(reason);
      const n = holds.get(key) || 0;
      if (n <= 1) holds.delete(key);
      else holds.set(key, n - 1);
      return total() > 0;
    },
    releaseAll(reasons) {
      for (const reason of reasons || []) holds.delete(String(reason));
      return total() > 0;
    },
    has(reason) { return (holds.get(String(reason)) || 0) > 0; },
    count(reason) { return holds.get(String(reason)) || 0; },
    get silent() { return total() > 0; },
    get musicWasOn() { return musicWasOn; },
    get reasons() { return [...holds.keys()]; },
    // 광고가 끝난 뒤 배경음악을 다시 켤지. 사용자가 꺼 두었으면 그대로 끈다.
    shouldRestoreMusic(musicNow) {
      return total() === 0 && musicWasOn === true && musicNow !== false;
    },
  };
}

// 페이지가 가려졌거나 광고·네이티브 일시정지가 남아 있으면 게임 소리를 내지 않는다.
export function shouldSilencePlayback({
  hidden = false,
  nativePaused = false,
  adActive = false,
  blurred = false,
} = {}) {
  return !!(hidden || nativePaused || adActive || blurred);
}

export function beginAdAudioSession(audio) {
  let released = false;
  let held = false;
  const pause = () => {
    if (released) return;
    try {
      if (!held) {
        held = true;
        audio?.holdPlayback?.(HOLD_AD);
      } else {
        // Showed 가 여러 번 와도 횟수를 늘리지 않고 무음만 다시 건다.
        audio?.silencePlayback?.();
      }
    } catch { /* 오디오 계층 실패는 광고를 막지 않음 */ }
  };
  pause();
  return {
    ensurePaused: pause,
    release() {
      if (released) return;
      released = true;
      if (!held) return;
      held = false;
      try { audio?.releasePlayback?.(HOLD_AD); } catch { /* 복원 실패해도 광고 결과는 유지 */ }
    },
    get released() { return released; },
  };
}

// 광고 표시·동의 창처럼 화면을 가리는 동작. 성공·실패·예외 모두에서 소리를 되돌린다.
export async function runWithAdAudio(audio, fn) {
  const session = beginAdAudioSession(audio);
  try {
    return await fn(session);
  } finally {
    session.release();
  }
}
